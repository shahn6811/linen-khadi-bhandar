import { DatabaseSync } from "node:sqlite";
export function verifySnapshot(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
      throw Error("Database integrity check failed.");
    const counts = {};
    for (const table of [
      "inventory",
      "orders",
      "owner",
      "photos",
      "stock",
      "emails",
    ])
      counts[table] = db.prepare("SELECT count(*) n FROM " + table).get().n;
    for (const table of [
      "members",
      "addresses",
      "promotions",
      "reviews",
      "watches",
      "expenses",
      "costs",
    ]) {
      if (
        db
          .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
          .get(table)
      )
        counts[table] = db.prepare("SELECT count(*) n FROM " + table).get().n;
    }
    const photos = new Set(
      db
        .prepare("SELECT id FROM photos WHERE length(image)>0")
        .all()
        .map((row) => row.id),
    );
    const stock = new Map();
    for (const row of db.prepare("SELECT sku,variant,qty FROM stock").all()) {
      if (!Number.isFinite(row.qty) || row.qty < 0)
        throw Error("Invalid quantity.");
      if (!stock.has(row.sku)) stock.set(row.sku, new Set());
      stock.get(row.sku).add(row.variant);
    }
    for (const row of db.prepare("SELECT id,data FROM inventory").all()) {
      const p = JSON.parse(row.data),
        variants = stock.get(row.id);
      if (
        row.id !== p.id ||
        !variants?.size ||
        !(p.fabric ? ["roll"] : p.options || []).every((key) =>
          variants.has(key),
        )
      )
        throw Error("Incomplete inventory.");
      if (
        ![
          ...(p.image || p.active ? [p.image] : []),
          ...(p.gallery || []),
        ].every((id) => photos.has(id))
      )
        throw Error("Product media unavailable.");
    }
    const config = JSON.parse(
      db.prepare("SELECT data FROM settings WHERE id=1").get()?.data || "{}",
    );
    if (config.banners?.some((b) => b.image && !photos.has(b.image)))
      throw Error("Banner unavailable.");
    for (const row of db.prepare("SELECT details FROM orders").iterate()) {
      const d = JSON.parse(row.details);
      if (
        !d.lines.length ||
        !Number.isFinite(d.total) ||
        Math.round(
          (d.lines.reduce((n, l) => n + l.price * l.units, d.shipping || 0) -
            (d.discount || 0)) *
            100,
        ) !== Math.round(d.total * 100)
      )
        throw Error("Order totals do not reconcile.");
    }
    return counts;
  } finally {
    db.close();
  }
}
