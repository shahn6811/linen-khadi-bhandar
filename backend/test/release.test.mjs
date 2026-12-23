import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const temp = mkdtempSync(join(tmpdir(), "lkb-pilot-"));
const dbFile = join(temp, "candidate.sqlite"),
  keyFile = join(temp, "auth.key");
new DatabaseSync(dbFile).close();
Object.assign(process.env, {
  SHOP_DB: dbFile,
  SHOP_MODE: "live",
  PUBLIC_ORIGIN: "https://shop.example.test",
  NODE_ENV: "production",
  RAZORPAY_KEY_ID: "rzp_live_fixture",
  RAZORPAY_KEY_SECRET: "fixture",
  RAZORPAY_WEBHOOK_SECRET: "sample-hook",
  SHIPROCKET_EMAIL: "test@example.test",
  SHIPROCKET_PASSWORD: "fixture",
  SHIPROCKET_PICKUP: "Demo",
  PICKUP_PIN: "232326",
  DELIVERY_PINS: "232326",
  SHIPPING_INR: "30",
  MAIL_FROM: "shop@example.test",
  RESEND_API_KEY: "fixture",
  LAUNCH_APPROVED: "yes",
  ADMIN_TOTP_FILE: keyFile,
  API_ONLY: "1",
  STORE_CONTACT: "Test store",
  STORE_POLICIES: "Test terms",
});
const { codeAt, verifiedStep, encodeKey, readKey } =
  await import("../src/services/totp.mjs");
const key = randomBytes(20);
writeFileSync(keyFile, encodeKey(key), { mode: 0o600 });
const { db, client } = await import("../src/db.mjs");
const { liveChecks, assertEnvironment } = await import("../src/launch.mjs");
const { payment, sync, lookup, operations, updateOrder } =
  await import("../src/services/orders.mjs");
const { products } = await import("../src/services/catalog.mjs");
const { authenticate, history } = await import("../src/services/access.mjs");
const { scryptSync } = await import("node:crypto");
const password = randomUUID(),
  salt = randomUUID();
