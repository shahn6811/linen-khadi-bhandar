import { pickup, refundRequest } from "./automation.mjs";
import { readiness } from "../readiness.mjs";
import { operations, change } from "./operations.mjs";
import { randomUUID } from "node:crypto";
import { db, transaction } from "../db.mjs";
import { requireValue as need } from "../validation.mjs";
import { credentials, create, revoke } from "./members.mjs";
import { products } from "./catalog.mjs";
import { updateOrder } from "./orders.mjs";
import { record } from "./access.mjs";
import { removePhoto } from "./media.mjs";
const day = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
function date(s) {
  need(
    typeof s === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
    "Check the date.",
  );
  return s;
}
const amount = (n, min = 0) =>
  Number.isSafeInteger(n) && n >= min && n <= 10000000;
export async function discount(code, subtotal) {
  need(
    typeof code === "string" &&
      /^[A-Z0-9_-]{3,24}$/.test(code) &&
      Number.isFinite(subtotal) &&
      subtotal > 0,
    "Enter a coupon and check your bag.",
  );
  const p = await db.prepare("SELECT * FROM promotions WHERE code=?").get(code);
  const schedule = await db.prepare("SELECT starts FROM schedules WHERE code=?").get(code);
  need(
    p &&
      p.expires >= day() &&
      (schedule?.starts || "") <= day(),
    "Coupon invalid or expired.",
  );
  need(subtotal >= p.minimum, "Minimum spend ₹" + p.minimum);
  const saving = Math.floor(subtotal * p.percent) / 100;
  need(saving > 0 && subtotal - saving >= 1, "Order amount too small.");
  return saving;
}
async function bulk(rows, stockOnly) {
  need(Array.isArray(rows) && rows.length && rows.length <= 100 && new Set(rows.map((r) => r.id)).size === rows.length, "Choose up to 100 distinct products.");
  return transaction(async () => {
    const catalog = new Map((await products()).map((p) => [p.id, p]));
    for (const row of rows) {
      const p = catalog.get(row.id);
      need(p && p.version === row.version && Object.entries(p.stock).every(([k, n]) => row.original?.[k] === n), "Stock or price changed. Refresh before saving.");
      need(row.stock && typeof row.stock === "object", "Check quantities.");
      for (const [variant, n] of Object.entries(row.stock)) {
        need(Object.hasOwn(p.stock, variant) && typeof n === "number" && Number.isInteger(n * (p.fabric ? 2 : 1)) && n >= 0 && n <= 100000, "Check quantities.");
        await db.prepare("UPDATE stock SET qty=? WHERE sku=? AND variant=?").run(n, p.id, variant);
      }
      const rawRow = await db.prepare("SELECT data FROM inventory WHERE id=?").get(p.id);
      const raw = JSON.parse(rawRow.data);
      if (!stockOnly) {
        need(amount(row.price, 1), "Check price.");
        raw.price = row.price;
        if (row.cost !== undefined) {
          need(amount(row.cost), "Check unit cost.");
          await db.prepare("INSERT OR REPLACE INTO costs VALUES(?,?)").run(row.id, row.cost);
        }
      }
      raw.version = (raw.version || 0) + 1;
      await db.prepare("UPDATE inventory SET data=? WHERE id=?").run(JSON.stringify(raw), p.id);
    }
  });
}
async function recordCounterSale({ id, version, variant, qty }, actor) {
  need(
    typeof id === "string" &&
      typeof variant === "string" &&
      typeof qty === "number" &&
      Number.isFinite(qty) &&
      qty > 0 &&
      qty <= 100000,
    "Check counter sale details.",
  );
  return transaction(async () => {
    const p = (await products()).find((x) => x.id === id);
    need(
      p &&
        p.version === version &&
        Object.hasOwn(p.stock, variant) &&
        Number.isInteger(qty * (p.fabric ? 2 : 1)),
      "Stock or price changed. Refresh before saving.",
    );
    const updated = await db
      .prepare("UPDATE stock SET qty=qty-? WHERE sku=? AND variant=? AND qty>=?")
      .run(qty, p.id, variant, qty);
    need(updated.changes, "Not enough stock available.");
    const rawRow = await db.prepare("SELECT data FROM inventory WHERE id=?").get(p.id);
    const raw = JSON.parse(rawRow.data);
    raw.version = (raw.version || 0) + 1;
    await db.prepare("UPDATE inventory SET data=? WHERE id=?").run(JSON.stringify(raw), p.id);
    const saleAmount = Math.round(qty * p.price * 100) / 100;
    await db
      .prepare("INSERT INTO counter_sales VALUES(?,?,?,?,?,?,?,?)")
      .run(
        randomUUID(),
        day(),
        p.id,
        variant,
        qty,
        saleAmount,
        actor,
        new Date().toISOString(),
      );
    return { ok: true, amount: saleAmount };
  });
}
export async function dashboard() {
  const costs = await db.prepare("SELECT * FROM costs").all();
  return {
    ...(await operations()),
    readiness: await readiness(db),
    staff: await db.prepare("SELECT id,username,role FROM members WHERE role!='customer' ORDER BY username").all(),
    coupons: await db.prepare("SELECT * FROM promotions LEFT JOIN schedules USING(code) ORDER BY expires DESC").all(),
    costs: Object.fromEntries(costs.map((r) => [r.sku, r.amount])),
    expenses: await db.prepare("SELECT * FROM expenses ORDER BY day DESC").all(),
    counterSales: await db.prepare("SELECT * FROM counter_sales ORDER BY at DESC LIMIT 300").all(),
    reviews: await db.prepare("SELECT * FROM reviews LEFT JOIN review_media USING(member,sku) ORDER BY at DESC").all(),
  };
}
export async function manage(input, authorized) {
  const { id, action, code, percent, minimum, expires, rows, label } = input;
  let setup;
  if (action === "codRefund") await refundRequest(input);
  else if (action === "resolveMessage") {
    need(
      typeof id === "string" &&
        typeof input.state === "string" &&
        (await db
          .prepare(
            "UPDATE messages SET delivery='resolved' WHERE oid=? AND state=? AND delivery='review'",
          )
          .run(id, input.state)).changes,
      "Check message status.",
    );
  } else if (
    ["policy", "case", "note", "purchase", "import"].includes(action)
  ) {
    await change(input);
    if (action === "case" && input.next === "approved") await pickup(id);
  } else if (action === "coupon") {
    need(
      typeof code === "string" &&
        /^[A-Z0-9_-]{3,24}$/.test(code) &&
        amount(percent, 1) &&
        percent <= 99 &&
        amount(minimum) &&
        date(expires) >= day(),
      "Check code, percentage, minimum and expiry.",
    );
    if (input.starts) need(date(input.starts) <= expires, "Check the date.");
    await db.prepare("INSERT OR REPLACE INTO schedules VALUES(?,?)").run(
      code,
      input.starts || "",
    );
    await db.prepare("INSERT OR REPLACE INTO promotions VALUES(?,?,?,?)").run(
      code,
      percent,
      minimum,
      expires,
    );
  } else if (action === "removeCoupon")
    await transaction(async () => {
      await db.prepare("DELETE FROM promotions WHERE code=?").run(code);
      await db.prepare("DELETE FROM schedules WHERE code=?").run(code);
    });
  else if (action === "expense") {
    need(
      typeof label === "string" &&
        label.trim() &&
        label.length <= 120 &&
        amount(input.amount, 1) &&
        date(input.day) <= day(),
      "Check expense description, date and amount.",
    );
    await db.prepare("INSERT INTO expenses VALUES(?,?,?,?)").run(
      randomUUID(),
      input.day,
      label.trim(),
      input.amount,
    );
  } else if (action === "removeExpense")
    await db.prepare("DELETE FROM expenses WHERE id=?").run(id);
  else if (action === "bulk") await bulk(rows, false);
  else if (action === "clearBackupError")
    await db.prepare("DELETE FROM runtime WHERE key='backupError'").run();
  else if (action === "counterSale") await recordCounterSale(input, "owner");
  else if (action === "staff") {
    need(["stock", "dispatch"].includes(input.role), "Choose a role.");
    const info = await credentials(input, input.role);
    need(await authorized(), "Sign in again.");
    setup = await create(info);
  } else if (action === "revoke") await revoke(id);
  else if (action === "moderate") {
    need(
      ["approved", "hidden"].includes(input.status),
      "Select a review action.",
    );
    need(
      (await db
        .prepare(
          "UPDATE reviews SET status=? WHERE member=? AND sku=? AND at=?",
        )
          .run(input.status, input.member, id, input.at)).changes,
      "Refresh to see the latest review.",
    );
  } else if (action === "deleteReview") {
    await transaction(async () => {
      const media = await db
        .prepare("SELECT photo FROM review_media WHERE member=? AND sku=?")
        .get(input.member, id);
      const del = await db
        .prepare("DELETE FROM reviews WHERE member=? AND sku=? AND at=?")
        .run(input.member, id, input.at);
      need(del.changes, "Refresh to see the latest review.");
      if (media?.photo) {
        await removePhoto(media.photo);
        await db
          .prepare("DELETE FROM review_media WHERE member=? AND sku=?")
          .run(input.member, id);
      }
    });
  } else throw Error();
  await record(
    "Manager · " + action,
    action === "staff" ? input.username : id || code || null,
  );
  return { ok: true, setup };
}
export async function teamData(user, input) {
  if (!user) {
    need(["session", "logout"].includes(input.action), "Sign in again.");
    return { user: null };
  }
  const inventory = user.role === "stock";
  if (input.action === "bulk") {
    need(inventory, "Inventory role required.");
    await bulk(input.rows, true);
    await record("Staff updated quantities", user.username);
  } else if (input.action === "counterSale") {
    need(inventory, "Inventory role required.");
    await recordCounterSale(input, user.username);
    await record("Staff counter sale · " + input.id, user.username);
  } else if (input.action === "dispatch") {
    need(
      !inventory && ["packed", "shipped", "delivered"].includes(input.next),
      "Dispatch role required.",
    );
    await updateOrder(input);
    await record("Staff " + user.username + " · " + input.next, input.id);
  } else
    need(["session", "login"].includes(input.action), "Action unavailable.");
  if (inventory)
    return {
      user,
      products: (await products()).map(
        ({ name, id, color, version, stock, options, fabric, image }) => ({
          name,
          id,
          color,
          version,
          stock,
          options,
          fabric,
          image,
        }),
      ),
    };
  return {
    user,
    orders: (await db
      .prepare(
        "SELECT * FROM orders WHERE status IN ('paid','test-paid','cod-due','packed','shipped') ORDER BY rowid DESC",
      )
      .all())
      .map((o) => {
        const {
          name,
          phone,
          address,
          pin,
          city,
          state,
          lines,
          shipment,
          cod,
          total,
          gift,
          message,
          pickup,
          note,
        } = JSON.parse(o.details);
        return {
          id: o.id,
          status: o.status,
          name,
          phone,
          address,
          pin,
          city,
          state,
          pickup: !!pickup,
          note: note || "",
          gift,
          message,
          cod,
          ...(cod ? { total } : {}),
          review: !!shipment?.review,
          lines: lines.map(({ name, option, qty, id }) => ({
            id,
            name,
            option,
            qty,
          })),
        };
      }),
  };
}
