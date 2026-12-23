import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const dir = mkdtempSync(join(tmpdir(), "lkb-cart-"));
Object.assign(process.env, {
  SHOP_MODE: "demo",
  SHOP_DB: ":memory:",
  LKB_TEST_MAILBOX: dir,
});
const { db, client } = await import("../src/db.mjs");
const { memberData } = await import("../src/services/members.mjs");
const { automate } = await import("../src/services/automation.mjs");
const { manage } = await import("../src/services/management.mjs");
const user = { id: "fixture", role: "customer", username: "buyer" };
test.after(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});
test("private cart messages require consent, verified email, idle time and stock, suppress repeats and checkout", async (t) => {
  t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected network"));
  const consent = async (enabled) =>
    memberData(user, {
      action: "cartMail",
      accountId: user.id,
      enabled,
      lang: "hi",
    });
  await assert.rejects(consent(true));
  await db.exec(
    "INSERT INTO verified_emails VALUES('fixture','buyer@example.test','today'); INSERT INTO stock VALUES('QA','S',2)",
  );
  await db.prepare("INSERT INTO inventory VALUES(?,?)").run(
    "QA",
    JSON.stringify({ id: "QA", name: "Cotton", active: true, options: ["S"] }),
  );
  const save = async () =>
    memberData(user, {
      action: "cart",
      accountId: user.id,
      items: [{ id: "QA", option: "S", qty: 1 }],
    });
  await save();
  await automate();
  assert.equal(readdirSync(dir).length, 0);
  await consent(true);
  await save();
  await automate();
  assert.equal(readdirSync(dir).length, 0);
  await db.exec(
    "UPDATE cart_consent SET since=unixepoch()-1900;UPDATE carts SET touched=unixepoch()-1850",
  );
  await automate();
  await automate();
  assert.equal(readdirSync(dir).length, 1);
  assert.match(readFileSync(join(dir, readdirSync(dir)[0]), "utf8"), /आपका बैग/);
  await consent(false);
  assert.equal((await memberData(user, { action: "session" })).cartMail, false);
  await consent(true);
  await db.exec("UPDATE cart_consent SET since=unixepoch()-1900");
  await db.prepare("INSERT INTO orders VALUES(?,?,'test-paid')").run(
    "purchase",
    JSON.stringify({ member: user.id, date: new Date() }),
  );
  await automate();
  assert.equal(readdirSync(dir).length, 1);
  await db.exec("DELETE FROM orders; UPDATE stock SET qty=0");
  await automate();
  assert.equal(readdirSync(dir).length, 1);
});
test("preview pickup and COD refund are simulated once", async () => {
  await db.prepare("INSERT INTO orders VALUES(?,?,'delivered')").run(
    "ord",
    JSON.stringify({
      mode: "demo",
      cod: true,
      member: user.id,
      total: 500,
      lines: [{ variant: "S", id: "QA", units: 1 }],
    }),
  );
  const { request } = await import("../src/services/operations.mjs");
  await request(user.id, { id: "ord", kind: "return", reason: "Test" });
  const { id } = await db.prepare("SELECT id FROM cases").get();
  await manage({ action: "case", id, next: "approved" });
  assert.equal(
    (await db.prepare("SELECT state FROM service_jobs").get()).state,
    "simulated",
  );
  await manage({ action: "codRefund", id, inspected: true });
  await assert.rejects(manage({ action: "codRefund", id, inspected: true }));
  assert.equal((await db.prepare("SELECT qty FROM stock").get()).qty, 1);
  assert.equal(
    (await db.prepare("SELECT status FROM orders").get()).status,
    "test-refunded",
  );
});
