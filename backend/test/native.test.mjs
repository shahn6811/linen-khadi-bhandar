import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.SHOP_DB = ":memory:";
process.env.SHOP_MODE = "demo";
process.env.LKB_NATIVE_PUSH = "yes";
const { db } = await import("../src/db.mjs");
const { push, drain } = await import("../src/services/push.mjs");
const { receipts } = await import("../src/services/native.mjs");
test("native admin and buyer delivery, retry, receipts, language, logout", async () => {
  const device = randomUUID(),
    seen = [];
  for (const audience of ["owner", "buyer"])
    assert.ok(
      (await push(audience, {
        device,
        op: "enable",
        subscription: { expo: "ExpoPushToken[demo_test_" + audience + "]" },
        lang: audience === "owner" ? "en" : "hi",
      })).enabled,
    );
  await db.exec(`INSERT INTO orders VALUES('a','{"member":"buyer"}','test-paid');UPDATE orders SET status='packed';
INSERT INTO inventory VALUES('item','{"id":"item","active":true,"fabric":true}');
INSERT INTO stock VALUES('item','roll',10);UPDATE stock SET qty=1;INSERT INTO watches VALUES('buyer','item','2');
INSERT OR REPLACE INTO stock VALUES('item','roll',2);`);
  await drain(undefined, async () => {
    throw Error("offline");
  });
  assert.ok(
    (await db.prepare("select count(*) n from push_jobs where attempts=1").get()).n >=
      3,
  );
  await db.exec("UPDATE push_jobs SET retry=0");
  await drain(undefined, async (path, [msg]) => {
    assert.equal(path, "send");
    seen.push(msg);
    return [{ status: "ok", id: randomUUID() }];
  });
  assert.deepEqual(seen.map((x) => x.data.event).sort(), [
    "low",
    "order",
    "status",
    "stock",
  ]);
  assert.ok(
    seen
      .filter((x) => x.to.includes("buyer"))
      .every((x) => /[ऀ-ॿ]/.test(x.body)),
  );
  assert.ok(seen.every((x) => Object.keys(x.data).join() === "event"));
  await db.exec("UPDATE native_receipts SET due=unixepoch()");
  await receipts(async (path, { ids }) =>
    Object.fromEntries(
      ids.map((id) => [
        id,
        { status: "error", details: { error: "DeviceNotRegistered" } },
      ]),
    ),
  );
  assert.equal((await db.prepare("select count(*) n from subscriptions").get()).n, 0);
  await push("owner", {
    device,
    op: "enable",
    subscription: { expo: "ExpoPushToken[demo_test_owner]" },
  });
  assert.equal((await push("owner", { device, op: "disable" })).enabled, false);
});
