import { build, context } from "esbuild";
import { cpSync, mkdirSync, readdirSync, unlinkSync, watch } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
export async function compile(dev = false) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const outdir = resolve(root, dev ? ".dev" : "dist");
  mkdirSync(outdir, { recursive: true });
  for (const name of readdirSync(outdir)) {
    if (/^[A-Za-z][A-Za-z0-9]*-[A-Z0-9]{8}\.js(\.map)?$/.test(name))
      unlinkSync(join(outdir, name));
  }
  const copy = () =>
    cpSync(resolve(root, "public"), outdir, {
      recursive: true,
      filter: (path) => !/\.(?:jpg|jpeg|webp|gif|avif|sqlite|env)$/i.test(path),
    });
  copy();
  await build({
    absWorkingDir: root,
    entryPoints: ["src/admin/scanner.js"],
    format: "esm",
    bundle: true,
    minify: true,
    outdir,
    target: "es2022",
  });
  const options = {
    absWorkingDir: root,
    entryPoints: { app: "src/shop/main.jsx", admin: "src/admin/main.jsx" },
    outdir,
    format: "esm",
    splitting: true,
    bundle: true,
    minify: !dev,
    external: ["/scanner.js"],
    jsx: "automatic",
    jsxImportSource: "@local",
    alias: { "@local/jsx-runtime": resolve(root, "src/shared/runtime.js") },
    target: "es2022",
    sourcemap: dev,
    define: {
      "process.env.NODE_ENV": JSON.stringify(
        dev ? "development" : "production",
      ),
    },
  };
  if (!dev) {
    await build(options);
    return;
  }
  const ctx = await context(options);
  await ctx.rebuild();
  await ctx.watch();
  watch(resolve(root, "public"), copy);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await compile();
