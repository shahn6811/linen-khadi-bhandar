import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
process.env.SHOP_DB = ":memory:";
process.env.SHOP_MODE = "demo";
const { db } = await import("../src/db.mjs");
const { push, drain } = await import("../src/services/push.mjs");
const { default: lib } = await import("../src/webpush-bundle.cjs");
test("owner orders and watched stock use encrypted push, retry and expire", async () => {
  const device = randomUUID(),
    subscription = {
      endpoint: "https://fcm.googleapis.com/fake",
      keys: {
        auth: randomBytes(16).toString("base64url"),
        p256dh: lib.generateVAPIDKeys().publicKey,
      },
    };
  for (const audience of ["buyer", "owner"])
    assert.ok(
      (await push(audience, { device, op: "enable", subscription, lang: "hi" }))
        .enabled,
    );
  await db.exec(`INSERT INTO orders VALUES('a','{"member":"buyer"}','pending');UPDATE orders SET status='paid';UPDATE orders SET status='packed';
INSERT INTO inventory VALUES('item','{"id":"item","active":true,"fabric":true}');
INSERT INTO stock VALUES('item','roll',1);INSERT INTO watches VALUES('buyer','item','2');
INSERT OR REPLACE INTO stock VALUES('item','roll',2);UPDATE stock SET qty=3;`);
  const events = [];
  await drain(async (s, v, o) => {
    const r = lib.generateRequestDetails(s, v, o);
    events.push([JSON.parse(v).event, r.body.length]);
    throw { statusCode: 503 };
  });
  assert.deepEqual(events.map((x) => x[0]).sort(), [
    "order",
    "status",
    "status",
    "stock",
  ]);
  assert.ok(events.every((x) => x[1] > 80));
  await db.exec("UPDATE push_jobs SET retry=0");
  await drain(async () => {
    throw { statusCode: 410 };
  });
  assert.equal((await db.prepare("SELECT count(*) n FROM push_jobs").get()).n, 0);
  assert.equal((await db.prepare("SELECT count(*) n FROM subscriptions").get()).n, 0);
});
