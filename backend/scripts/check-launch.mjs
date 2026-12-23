import { readiness } from "../src/readiness.mjs";
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { database } from "../src/paths.mjs";
import { liveChecks } from "../src/launch.mjs";
const db = existsSync(database)
  ? new DatabaseSync(database, { readOnly: true })
  : null;
try {
  const checks = await liveChecks(db);
  for (const { label, ok } of checks) console.log(ok ? "PASS" : "TODO", label);
  if (db) {
    console.log("Catalogue", JSON.stringify(await readiness(db)));
    const saved = JSON.parse(
      db.prepare("SELECT data FROM settings WHERE id=1").get()?.data || "{}",
    );
    console.log(
      "Checkout",
      saved.paused ? "paused" : "enabled for configured mode",
    );
  }
  const todo = checks.filter((c) => !c.ok).length;
  console.log(
    todo
      ? todo + " launch checks remain."
      : "Local configuration checks passed. Provider, HTTPS, restore and private pilot checks are still required.",
  );
  if (todo) process.exitCode = 1;
} finally {
  db?.close();
}
