import assert from "node:assert/strict";
import test from "node:test";
process.env.SHOP_DB = ":memory:";
const { order, refund } = await import("../src/services/orders.mjs");
const { db } = await import("../src/db.mjs");
import { seed } from "./fixtures.mjs";
await seed(db);
const buy = (items, result = "success") =>
  order({
    name: "Sample",
    phone: "9000000000",
    address: "Example",
    pin: "232326",
    items,
    result,
  });
const cut = { id: "LKB101", qty: 6, price: 680, option: "2.5" };
test("roll stock, rollback, decline and refund", async () => {
  await assert.rejects(buy([cut], "fail"));
  await assert.rejects(buy([{ ...cut, price: 1 }]));
  await assert.rejects(buy([cut, { ...cut, option: "2", qty: 1 }]));
  const r = await buy([cut]);
  assert.equal(r.total, 10200);
  await assert.rejects(buy([{ ...cut, qty: 1 }]));
  await refund(r.id);
  await assert.rejects(refund(r.id));
  await buy([cut]);
});
test("size stock is separate", async () => {
  const shirt = { id: "LKB105", qty: 3, price: 1450, option: "S" };
  await buy([shirt]);
  await assert.rejects(buy([shirt]));
  await buy([{ ...shirt, option: "M" }]);
});

test("stale prices and unavailable options are rejected before taking stock", async () => {
  const fabric = { id: "LKB102", qty: 1, price: 520, option: "2" };
  await assert.rejects(buy([{ ...fabric, price: 519 }]));
  await assert.rejects(buy([{ ...fabric, option: "7" }]));
  await assert.rejects(buy([{ ...fabric, qty: 0 }]));
  const exact = await buy([{ ...fabric, option: "2.5", qty: 6 }]);
  assert.equal(exact.total, 7800);
  await assert.rejects(buy([fabric]));
  await refund(exact.id);
});
