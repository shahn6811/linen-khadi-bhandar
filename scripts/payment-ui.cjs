// A temporary test shop and local provider double. The simulated checkout URL is intercepted in Edge.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { mkdtempSync, rmSync } = require("node:fs");
const { once } = require("node:events");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { spawn } = require("node:child_process");
const { randomUUID, createHmac } = require("node:crypto");
async function run() {
  const temp = mkdtempSync(join(tmpdir(), "lkb-checkout-"));
  const root = join(__dirname, "..");
  const port = 30000 + Math.floor(Math.random() * 8000);
  const url = "http://127.0.0.1:" + port;
  let server, browser;
  async function start(mode) {
    const args =
      mode === "test"
        ? ["--import", "./backend/test/mock-provider.mjs", "server.mjs"]
        : ["server.mjs"];
    server = spawn(process.execPath, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "inherit"],
      env: {
        ...process.env,
        SHOP_MODE: mode,
        PORT: String(port),
        SHOP_DB: join(temp, "shop.sqlite"),
        NODE_ENV: "test",
        PUBLIC_ORIGIN: "",
        ADMIN_TOTP_FILE: "",
        FRONTEND_DIST: "",
        API_ONLY: "",
        DELIVERY_PINS: "232326",
        SHIPPING_INR: "50",
        RAZORPAY_KEY_ID: "rzp_test_fixture",
        RAZORPAY_KEY_SECRET: "fixture",
        RAZORPAY_WEBHOOK_SECRET: "fixture",
        TEST_EMAIL: "test@example.test",
        RESEND_API_KEY: "fixture",
        MAIL_FROM: "test@example.test",
        STORE_POLICIES: "Store terms for test checkout",
      },
    });
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Could not start checkout test");
      }),
    ]);
  }
  async function stop() {
    if (server && server.exitCode === null && server.signalCode === null) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
  }
  try {
    await start("demo");
    browser = await chromium.launch(
      process.platform === "win32" ? { channel: "msedge" } : {},
    );
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    const photo = await p.evaluate(() => {
      const c = document.createElement("canvas");
      return c.toDataURL("image/jpeg").split(",")[1];
    });
    const post = async (path, data) => {
      const response = await p.request.post(url + path, {
        headers: { origin: url },
        data,
      });
      assert.ok(response.ok());
      return response.json();
    };
    await post("/api/admin/login", { password: randomUUID(), setup: true });
    await post("/api/admin/product", {
      id: "QA-TEST",
      name: "Test fabric",
      photo,
      price: 680,
      weight: 300,
      color: "Ivory",
      active: true,
      fabric: true,
      stock: { roll: 15 },
    });
    await stop();
    await start("test");
    await p.route("https://example.test/checkout", (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "Test checkout",
      }),
    );
    await p.goto(url + "/?product=QA-TEST");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await click("1.5 m");
    await p.locator(".purchase .primary").click();
    await click("Checkout →");
    for (const [name, value] of Object.entries({
      name: "Test buyer",
      phone: "9000000000",
      address: "Test road",
      pin: "232326",
      email: "buyer@example.test",
      city: "City",
      state: "State",
    }))
      await p.fill("[name=" + name + "]", value);
    await p.locator("form .primary").click();await p.locator("[name=acceptTerms]").check();
    await p.locator("form .primary").click();
    await p.waitForURL("https://example.test/checkout");
    const signed = createHmac("sha256", "fixture").update("{}").digest("hex");
    const callback = await p.request.post(url + "/webhooks/razorpay", {
      data: {},
      headers: { "x-razorpay-signature": signed },
    });
    assert.ok(callback.ok());
    await p.goto(url);
    await p.locator(".strip button").click();
    await p.getByText(/Payment received/).waitFor();
    await p.getByText(/₹1,070/).waitFor();
    assert.equal(
      (await (await p.request.get(url + "/api/products")).json())[0].stock.roll,
      13.5,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS simulated gateway checkout, terms, payment return, signed notification, total and remaining roll",
    );
  } finally {
    await browser?.close();
    await stop();
    rmSync(temp, { recursive: true, force: true });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
