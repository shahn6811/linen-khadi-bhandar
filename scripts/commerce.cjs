const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
module.exports = async ({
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
}) => {
  const a = (name) => click(admin, name),
    c = (name) => click(shop, name);
  const input = (p, name, v) =>
    p
      .locator('[name="' + name + '"]')
      .first()
      .fill(v);
  const pw = randomUUID();
  const open = async (name) => {
    await a(name);
    await admin.getByRole("dialog", { name, exact: true }).waitFor();
  };
  const register = async () => {
    await c("My account");
    await c("Create account");
    await input(shop, "username", "buyer1");
    await input(shop, "password", pw);
    await shop.locator(".drawer form .primary").click();
    await c("Saved addresses");
    await c("Add address");
    for (const [name, value] of Object.entries({
      name: "Store test",
      phone: "9000000000",
      address: "Test Road",
      city: "Test City",
      state: "Test State",
      pin: "232326",
    }))
      await input(shop, name, value);
    await c("Save address");
    await shop.getByLabel("Remove address").waitFor();
    await c("Sign out");
    await c("Use password");
    await input(shop, "username", "buyer1");
    await input(shop, "password", pw);
    await c("Sign in");
    await c("Saved addresses");
    await shop.getByLabel("Remove address").waitFor();
    await c("Close");
    console.log(
      "PASS customer registration, sign-out, sign-in and saved address",
    );
  };
  const staff = await browser.newPage({
    viewport: { width: 375, height: 790 },
    hasTouch: true,
    isMobile: true,
  });
  staff.setDefaultTimeout(5500);
  staff.on("pageerror", (e) => errors.push(e.message));
  const team = async (role) => {
    await open("Staff");
    await fill("Staff username", role + "1");
    await fill("Password", pw);
    await admin.locator("select[name=role]").selectOption(role);
    await a("Create staff account");
    await published();
    await staff.goto(base + "/admin/");
    await click(staff, "Staff sign in");
    await input(staff, "username", role + "1");
    await input(staff, "password", pw);
    await click(staff, "Staff sign in");
    await staff.locator(".team .entry").first().waitFor();
  };
  try {
    // Synthetic media and notification sinks keep this test on the device.
    for (const p of [shop, admin])
      await p.evaluate(() => {
        Object.defineProperty(Notification, "permission", {
          configurable: true,
          get: () => "granted",
        });
        window.notices = [];
        ServiceWorkerRegistration.prototype.showNotification = async function (
          title,
          options,
        ) {
          window.notices.push({ title, ...options });
        };
      });
    await register();
    await c("View product");
    const favorite = shop.locator(".drawer .heart").first();
    await favorite.click();
    await shop.locator(".drawer .heart[aria-pressed=true]").waitFor();
    await shop.getByLabel("Delivery PIN", { exact: true }).fill("434344");
    await shop
      .getByText("Delivery unavailable for this PIN code", { exact: true })
      .waitFor();
    await shop.getByLabel("Delivery PIN", { exact: true }).fill("232326");
    await shop.getByText("Delivery available", { exact: true }).waitFor();
    await c("Close");
    await c("My account");
    await c("Sign out");
    await c("Create account");
    await input(shop, "username", "buyer2");
    await input(shop, "password", pw);
    await shop.locator(".drawer form .primary").first().click();
    await shop.getByText("buyer2", { exact: true }).last().waitFor();
    await c("Close");
    await c("View product");
    await shop.locator(".drawer .heart[aria-pressed=false]").waitFor();
    await c("Close");
    await c("My account");
    await c("Sign out");
    await c("Use password");
    await input(shop, "username", "buyer1");
    await input(shop, "password", pw);
    await c("Sign in");
    await c("Saved addresses");
    await shop.getByLabel("Remove address").waitFor();
    await c("Close");
    await c("View product");
    await shop.locator(".drawer .heart[aria-pressed=true]").waitFor();
    await c("Close");
    console.log(
      "PASS same-browser wishlist isolation, re-login, served and unserved PIN",
    );
    await open("Notifications");
    await admin.getByText("Order notifications", { exact: true }).waitFor();
    await a("Close");

    await admin.locator("button.record").first().click();
    await a("Duplicate product");
    assert.equal(
      await admin.getByLabel("SKU", { exact: true }).inputValue(),
      "",
    );
    await fill("SKU", "QA-COPY");
    await admin.locator(".panel input[type=file]").first().setInputFiles(image);
    await a("Create product");
    await published();
    assert.equal((await state()).products.length, 1);
    console.log("PASS separate hidden duplicate, fresh SKU and cover");
    await c("View product");
    await c("Notify me · XS");
    await shop.getByText("Stop alert · XS", { exact: true }).waitFor();
    await c("Close");
    await open("Bulk inventory");
    const { QRCodeWriter, BarcodeFormat } = require("@zxing/library");
    const bits = new QRCodeWriter().encode(
      "QA-NEW",
      BarcodeFormat.QR_CODE,
      180,
      180,
      new Map(),
    );
    const bytes = await admin.evaluate(
      (pixels) => {
        const el = document.createElement("canvas");
        el.width = el.height = 180;
        const ctx = el.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, 180, 180);
        ctx.fillStyle = "#000";
        pixels.forEach((i) => ctx.fillRect(i % 180, Math.floor(i / 180), 1, 1));
        return el.toDataURL().split(",")[1];
      },
      Array.from({ length: 32400 }, (_, i) => i).filter((i) =>
        bits.get(i % 180, Math.floor(i / 180)),
      ),
    );
    await admin.getByLabel("Scan photo").setInputFiles({
      name: "sku.png",
      mimeType: "image/png",
      buffer: Buffer.from(bytes, "base64"),
    });
    await admin.getByLabel("Select QA-NEW").waitFor();
    await admin.getByLabel("Select QA-NEW").uncheck();
    await admin.evaluate(async (data) => {
      const frame = document.createElement("canvas");
      frame.width = frame.height = 360;
      const ctx = frame.getContext("2d"),
        img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      ctx.imageSmoothingEnabled = false;
      const stream = frame.captureStream(12);
      const draw = setInterval(() => {
        ctx.drawImage(img, 0, 0, 360, 360);
        if (!stream.active) clearInterval(draw);
      }, 80);
      navigator.mediaDevices.getUserMedia = async () => stream;
    }, bytes);
    await a("Scan barcode");
    await fill("Cost per unit", "300");
    await fill("Price", "1000");
    await a("Save selected · 1");
    await published();
    assert.equal((await state()).products[0].price, 1000);
    console.log("PASS image barcode scan, unit cost and price");
    await team("stock");
    await staff.getByLabel("Select QA-NEW").check();
    await staff.getByLabel("XS", { exact: true }).fill("3");
    await click(staff, "Save selected · 1");
    await staff.getByLabel("Cost per unit").waitFor({ state: "hidden" });
    await staff.waitForFunction(
      () => !document.querySelector(".team input[type=checkbox]")?.checked,
    );
    await click(staff, "Sign out");
    await sync();
    await shop
      .getByText(/Back in stock/)
      .first()
      .waitFor();
    await shop.waitForFunction(() =>
      window.notices.some((n) => n.title === "Back in stock"),
    );
    console.log("PASS staff quantity update and buyer restock alert");
    await open("Coupons");
    await input(admin, "code", "WEAVE10");
    await input(admin, "percent", "10");
    await input(admin, "expires", "2099-12-31");
    await a("Save coupon");
    await published();
    await c("View product");
    await c("Compare");
    await c("Remove from comparison");
    await c("XS");
    await shop.locator(".purchase .primary").click();
    await shop.getByLabel("Coupon code").fill("INVALID");
    await c("Apply");
    await shop.getByText("Coupon invalid or expired.").waitFor();
    await shop.getByLabel("Coupon code").fill("weave10");
    await c("Apply");
    await shop.getByText(/Total · ₹945/).waitFor();
    await c("Checkout →");
    await shop.locator(".drawer select").first().selectOption({ index: 1 });
    assert.equal(await shop.locator("[name=phone]").inputValue(), "9000000000");
    await shop.locator(".drawer form .primary").click();
    await shop.locator(".drawer form .primary").click();
    await shop.getByText(/Test order · ₹945/).waitFor();
    await c("Back to shop");
    console.log(
      "PASS customer checkout, ₹100 discount, ₹45 shipping and address fill",
    );
    await a("Refresh");
    await admin.waitForFunction(() =>
      window.notices.some((n) => n.title === "New order"),
    );
    console.log("PASS new order alert while dashboard open");
    await team("dispatch");
    await click(staff, "Mark packed");
    await staff.getByLabel("Courier and tracking number").fill("Practice 123");
    await click(staff, "Mark shipped");
    await click(staff, "Mark delivered");
    await staff.getByText("No open orders").waitFor();
    await c("My account");
    await shop.getByText(/Reward points · 9/).waitFor();
    await c("Write review");
    await input(shop, "body", "Comfortable cotton");
    await shop.getByLabel("Review photo (optional)").setInputFiles(image);
    await c("Submit review");
    await shop.getByText(/Edit review/).waitFor();
    await c("Close");
    assert.equal((await state()).products[0].reviews.length, 0);
    await a("Refresh");
    await open("Reviews");
    await a("Approve");
    await published();
    await sync();
    await c("View product");
    await shop.getByText("Comfortable cotton").waitFor();
    await shop.getByAltText("Review photo", { exact: true }).waitFor();
    assert.ok((await state()).products[0].reviews[0].photo);
    await c("Close");
    console.log("PASS dispatch, history, delivered review and moderation");
    await open("Reports");
    await input(admin, "label", "Courier");
    await input(admin, "amount", "45");
    await a("Save expense");
    await published();
    await open("Reports");
    await admin.locator(".panel").getByText("₹600", { exact: true }).waitFor();
    await admin.getByText("Estimated net margin", { exact: false }).waitFor();
    await admin.getByText("Monthly sales and profit").waitFor();
    await a("Close");
    await open("Staff");
    admin.once("dialog", (d) => d.accept());
    await admin
      .locator(".entry")
      .filter({ hasText: "dispatch1" })
      .getByRole("button")
      .click();
    await published();
    await click(staff, "Refresh");
    await staff.locator(".team form").waitFor();
    console.log("PASS expenses, ₹600 estimated profit and staff revocation");

    for (const width of [320, 390, 768, 1440]) {
      await admin.setViewportSize({ width, height: 844 });
      await admin.evaluate(() => window.scrollTo(0, 0));
      if (process.env.LKB_UI_PREVIEW && [390, 1440].includes(width))
        await admin.screenshot({
          path: process.env.LKB_UI_PREVIEW.replace(".png", width + ".png"),
        });
      if (width === 1440)
        assert.ok((await admin.locator(".daySales").boundingBox()).y < 300);
      if (width < 740) {
        await admin.locator(".daySales button").click();
        await admin.waitForFunction(
          () =>
            document.querySelector(".records").getBoundingClientRect().top <
            innerHeight / 2,
        );
        assert.equal(
          await admin.locator(".tools select").inputValue(),
          "Today",
        );
        await admin.locator(".resetList").click();
        for (const tab of ["Stock", "Products", "Orders"]) {
          await admin.locator("nav").getByText(tab, { exact: true }).click();
          await admin.waitForFunction(
            (t) => document.querySelector(".mobile-title h2").textContent === t,
            tab,
          );
        }
        await admin.locator(".overviewLink").click();
        await admin.waitForFunction(() => scrollY === 0);
      }
      assert.ok(
        await admin.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await admin.setViewportSize({ width: 390, height: 844 });
    if (process.env.LKB_UI_PREVIEW)
      await admin.screenshot({ path: process.env.LKB_UI_PREVIEW });
    await open("System health");
    await admin
      .locator(".launchReview")
      .getByText("Launch readiness")
      .waitFor();
    await admin.getByText(/Server errors · 0/).waitFor();
    await a("Close");
    await open("Store rules");
    await input(admin, "limit", "2000");
    await input(admin, "days", "4");
    await a("Save rules");
    await published();
    await sync();
    assert.equal((await state()).settings.fulfilment.limit, 2000);
    await open("Customers");
    await admin.locator(".desk summary").first().click();
    await input(admin, "note", "Test note");
    await a("Save note");
    await published();
    await c("My account");
    await shop.evaluate(
      () =>
        (window.print = () => {
          window.printed = document.querySelector(".paper")?.innerText;
        }),
    );
    await c("Print / save PDF");
    await shop.waitForFunction(() =>
      window.printed?.includes("Practice invoice"),
    );
    await shop.getByText("Return or exchange", { exact: true }).click();
    await input(shop, "reason", "Test return");
    await c("Send request");
    await shop.getByText(/return · open/).waitFor();
    await c("Close");
    await a("Refresh");
    await admin
      .waitForResponse((r) => r.url().endsWith("/api/admin/data"))
      .catch(() => {});
    await open("Requests");
    await a("Approve");
    await published();
    await open("Requests");
    await admin.getByText(/pickup · simulated/).waitFor();
    await admin.getByLabel("Items received and inspected").check();
    await a("Complete and adjust stock");
    await published();
    assert.equal((await state()).products[0].stock.XS, 3);
    console.log(
      "PASS store rules, customer notes, invoice rendering, approved return and restock",
    );
    await open("Import CSV");
    await admin.getByLabel("Choose CSV").setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "id,name,type,color,price,weight,options,quantity\nIMPORT01,Test,garment,Green,990,120,S|M,2|3",
      ),
    });
    await a("Import hidden drafts · 1");
    await published();
    await open("Purchases");
    await admin.locator('.panel select[name="id"]').selectOption("IMPORT01");
    await input(admin, "supplier", "QA");
    await input(admin, "qty", "5");
    await input(admin, "cost", "300");
    await a("Receive stock and update cost");
    await published();
    await open("Stock history");
    await admin
      .locator(".desk")
      .filter({ hasText: "IMPORT01" })
      .first()
      .waitFor();
    await a("Close");
    assert.ok(!(await state()).products.some((p) => p.id === "IMPORT01"));
    console.log("PASS hidden CSV import, supplier receipt and stock history");

    await shop.reload();
    await c("View product");
    await c("XS");
    await shop.locator(".purchase .primary").click();
    await c("Checkout →");
    await shop.locator(".drawer select").first().selectOption({ index: 1 });
    await shop.locator(".drawer form .primary").click();
    await shop.getByLabel("Cash on delivery").check();
    assert.equal(await shop.locator("[name=gift]").count(), 0);
    await shop.locator(".drawer form .primary").click();
    await shop.getByText("Cash on delivery", { exact: true }).waitFor();
    await c("Back to shop");
    await c("My account");
    await shop.getByText("Request cancellation", { exact: true }).click();
    await input(shop, "reason", "Changed plans");
    await c("Send request");
    await shop.getByText(/cancel · open/).waitFor();
    console.log(
      "PASS COD checkout, hidden gift option and cancellation request",
    );
    await c("Close");
    await a("Refresh");
    await admin.waitForFunction(
      () => !document.querySelector('[aria-label="Refresh"]').disabled,
    );
    await open("Requests");
    await a("Decline");
    await published();
    await admin.locator("nav").getByText("Orders", { exact: true }).click();
    for (const action of [
      "Mark packed",
      "Mark shipped",
      "Confirm cash received and delivered",
    ]) {
      await admin.locator("button.record.order").first().click();
      if (action === "Mark shipped")
        await admin.getByLabel("Courier and tracking number").fill("COD demo");
      await a(action);
      await published();
    }
    await shop.reload();
    await c("My account");
    await shop.getByText("Return or exchange", { exact: true }).first().click();
    await input(shop, "reason", "COD return");
    await c("Send request");
    await shop.getByText(/return · open/).waitFor();
    await a("Refresh");
    await admin.waitForFunction(
      () => !document.querySelector('[aria-label="Refresh"]').disabled,
    );
    await open("Requests");
    await a("Approve");
    await published();
    await open("Requests");
    await admin
      .getByLabel("Received and inspected · authorize full COD refund")
      .check();
    await a("Simulate COD refund");
    await published();
    assert.equal((await state()).products[0].stock.XS, 3);
    await open("Requests");
    await admin.getByText(/refund · processed/).waitFor();
    await a("Close");
    console.log(
      "PASS mobile COD inspection, simulated payout and single restock",
    );
    assert.deepEqual(errors, []);
  } catch (e) {
    for (const p of [admin, shop, staff])
      console.log((await p.locator("body").innerText()).slice(-400));
    throw e;
  }
};
