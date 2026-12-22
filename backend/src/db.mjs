import { initialize } from "./schema.mjs";
import { DatabaseSync } from "node:sqlite";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { database } from "./paths.mjs";
if (database !== ":memory:")
  mkdirSync(dirname(database), { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(database);
initialize(db);
export const revision = () =>
  db.prepare("SELECT revision FROM changes WHERE id=1").get().revision;
export const owner = () => db.prepare("SELECT * FROM owner WHERE id=1").get();
export function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
