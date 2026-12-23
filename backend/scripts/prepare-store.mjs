// Create a new, reviewable launch candidate. Never clone the source database or its free pages.
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";
import { existsSync, linkSync, unlinkSync, mkdirSync } from "node:fs";
import { database, validateLocation } from "../src/paths.mjs";
import { initialize } from "../src/schema.mjs";
const target = process.argv[2];
if (!target || !existsSync(database))
  throw Error("Select a source SHOP_DB and a new absolute destination.");
validateLocation(target);
if (existsSync(target))
  throw Error("Destination already exists. Choose a new filename.");
const source = new DatabaseSync(database, { readOnly: true });
source.exec("BEGIN");
const items = source
  .prepare("SELECT data FROM inventory ORDER BY rowid")
  .all()
  .map((r) => JSON.parse(r.data))
  .filter((p) => !p.sample && p.image?.startsWith("/photos/"));
if (!items.length) throw Error("Add at least one real product first.");
mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
const staging = target + "." + randomUUID() + ".partial";
const dest = new DatabaseSync(staging);
await initialize(dest);
dest.exec("BEGIN IMMEDIATE");
function copyPhoto(id) {
  const row = source.prepare("SELECT image FROM photos WHERE id=?").get(id);
  if (!row) throw Error("Missing media in source");
  dest.prepare("INSERT OR IGNORE INTO photos VALUES(?,?)").run(id, row.image);
}
// Copy only approved fields. Never copy preview runtime state, COD rules or users.
const rules = JSON.parse(
  source.prepare("SELECT value FROM runtime WHERE key='policy'").get()?.value ||
    "{}",
);
const { threshold, days, tax, gstin, seller } = rules;
dest
  .prepare("INSERT OR REPLACE INTO runtime VALUES('policy',?)")
  .run(
    JSON.stringify({ threshold, days, tax, gstin, seller, limit: 0, pins: [] }),
  );
for (const product of items) {
  const cost = source
    .prepare("SELECT amount FROM costs WHERE sku=?")
    .get(product.id);
  if (cost)
    dest.prepare("INSERT INTO costs VALUES(?,?)").run(product.id, cost.amount);
  for (const photo of [product.image, ...(product.gallery || [])])
    copyPhoto(photo);
  dest
    .prepare("INSERT INTO inventory VALUES(?,?)")
    .run(product.id, JSON.stringify(product));
  for (const { variant, qty } of source
    .prepare("SELECT variant,qty FROM stock WHERE sku=?")
    .all(product.id))
    dest
      .prepare("INSERT INTO stock VALUES(?,?,?)")
      .run(product.id, variant, qty);
}
const content = JSON.parse(
  source.prepare("SELECT data FROM settings WHERE id=1").get()?.data || "{}",
);
delete content.delivery;
if (content.spotlight)
  content.spotlight.ids = content.spotlight.ids.filter((id) =>
    items.some((p) => p.id === id),
  );
content.paused = true;
content.version = 1;
for (const banner of content.banners || []) {
  if (banner.preview) banner.image = "";
  if (banner.image) copyPhoto(banner.image);
}
dest.prepare("INSERT INTO settings VALUES(1,?)").run(JSON.stringify(content));
dest.exec("COMMIT");
source.close();
if (dest.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
  throw Error("Candidate failed verification.");
dest.close();
linkSync(staging, target);
unlinkSync(staging);
console.log("Prepared", items.length, "non-sample products in", target);
console.log(
  "Create the owner locally. Verify stock, banners and delivery settings before enabling checkout.",
);
