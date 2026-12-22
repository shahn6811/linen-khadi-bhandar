// End-to-end smoke test. Only in-memory data and an in-browser colour swatch are used.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
async function test() {
  const port = 20000 + Math.floor(Math.random() * 10000);
  const server = spawn(process.execPath, [join(__dirname, "../server.mjs")], {
    env: {
      ...process.env,
      PORT: String(port),
      SHOP_DB: ":memory:",
      SHOP_MODE: "demo",
      API_ONLY: "",
      ADMIN_TOTP_FILE: "",
      NODE_ENV: "test",
      PUBLIC_ORIGIN: "",
      FRONTEND_DIST: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  let browser;
  try {
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Cannot start preview");
      }),
    ]);
    browser = await chromium.launch(
      process.platform === "win32" ? { channel: "msedge" } : {},
    );
    const { featured } = await import("../frontend/src/shared/featured.js");
    const list = Array.from({ length: 11 }, (_, i) => ({
      id: String(i),
      options: ["XS", "XL"],
      stock: { XS: 0, XL: i },
      rank: 11 - i,
      image: "photo",
      active: i !== 1,
    }));
    list[4].image = "";
    list[5] = {
      ...list[5],
      fabric: true,
      stock: { roll: 1.5 },
      options: ["2", "3"],
    };
    list[6] = {
      ...list[6],
      fabric: true,
      stock: { roll: 1.5 },
      options: ["1.5", "2"],
    };
    assert.deepEqual(
      featured(list, ["0", "1", "4", "5", "6", "3"]).map((p) => p.id),
      ["6", "3", "10", "9", "8", "7"],
    );
    assert.deepEqual(featured(list.slice(0, 2)), []);
    const base = "http://127.0.0.1:" + port;
    const admin = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const shop = await browser.newPage({
      viewport: { width: 320, height: 800 },
      reducedMotion: "reduce",
    });
    const errors = [];
    for (const page of [shop, admin]) {
      page.setDefaultTimeout(6500);
      page.on("pageerror", (error) => {
        console.error(error);
        errors.push(error.message);
      });
    }
    const click = (p, name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const fill = (label, value) =>
      admin.getByLabel(label, { exact: true }).first().fill(value);
    const state = async () =>
      (await shop.request.get(base + "/api/storefront")).json();
    const published = async () =>
      admin.getByRole("dialog").waitFor({ state: "hidden" });
    const sync = async () => {
      await Promise.all([
        shop.waitForResponse((r) => r.url().endsWith("/api/storefront")),
        shop.evaluate(() => window.dispatchEvent(new Event("focus"))),
      ]);
    };
    await shop.goto(base);
    await shop.getByText(/collection is being updated/).waitFor();
    assert.equal((await state()).products.length, 0);
    const bytes = await shop.evaluate(() => {
      const el = document.createElement("canvas");
      el.width = 400;
      el.height = 220;
      const c = el.getContext("2d");
      c.fillStyle = "#52624b";
      c.fillRect(0, 0, 400, 220);
      return el.toDataURL("image/jpeg").split(",")[1];
    });
    const image = {
      name: "swatch.jpeg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(bytes, "base64"),
    };
    await admin.goto(base + "/admin");
    const password = randomUUID();
    await fill("Password", password);
    await fill("Confirm password", password);
    await click(admin, "Create password");
    await click(admin, "Store settings");
    await fill("Shop name", "Test Textile House");
    assert.equal(await admin.getByLabel("Allow coupons").isChecked(), false);
    await admin.getByLabel("Allow coupons").check();
    await admin.getByLabel("Compare products").check();
    await fill("Announcement", "New pieces available");
    await fill("Customer care contact", "owner@example.test");
    await admin.locator(".panel summary").first().click();
    await fill("Headline", "The Summer Edit");
    await fill("Italic phrase in headline", "Summer");
    await admin.getByLabel("Banner 1 photo").setInputFiles(image);
    await admin.locator(".landscape").waitFor();
    await fill("Shipping per order (₹)", "45");
    await fill("Delivery PIN codes", "232326");
    await fill("Delivery, returns & privacy policies", "Demo delivery only");
    assert.ok(
      await admin
        .locator(".panel")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await click(admin, "Save store settings");
    await published();
    await sync();
    await shop.locator("h1").filter({ hasText: "The Summer Edit" }).waitFor();
    assert.match(await shop.title(), /Test Textile House/);
    const model = await state();
    const banner = model.settings.banners[0].image;
    assert.match(banner, /^\/photos\//);
    assert.equal(
      (await shop.request.get(base + banner)).headers()["content-type"],
      "image/jpeg",
    );
    assert.equal(model.settings.shipping, 45);
    console.log("PASS empty shop, mobile publishing and dynamic banners");
    await click(admin, "Add product");
    await admin.locator("input[type=file]").first().setInputFiles(image);
    await admin.getByLabel("Add detail photo").setInputFiles(image);
    await fill("Product name", "Summer shirt");
    await fill("SKU", "QA-NEW");
    await admin.locator(".fields select").selectOption("garment");
    await fill("Product type", "Shirt");
    await fill("Price (₹ / piece)", "975");
    await fill("Sizes shown in the shop", "XS, XXL");
    await fill("XXL", "4");
    await admin.getByText("हिन्दी · Hindi product details").click();
    await fill("उत्पाद का नाम", "सफेद शर्ट");
    await click(admin, "Create product");
    await published();
    await click(admin, "Home slider");
    await click(admin, "Pin QA-NEW");
    await click(admin, "Save slider");
    await published();
    assert.deepEqual((await state()).settings.featured, ["QA-NEW"]);
    await sync();
    await shop.locator(".feature").waitFor();
    assert.equal(await shop.locator(".feature-controls").count(), 0);
    if (process.argv.includes("--commerce"))
      return await require("./commerce.cjs")({
        base,
        browser,
        admin,
        shop,
        click,
        fill,
        published,
        sync,
        state,
        errors,
        image,
      });
    const mobile = await browser.newPage({
      locale: "hi-IN",
      isMobile: true,
      hasTouch: true,
      viewport: { width: 360, height: 800 },
    });
    mobile.setDefaultTimeout(6000);
    await mobile.goto(base + "/shop/");
    await mobile.evaluate(() => {
      localStorage.bag = "{}";
      localStorage.likes = "null";
    });
    await mobile.reload();
    await mobile.getByText("उत्पाद देखें").waitFor();
    await click(mobile, "खोज");
    for (const text of ["shirt summer", "सफेद शर्ट", "safed shirt"]) {
      await mobile.locator("input[type=search]").fill(text);
      await mobile
        .locator(".drawer")
        .getByText(/सफेद शर्ट/)
        .first()
        .waitFor();
    }
    await click(mobile, "बंद करें");
    await click(mobile, "English");
    await mobile.getByText("View product").waitFor();
    await mobile.goto(base + "/admin/");
    await mobile.getByText("Sign in", { exact: true }).waitFor();
    const scopes = [];
    for (const file of ["shop", "manager"]) {
      const manifest = await (
        await mobile.request.get(base + "/" + file + ".webmanifest")
      ).json();
      assert.equal(manifest.scope, manifest.start_url);
      scopes.push(manifest.scope);
      for (const icon of manifest.icons)
        assert.equal((await mobile.request.get(base + icon.src)).status(), 200);
    }
    assert.deepEqual(scopes, ["/shop/", "/admin/"]);
    await mobile.close();
    console.log(
      "PASS recovery, bilingual product publishing, Hindi and Hinglish search, language preference and app icons",
    );
    await click(shop, "View product");
    console.log("PASS mobile slider pinning, single product and store refresh");
    await click(shop, "XXL");
    await shop.locator(".purchase .primary").click();
    await shop.getByText(/Total · ₹1,020/).waitFor();
    await click(shop, "Checkout →");
    for (const [k, v] of Object.entries({
      name: "Test buyer",
      phone: "9000000000",
      address: "Test street",
      pin: "232326",
    }))
      await shop.fill("[name=" + k + "]", v);
    await shop.locator("form .primary").click();
    await shop.locator("form .primary").click();
    await shop.waitForSelector('[aria-label="Order confirmed"]');
    assert.equal((await state()).products[0].stock.XXL, 3);
    await click(admin, "Refresh");
    await click(admin, "Orders");
    await admin.getByText("Test buyer").click();
    await click(admin, "Mark packed");
    await published();
    await admin.getByText("Test buyer").click();
    await fill("Courier and tracking number", "DEMO 123");
    await click(admin, "Mark shipped");
    await published();
    await click(shop, "Back to shop");
    await shop.locator(".strip button").click();
    await shop.getByText("DEMO 123").waitFor();
    await shop.getByText("Print order summary").waitFor();
    await shop.getByText("Delivery · ₹45").waitFor();
    await click(shop, "Close");
    await click(admin, "Store settings");
    await admin.getByLabel("Pause checkout").check();
    await admin.locator(".panel summary").first().click();
    await click(admin, "Remove");
    await click(admin, "Save store settings");
    await published();
    await sync();
    await shop.getByText(/Checkout is paused/).waitFor();
    assert.equal((await shop.request.get(base + banner)).status(), 404);
    assert.ok(
      await shop.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await shop.goto(base + "/?info=contact");
    await shop.locator(".drawer").getByText("owner@example.test").waitFor();
    await shop.goto(base + "/?info=policies");
    await shop.locator(".drawer").getByText("Demo delivery only").waitFor();
    console.log("PASS customer policy and contact links, itemised summary");
    await click(admin, "Store settings");
    await click(admin, "Account security");
    await admin.getByText("Recent activity").waitFor();
    await admin.getByText("Change password", { exact: true }).click();
    const changedPassword = randomUUID();
    await fill("Current password", password);
    await fill("New password", changedPassword);
    await fill("Confirm new password", changedPassword);
    await click(admin, "Update password");
    await published();
    await admin
      .getByText("Password updated. Other devices signed out.")
      .waitFor();
    await click(admin, "Sign out");
    await fill("Password", changedPassword);
    await click(admin, "Sign in");
    await admin.locator(".store-link").waitFor();
    console.log("PASS owner activity, password change and sign-in on mobile");
    // Reuse the disposable product and photo to exercise a full rotation.
    const snapshot = await state();
    const group = Array.from({ length: 7 }, (_, i) => ({
      ...snapshot.products[0],
      name: "Piece " + i,
      id: "LOOK" + i,
      rank: i,
    }));
    await shop.route(base + "/api/storefront", (route) =>
      route.fulfill({
        json: {
          settings: { ...snapshot.settings, featured: ["LOOK3"] },
          products: group,
        },
      }),
    );
    await shop.clock.install();
    await shop.emulateMedia({ reducedMotion: "no-preference" });
    await shop.goto(base);
    const currentPiece = () =>
      shop.locator(".portrait .show").getAttribute("alt");
    await shop.locator(".countdown").waitFor({ state: "attached" });
    assert.equal(await shop.locator(".editionSteps button").count(), 6);
    assert.equal(await currentPiece(), "Piece 3");
    await shop.clock.fastForward(5500);
    assert.equal(await currentPiece(), "Piece 0");
    await click(shop, "Pause slideshow");
    await shop.clock.fastForward(6000);
    assert.equal(await currentPiece(), "Piece 0");
    await click(shop, "Show Piece 5");
    await click(shop, "Next featured product");
    assert.equal(await currentPiece(), "Piece 3");
    await click(shop, "Previous featured product");
    assert.equal(await currentPiece(), "Piece 5");
    console.log(
      "PASS six featured products, auto-advance, pause and wraparound",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS sizes, media, delivery fee, checkout, stock deduction, packing, tracking, pause and banner removal",
    );
  } finally {
    await browser?.close();
    server.kill();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
