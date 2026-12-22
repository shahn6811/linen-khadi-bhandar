import assert from "node:assert/strict";
import test from "node:test";
process.env.SHOP_DB = ":memory:";
const { order, refund } = await import("../src/services/orders.mjs");
const { db } = await import("../src/db.mjs");
import { seed } from "./fixtures.mjs";
seed(db);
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
test("roll stock, rollback, decline and refund", () => {
  assert.throws(() => buy([cut], "fail"));
  assert.throws(() => buy([{ ...cut, price: 1 }]));
  assert.throws(() => buy([cut, { ...cut, option: "2", qty: 1 }]));
  const r = buy([cut]);
  assert.equal(r.total, 10200);
  assert.throws(() => buy([{ ...cut, qty: 1 }]));
  refund(r.id);
  assert.throws(() => refund(r.id));
  buy([cut]);
});
test("size stock is separate", () => {
  const shirt = { id: "LKB105", qty: 3, price: 1450, option: "S" };
  buy([shirt]);
  assert.throws(() => buy([shirt]));
  buy([{ ...shirt, option: "M" }]);
});

test("stale prices and unavailable options are rejected before taking stock", () => {
  const fabric = { id: "LKB102", qty: 1, price: 520, option: "2" };
  assert.throws(() => buy([{ ...fabric, price: 519 }]));
  assert.throws(() => buy([{ ...fabric, option: "7" }]));
  assert.throws(() => buy([{ ...fabric, qty: 0 }]));
  const exact = buy([{ ...fabric, option: "2.5", qty: 6 }]);
  assert.equal(exact.total, 7800);
  assert.throws(() => buy([fabric]));
  refund(exact.id);
});
