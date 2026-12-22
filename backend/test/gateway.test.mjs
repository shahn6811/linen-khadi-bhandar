import test from "node:test";
import assert from "node:assert/strict";
import { gateway } from "../src/integrations/payments.mjs";
test("gateway validates amounts, reference and currency", async (t) => {
  let data = {
    id: "plink_abc",
    amount: 120000,
    reference_id: "order",
    currency: "INR",
    short_url: "https://example.test/pay",
    amount_paid: 0,
    status: "created",
  };
  t.mock.method(globalThis, "fetch", async () => Response.json(data));
  assert.equal((await gateway("order", 1200)).id, data.id);
  const check = () => gateway("order", 1200, data.id);
  assert.equal(await check(), "created");
  data.status = "expired";
  assert.equal(await check(), "expired");
  data.status = "paid";
  await assert.rejects(check);
  data.amount_paid = 120000;
  assert.equal(await check(), "paid");
  data.currency = "USD";
  await assert.rejects(check);
  data.currency = "INR";
  data.reference_id = "wrong";
  await assert.rejects(check);
});
