import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
export const frontend = resolve(
  process.env.FRONTEND_DIST || join(projectRoot, "frontend", "dist"),
);
export const dataHome = join(
  process.env.LOCALAPPDATA ||
    process.env.XDG_DATA_HOME ||
    join(homedir(), ".local", "share"),
  "LinenKhadiBhandar",
);
export const database = process.env.SHOP_DB || join(dataHome, "shop.sqlite");
export const permit = join(dirname(database), ".phone-access.json");

export function validateLocation(target) {
  const rel = relative(projectRoot, target);
  if (!isAbsolute(target) || (!isAbsolute(rel) && !rel.startsWith(".." + sep)))
    throw Error(
      "Choose an absolute SHOP_DB path outside the application folder.",
    );
}

if (!process.env.TURSO_DATABASE_URL) {
  if (database !== ":memory:") validateLocation(database);
  if (
    ["test", "live"].includes(process.env.SHOP_MODE) &&
    (!process.env.SHOP_DB ||
      database === ":memory:" ||
      resolve(database) === resolve(dataHome, "shop.sqlite") ||
      !existsSync(database))
  )
    throw Error(
      "Use a separate, existing SHOP_DB for staging or live operations.",
    );
}