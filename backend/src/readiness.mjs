// No customer data or provider configuration is returned to the dashboard.
export async function readiness(db) {
  const policy = JSON.parse(
    (await db.prepare("SELECT value FROM runtime WHERE key='policy'").get())?.value ||
      "{}",
  );
  const photos = new Set(
    (await db
      .prepare("SELECT id FROM photos WHERE length(image)>0")
      .all())
      .map((r) => r.id),
  );
  const stock = new Map();
  for (const { sku, variant, qty } of await db.prepare("SELECT * FROM stock").all()) {
    if (!stock.has(sku)) stock.set(sku, new Map());
    stock.get(sku).set(variant, qty);
  }
  const audit = {
    seller: !!policy.seller?.trim(),
    samples: 0,
    real: 0,
    ready: 0,
    hidden: 0,
    issues: [],
  };
  for (const { data } of await db
    .prepare("SELECT data FROM inventory ORDER BY id")
    .all()) {
    const p = JSON.parse(data);
    if (p.sample) {
      audit.samples++;
      continue;
    }
    audit.real++;
    if (!p.active) {
      audit.hidden++;
      continue;
    }
    const reasons = [];
    if (!Number.isInteger(p.price) || p.price < 1) reasons.push("Price");
    if (!p.color?.trim()) reasons.push("Colour");
    if (!Number.isInteger(p.weight) || p.weight < 1) reasons.push("Weight");
    if (![p.image, ...(p.gallery || [])].every((x) => photos.has(x)))
      reasons.push("Photo");
    const s = stock.get(p.id) || new Map();
    const opts = p.options ?? (p.fabric ? ["1.5", "2", "2.5"] : [...s.keys()]);
    if (
      !opts.some((v) =>
        p.fabric ? Number(v) > 0 && s.get("roll") >= Number(v) : s.get(v) >= 1,
      )
    )
      reasons.push("Stock");
    if (reasons.length) audit.issues.push({ id: p.id, reasons });
    else audit.ready++;
  }
  return audit;
}
