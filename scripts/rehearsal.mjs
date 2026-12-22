import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, readdirSync, copyFileSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "lkb-restore-"));
const port = 32000 + Math.floor(Math.random() * 5000);
const base = "http://127.0.0.1:" + port;
const database = join(dir, "sample.sqlite");
Object.assign(process.env, {
  SHOP_MODE: "demo",
  SHOP_DB: database,
  NODE_ENV: "test",
  PUBLIC_ORIGIN: "",
  ADMIN_TOTP_FILE: "",
  PORT: String(port),
  API_ONLY: "",
  FRONTEND_DIST: "",
});
const { db } = await import("../backend/src/db.mjs");
const { daily } = await import("../backend/src/services/maintenance.mjs");
const { verifySnapshot } = await import("../backend/scripts/snapshot.mjs");
const { change } = await import("../backend/src/services/operations.mjs");
let server;
async function start(file) {
  server = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, SHOP_DB: file },
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server stopped");
    }),
  ]);
}
async function stop() {
  if (server && server.exitCode === null) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
  server = null;
}
const post = (path, body) =>
  fetch(base + "/api/" + path, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
try {
  change({
    action: "import",
    rows: [
      {
        id: "SHOP",
        name: "Practice",
        price: 500,
        color: "Blue",
        weight: 200,
        options: ["S"],
        quantity: [8],
        type: "garment",
      },
    ],
  });
  db.exec(
    "UPDATE inventory SET data=json_set(data,'$.active',1,'$.image','/photos/sample');INSERT INTO photos VALUES('/photos/sample',x'01')",
  );
  await start(database);
  const first = randomUUID();
  assert.ok((await post("admin/login", { setup: true, password: first })).ok);
  const started = performance.now();
  const results = await Promise.all(
    Array.from({ length: 25 }, () =>
      post("orders", {
        result: "success",
        phone: "9000000000",
        address: "Practice",
        name: "Test",
        pin: "232326",
        items: [{ id: "SHOP", option: "S", price: 500, qty: 1 }],
      }),
    ),
  );
  assert.equal(results.filter((r) => r.ok).length, 8);
  assert.equal(db.prepare("SELECT qty FROM stock").get().qty, 0);
  console.log(
    "PASS 25 simultaneous checkouts, eight units sold, no oversell",
    Math.round(performance.now() - started),
    "ms",
  );
  assert.match(
    await (await fetch(base + "/robots.txt")).text(),
    /Disallow: \//,
  );
  assert.equal((await fetch(base + "/sitemap.xml")).status, 404);
  await stop();
  await daily();
  await daily();
  const backups = join(dir, "backups"),
    files = readdirSync(backups);
  assert.equal(files.length, 1);
  const restored = join(dir, "restored.sqlite");
  copyFileSync(join(backups, files[0]), restored);
  assert.equal(verifySnapshot(restored).orders, 8);
  const password = randomUUID();
  execFileSync(process.execPath, ["backend/scripts/recover-owner.mjs"], {
    env: { ...process.env, SHOP_DB: restored },
    input: password + "\n",
    windowsHide: true,
  });
  await start(restored);
  assert.equal(
    (await post("admin/login", { setup: false, password })).ok,
    true,
  );
  assert.equal(
    (await (await fetch(base + "/api/storefront")).json()).products[0].stock.S,
    0,
  );
  assert.ok((await fetch(base + "/health")).ok);
  console.log(
    "PASS private indexing, daily backup, restore, owner recovery and restored stock",
  );
} finally {
  await stop();
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
