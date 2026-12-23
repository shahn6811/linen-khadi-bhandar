import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { db } from "../db.mjs";
import { database } from "../paths.mjs";
import { readdirSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
const run = promisify(execFile);
let running = false;
export async function daily() {
  if (process.env.TURSO_DATABASE_URL || database === ":memory:" || running)
    return;
  await db.exec("DELETE FROM carts WHERE touched<unixepoch()-2592000");
  const previous = (await db
    .prepare("SELECT value FROM runtime WHERE key='lastBackup'")
    .get())?.value;
  if (previous && Date.now() - Date.parse(previous) < 86400000) return;
  running = true;
  try {
    await run(
      process.execPath,
      [fileURLToPath(new URL("../../scripts/backup.mjs", import.meta.url))],
      {
        windowsHide: true,
        env: { ...process.env, SHOP_DB: database, LKB_DAILY: "1" },
      },
    );
    await db.prepare("INSERT OR REPLACE INTO runtime VALUES('lastBackup',?)").run(
      new Date().toISOString(),
    );
    await db.exec("DELETE FROM runtime WHERE key='backupError'");
    const dir = join(dirname(database), "backups");
    for (const name of readdirSync(dir)
      .filter((s) => /^daily-\d{13}-[0-9a-f]{8}\.sqlite$/.test(s))
      .sort()
      .reverse()
      .slice(7))
      unlinkSync(join(dir, name));
  } catch {
    await db.prepare("INSERT OR REPLACE INTO runtime VALUES('backupError',?)").run(
      new Date().toISOString(),
    );
    console.error("Daily backup failed");
  } finally {
    running = false;
  }
}
export function startMaintenance() {
  if (process.env.NODE_ENV === "test" || database === ":memory:") return;
  const tick = () => daily().catch(() => console.error("Maintenance failed"));
  tick();
  setInterval(tick, 3600000).unref();
}
