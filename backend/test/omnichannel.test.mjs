import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db.mjs";
import { settings, saveSettings, customerSettings } from "../src/services/settings.mjs";
import { order, lookup, updateOrder } from "../src/services/orders.mjs";
import { seed } from "./fixtures.mjs";
import { storefront } from "../src/routes/storefront.mjs";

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

test("store settings persist optional opening hours for customer storefront", async () => {
  const cur = await settings();
  await saveSettings({
    ...cur,
    hours: "Open daily, 10 AM – 8 PM",
    shipping: 50,
    pins: ["232326"],
  });
  const pub = await customerSettings([]);
  assert.equal(pub.hours, "Open daily, 10 AM – 8 PM");
});

test("store pickup order charges ₹0 shipping, skips address/PIN, saves note, and completes without tracking", async () => {
  await seed(db);
  const cur = await settings();
  const created = await order({
    items: [{ id: "LKB101", option: "2", qty: 1, price: 680 }],
    name: "Walk In Buyer",
    phone: "9876543210",
    address: "",
    pin: "",
    pickup: true,
    note: "Cut into 2 pieces of 1 m",
    shipping: 0,
    result: "success",
  });
  assert.equal(created.total, 1360);

  const row = await lookup(created.id);
  const d = JSON.parse(row.details);
  assert.equal(d.pickup, true);
  assert.equal(d.shipping, 0);
  assert.equal(d.note, "Cut into 2 pieces of 1 m");
  assert.ok(d.address.startsWith("Store pickup"));
  assert.equal(d.pin, "");

  // Reject pickup order that tries to send non-zero delivery fee
  await assert.rejects(
    () =>
      order({
        items: [{ id: "LKB101", option: "2", qty: 1, price: 680 }],
        name: "Fee Buyer",
        phone: "9876543210",
        address: "",
        pin: "",
        pickup: true,
        shipping: 50,
        result: "success",
      }),
    /Check delivery charges/,
  );

  // Reject overlong order note
  await assert.rejects(
    () =>
      order({
        items: [{ id: "LKB101", option: "2", qty: 1, price: 680 }],
        name: "Note Buyer",
        phone: "9876543210",
        address: "",
        pin: "",
        pickup: true,
        note: "a".repeat(201),
        shipping: 0,
        result: "success",
      }),
    /200 characters/,
  );

  // Pickup status progression: packed -> shipped (no courier tracking required) -> delivered
  await updateOrder({ id: created.id, status: "test-paid", next: "packed" });
  await updateOrder({ id: created.id, status: "packed", next: "shipped", tracking: "" });
  const ready = await lookup(created.id);
  assert.equal(ready.status, "shipped");
  assert.equal(JSON.parse(ready.details).tracking, "Ready for store pickup");
  await updateOrder({ id: created.id, status: "shipped", next: "delivered" });
  assert.equal((await lookup(created.id)).status, "delivered");

  // /api/status/:id exposes pickup and note cleanly
  let payload;
  await storefront(
    { method: "GET", url: "/api/status/" + created.id, headers: {} },
    mockRes(),
    (v) => {
      payload = v;
    },
  );
  assert.equal(payload.pickup, true);
  assert.equal(payload.note, "Cut into 2 pieces of 1 m");
  assert.equal(payload.shipping, 0);

  // Restore original shipping/pins check sanity
  assert.equal(cur.brand, "Linen Khadi Bhandar");
});
