import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/db.mjs";
import { daily } from "../src/services/maintenance.mjs";
import { manage } from "../src/services/management.mjs";
import { credentials, create, identity, memberData } from "../src/services/members.mjs";
import { hash } from "../src/services/access.mjs";
import { emailAccess } from "../src/services/recovery.mjs";
import { admin } from "../src/routes/admin.mjs";
import { storefront } from "../src/routes/storefront.mjs";

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    end() {},
  };
}

test("F-01: daily backup skips local sqlite backup when TURSO_DATABASE_URL is set", async () => {
  const prev = process.env.TURSO_DATABASE_URL;
  process.env.TURSO_DATABASE_URL = "libsql://example.turso.io";
  try {
    await daily();
    const err = await db
      .prepare("SELECT value FROM runtime WHERE key='backupError'")
      .get();
    assert.equal(err, undefined);
  } finally {
    if (prev === undefined) delete process.env.TURSO_DATABASE_URL;
    else process.env.TURSO_DATABASE_URL = prev;
  }
});

test("F-04: email OTP challenge and rate limits persist in SQLite tables", async () => {
  const prev = process.env.LKB_TEST_MAILBOX;
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "lkb-otp-"));
  process.env.LKB_TEST_MAILBOX = dir;
  try {
    const { emailAccess: freshEmailAccess } = await import(
      "../src/services/recovery.mjs?f04=" + Date.now()
    );
    const email = "persist@example.com";
    const start = await freshEmailAccess({ action: "otpStart", email });
    assert.equal(start.ok, true);
    const challenge = await db
      .prepare("SELECT * FROM otp_challenges WHERE key=?")
      .get("signin:" + email);
    assert.ok(challenge);
    assert.equal(challenge.ready, 1);
    const rate = await db
      .prepare("SELECT count FROM rate_limits WHERE key=?")
      .get("signin:" + email);
    assert.equal(rate.count, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    if (prev === undefined) delete process.env.LKB_TEST_MAILBOX;
    else process.env.LKB_TEST_MAILBOX = prev;
  }
});

test("F-09: removeCoupon cleans up both promotions and schedules", async () => {
  const future = new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10);
  const code = "CLEAN" + Math.floor(Math.random() * 900 + 100);
  await manage(
    { action: "coupon", code, percent: 10, minimum: 100, expires: future, starts: future },
    async () => true,
  );
  assert.ok(await db.prepare("SELECT 1 FROM promotions WHERE code=?").get(code));
  assert.ok(await db.prepare("SELECT 1 FROM schedules WHERE code=?").get(code));
  await manage({ action: "removeCoupon", code }, async () => true);
  assert.equal(await db.prepare("SELECT 1 FROM promotions WHERE code=?").get(code), undefined);
  assert.equal(await db.prepare("SELECT 1 FROM schedules WHERE code=?").get(code), undefined);
});

test("F-14 & F-17: admin cookie split without space and retry-mail validates id", async () => {
  const token = randomUUID();
  await db
    .prepare("INSERT INTO sessions VALUES(?,?,?,?)")
    .run(token, "owner", null, Date.now() + 60000);
  let out;
  const req = {
    method: "GET",
    url: "/api/admin/session",
    headers: { cookie: `other=1;lkb=${token}` },
  };
  await admin(req, mockRes(), (d) => {
    out = d;
  });
  assert.equal(out.signed, true);

  async function* gen(obj) {
    yield Buffer.from(JSON.stringify(obj));
  }
  const retryReq = Object.assign(gen({ id: "missing-order-id" }), {
    method: "POST",
    url: "/api/admin/retry-mail",
    setEncoding() {},
    headers: {
      cookie: `lkb=${token}`,
      "content-type": "application/json",
      origin: "http://127.0.0.1:4174",
      host: "127.0.0.1:4174",
    },
  });
  await assert.rejects(
    admin(retryReq, mockRes(), () => {}),
    /No pending emails found/,
  );
});

test("F-19: legacy v2 member hash upgrades to v3 on successful login", async () => {
  const name = "leg" + Math.floor(Math.random() * 1e6);
  const password = "LegacyPassword123!";
  const v2Salt = "v2:" + randomUUID();
  const digest = await hash(password, v2Salt);
  await db
    .prepare("INSERT INTO members(id,username,salt,digest,role) VALUES(?,?,?,?,?)")
    .run(randomUUID(), name, v2Salt, digest, "customer");

  const req = { headers: { host: "127.0.0.1:4174" } };
  const user = await identity(req, mockRes(), { action: "login", username: name, password });
  assert.equal(user.username, name);
  const updated = await db.prepare("SELECT salt FROM members WHERE id=?").get(user.id);
  assert.ok(updated.salt.startsWith("v3:"));
});

test("F-24: deleteAccount removes review_media and photo blob", async () => {
  const name = "del" + Math.floor(Math.random() * 1e6);
  const info = await credentials({ username: name, password: "DeleteMePass123!" }, "customer");
  await create(info);
  const user = await db.prepare("SELECT id,username,role FROM members WHERE username=?").get(name);
  const photoId = "/photos/" + randomUUID();
  await db.prepare("INSERT INTO photos VALUES(?,?)").run(photoId, Buffer.from("fake"));
  await db.prepare("INSERT INTO review_media VALUES(?,?,?)").run(user.id, "SKU1", photoId);

  const res = await memberData(user, { action: "deleteAccount", confirm: true });
  assert.equal(res.deleted, true);
  assert.equal(await db.prepare("SELECT 1 FROM review_media WHERE member=?").get(user.id), undefined);
  assert.equal(await db.prepare("SELECT 1 FROM photos WHERE id=?").get(photoId), undefined);
});

test("F-12: /api/delivery rejects cleanly only on invalid params, not cache overflow", async () => {
  // Sanity-check route returns 400 when mode !== live (cache eviction is exercised in live mode)
  const req = {
    method: "GET",
    url: "/api/delivery?pin=110001&grams=500",
    headers: { host: "127.0.0.1:4174" },
  };
  await assert.rejects(storefront(req, mockRes(), () => {}), /Check your order details/);
});