await db.prepare("INSERT INTO owner VALUES(1,?,?)").run(
  salt,
  scryptSync(password, salt, 64),
);
const product = {
  id: "DEMO",
  name: "Practice shirt",
  fabric: false,
  version: 1,
  active: true,
  price: 700,
  weight: 235,
  color: "Blue",
  image: "/photos/test",
};
await db.prepare("INSERT INTO inventory VALUES(?,?)").run(
  product.id,
  JSON.stringify(product),
);
await db.prepare("INSERT INTO photos VALUES(?,?)").run(
  product.image,
  Buffer.from("test stub"),
);
await db.prepare("INSERT INTO stock VALUES(?,?,?)").run(product.id, "M", 4);
const basket = () => ({
  requestId: randomUUID(),
  name: "Buyer",
  phone: "9000000000",
  email: "test@example.test",
  city: "City",
  state: "State",
  address: "Test road",
  pin: "232326",
  termsVersion: 0,
  acceptTerms: "yes",
  shipping: 30,
  items: [{ id: "DEMO", price: 700, option: "M", qty: 2 }],
});
const qty = async () => (await products())[0].stock.M;
test.after(async () => {
  await client.close();
  try {
    rmSync(temp, { recursive: true, force: true });
  } catch (error) {
    // The local libsql native driver can retain the SQLite file handle until
    // its test worker exits on Windows; the OS will then reclaim this temp dir.
    if (!["EBUSY", "EPERM"].includes(error.code)) throw error;
  }
});
test("authenticator interoperates with RFC 6238 and enrollment round trips", () => {
  assert.equal(codeAt(Buffer.from("12345678901234567890"), 1), "287082");
  assert.deepEqual(readKey(keyFile), key);
  const now = 1800000000000,
    step = now / 30000,
    code = codeAt(key, step);
  assert.equal(verifiedStep(key, code, -1, now), step);
  assert.equal(verifiedStep(key, code, step, now), null);
});
test("existing owner signs in with the second factor, upgrades storage and records minimal activity", async () => {
  const result = await authenticate(
    {},
    {
      setHeader: (name, value) => {
        assert.equal(name, "Set-Cookie");
        assert.ok(
          value.includes("HttpOnly") &&
            value.includes("Secure") &&
            value.includes("SameSite=Strict"),
        );
      },
    },
    null,
    {
      password,
      setup: false,
      code: codeAt(key, Math.floor(Date.now() / 30000)),
    },
  );
  assert.ok(result.signed && result.mfa);
  assert.equal((await history())[0].event, "Signed in");
  assert.deepEqual(Object.keys((await history())[0]), ["at", "event", "reference"]);
  assert.ok(
    (await db.prepare("SELECT salt FROM owner").get()).salt.startsWith("v3:"),
  );
});
test("read-only live preflight identifies missing launch inputs and pins the database after approval", async () => {
  assert.ok(
    (await liveChecks(db)).some((c) => !c.ok && c.label.includes("Seller details")),
  );
  await db.prepare("INSERT OR REPLACE INTO runtime VALUES('policy',?)").run(
    JSON.stringify({ seller: "Test seller" }),
  );
  await db.exec("UPDATE stock SET qty=0");
  assert.ok(
    (await liveChecks(db)).some((c) => !c.ok && c.label.includes("purchasable")),
  );
  await assert.rejects(assertEnvironment(db, "live"), /purchasable/);
  await db.exec("UPDATE stock SET qty=4");
  const missing = await liveChecks(db, {
    ...process.env,
    ADMIN_TOTP_FILE: "",
    LAUNCH_APPROVED: "no",
  });
  assert.equal(missing.filter((c) => !c.ok).length, 2);
  assert.deepEqual(
    (await liveChecks(db)).filter((c) => !c.ok),
    [],
  );
  await assertEnvironment(db, "live");
  await db.exec("UPDATE stock SET qty=0");
  await assert.doesNotReject(assertEnvironment(db, "live"));
  await db.exec("UPDATE stock SET qty=4");
  await assert.rejects(assertEnvironment(db, "demo"), /separate database/);
});
test("changed terms, unavailable PIN and courier downtime prevent payment and preserve stock", async (t) => {
  let courierOnline = true;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("auth/login")) return Response.json({ token: "test" });
    if (!url.includes("/serviceability/")) assert.fail("Unexpected provider");
    if (!courierOnline) throw Error("offline");
    return Response.json({ data: { available_courier_companies: [] } });
  });
  await assert.rejects(payment({ ...basket(), termsVersion: 1 }), /terms/);
  await assert.rejects(payment(basket()), /No courier/);
  courierOnline = false;
  await assert.rejects(payment(basket()), /availability/);
  assert.equal(await qty(), 4);
});
test("recover ambiguous payment by reference, reconcile once, queue mail and create one prepaid parcel", async (t) => {
  const input = basket();
  let link,
    charged = 0,
    mail = 0,
    parcels = 0,
    weight;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.endsWith("auth/login")) return Response.json({ token: "test" });
    if (url.includes("/serviceability/")) {
      weight = new URL(url).searchParams.get("weight");
      return Response.json({ data: { available_courier_companies: [{}] } });
    }
    if (url.endsWith("/payment_links")) {
      charged++;
      link = {
        ...JSON.parse(opts.body),
        id: "plink_recovery",
        short_url: "https://example.test/pay",
        amount_paid: 0,
        status: "created",
      };
      throw Error("Connection lost after creation");
    }
    if (url.includes("payment_links?reference_id=")) {
      assert.equal(
        new URL(url).searchParams.get("reference_id"),
        link.reference_id,
      );
      return Response.json({ payment_links: [link] });
    }
    if (url.endsWith("/plink_recovery")) return Response.json(link);
    if (url.endsWith("/emails")) {
      mail++;
      return Response.json({ id: "message" });
    }
    if (url.endsWith("orders/create/adhoc")) {
      parcels++;
      return Response.json({ order_id: 88, shipment_id: 91 });
    }
    throw Error("Unexpected service");
  });
  const r = await payment(input);
  assert.ok(r.processing);
  assert.equal(await qty(), 2);
  assert.equal(weight, "0.47");
  assert.deepEqual(await payment(input), r);
  await db.prepare(
    "UPDATE orders SET details=json_set(details,'$.date',?) WHERE id=?",
  ).run(new Date(Date.now() - 140000).toISOString(), r.id);
  await sync();
  assert.equal((await payment(input)).url, link.short_url);
  assert.equal(charged, 1);
  link.status = "paid";
  link.amount_paid = link.amount;
  await sync();
  await sync();
  assert.equal((await lookup(r.id)).status, "paid");
  assert.equal(mail, 1);
  await updateOrder({ id: r.id, status: "paid", next: "packed" });
  const parcel = {
    id: r.id,
    task: "shipment",
    box: { length: 15, breadth: 12, height: 4, weight: 0.6 },
  };
  await operations(parcel);
  await assert.rejects(operations(parcel), /shipment/);
  assert.equal(parcels, 1);
  assert.equal(await qty(), 2);
});
test("confirmed expired payment restores reserved stock once", async (t) => {
  let link;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.endsWith("auth/login")) return Response.json({ token: "test" });
    if (url.includes("/serviceability/"))
      return Response.json({ data: { available_courier_companies: [{}] } });
    if (url.endsWith("/payment_links"))
      link = {
        ...JSON.parse(opts.body),
        id: "plink_expiry",
        short_url: "https://example.test/pay",
        amount_paid: 0,
        status: "expired",
      };
    return Response.json(link);
  });
  const r = await payment(basket());
  assert.equal(await qty(), 0);
  await sync();
  await sync();
  assert.equal((await lookup(r.id)).status, "expired");
  assert.equal(await qty(), 2);
});

