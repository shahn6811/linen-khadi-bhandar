import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "./fixtures.mjs";
process.env.SHOP_DB = ":memory:";
process.env.SHOP_MODE = "demo";
const { db } = await import("../src/db.mjs");
const { discount, manage, teamData, dashboard } =
  await import("../src/services/management.mjs");
const { memberData, published } = await import("../src/services/members.mjs");
const { order, lookup, updateOrder, refund } =
  await import("../src/services/orders.mjs");
const { products } = await import("../src/services/catalog.mjs");
const { parcel } = await import("../src/integrations/providers.mjs");
seed(db);
db.prepare("INSERT OR REPLACE INTO settings VALUES(1,?)").run(
  JSON.stringify({ features: { coupons: true } }),
);
const product = (id) => products().find((p) => p.id === id);
const row = (id) => ({ ...product(id), original: product(id).stock, cost: 75 });
const coupon = {
  action: "coupon",
  code: "SAVE15",
  minimum: 500,
  percent: 15,
  expires: "2099-12-31",
};
const user = { id: "shopper", username: "test", role: "customer" };
const basket = {
  member: user.id,
  name: "Buyer",
  phone: "9000000000",
  address: "Market",
  pin: "232326",
  result: "success",
  shipping: 0,
  coupon: "SAVE15",
  discount: 153,
  items: [{ id: "LKB101", price: 680, option: "1.5", qty: 1 }],
};
test("bulk stock and price updates roll back together on stale data", async () => {
  const first = row("LKB101"),
    other = row("LKB102");
  await assert.rejects(
    manage({
      action: "bulk",
      rows: [
        { ...first, price: 885, stock: { roll: 7 } },
        { ...other, version: 0 },
      ],
    }),
    /changed/,
  );
  assert.equal(product(first.id).price, 680);
  assert.equal(product(first.id).stock.roll, 15);
  await manage({ action: "bulk", rows: [first, other] });
  assert.equal(product(first.id).version, 2);
  assert.equal(product(other.id).version, 2);
});
test("coupon thresholds, stale totals, expiry, reserved units, captured cost and refund", async () => {
  await manage(coupon);
  assert.throws(() => discount("SAVE15", 320), /Minimum/);
  assert.throws(() => order({ ...basket, discount: 160 }), /coupon/);
  assert.equal(product("LKB101").stock.roll, 15);
  const result = order(basket);
  assert.equal(result.total, 867);
  const details = JSON.parse(lookup(result.id).details);
  assert.equal(details.lines[0].unitCost, 75);
  const shipment = parcel(result.id, details, {
    length: 20,
    height: 15,
    breadth: 20,
    weight: 1,
  });
  assert.equal(
    shipment.sub_total - shipment.total_discount + shipment.shipping_charges,
    result.total,
  );
  refund(result.id);
  assert.equal(product("LKB101").stock.roll, 15);
  db.prepare("UPDATE promotions SET expires=?").run("2020-01-01");
  assert.throws(() => order(basket), /expired/);
  await manage(coupon);
});
test("addresses are private and delivery precedes moderation", async () => {
  const other = { ...user, id: "second" };
  const mine = memberData(user, { ...basket, action: "address" });
  assert.equal(mine.addresses.length, 1);
  assert.equal(memberData(other, { action: "session" }).addresses.length, 0);
  const { id } = order(basket);
  const review = {
    action: "review",
    id: "LKB101",
    stars: 5,
    body: "Good texture",
  };
  assert.throws(() => memberData(user, review), /delivered/);
  for (const next of ["packed", "shipped", "delivered"])
    updateOrder({ id, status: lookup(id).status, next, tracking: "Practice" });
  memberData(user, review);
  assert.equal(published().size, 0);
  assert.throws(() => memberData(other, review), /delivered/);
  const mod = {
    action: "moderate",
    member: user.id,
    id: review.id,
    at: dashboard().reviews[0].at,
    status: "approved",
  };
  await manage(mod);
  assert.equal(published().get(review.id)[0].stars, 5);
  await manage({ ...mod, status: "hidden" });
  assert.equal(published().size, 0);
});
test("stock and dispatch workspaces expose different controls", () => {
  const staff = { username: "test", role: "stock" };
  const stock = teamData(staff, { action: "session" });
  assert.equal(stock.orders, undefined);
  assert.equal(stock.products[0].price, undefined);
  const dispatch = { ...staff, role: "dispatch" };
  assert.equal(teamData(dispatch, { action: "session" }).products, undefined);
  assert.throws(
    () => teamData(dispatch, { action: "bulk", rows: [row("LKB102")] }),
    /role/,
  );
  assert.throws(
    () => teamData(staff, { action: "dispatch", next: "packed" }),
    /role/,
  );
});
