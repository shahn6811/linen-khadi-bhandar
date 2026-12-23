import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db.mjs";
import { seed } from "./fixtures.mjs";
import { cancelPending, lookup } from "../src/services/orders.mjs";
import { manage, dashboard, teamData } from "../src/services/management.mjs";

test("cancelPending enforces ownership, rejects non-pending, and releases reserved stock", async () => {
  await seed(db);
  const id = "pending-test-1";
  const reqId = "11111111-1111-4111-8111-111111111111";
  await db.prepare("UPDATE stock SET qty=13 WHERE sku='LKB101' AND variant='roll'").run();
  await db.prepare("INSERT INTO orders VALUES(?,?,?)").run(
    id,
    JSON.stringify({
      mode: "demo",
      member: "member-a",
      requestId: reqId,
      cod: false,
      total: 1360,
      lines: [{ id: "LKB101", variant: "roll", units: 2, qty: 1, option: "2", price: 680 }],
    }),
    "pending",
  );

  // Wrong owner / wrong requestId rejected
  await assert.rejects(
    () => cancelPending({ id, requestId: "wrong", member: "member-b" }),
    /same device/,
  );
  assert.equal((await lookup(id)).status, "pending");

  // Correct requestId cancels and restores roll stock 13 -> 15
  const res = await cancelPending({ id, requestId: reqId, member: null });
  assert.equal(res.status, "cancelled");
  assert.equal((await lookup(id)).status, "cancelled");
  assert.equal(
    (await db.prepare("SELECT qty FROM stock WHERE sku='LKB101' AND variant='roll'").get()).qty,
    15,
  );

  // Cannot cancel twice
  await assert.rejects(
    () => cancelPending({ id, requestId: reqId }),
    /no longer be cancelled/,
  );
});

test("counterSale deducts stock atomically, records walk-in revenue, rejects stale version and oversell", async () => {
  await db.prepare("DELETE FROM counter_sales").run();
  const stockBefore = (
    await db.prepare("SELECT qty FROM stock WHERE sku='LKB101' AND variant='roll'").get()
  ).qty;
  const invBefore = JSON.parse(
    (await db.prepare("SELECT data FROM inventory WHERE id='LKB101'").get()).data,
  );

  await manage(
    {
      action: "counterSale",
      id: "LKB101",
      version: invBefore.version,
      variant: "roll",
      qty: 2.5,
    },
    async () => true,
  );

  const stockAfter = (
    await db.prepare("SELECT qty FROM stock WHERE sku='LKB101' AND variant='roll'").get()
  ).qty;
  assert.equal(stockAfter, stockBefore - 2.5);

  const sales = (await dashboard()).counterSales;
  assert.equal(sales.length, 1);
  assert.equal(sales[0].amount, 2.5 * 680);
  assert.equal(sales[0].actor, "owner");

  // Stale version rejected
  await assert.rejects(
    () =>
      manage(
        {
          action: "counterSale",
          id: "LKB101",
          version: invBefore.version,
          variant: "roll",
          qty: 1,
        },
        async () => true,
      ),
    /changed/,
  );

  // Dispatch staff cannot record counter sales; stock staff can
  const invNow = JSON.parse(
    (await db.prepare("SELECT data FROM inventory WHERE id='LKB101'").get()).data,
  );
  await assert.rejects(
    () =>
      teamData(
        { id: "d1", username: "dispatcher", role: "dispatch" },
        { action: "counterSale", id: "LKB101", version: invNow.version, variant: "roll", qty: 1 },
      ),
    /Inventory role required/,
  );
  await teamData(
    { id: "s1", username: "clerk", role: "stock" },
    { action: "counterSale", id: "LKB101", version: invNow.version, variant: "roll", qty: 1 },
  );
  assert.equal((await dashboard()).counterSales[0].actor, "clerk");

  // Oversell rejected
  const invLater = JSON.parse(
    (await db.prepare("SELECT data FROM inventory WHERE id='LKB101'").get()).data,
  );
  await assert.rejects(
    () =>
      manage(
        {
          action: "counterSale",
          id: "LKB101",
          version: invLater.version,
          variant: "roll",
          qty: 999,
        },
        async () => true,
      ),
    /Not enough stock/,
  );
});

test("dashboard health diagnostics report exact /health 503 causes and clearBackupError resets stale warning", async () => {
  await db
    .prepare("INSERT OR REPLACE INTO runtime VALUES('backupError',?)")
    .run(new Date().toISOString());
  const before = (await dashboard()).health;
  assert.equal(before.backupError, true);
  assert.equal(typeof before.pushFailed, "number");
  assert.equal(typeof before.emailFailed, "number");
  assert.equal(typeof before.ownerDevices, "number");

  await manage({ action: "clearBackupError" }, async () => true);
  const after = (await dashboard()).health;
  assert.equal(after.backupError, false);
});
