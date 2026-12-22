import { db, transaction } from "../db.mjs";
import { requireValue as need } from "../validation.mjs";
import { randomUUID } from "node:crypto";
import { saveProduct, products } from "./catalog.mjs";
import { mode } from "../config.mjs";
const now = () => new Date().toISOString();
const read = (id) => db.prepare("SELECT * FROM orders WHERE id=?").get(id);
const text = (s, max = 160) =>
  typeof s === "string" && s.trim() && s.length <= max;
const integer = (s, max) => Number.isInteger(s) && s >= 0 && s <= max;
export function policy() {
  return {
    threshold: 3,
    limit: 0,
    pins: [],
    days: 0,
    tax: 0,
    gstin: "",
    seller: "",
    ...JSON.parse(
      db.prepare("SELECT value FROM runtime WHERE key='policy'").get()?.value ||
        "{}",
    ),
  };
}
export function publicPolicy() {
  const { limit, pins, days } = policy();
  return {
    limit: mode === "demo" || process.env.ENABLE_COD === "yes" ? limit : 0,
    pins,
    days,
  };
}
export function request(uid, input) {
  const { id, kind, reason, size, line } = input,
    row = read(id);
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
        products().some(
          (p) => p.id === l.id && p.active && p.options.includes(size),
        ),
      "Choose another size.",
    );
  need(
    !db
      .prepare(
        "SELECT 1 FROM cases WHERE oid=? AND state IN ('open','approved')",
      )
      .get(id),
    "Request already pending.",
  );
  db.prepare("INSERT INTO cases VALUES(?,?,?,?,?,?,?,?,?)").run(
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
export function operations() {
  return {
    policy: policy(),
    abandoned: db
      .prepare(
        "SELECT count(*) n FROM carts WHERE touched BETWEEN unixepoch()-2592000 AND unixepoch()-1800",
      )
      .get().n,
    waReview: db
      .prepare(
        "SELECT oid,state FROM messages WHERE delivery='review' ORDER BY rowid DESC LIMIT 50",
      )
      .all(),
    waPending: db
      .prepare(
        "SELECT count(*) n FROM messages WHERE delivery IN ('queued','review')",
      )
      .get().n,
    metrics: {
      ...metrics,
      minutes: Math.floor(process.uptime() / 60),
      backupError: db
        .prepare("SELECT value FROM runtime WHERE key='backupError'")
        .get()?.value,
      mail: db.prepare("SELECT count(*) n FROM emails WHERE sent=0").get().n,
    },
    cartMailStats: db
      .prepare("SELECT state,count(*) n FROM cart_consent GROUP BY state")
      .all(),
    cases: db
      .prepare("SELECT * FROM cases ORDER BY rowid DESC")
      .all()
      .map((c) => ({
        ...c,
        jobs: db
          .prepare("SELECT kind,state,ref FROM service_jobs WHERE cid=?")
          .all(c.id),
      })),
    movements: db
      .prepare("SELECT * FROM movements ORDER BY rowid DESC LIMIT 300")
      .all(),
    purchases: db
      .prepare("SELECT * FROM purchases ORDER BY rowid DESC LIMIT 200")
      .all(),
    customers: db
      .prepare(
        "SELECT m.id,m.username,v.email,n.note FROM members m LEFT JOIN verified_emails v ON v.member=m.id LEFT JOIN notes n ON n.member=m.id WHERE m.role='customer' ORDER BY username",
      )
      .all(),
    jobs: db
      .prepare(
        "SELECT count(*) queued,coalesce(sum(attempts>0),0) retrying FROM push_jobs",
      )
      .get(),
    backup: db.prepare("SELECT value FROM runtime WHERE key='lastBackup'").get()
      ?.value,
  };
}
export function change(x) {
  const { action, id, note = "", next } = x;
  transaction(() => {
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
      db.prepare("INSERT OR REPLACE INTO runtime VALUES('policy',?)").run(
        JSON.stringify({ threshold, limit, pins, days, tax, gstin, seller }),
      );
      db.exec("UPDATE changes SET revision=revision+1");
    } else if (action === "case") {
      const c = db.prepare("SELECT * FROM cases WHERE id=?").get(id);
      need(
        c &&
          typeof note === "string" &&
          note.length <= 240 &&
          ((next === "declined" && ["open", "approved"].includes(c.state)) ||
            (next === "approved" && c.state === "open") ||
            (next === "completed" && c.state === "approved")),
        "Refresh requests.",
      );
      const row = read(c.oid),
        d = JSON.parse(row.details);
      const payout = db
        .prepare("SELECT state FROM service_jobs WHERE cid=? AND kind='refund'")
        .get(id);
      if (payout)
        need(
          next === "completed" && payout.state === "processed",
          "Check refund status.",
        );
      if (
        next === "approved" &&
        c.kind !== "cancel" &&
        (mode === "demo" ||
          (mode === "live" && process.env.ENABLE_REVERSE === "yes"))
      ) {
        need(d.mode === mode && row.status === "delivered", "Check order.");
        db.prepare(
          "INSERT INTO service_jobs(cid,kind,state) VALUES(?,'pickup','queued')",
        ).run(id);
      }
      if (next === "completed") {
        if (d.cod && c.kind === "return" && mode === "live")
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
          need(
            products().some(
              (p) => p.active && p.id === l.id && p.options.includes(c.size),
            ) &&
              db
                .prepare(
                  "UPDATE stock SET qty=qty-? WHERE sku=? AND variant=? AND qty>=?",
                )
                .run(l.units, l.id, c.size, l.units).changes,
            "Check stock quantities.",
          );
          db.prepare(
            "UPDATE stock SET qty=qty+? WHERE sku=? AND variant=?",
          ).run(l.units, l.id, l.variant);
          l.option = l.variant = c.size;
          if (mode !== "demo") {
            need(note.trim(), "Enter replacement tracking details.");
            d.tracking = note.trim();
          }
          db.prepare("UPDATE orders SET details=? WHERE id=?").run(
            JSON.stringify(d),
            row.id,
          );
        } else {
          for (const l of d.lines)
            db.prepare(
              "UPDATE stock SET qty=qty+? WHERE sku=? AND variant=?",
            ).run(l.units, l.id, l.variant);
          db.prepare("UPDATE orders SET status=? WHERE id=?").run(
            mode !== "demo" && (!d.cod || c.kind === "return")
              ? "refunded"
              : c.kind === "cancel"
                ? "cancelled"
                : "test-refunded",
            row.id,
          );
        }
      }
      db.prepare("UPDATE cases SET state=?,note=? WHERE id=?").run(
        next,
        note.trim(),
        id,
      );
    } else if (action === "note") {
      need(
        typeof note === "string" &&
          note.length <= 500 &&
          db
            .prepare("SELECT 1 FROM members WHERE role='customer' AND id=?")
            .get(id),
        "Check customer.",
      );
      db.prepare("INSERT OR REPLACE INTO notes VALUES(?,?)").run(id, note);
    } else if (action === "purchase") {
      const { supplier, variant, qty, cost } = x;
      need(
        text(supplier, 100) &&
          integer(cost, 10000000) &&
          qty > 0 &&
          integer(qty * (variant === "roll" ? 2 : 1), 100000) &&
          db
            .prepare(
              "UPDATE stock SET qty=qty+? WHERE sku=? AND variant=? AND qty+?<=100000",
            )
            .run(qty, id, variant, qty).changes,
        "Check purchase details.",
      );
      db.prepare("INSERT INTO purchases VALUES(?,?,?,?,?,?)").run(
        now(),
        supplier.trim(),
        id,
        variant,
        qty,
        cost,
      );
      db.prepare("INSERT OR REPLACE INTO costs VALUES(?,?)").run(id, cost);
    } else if (action === "import") {
      need(
        Array.isArray(x.rows) && x.rows.length && x.rows.length <= 100,
        "Check CSV rows.",
      );
      for (const row of x.rows) {
        const { id, name, color, price, weight, type, options, quantity } = row;
        const fabric = type === "fabric";
        need(
          (fabric || type === "garment") &&
            Array.isArray(options) &&
            quantity.length === (fabric ? 1 : options.length) &&
            !db.prepare("SELECT 1 FROM inventory WHERE id=?").get(id),
          "Check CSV rows.",
        );
        saveProduct(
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
    } else need(false, "Invalid action.");
  });
}

export function points(uid) {
  if (!uid) return 0;
  const direct = db
    .prepare(
      "SELECT status,details FROM orders WHERE json_extract(details,'$.member')=? AND status IN ('pending','paid','cod-review','test-paid','cod-due','packed','shipped','delivered','refunding','refund-review','refund-failed')",
    )
    .all(uid);
  let total = 0;
  for (const row of direct) {
    const d = JSON.parse(row.details);
    total -= d.points || 0;
    if (row.status === "delivered")
      total += Math.floor(Math.max(0, d.total - d.shipping) / 100);
  }
  const friends = db
    .prepare(
      "SELECT COUNT(DISTINCT r.member) n FROM referrals r JOIN orders o ON json_extract(o.details,'$.member')=r.member WHERE r.referrer=? AND o.status='delivered'",
    )
    .get(uid).n;
  return Math.max(0, total + friends * 25);
}
