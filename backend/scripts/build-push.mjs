import { build } from "esbuild";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const { inputs } = (
  await build({
    entryPoints: [createRequire(import.meta.url).resolve("web-push")],
    bundle: true,
    platform: "node",
    format: "cjs",
    minify: true,
    metafile: true,
    outfile: "backend/src/webpush-bundle.cjs",
  })
).metafile;
let licenses = "";
for (const dir of new Set(
  Object.keys(inputs)
    .map((f) => f.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
    .filter(Boolean),
)) {
  const file = fs.readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  if (file)
    licenses +=
      path.basename(dir) +
      "\n" +
      fs.readFileSync(path.join(dir, file), "utf8") +
      "\n";
}
fs.writeFileSync("backend/PUSH-LICENSES.txt", licenses);
