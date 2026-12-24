import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db.mjs";
import { admin } from "../src/routes/admin.mjs";
import { storefront } from "../src/routes/storefront.mjs";
import { authenticate } from "../src/services/access.mjs";
import { order } from "../src/services/orders.mjs";
import { seed } from "./fixtures.mjs";

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    end() {},
  };
}

test("Batch 2: additive performance indexes exist in SQLite schema", async () => {
  const names = new Set(
    (
      await db
        .prepare("SELECT name FROM sqlite_master WHERE type='index'")
        .all()
    ).map((r) => r.name),
  );
  for (const idx of [
    "orders_status",
    "orders_phone",
    "emails_pending",
    "reviews_status_at",
    "sessions_expires",
    "sessions_kind_uid",
    "counter_sales_day",
  ]) {
    assert.ok(names.has(idx), `Missing index ${idx}`);
  }
});

test("Batch 2: /api/admin/data supports optional limit/offset pagination while preserving default shape", async () => {
  await seed(db);
  await order({
    items: [{ id: "LKB101", option: "1.5", qty: 1, price: 680 }],
    name: "Page One",
    phone: "9876543211",
    address: "Road 1",
    pin: "232326",
    result: "success",
  });
  await order({
    items: [{ id: "LKB101", option: "2", qty: 1, price: 680 }],
    name: "Page Two",
    phone: "9876543212",
    address: "Road 2",
    pin: "232326",
    result: "success",
  });
  const loginRes = mockRes();
  await authenticate(
    { headers: {} },
    loginRes,
    undefined,
    { setup: true, password: "TestOwnerPassword123!" },
  );
  const cookie = loginRes.headers["set-cookie"].split(";")[0];

  let full;
  await admin(
    { method: "GET", url: "/api/admin/data", headers: { cookie } },
    mockRes(),
    (v) => {
      full = v;
    },
  );
  assert.ok(full.totalOrders >= 2);
  assert.equal(full.orders.length, full.totalOrders);

  let paged;
  await admin(
    { method: "GET", url: "/api/admin/data?limit=1&offset=0", headers: { cookie } },
    mockRes(),
    (v) => {
      paged = v;
    },
  );
  assert.equal(paged.orders.length, 1);
  assert.equal(paged.totalOrders, full.totalOrders);
});

test("Batch 1: POST /api/member rejects oversized content-length with 413 and status lookup rate-limits with 429", async () => {
  const bigRes = mockRes();
  let bigBody;
  await storefront(
    {
      method: "POST",
      url: "/api/member",
      headers: {
        "content-type": "application/json",
        "content-length": "5000000",
        origin: "http://127.0.0.1:4174",
        host: "127.0.0.1:4174",
      },
      socket: { remoteAddress: "10.0.0.99" },
    },
    bigRes,
    (v) => {
      bigBody = v;
    },
  );
  assert.equal(bigRes.statusCode, 413);
  assert.match(bigBody.error, /too large/i);

  let limited = false;
  for (let i = 0; i < 65; i++) {
    const res = mockRes();
    await storefront(
      {
        method: "GET",
        url: "/api/status/nonexistent-id",
        headers: {},
        socket: { remoteAddress: "10.0.0.77" },
      },
      res,
      () => {},
    ).catch(() => {});
    if (res.statusCode === 429) {
      limited = true;
      assert.ok(res.headers["retry-after"]);
      break;
    }
  }
  assert.equal(limited, true);
});
