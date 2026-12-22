// Run against a stopped v1 store. The original directory stays unchanged.
import { DatabaseSync, backup } from "node:sqlite";
import {
  readFileSync,
  existsSync,
  mkdirSync,
  linkSync,
  unlinkSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { database } from "../src/paths.mjs";
import { defaults } from "../src/services/defaults.mjs";
const [, , legacy, campaign] = process.argv;
if (!legacy || database === ":memory:")
  throw Error("Specify a v1 directory and persistent destination.");
if (existsSync(database))
  throw Error("Destination already exists. Choose a new SHOP_DB.");
const root = resolve(legacy);
const old = new DatabaseSync(join(root, "shop.sqlite"), { readOnly: true });
mkdirSync(dirname(database), { recursive: true, mode: 0o700 });
const staging = database + "." + randomUUID() + ".partial";
await backup(old, staging);
old.close();
const db = new DatabaseSync(staging);
const order =
  readFileSync(join(root, "src.jsx"), "utf8")
    .match(/const featured\s*=\s*(\[[^\]]+\])/s)?.[1]
    ?.match(/[A-Z0-9_-]{3,}/g) || [];
function kindOf(p) {
  if (p.fabric)
    return p.name.includes("Khadi")
      ? "Khadi fabric"
      : p.name.includes("Stripe") || p.name.includes("Check")
        ? "Patterned fabric"
        : "Linen fabric";
  return p.name.endsWith("Sundress") ? "Dress" : p.name.split(" ").at(-1);
}

function storeFile(path) {
  const bytes = readFileSync(path);
  if (bytes.readUIntBE(0, 3) !== 0xffd8ff)
    throw Error("Expected a JPEG in the legacy store");
  const key = "/photos/" + randomUUID();
  db.prepare("INSERT INTO photos VALUES(?,?)").run(key, bytes);
  return key;
}
function migratePhoto(ref) {
  if (ref.startsWith("/photos/")) {
    if (!db.prepare("SELECT 1 FROM photos WHERE id=?").get(ref))
      throw Error("Missing uploaded photo");
    return ref;
  }
  if (!/^[a-zA-Z0-9_-]+\.jpe?g$/i.test(ref))
    throw Error("Unsupported legacy image path");
  return storeFile(join(root, "public", ref));
}
db.exec(
  "BEGIN IMMEDIATE; CREATE TABLE settings(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL)",
);
for (const row of db.prepare("SELECT * FROM inventory").all()) {
  const p = JSON.parse(row.data);
  p.sample = !!p.sample || !p.image.startsWith("/photos/");
  p.image = migratePhoto(p.image);
  p.gallery = (p.gallery || []).map(migratePhoto);
  p.kind =
    p.kind || (p.sample ? kindOf(p) : p.fabric ? "Fabric" : "Ready-made");
  p.rank = order.indexOf(p.id) + 1;
  delete p.stock;
  db.prepare("UPDATE inventory SET data=? WHERE id=?").run(
    JSON.stringify(p),
    row.id,
  );
}
const banners = defaults.banners.map((banner, i) => {
  const path =
    !i && campaign
      ? resolve(campaign)
      : join(root, "public", i ? "hero.jpg" : "campaign.jpg");
  return {
    ...banner,
    preview: true,
    image: existsSync(path) ? storeFile(path) : "",
  };
});
db.prepare("INSERT INTO settings VALUES(1,?)").run(JSON.stringify({ banners }));
db.exec("COMMIT");
if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
  throw Error("Integrity check failed");
for (const table of ["inventory", "photos", "stock", "orders", "owner"])
  console.log(table, db.prepare("SELECT count(*) n FROM " + table).get().n);
db.close();
// Publish only the completed file. A concurrently created destination cannot be replaced.
linkSync(staging, database);
unlinkSync(staging);
console.log("Imported and verified", database);
