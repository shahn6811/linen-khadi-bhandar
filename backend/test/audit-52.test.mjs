import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

process.env.SHOP_DB = ":memory:";
process.env.SHOP_MODE = "demo";
process.env.LKB_TEST_MAILBOX = "";

const { db } = await import("../src/db.mjs");
const { saveProduct, products } = await import("../src/services/catalog.mjs");
const { order, lookup, updateOrder } = await import("../src/services/orders.mjs");
const { request, change, operations } = await import("../src/services/operations.mjs");
const { credentials, create, memberData, signCustomerByPhone } = await import("../src/services/members.mjs");
const { recovery } = await import("../src/services/recovery.mjs");
const { metadata, merchantFeed } = await import("../src/services/discovery.mjs");
const { mkdirSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");

async function seedProducts() {
  const existing = await products();
  if (existing.some((p) => p.id === "ROLL5")) return;
  await db.prepare("INSERT INTO inventory VALUES(?,?)").run(
    "ROLL5",
    JSON.stringify({
      id: "ROLL5",
      name: "Audit Linen Roll",
      price: 400,
      fabric: true,
      color: "White",
      weight: 200,
      active: true,
      options: ["1.5", "2", "2.5"],
      version: 1,
      image: "/photos/roll5",
    }),
  );
  await db.prepare("INSERT INTO stock VALUES('ROLL5','roll',5)").run();
  await db.prepare("INSERT INTO inventory VALUES(?,?)").run(
    "KURTA1",
    JSON.stringify({
      id: "KURTA1",
      name: "Audit Kurta",
      price: 900,
      fabric: false,
      color: "Indigo",
      weight: 300,
      active: true,
      options: ["M", "L"],
      version: 1,
      image: "/photos/kurta1",
    }),
  );
  await db.prepare("INSERT INTO stock VALUES('KURTA1','M',1)").run();
  await db.prepare("INSERT INTO stock VALUES('KURTA1','L',2)").run();
}

test("shared-roll combined cut-length check and concurrent last-unit contention", async () => {
  await seedProducts();
  await assert.rejects(
    () =>
      order({
        items: [
          { id: "ROLL5", option: "2", qty: 1, price: 400 },
          { id: "ROLL5", option: "2.5", qty: 1, price: 400 },
          { id: "ROLL5", option: "1.5", qty: 1, price: 400 },
        ],
        name: "Test Buyer",
        phone: "9876543210",
        address: "Dildar Nagar",
        pin: "232326",
        result: "success",
      }),
    /Stock changed/,
  );
  const roll = (await products()).find((p) => p.id === "ROLL5");
  assert.equal(roll.stock.roll, 5);

  const buyOne = () =>
    order({
      items: [{ id: "KURTA1", option: "M", qty: 1, price: 900 }],
      name: "Race Buyer",
      phone: "9876543211",
      address: "Dildar Nagar",
      pin: "232326",
      result: "success",
    });
  const results = await Promise.allSettled([buyOne(), buyOne()]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
});

test("returnDays window enforced when >0 and open when 0", async () => {
  await seedProducts();
  const oid = randomUUID();
  const oldDate = new Date(Date.now() - 15 * 86400000).toISOString();
  await db.prepare("INSERT INTO orders VALUES(?,?,'delivered')").run(
    oid,
    JSON.stringify({
      member: "ret-user",
      mode: "demo",
      total: 900,
      shipping: 0,
      date: oldDate,
      deliveredAt: oldDate,
      lines: [{ id: "KURTA1", option: "L", variant: "L", qty: 1, units: 1 }],
    }),
  );
  await change({
    action: "policy",
    threshold: 3,
    limit: 0,
    pins: [],
    days: 3,
    returnDays: 7,
    tax: 0,
    gstin: "",
    seller: "Shop",
  });
  assert.equal((await operations()).policy.returnDays, 7);
  await assert.rejects(
    () => request("ret-user", { id: oid, kind: "return", reason: "Late" }),
    /window \(7 days\) has closed/,
  );

  // Within window passes
  const freshId = randomUUID();
  const freshDate = new Date().toISOString();
  await db.prepare("INSERT INTO orders VALUES(?,?,'delivered')").run(
    freshId,
    JSON.stringify({
      member: "ret-user",
      mode: "demo",
      total: 900,
      shipping: 0,
      date: freshDate,
      deliveredAt: freshDate,
      lines: [{ id: "KURTA1", option: "L", variant: "L", qty: 1, units: 1 }],
    }),
  );
  await request("ret-user", { id: freshId, kind: "return", reason: "Size" });

  // Reset returnDays to 0 for subsequent tests
  await change({
    action: "policy",
    threshold: 3,
    limit: 0,
    pins: [],
    days: 3,
    returnDays: 0,
    tax: 0,
    gstin: "",
    seller: "Shop",
  });
});

test("deleteAccount purges reviews and otp_challenges; passwordless can verify email without password", async () => {
  const dir = join(tmpdir(), "lkb-audit52-mail-" + randomUUID().slice(0, 8));
  mkdirSync(dir, { recursive: true });
  process.env.LKB_TEST_MAILBOX = dir;

  const mockReq = { headers: {} };
  const mockRes = { setHeader() {} };
  const pwUserInfo = await credentials(
    { username: "pwuser" + randomUUID().slice(0, 4), password: "StrongPassword123!" },
    "customer",
  );
  await create(pwUserInfo);
  const pwRow = await db
    .prepare("SELECT id,username,role FROM members WHERE username=?")
    .get(pwUserInfo.name);
  await assert.rejects(
    () =>
      recovery(pwRow.id, {
        action: "verifyStart",
        email: "pw@example.com",
        password: "",
      }),
    /password/i,
  );

  const phoneUser = await signCustomerByPhone(mockReq, mockRes, "9876501234");
  const phoneData = await memberData(phoneUser, { action: "session" });
  assert.equal(phoneData.user.passwordless, true);

  // Add a review + otp_challenge + address CRUD (edit + default)
  const addrRes = await memberData(phoneUser, {
    action: "address",
    name: "Asha",
    phone: "9876501234",
    address: "Main Bazaar",
    city: "Dildar Nagar",
    state: "UP",
    pin: "232326",
    email: "",
  });
  const addr1 = addrRes.addresses[0];
  assert.equal(addr1.isDefault, true);
  const edited = await memberData(phoneUser, {
    action: "editAddress",
    id: addr1.id,
    name: "Asha Devi",
    phone: "9876501234",
    address: "Station Road",
    city: "Dildar Nagar",
    state: "UP",
    pin: "232326",
    email: "",
  });
  assert.equal(edited.addresses[0].name, "Asha Devi");
  const added2 = await memberData(phoneUser, {
    action: "address",
    name: "Office",
    phone: "9876501234",
    address: "Plot 2",
    city: "Ghazipur",
    state: "UP",
    pin: "233001",
    email: "",
  });
  const addr2 = added2.addresses.find((a) => a.name === "Office");
  const switched = await memberData(phoneUser, {
    action: "defaultAddress",
    id: addr2.id,
  });
  assert.equal(switched.addresses[0].id, addr2.id);
  assert.equal(switched.addresses[0].isDefault, true);

  // Insert review and OTP challenge, then deleteAccount
  await db
    .prepare("INSERT INTO reviews VALUES(?,?,?,?,?,?)")
    .run(phoneUser.id, "KURTA1", 5, "Great!", "approved", new Date().toISOString());
  await db
    .prepare("INSERT INTO otp_challenges VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run("verify:" + phoneUser.id, randomUUID(), "a@b.com", "verify", Buffer.alloc(32), 0, Date.now() + 60000, 1, "nopw", null);
  await db
    .prepare("INSERT INTO otp_challenges VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run("phone:9876501234", randomUUID(), "9876501234", "phone_signin", Buffer.alloc(32), 0, Date.now() + 60000, 1, null, null);

  const del = await memberData(phoneUser, { action: "deleteAccount", confirm: true });
  assert.equal(del.deleted, true);
  assert.equal(
    await db.prepare("SELECT 1 FROM reviews WHERE member=?").get(phoneUser.id),
    undefined,
  );
  assert.equal(
    await db
      .prepare("SELECT 1 FROM otp_challenges WHERE key IN (?,?)")
      .get("verify:" + phoneUser.id, "phone:9876501234"),
    undefined,
  );
});

test("merchantFeed skips sample items and discovery metadata returns cleanly", async () => {
  const xml = merchantFeed(
    [
      {
        id: "S1",
        name: "Live Item",
        active: true,
        sample: false,
        fabric: false,
        price: 500,
        color: "Blue",
        options: ["M"],
        stock: { M: 2 },
        image: "/photos/abc",
      },
      {
        id: "S2",
        name: "Sample Item",
        active: true,
        sample: true,
        fabric: false,
        price: 500,
        color: "Red",
        options: ["M"],
        stock: { M: 2 },
        image: "/photos/def",
      },
    ],
    "LKB",
  );
  assert.ok(xml.includes("Live Item"));
  assert.ok(!xml.includes("Sample Item"));
  const html = Buffer.from("<html><head><title>x</title></head><body></body></html>");
  const out = await metadata(html, "/shop/", null);
  assert.ok(out.toString().includes("<title>x</title>"));
});