test("live COD verification, duplicate submit, opted-in messages, tracking, returns and referral", async (t) => {
  const { change, request, points } =
    await import("../src/services/operations.mjs");
  const { dispatch } = await import("../src/services/orders.mjs");
  Object.assign(process.env, {
    ENABLE_COD: "yes",
    ENABLE_WHATSAPP: "yes",
    WA_VERSION: "v23.0",
    WA_PHONE_ID: "1234",
    WA_TEMPLATE: "test",
    WA_TOKEN: "fixture",
    ENABLE_TRACKING: "yes",
  });
  let sent = 0,
    links = 0,
    bookings = 0,
    link;
  Object.assign(process.env, {
    ENABLE_REVERSE: "yes",
    RETURN_ADDRESS_JSON: JSON.stringify({
      ...basket(),
      length: 20,
      breadth: 15,
      height: 5,
    }),
    ENABLE_COD_REFUNDS: "yes",
    RZX_KEY_ID: "test",
    RZX_KEY_SECRET: "fixture",
    RZX_ACCOUNT: "sample",
  });
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.endsWith("return-shipment")) {
      bookings++;
      const body = JSON.parse(opts.body);
      assert.equal(body.request_pickup, true);
      assert.equal(body.order_items[0].units, 2);
      return Response.json({
        shipment_id: 503,
        awb_code: "QA-123",
        pickup_status: 1,
      });
    }
    if (url.endsWith("payout-links")) {
      links++;
      const body = JSON.parse(opts.body);
      assert.equal(body.amount, 143000);
      assert.equal(body.send_email, true);
      link = { ...body, id: "poutlk_example", status: "issued" };
      return Response.json(link);
    }
    if (url.endsWith("poutlk_example"))
      return Response.json({ ...link, status: "processed" });
    if (url.includes("graph.facebook.com")) {
      sent++;
      assert.equal(JSON.parse(opts.body).type, "template");
      return Response.json({ messages: [{ id: "test" }] });
    }
    if (url.includes("track/shipment/91"))
      return Response.json({
        tracking_data: {
          shipment_track: [
            { shipment_id: 91, awb_code: "X123", current_status: "In Transit" },
          ],
        },
      });
    if (url.endsWith("auth/login")) return Response.json({ token: "fake" });
    assert.match(url, /cod=1/);
    return Response.json({ data: { available_courier_companies: [{}] } });
  });
  await change({
    action: "policy",
    seller: "Test owner",
    tax: 0,
    gstin: "",
    limit: 2000,
    days: 7,
    pins: [],
    threshold: 3,
  });
  const input = {
    ...basket(),
    result: "cod",
    member: "buyer",
    whatsappOptIn: "yes",
  };
  await assert.rejects(payment(input), /eligibility/);
  await db.prepare("INSERT INTO verified_emails VALUES(?,?,?)").run(
    "buyer",
    input.email,
    "today",
  );
  await db.exec("INSERT INTO referrals VALUES('buyer','friend')");
  const { id } = await payment(input);
  assert.equal((await payment(input)).id, id);
  assert.equal((await lookup(id)).status, "cod-review");
  await assert.rejects(updateOrder({ id, status: "cod-review", next: "packed" }));
  await dispatch();
  await dispatch();
  assert.equal(sent, 1);
  assert.ok(
    await db
      .prepare(
        "SELECT 1 FROM orders WHERE status='shipped' AND json_extract(details,'$.tracking') LIKE 'X123%'",
      )
      .get(),
  );
  for (const [status, next] of [
    ["cod-review", "cod-due"],
    ["cod-due", "packed"],
    ["packed", "shipped"],
    ["shipped", "delivered"],
  ])
    await updateOrder({ id, status, next, tracking: "T123" });
  assert.equal(await points("buyer"), 14);
  assert.equal(await points("friend"), 25);
  await request("buyer", { id, kind: "return", reason: "Size" });
  const cid = (await db.prepare("SELECT id FROM cases WHERE oid=?").get(id)).id;
  const { manage } = await import("../src/services/management.mjs");
  const { automate } = await import("../src/services/automation.mjs");
  await manage({ action: "case", id: cid, next: "approved" });
  assert.equal(bookings, 1);
  assert.equal(
    (await db.prepare("SELECT state FROM service_jobs WHERE cid=?").get(cid)).state,
    "scheduled",
  );
  const cmd = { action: "codRefund", id: cid, inspected: true };
  await assert.rejects(manage({ ...cmd, inspected: false }));
  await manage(cmd);
  await assert.rejects(manage(cmd));
  assert.equal(links, 1);
  assert.equal(await qty(), 0);
  assert.equal((await lookup(id)).status, "delivered");
  await db.exec("UPDATE service_jobs SET updated=0");
  await automate();
  await automate();
  assert.equal(links, 1);
  assert.equal(bookings, 1);
  assert.equal(await qty(), 2);
  assert.equal(await points("friend"), 0);
  assert.equal((await lookup(id)).status, "refunded");
  await assert.rejects(change({ action: "case", id: cid, next: "completed" }));
});
test("private cart recovery and Merchant XML variants", async () => {
  const { merchantFeed } = await import("../src/services/discovery.mjs");
  const { memberData } = await import("../src/services/members.mjs");
  const user = { id: "buyer", role: "customer", username: "customer" };
  const items = [{ id: "DEMO", option: "M", qty: 1 }];
  await memberData(user, { action: "cart", accountId: "buyer", items });
  await db.exec("UPDATE carts SET touched=unixepoch()-1801");
  assert.deepEqual((await memberData(user, { action: "session" })).savedCart, items);
  assert.deepEqual(
    (await memberData({ ...user, id: "other" }, { action: "session" })).savedCart,
    [],
  );
  const p = {
    ...product,
    fabric: true,
    options: ["1.5", "3"],
    stock: { roll: 2 },
    name: "A & B",
  };
  const xml = merchantFeed([p, { ...p, sample: true, id: "SKIP" }], "Shop");
  for (const text of [
    "1050.00 INR",
    "A &amp; B",
    "in_stock",
    "out_of_stock",
    "&amp;variant=1.5",
  ])
    assert.ok(xml.includes(text));
  assert.ok(!xml.includes("SKIP"));
});

