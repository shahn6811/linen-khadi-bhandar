import { seed } from "./fixtures.mjs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID, createHmac } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { parcel, ship } from "../src/integrations/providers.mjs";
test("prepaid parcel, PIN serviceability and order creation", async (t) => {
  const p = parcel(
    randomUUID(),
    {
      date: new Date().toISOString(),
      name: "Test",
      total: 1070,
      shipping: 50,
      pin: "232326",
      lines: [
        {
          id: "SKU",
          variant: "roll",
          option: "1.5",
          qty: 1,
          units: 1.5,
          price: 680,
        },
      ],
    },
    { weight: 0.45, length: 20, breadth: 15, height: 5 },
  );
  assert.equal(p.order_items[0].selling_price, 1020);
  assert.equal(p.sub_total, 1020);
  assert.equal(p.payment_method, "Prepaid");
  const replies = [
    { token: "fixture" },
    { data: { available_courier_companies: [{}] } },
    { order_id: 42, shipment_id: 10 },
  ];
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(replies.shift()),
  );
  assert.deepEqual(await ship(p), { order: 42, shipment: 10 });
});
test(
  "local owner, gateway boot, duplicate checkout, webhook, paid status, notification and refund",
  { timeout: 25000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "lkb-"));
    const port = 25000 + Math.floor(Math.random() * 15000);
    const origin = "http://127.0.0.1:" + port;
    let child,
      cookie = "";
    async function stop() {
      if (child && child.exitCode === null && child.signalCode === null) {
        const exit = once(child, "exit");
        child.kill();
        await exit;
      }
    }
    t.after(async () => {
      await stop();
      rmSync(dir, { recursive: true, force: true });
    });
    async function start(mode) {
      child = spawn(
        process.execPath,
        [
          ...(mode === "test" ? ["--import", "./test/mock-provider.mjs"] : []),
          "src/server.mjs",
        ],
        {
          env: {
            ...process.env,
            SHOP_DB: join(dir, "test.sqlite"),
            NODE_ENV: "test",
            PORT: String(port),
            SHOP_MODE: mode,
            RAZORPAY_KEY_ID: "rzp_test_fixture",
            RAZORPAY_KEY_SECRET: "fixture",
            PUBLIC_ORIGIN: "",
            SHIPPING_INR: "50",
            DELIVERY_PINS: "232326",
            RAZORPAY_WEBHOOK_SECRET: "fixture",
            TEST_EMAIL: "test@example.test",
            RESEND_API_KEY: "fixture",
            MAIL_FROM: "test@example.test",
          },
        },
      );
      child.stderr.on("data", (b) => console.error(String(b)));
      await Promise.race([
        once(child.stdout, "data"),
        once(child, "exit").then(() => {
          throw Error("Boot failed");
        }),
      ]);
    }
    async function call(path, data, headers = {}) {
      const r = await fetch(origin + path, {
        method: data ? "POST" : "GET",
        headers: {
          origin,
          cookie,
          "Content-Type": "application/json",
          ...headers,
        },
        body: data && JSON.stringify(data),
      });
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      return r.json();
    }
    const password = randomUUID();
    await start("demo");
    assert.ok(
      (await call("/api/admin/login", { password, setup: true })).signed,
    );
    await stop();
    const db = new DatabaseSync(join(dir, "test.sqlite"));
    await seed(db);
    db.close();
    await start("test");
    assert.ok(
      (await call("/api/admin/login", { password, setup: false })).signed,
    );
    const input = {
      termsVersion: 0,
      acceptTerms: "yes",
      shipping: 50,
      requestId: randomUUID(),
      phone: "9000000000",
      email: "buyer@example.test",
      name: "Test",
      address: "Test street",
      city: "Example",
      state: "UP",
      pin: "232326",
      items: [{ id: "LKB101", option: "1.5", qty: 1, price: 680 }],
    };
    const r = await call("/api/orders", input);
    assert.ok(r.id, JSON.stringify(r));
    assert.deepEqual(await call("/api/orders", input), r);
    assert.ok((await call("/webhooks/razorpay", {})).error);
    const event = () =>
      call(
        "/webhooks/razorpay",
        {},
        {
          "x-razorpay-signature": createHmac("sha256", "fixture")
            .update("{}")
            .digest("hex"),
        },
      );
    assert.ok((await event()).ok);
    await delay(200);
    const status = () => call("/api/status/" + r.id);
    assert.equal((await status()).status, "paid");
    assert.equal((await status()).total, 1070);
    assert.equal((await status()).items[0].qty, 1);
    assert.equal((await status()).phone, undefined);
    assert.equal((await call("/api/admin/data")).orders[0].mailPending, 0);
    assert.ok(
      (await call("/api/admin/operations", { task: "refund", id: r.id })).ok,
    );
    assert.equal((await status()).status, "refunded");
    assert.ok(
      (await call("/api/admin/operations", { task: "refund", id: r.id })).error,
    );
    assert.equal(
      (await call("/api/products")).find((p) => p.id === "LKB101").stock.roll,
      13.5,
    );
  },
);
