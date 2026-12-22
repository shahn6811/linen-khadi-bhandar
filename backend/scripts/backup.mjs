import { database } from "../src/paths.mjs";
import { join, dirname } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, chmodSync, renameSync } from "node:fs";
import { verifySnapshot } from "./snapshot.mjs";
import { randomUUID } from "node:crypto";
const db = new DatabaseSync(database, { readOnly: true });
const folder = join(dirname(database), "backups");
mkdirSync(folder, { recursive: true, mode: 0o700 });
const target = join(
  folder,
  (process.env.LKB_DAILY === "1" ? "daily-" : "shop-") +
    Date.now() +
    "-" +
    randomUUID().slice(0, 8) +
    ".sqlite",
);
const partial = target + ".partial";
try {
  await backup(db, partial);
} finally {
  db.close();
}
if (process.platform !== "win32") chmodSync(partial, 0o600);
const counts = verifySnapshot(partial);
renameSync(partial, target);
console.log("Verified", target, counts);
