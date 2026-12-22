import test from "node:test";
import assert from "node:assert/strict";
process.env.SHOP_MODE = "demo";
process.env.SHOP_DB = ":memory:";
const { db } = await import("../src/db.mjs");
const { change, policy, request, operations } =
  await import("../src/services/operations.mjs");
const { order, lookup, updateOrder } =
  await import("../src/services/orders.mjs");
const { discount, manage } = await import("../src/services/management.mjs");
const row = {
  id: "ITEM",
  name: "Test",
  price: 100,
  type: "garment",
  weight: 200,
  color: "Blue",
  options: ["S", "M"],
  quantity: [10, 3],
};
const buyer = {
  member: "user",
  phone: "9000000000",
  name: "Test",
  address: "Test",
  pin: "232326",
  items: [{ id: "ITEM", option: "S", qty: 1, price: 100 }],
  result: "cod",
};
const qty = (v) =>
  db.prepare("SELECT qty FROM stock WHERE variant=?").get(v).qty;
test("import rolls back duplicate rows and creates hidden drafts", () => {
  assert.throws(() => change({ action: "import", rows: [row, row] }));
  assert.equal(db.prepare("select count(*) n from inventory").get().n, 0);
  change({ action: "import", rows: [row] });
  assert.throws(() => order({ ...buyer, result: "success" }));
  db.exec("UPDATE inventory SET data=json_set(data,'$.active',1)");
});
test("COD rules, cancellation, replay and stock", () => {
  assert.throws(() => order(buyer));
  change({ ...policy(), action: "policy", limit: 100, pins: ["232326"] });
  assert.throws(() => order({ ...buyer, pin: "123456" }));
  const { id } = order(buyer);
  assert.equal(lookup(id).status, "cod-due");
  const x = { id, reason: "test", kind: "cancel" };
  assert.throws(() => request("other", x));
  request("user", x);
  assert.throws(() => request("user", x));
  assert.throws(() => updateOrder({ id, status: "cod-due", next: "packed" }));
  const resolve = (next) =>
    change({ action: "case", id: operations().cases[0].id, next });
  resolve("approved");
  resolve("completed");
  assert.throws(() => resolve("completed"));
  assert.equal(qty("S"), 10);
  assert.equal(lookup(id).status, "cancelled");
});
test("exchange, return, purchase and movement history", () => {
  const { id } = order(buyer);
  for (const next of ["packed", "shipped", "delivered"])
    updateOrder({ id, status: lookup(id).status, next, tracking: "test" });
  for (const kind of ["exchange", "return"]) {
    request("user", { id, kind, line: 0, size: "M", reason: "test" });
    for (const next of ["approved", "completed"])
      change({ action: "case", id: operations().cases[0].id, next });
    assert.equal(qty("S"), 10);
    assert.equal(qty("M"), kind === "exchange" ? 2 : 3);
  }
  change({
    action: "purchase",
    id: "ITEM",
    supplier: "Test",
    qty: 5,
    cost: 50,
    variant: "M",
  });
  assert.equal(operations().movements[0].after, 8);
  assert.equal(operations().purchases[0].cost, 50);
});
test("referral rewards apply once and are restored after cancellation", () => {
  db.prepare("INSERT INTO referrals VALUES(?,?)").run("friend", "user");
  const first = order({ ...buyer, member: "friend", result: "success" });
  for (const next of ["packed", "shipped", "delivered"])
    updateOrder({
      id: first.id,
      status: lookup(first.id).status,
      next,
      tracking: "test",
    });
  const redeemed = order({ ...buyer, redeem: true, discount: 25 });
  assert.equal(redeemed.total, 75);
  assert.throws(() => order({ ...buyer, redeem: true, discount: 25 }));
  updateOrder({ id: redeemed.id, status: "cod-due", next: "cancelled" });
  const again = order({ ...buyer, redeem: true, discount: 25 });
  assert.equal(again.total, 75);
  updateOrder({ id: again.id, status: "cod-due", next: "cancelled" });
  updateOrder({ id: first.id, status: "delivered", next: "test-refunded" });
});
test("scheduled offer and oversell prevention", async () => {
  await manage({
    action: "coupon",
    code: "DEMO",
    percent: 20,
    minimum: 0,
    starts: "2098-01-01",
    expires: "2099-01-01",
  });
  assert.throws(() => discount("DEMO", 100));
  const results = await Promise.allSettled(
    Array.from({ length: 25 }, async () => order(buyer)),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 10);
  assert.equal(qty("S"), 0);
});