test("prepaid return requires settled refund, exchange requires available replacement and dispatch note", async () => {
  const { change, request } = await import("../src/services/operations.mjs");
  const make = async (kind) => {
    const id = randomUUID();
    await db.prepare("INSERT INTO orders VALUES(?,?,'delivered')").run(
      id,
      JSON.stringify({
        member: "case-user",
        mode: "live",
        total: 700,
        shipping: 0,
        lines: [{ id: "DEMO", option: "M", variant: "M", qty: 1, units: 1 }],
      }),
    );
    await request("case-user", { id, kind, reason: "Size", size: "L", line: 0 });
    const c = await db.prepare("SELECT id FROM cases WHERE oid=?").get(id);
    await change({ action: "case", id: c.id, next: "approved" });
    return [
      id,
      async (note) => change({ action: "case", id: c.id, next: "completed", note }),
    ];
  };
  const old = await qty();
  const [id, complete] = await make("return");
  await assert.rejects(complete("received"));
  assert.equal(await qty(), old);
  await db.prepare("UPDATE orders SET status='refunded' WHERE id=?").run(id);
  await complete("received");
  assert.equal(await qty(), old + 1);
  await db.exec("INSERT INTO stock VALUES('DEMO','L',1)");
  const [second, replace] = await make("exchange");
  await assert.rejects(replace(""));
  assert.equal((await products())[0].stock.L, 1);
  await replace("Courier QA123");
  assert.equal((await products())[0].stock.L, 0);
  assert.equal(JSON.parse((await lookup(second)).details).tracking, "Courier QA123");
});

