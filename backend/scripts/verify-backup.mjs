import { mkdtempSync, copyFileSync, rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { verifySnapshot } from "./snapshot.mjs";
import { validateLocation } from "../src/paths.mjs";
if (!process.argv[2]) throw Error("Provide a completed backup filename.");
const file = resolve(process.argv[2]);
validateLocation(file);
const dir = mkdtempSync(join(dirname(file), ".restore-"));
try {
  const restored = join(dir, "restore.sqlite");
  copyFileSync(file, restored);
  console.log("Verified independent restored copy", verifySnapshot(restored));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
