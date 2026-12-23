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
const qty = async (v) =>
  (await db.prepare("SELECT qty FROM stock WHERE variant=?").get(v)).qty;
test("import rolls back duplicate rows and creates hidden drafts", async () => {
  await assert.rejects(change({ action: "import", rows: [row, row] }));
  assert.equal((await db.prepare("select count(*) n from inventory").get()).n, 0);
  await change({ action: "import", rows: [row] });
  await assert.rejects(order({ ...buyer, result: "success" }));
  await db.exec("UPDATE inventory SET data=json_set(data,'$.active',1)");
});
test("COD rules, cancellation, replay and stock", async () => {
  await assert.rejects(order(buyer));
  await change({ ...(await policy()), action: "policy", limit: 100, pins: ["232326"] });
  await assert.rejects(order({ ...buyer, pin: "123456" }));
  const { id } = await order(buyer);
  assert.equal((await lookup(id)).status, "cod-due");
  const x = { id, reason: "test", kind: "cancel" };
  await assert.rejects(request("other", x));
  await request("user", x);
  await assert.rejects(request("user", x));
  await assert.rejects(updateOrder({ id, status: "cod-due", next: "packed" }));
  const resolve = async (next) =>
    change({ action: "case", id: (await operations()).cases[0].id, next });
  await resolve("approved");
  await resolve("completed");
  await assert.rejects(resolve("completed"));
  assert.equal(await qty("S"), 10);
  assert.equal((await lookup(id)).status, "cancelled");
});
test("exchange, return, purchase and movement history", async () => {
  const { id } = await order({ ...buyer, result: "success" });
  for (const next of ["packed", "shipped", "delivered"])
    await updateOrder({ id, status: (await lookup(id)).status, next, tracking: "test" });
  for (const kind of ["exchange", "return"]) {
    await request("user", { id, kind, line: 0, size: "M", reason: "test" });
    for (const next of ["approved", "completed"])
      await change({ action: "case", id: (await operations()).cases[0].id, next });
    assert.equal(await qty("S"), 10);
    assert.equal(await qty("M"), kind === "exchange" ? 2 : 3);
  }
  await change({
    action: "purchase",
    id: "ITEM",
    supplier: "Test",
    qty: 5,
    cost: 50,
    variant: "M",
  });
  assert.equal((await operations()).movements[0].after, 8);
  assert.equal((await operations()).purchases[0].cost, 50);
});
test("referral rewards apply once and are restored after cancellation", async () => {
  await db.prepare("INSERT INTO referrals VALUES(?,?)").run("friend", "user");
  const first = await order({ ...buyer, member: "friend", result: "success" });
  for (const next of ["packed", "shipped", "delivered"])
    await updateOrder({
      id: first.id,
      status: (await lookup(first.id)).status,
      next,
      tracking: "test",
    });
  const redeemed = await order({ ...buyer, redeem: true, discount: 25 });
  assert.equal(redeemed.total, 75);
  await assert.rejects(order({ ...buyer, redeem: true, discount: 25 }));
  await updateOrder({ id: redeemed.id, status: "cod-due", next: "cancelled" });
  const again = await order({ ...buyer, redeem: true, discount: 25 });
  assert.equal(again.total, 75);
  await updateOrder({ id: again.id, status: "cod-due", next: "cancelled" });
  await updateOrder({ id: first.id, status: "delivered", next: "test-refunded" });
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
  await assert.rejects(discount("DEMO", 100));
  await db.prepare("UPDATE stock SET qty=10 WHERE sku='ITEM' AND variant='S'").run();
  const results = await Promise.allSettled(
    Array.from({ length: 25 }, async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          return await order(buyer);
        } catch (error) {
          if (!String(error).includes("TRANSACTION_ACTIVE")) throw error;
        }
      }
      throw Error("Transaction remained busy after retries");
    }),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 10);
  assert.equal(await qty("S"), 0);
});
