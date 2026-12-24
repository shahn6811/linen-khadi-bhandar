import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "lkb-cancel-test-"));
process.env.SHOP_DB = join(dir, "test.sqlite");
writeFileSync(process.env.SHOP_DB, "");
process.env.SHOP_MODE = "test";
process.env.PUBLIC_ORIGIN = "https://shop.example.test";
process.env.RAZORPAY_KEY_ID = "rzp_test_key";
process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_wh_secret";
process.env.SHIPPING_INR = "50";
process.env.DELIVERY_PINS = "232326";

const { db, client } = await import("../src/db.mjs");
const { cancelPending, lookup } = await import("../src/services/orders.mjs");
const { metadata } = await import("../src/services/discovery.mjs");

test.after(async () => {
  await client.close?.();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {}
});

async function seedOrder(link, amount = 550) {
  const id = randomUUID();
  const reqId = randomUUID();
  await db.prepare("INSERT OR REPLACE INTO inventory VALUES(?,?)").run(
    "SKU1",
    JSON.stringify({ id: "SKU1", name: "Test Cloth", price: 500, active: true, fabric: false, options: ["M"], version: 1, image: "/photos/x" }),
  );
  await db.prepare("INSERT OR REPLACE INTO stock VALUES('SKU1','M',2)").run();
  await db.prepare("INSERT INTO orders VALUES(?,?,'pending')").run(
    id,
    JSON.stringify({
      mode: "test",
      cod: false,
      member: "buyer1",
      requestId: reqId,
      total: amount,
      shipping: 50,
      date: new Date(Date.now() - 120000).toISOString(),
      link,
      url: link ? "https://rzp.io/i/" + link : undefined,
      lines: [{ id: "SKU1", name: "Test Cloth", option: "M", variant: "M", qty: 1, units: 1, price: 500 }],
    }),
  );
  return { id, reqId };
}

test("cancelPending fails closed on findLink outage, rejects partially_paid, cancels Razorpay link before release, handles paid race", async (t) => {
  const origFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = origFetch;
  });

  // 1. findLink outage fails closed (no stock released); customer force is ignored; owner force releases
  const o1 = await seedOrder(undefined);
  globalThis.fetch = async () => {
    throw Error("network down");
  };
  await assert.rejects(() => cancelPending({ id: o1.id, requestId: o1.reqId, force: true }));
  await assert.rejects(
    () => cancelPending({ id: o1.id, ownerOverride: true }),
    /^Error: Admin: network down$/,
  );
  assert.equal((await lookup(o1.id)).status, "pending");
  assert.equal((await db.prepare("SELECT qty FROM stock WHERE sku='SKU1'").get()).qty, 2);
  const f1 = await cancelPending({ id: o1.id, ownerOverride: true, force: true });
  assert.equal(f1.status, "cancelled");
  assert.equal((await lookup(o1.id)).status, "cancelled");
  assert.equal((await db.prepare("SELECT qty FROM stock WHERE sku='SKU1'").get()).qty, 3);
  await db.prepare("UPDATE stock SET qty=2 WHERE sku='SKU1'").run();

  // 2. partially_paid blocks cancellation
  const o2 = await seedOrder("plink_part");
  globalThis.fetch = async () =>
    Response.json({
      id: "plink_part",
      reference_id: o2.id,
      amount: 55000,
      amount_paid: 10000,
      currency: "INR",
      status: "partially_paid",
    });
  await assert.rejects(
    () => cancelPending({ id: o2.id, requestId: o2.reqId }),
    /partially received/,
  );
  assert.equal((await lookup(o2.id)).status, "pending");

  // 3. created -> calls POST /cancel -> cancelled -> releases stock
  const o3 = await seedOrder("plink_open");
  let cancelCalled = false;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith("/cancel") && init?.method === "POST") {
      cancelCalled = true;
      return Response.json({
        id: "plink_open",
        reference_id: o3.id,
        amount: 55000,
        amount_paid: 0,
        currency: "INR",
        status: "cancelled",
      });
    }
    return Response.json({
      id: "plink_open",
      reference_id: o3.id,
      amount: 55000,
      amount_paid: 0,
      currency: "INR",
      status: "created",
    });
  };
  const r3 = await cancelPending({ id: o3.id, requestId: o3.reqId });
  assert.equal(cancelCalled, true);
  assert.equal(r3.status, "cancelled");
  assert.equal((await lookup(o3.id)).status, "cancelled");
  assert.equal((await db.prepare("SELECT qty FROM stock WHERE sku='SKU1'").get()).qty, 3);

  // 4. race: cancel endpoint reports paid -> marks paid, does NOT release stock
  const o4 = await seedOrder("plink_race");
  globalThis.fetch = async (url, init) => {
    if (url.endsWith("/cancel") && init?.method === "POST") {
      return Response.json({
        id: "plink_race",
        reference_id: o4.id,
        amount: 55000,
        amount_paid: 55000,
        currency: "INR",
        status: "paid",
      });
    }
    return Response.json({
      id: "plink_race",
      reference_id: o4.id,
      amount: 55000,
      amount_paid: 0,
      currency: "INR",
      status: "created",
    });
  };
  await assert.rejects(
    () => cancelPending({ id: o4.id, requestId: o4.reqId }),
    /Payment already received/,
  );
  assert.equal((await lookup(o4.id)).status, "paid");
  assert.equal((await db.prepare("SELECT qty FROM stock WHERE sku='SKU1'").get()).qty, 2);
});

test("test mode metadata returns HTTP 404 for unknown ?product= slug", async () => {
  const headers = {};
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
  };
  const html = Buffer.from("<html><head><title>Shop</title></head></html>");
  const out = await metadata(html, "/shop/?product=NOPE", res);
  assert.equal(res.statusCode, 404);
  assert.equal(headers["x-robots-tag"], "noindex, nofollow");
  assert.ok(out.toString().includes("Product not found"));
});