test("uncertain refund creation never resends and only matching receipts reconcile", async (t) => {
  const { refundRequest, automate } =
    await import("../src/services/automation.mjs");
  const { request, change } = await import("../src/services/operations.mjs");
  const oid = randomUUID();
  await db.prepare("INSERT INTO orders VALUES(?,?,'delivered')").run(
    oid,
    JSON.stringify({
      mode: "live",
      member: "buyer",
      cod: true,
      total: 700,
      email: "test@example.test",
      phone: "9000000000",
      lines: [{ id: "DEMO", variant: "M", units: 1 }],
    }),
  );
  await request("buyer", { id: oid, kind: "return", reason: "Fixture" });
  const id = (await db.prepare("SELECT id FROM cases WHERE oid=?").get(oid)).id;
  process.env.ENABLE_REVERSE = "no";
  await change({ action: "case", id, next: "approved" });
  let posts = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (opts.method === "POST") {
      posts++;
      throw Error("lost reply");
    }
    return Response.json({
      id: "poutlk_check",
      amount: 70000,
      currency: "INR",
      contact: { email: "test@example.test" },
      receipt: "different",
      status: "processed",
    });
  });
  const cmd = { id, inspected: true };
  const stock = await qty();
  await refundRequest(cmd);
  await automate();
  await assert.rejects(refundRequest(cmd));
  await refundRequest({ ...cmd, reference: "poutlk_check" });
  assert.equal(posts, 1);
  assert.equal(await qty(), stock);
  assert.equal(
    (await db
      .prepare("SELECT state FROM service_jobs WHERE cid=? AND kind='refund'")
      .get(id)).state,
    "review",
  );
  assert.equal((await lookup(oid)).status, "delivered");
});
test("cart mail adapter receives only opted-in verified address once", async (t) => {
  const { reminders } = await import("../src/services/automation.mjs");
  process.env.ENABLE_CART_EMAIL = "yes";
  await db.exec(
    "INSERT INTO verified_emails VALUES('cartuser','cart@example.test','today');INSERT INTO cart_consent(member,email,lang,since) VALUES('cartuser','cart@example.test','en',unixepoch()-4000)",
  );
  await db.prepare("INSERT INTO carts VALUES('cartuser',?,unixepoch()-2000)").run(
    JSON.stringify([{ id: "DEMO", option: "M", qty: 1 }]),
  );
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opt) => {
    calls.push([url, JSON.parse(opt.body).to]);
    return Response.json({ id: "accepted" });
  });
  await reminders();
  await reminders();
  assert.deepEqual(calls, [
    ["https://api.resend.com/emails", ["cart@example.test"]],
  ]);
});

test("Google Gmail callback and verified email access keep a single customer identity", async (t) => {
  const { google } = await import("../src/services/google.mjs");
  const { customer, signCustomer, memberData } =
    await import("../src/services/members.mjs");
  Object.assign(process.env, {
    GOOGLE_CLIENT_ID: "fixture",
    GOOGLE_CLIENT_SECRET: "fixture",
  });
  const headers = {},
    res = {
      setHeader: (k, v) => {
        headers[k] = v;
      },
      end() {},
    };
  const email = "account@gmail.com";
  const existing = await signCustomer({ headers: {} }, res, email);
  await db.prepare("INSERT INTO orders VALUES(?,?,'paid')").run(
    randomUUID(),
    JSON.stringify({
      member: existing.id,
      mode: "live",
      lines: [],
      total: 600,
    }),
  );
  let verified = true;
  t.mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      url.includes("oauth2.googleapis.com")
        ? { access_token: "fixture" }
        : { email, email_verified: verified, sub: "fixture" },
    ),
  );
  async function authenticate() {
    await google({ url: "/api/google/start", headers: {} }, res);
    const state = new URL(headers.Location).searchParams.get("state"),
      cookie = headers["Set-Cookie"].split(";")[0];
    await google(
      {
        url: "/api/google/callback?code=fixture&state=" + state,
        headers: { cookie },
      },
      res,
    );
  }
  await authenticate();
  assert.equal(headers.Location, "/shop/?auth=success");
  assert.equal(
    await customer({ headers: { cookie: headers["Set-Cookie"].split(";")[0] } }),
    existing.id,
  );
  assert.equal((await memberData(existing, { action: "session" })).orders.length, 1);
  verified = false;
  await authenticate();
  assert.equal(headers.Location, "/shop/?auth=failed");
});
test("courier estimate uses the fastest valid service and rejects missing routes", async (t) => {
  const { courierEstimate } = await import("../src/integrations/providers.mjs");
  let rates = [
    { estimated_delivery_days: "5" },
    { estimated_delivery_days: 3 },
    { estimated_delivery_days: null },
  ];
  t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("auth/login")
      ? Response.json({ token: "fake" })
      : Response.json({ data: { available_courier_companies: rates } }),
  );
  const payload = { billing_pincode: "232326", weight: 0.4 };
  assert.deepEqual(await courierEstimate(payload), {
    available: true,
    days: 3,
  });
  rates = [];
  assert.deepEqual(await courierEstimate(payload), {
    available: false,
    days: null,
  });
});
