import { db, transaction } from "../db.mjs";
import { requireValue as need } from "../validation.mjs";
import { randomUUID } from "node:crypto";
import { saveProduct, products } from "./catalog.mjs";
import { mode } from "../config.mjs";
const now = () => new Date().toISOString();
const read = async (id) => await db.prepare("SELECT * FROM orders WHERE id=?").get(id);
export async function policy() {
  return {
    threshold: 3,
    limit: 0,
    pins: [],
    days: 0,
    tax: 0,
    gstin: "",
    seller: "",
    ...JSON.parse(
      (await db.prepare("SELECT value FROM runtime WHERE key='policy'").get())?.value ||
        "{}",
    ),
  };
}
export async function publicPolicy() {
  const { limit, pins, days } = await policy();
  return {
    limit: mode === "demo" || process.env.ENABLE_COD === "yes" ? limit : 0,
    pins,
    days,
  };
}
export async function request(uid, input) {
  const { id, kind, reason, size, line } = input,
    row = await read(id);
  need(uid && row && text(reason, 300), "Check your request.");
  const d = JSON.parse(row.details);
  need(
    d.member === uid &&
      d.mode === mode &&
      (kind === "cancel"
        ? ["cod-review", "cod-due", "test-paid", "paid", "packed"].includes(
            row.status,
          )
        : ["return", "exchange"].includes(kind) && row.status === "delivered"),
    "Request unavailable.",
  );
  const l = d.lines[line];
  if (kind === "exchange")
    need(
      integer(line, d.lines.length - 1) &&
        l.variant !== "roll" &&
        size !== l.option &&
        (await products()).some(
          (p) => p.id === l.id && p.active && p.options.includes(size),
        ),
      "Choose another size.",
    );
  need(
    !(await db
      .prepare(
        "SELECT 1 FROM cases WHERE oid=? AND state IN ('open','approved')",
      )
      .get(id)),
    "Request already pending.",
  );
  await db.prepare("INSERT INTO cases VALUES(?,?,?,?,?,?,?,?,?)").run(
    randomUUID(),
    id,
    kind,
    reason.trim(),
    kind === "exchange" ? line : null,
    kind === "exchange" ? size : null,
    "open",
    now(),
    "",
  );
}
export const metrics = { requests: 0, failures: 0, latest: null };
export async function operations() {
  const cases = await db.prepare("SELECT * FROM cases ORDER BY rowid DESC").all();
  const jobsByCase = new Map();
  if (cases.length) {
    for (const j of await db
      .prepare("SELECT cid,kind,state,ref FROM service_jobs")
      .all()) {
      if (!jobsByCase.has(j.cid)) jobsByCase.set(j.cid, []);
      jobsByCase.get(j.cid).push({ kind: j.kind, state: j.state, ref: j.ref });
    }
  }
  const caseRows = cases.map((c) => ({
    ...c,
    jobs: jobsByCase.get(c.id) || [],
  }));
  const health = {
    backupError: !!(await db.prepare("SELECT 1 FROM runtime WHERE key='backupError'").get()),
    pushFailed: (await db.prepare("SELECT count(*) n FROM push_jobs WHERE attempts>=5").get()).n,
    emailFailed: (await db.prepare("SELECT count(*) n FROM emails WHERE sent=0 AND attempts>=10").get()).n,
    refundStuck: (await db.prepare("SELECT count(*) n FROM orders WHERE status IN ('refund-review','refund-failed')").get()).n,
    shipmentReview: (await db.prepare("SELECT count(*) n FROM orders WHERE status='packed' AND json_extract(details,'$.shipment.review')=1").get()).n,
    stalePending: (await db.prepare("SELECT count(*) n FROM orders WHERE status='pending' AND unixepoch(json_extract(details,'$.date'))<unixepoch()-3600").get()).n,
    ownerDevices: (await db.prepare("SELECT count(*) n FROM subscriptions WHERE audience='owner'").get()).n,
    nativePush: process.env.LKB_NATIVE_PUSH === "yes",
  };
  return {
    policy: await policy(),
    health,
    abandoned: (await db.prepare("SELECT count(*) n FROM carts WHERE touched BETWEEN unixepoch()-2592000 AND unixepoch()-1800").get()).n,
    waReview: await db.prepare("SELECT oid,state FROM messages WHERE delivery='review' ORDER BY rowid DESC LIMIT 50").all(),
    waPending: (await db.prepare("SELECT count(*) n FROM messages WHERE delivery IN ('queued','review')").get()).n,
    metrics: {
      ...metrics,
      minutes: Math.floor(process.uptime() / 60),
      backupError: (await db.prepare("SELECT value FROM runtime WHERE key='backupError'").get())?.value,
      mail: (await db.prepare("SELECT count(*) n FROM emails WHERE sent=0").get()).n,
    },
    cartMailStats: await db.prepare("SELECT state,count(*) n FROM cart_consent GROUP BY state").all(),
    cases: caseRows,
    movements: await db.prepare("SELECT * FROM movements ORDER BY rowid DESC LIMIT 300").all(),
    purchases: await db.prepare("SELECT * FROM purchases ORDER BY rowid DESC LIMIT 200").all(),
    customers: await db.prepare("SELECT m.id,m.username,v.email,n.note FROM members m LEFT JOIN verified_emails v ON v.member=m.id LEFT JOIN notes n ON n.member=m.id WHERE m.role='customer' ORDER BY username").all(),
    jobs: await db.prepare("SELECT count(*) queued,coalesce(sum(attempts>0),0) retrying FROM push_jobs").get(),
    backup: (await db.prepare("SELECT value FROM runtime WHERE key='lastBackup'").get())?.value,
  };
}
export async function change(x) {
  const { action, id, note = "", next } = x;
  return transaction(async () => {
    if (action === "policy") {
      const { threshold, limit, pins, days, tax, gstin, seller } = x;
      need(
        integer(threshold, 10000) &&
          integer(limit, 1000000) &&
          integer(days, 90) &&
          Array.isArray(pins) &&
          pins.length <= 500 &&
          pins.every((v) => /^[1-9][0-9]{5}$/.test(v)) &&
          Number.isFinite(tax) &&
          tax >= 0 &&
          tax <= 100 &&
          typeof gstin === "string" &&
          (!gstin || /^[A-Z0-9]{15}$/.test(gstin)) &&
          typeof seller === "string" &&
          seller.length <= 220 &&
          (mode !== "live" || seller.trim()),
        "Check store rules.",
      );
      await db.prepare("INSERT OR REPLACE INTO runtime VALUES('policy',?)").run(
        JSON.stringify({ threshold, limit, pins, days, tax, gstin, seller }),
      );
      await db.exec("UPDATE changes SET revision=revision+1");
      return;
    }

    if (action === "case") {
      const c = await db.prepare("SELECT * FROM cases WHERE id=?").get(id);
      need(
        c &&
          typeof note === "string" &&
          note.length <= 240 &&
          ((next === "declined" && ["open", "approved"].includes(c.state)) ||
            (next === "approved" && c.state === "open") ||
            (next === "completed" && c.state === "approved")),
        "Refresh requests.",
      );
      const row = await read(c.oid);
      need(row, "Order changed. Refresh the list.");
      const d = JSON.parse(row.details);
      const payout = await db
        .prepare("SELECT state FROM service_jobs WHERE cid=? AND kind='refund'")
        .get(id);
      if (payout)
        need(
          ["pending", "processed"].includes(payout.state),
          "Check refund status.",
        );
      if (
        next === "approved" &&
        c.kind !== "cancel" &&
        (mode === "demo" ||
          (mode === "live" && process.env.ENABLE_REVERSE === "yes"))
      ) {
        need(d.mode === mode && row.status === "delivered", "Check order.");
        await db.prepare(
          "INSERT INTO service_jobs(cid,kind,state) VALUES(?,'pickup','queued')",
        ).run(id);
      }
      if (next === "completed") {
        if (c.kind === "return" && d.cod)
          need(payout?.state === "processed", "Confirm COD payout first.");
        need(
          d.mode === mode &&
            (mode !== "demo" && !d.cod && c.kind !== "exchange"
              ? row.status === "refunded"
              : c.kind === "cancel"
                ? ["test-paid", "cod-review", "cod-due", "packed"].includes(
                    row.status,
                  )
                : row.status === "delivered"),
          "Order changed. Refresh the list.",
        );
        if (c.kind === "exchange") {
          const l = d.lines[c.line];
          const availableProducts = await products();
          need(
            l &&
              availableProducts.some(
                (p) => p.active && p.id === l.id && p.options.includes(c.size),
              ),
            "Check stock quantities.",
          );
          const deduction = await db
            .prepare(
              "UPDATE stock SET qty=qty-? WHERE sku=? AND variant=? AND qty>=?",
            )
            .run(l.units, l.id, c.size, l.units);
          need(deduction.changes, "Check stock quantities.");
          await db.prepare(
            "UPDATE stock SET qty=qty+? WHERE sku=? AND variant=?",
          ).run(l.units, l.id, l.variant);
          l.option = l.variant = c.size;
          if (mode !== "demo") {
            need(note.trim(), "Enter replacement tracking details.");
            d.tracking = note.trim();
          }
          await db.prepare("UPDATE orders SET details=? WHERE id=?").run(
            JSON.stringify(d),
            row.id,
          );
        } else {
          for (const l of d.lines)
            await db.prepare(
              "UPDATE stock SET qty=qty+? WHERE sku=? AND variant=?",
            ).run(l.units, l.id, l.variant);
          await db.prepare("UPDATE orders SET status=? WHERE id=?").run(
            mode !== "demo" && (!d.cod || c.kind === "return")
              ? "refunded"
              : c.kind === "cancel"
                ? "cancelled"
                : "test-refunded",
            row.id,
          );
        }
      }
      await db.prepare("UPDATE cases SET state=?,note=? WHERE id=?").run(
        next,
        note.trim(),
        id,
      );
      return;
    }

    if (action === "note") {
      const customer = await db
        .prepare("SELECT 1 FROM members WHERE role='customer' AND id=?")
        .get(id);
      need(
        typeof note === "string" &&
          note.length <= 500 &&
          customer,
        "Check customer.",
      );
      await db.prepare("INSERT OR REPLACE INTO notes VALUES(?,?)").run(id, note);
      return;
    }

    if (action === "purchase") {
      const { supplier, variant, qty, cost } = x;
      need(
        text(supplier, 100) &&
          integer(cost, 10000000) &&
          qty > 0 &&
          integer(qty * (variant === "roll" ? 2 : 1), 100000),
        "Check purchase details.",
      );
      const stock = await db
        .prepare(
          "UPDATE stock SET qty=qty+? WHERE sku=? AND variant=? AND qty+?<=100000",
        )
        .run(qty, id, variant, qty);
      need(stock.changes, "Check purchase details.");
      await db.prepare("INSERT INTO purchases VALUES(?,?,?,?,?,?)").run(
        now(),
        supplier.trim(),
        id,
        variant,
        qty,
        cost,
      );
      await db.prepare("INSERT OR REPLACE INTO costs VALUES(?,?)").run(id, cost);
      return;
    }

    if (action === "import") {
      need(
        Array.isArray(x.rows) && x.rows.length && x.rows.length <= 100,
        "Check CSV rows.",
      );
      for (const row of x.rows) {
        need(row && typeof row === "object", "Check CSV rows.");
        const { id, name, color, price, weight, type, options, quantity } = row;
        const fabric = type === "fabric";
        const existing = await db
          .prepare("SELECT 1 FROM inventory WHERE id=?")
          .get(id);
        need(
          (fabric || type === "garment") &&
            Array.isArray(options) &&
            Array.isArray(quantity) &&
            quantity.length === (fabric ? 1 : options.length) &&
            !existing,
          "Check CSV rows.",
        );
        await saveProduct(
          {
            id,
            name,
            color,
            price,
            weight,
            options,
            fabric,
            active: false,
            stock: Object.fromEntries(
              (fabric ? ["roll"] : options).map((v, i) => [v, quantity[i]]),
            ),
          },
          true,
        );
      }
      return;
    }

    need(false, "Invalid action.");
  });
}

export async function points(uid) {
  if (!uid) return 0;
  const direct = await db.prepare(
    "SELECT status,details FROM orders WHERE json_extract(details,'$.member')=? AND status IN ('pending','paid','cod-review','test-paid','cod-due','packed','shipped','delivered','refunding','refund-review','refund-failed')",
  ).all(uid);
  let total = 0;
  for (const row of direct) {
    const d = JSON.parse(row.details);
    total -= d.points || 0;
    if (row.status === "delivered")
      total += Math.floor(Math.max(0, d.total - d.shipping) / 100);
  }
  const friends = (await db.prepare(
    "SELECT COUNT(DISTINCT r.member) n FROM referrals r JOIN orders o ON json_extract(o.details,'$.member')=r.member WHERE r.referrer=? AND o.status='delivered'",
  ).get(uid)).n;
  return Math.max(0, total + friends * 25);
}

const text = (s, max = 160) =>
  typeof s === "string" && s.trim() && s.length <= max;
const integer = (s, max) => Number.isInteger(s) && s >= 0 && s <= max;
