// End-to-end smoke test. Only in-memory data and an in-browser colour swatch are used.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
async function test() {
  const mail = fs.mkdtempSync(join(require("node:os").tmpdir(), "lkb-test-"));
  const port = 20000 + Math.floor(Math.random() * 10000);
  const server = spawn(process.execPath, [join(__dirname, "../server.mjs")], {
    env: {
      ...process.env,
      LKB_TEST_MAILBOX: mail,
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
    const base = "http://127.0.0.1:" + port;
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    context.setDefaultTimeout(6000);
    const p = await context.newPage(),
      q = await browser.newPage();
    p.on("pageerror", (e) => console.error(e.message));
    const open = async (page, hi = false) => {
      await page.goto(base + "/shop/" + (hi ? "?lang=hi" : ""));
      await page
        .getByRole("button", {
          name: hi ? "मेरा खाता" : "My account",
          exact: true,
        })
        .first()
        .click({ timeout: 6000 });
    };
    const click = (name, page = p) =>
      page
        .getByText(name, { exact: true })
        .filter({ visible: true })
        .first()
        .click({ timeout: 6000 });
    const fill = (name, v, page = p) =>
      page
        .locator('[name="' + name + '"]')
        .first()
        .fill(v, { timeout: 6000 });
    const pin = () => {
      const files = fs.readdirSync(mail);
      assert.equal(files.length, 1);
      return fs
        .readFileSync(join(mail, files[0]), "utf8")
        .match(/\b\d{8}\b/)[0];
    };
    const pw = randomUUID(),
      next = randomUUID(),
      user = "buyer17",
      email = "buyer@example.invalid";
    await open(p);
    await fill("signEmail", "otp@example.invalid");
    await click("Continue with email");
    await p.locator("[name=code]").waitFor();
    const otp = fs
      .readFileSync(join(mail, fs.readdirSync(mail)[0]), "utf8")
      .match(/\b\d{6}\b/)[0];
    await fill("code", "000000");
    await click("Verify and continue");
    await p.getByText(/Incorrect or expired/).waitFor();
    await fill("code", otp);
    await click("Verify and continue");
    await click("Account security");
    await p.getByText(/Verified email · otp/).waitFor();
    await click("Sign out");
    await click("Forgot password?");
    await p.locator("input[name=resetUser]").waitFor();
    assert.equal(
      await p.locator("[name=signEmail],[name=password]").count(),
      0,
    );
    await click("Use email code");
    console.log(
      "PASS passwordless registration, incorrect OTP, sign-out and separate reset screen",
    );
    await click("Create account");
    await fill("username", user);
    await fill("password", pw);
    await p.locator(".drawer form .primary").first().click();
    await p.evaluate(() => {
      Notification.requestPermission = async () => "granted";
      PushManager.prototype.getSubscription = async () => null;
      PushManager.prototype.subscribe = async ({ applicationServerKey }) => ({
        endpoint: "https://fcm.googleapis.com/fake",
        keys: {
          p256dh: btoa(String.fromCharCode(...applicationServerKey)),
          auth: btoa("0123456789abcdef"),
        },
      });
    });
    await click("Notifications");
    await click("Enable background alerts");
    await p.evaluate(() => {
      ServiceWorkerRegistration.prototype.showNotification = async (title) => {
        window.testTitle = title;
      };
    });
    await click("Test device notification");
    await p.waitForFunction(() => window.testTitle === "Test notification");
    await click("Disable background alerts");
    await p.getByText("Enable background alerts").waitFor();
    console.log(
      "PASS mobile alert opt-in and opt-out with simulated browser provider",
    );
    await click("Account security");
    await click("Verify email");
    await fill("contactEmail", email);
    await fill("secret", pw);
    await click("Send code");
    await fill("pinCode", "00000000");
    await click("Confirm email");
    await p.getByText(/Incorrect or expired/).waitFor();
    await fill("pinCode", pin());
    await click("Confirm email");
    await p.getByText(/Verified email ·/).waitFor();
    assert.equal(fs.readdirSync(mail).length, 0);
    console.log("PASS verification, wrong code, private mailbox cleanup");
    await click("Notifications");
    const reminder = p.getByLabel(
      "Email me a reminder when I leave items in my bag",
    );
    await reminder.check();
    await p.waitForFunction(
      () =>
        document.querySelector(".memberContent .toggle input")?.checked &&
        !document.querySelector(".memberContent .toggle input").disabled,
    );
    await open(p);
    await click("Notifications");
    assert.ok(await reminder.isChecked());
    await reminder.uncheck();
    await p.waitForFunction(
      () =>
        !document.querySelector(".memberContent .toggle input")?.checked &&
        !document.querySelector(".memberContent .toggle input").disabled,
    );
    await open(p);
    await click("Notifications");
    assert.ok(!(await reminder.isChecked()));
    console.log("PASS verified cart email opt-in and opt-out");
    await open(q, true);
    await click("पासवर्ड भूल गए?", q);
    await fill("resetUser", user, q);
    await fill("contactEmail", email, q);
    await click("कोड भेजें", q);
    await fill("secret", next, q);
    const code = pin();
    await fill("pinCode", code, q);
    await click("पासवर्ड बदलें", q);
    await q.getByText(/पासवर्ड बदल गया। नए/).waitFor({ timeout: 6000 });
    const member = (data) =>
      p.evaluate(
        async (v) =>
          (
            await fetch("/api/member", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(v),
            })
          ).json(),
        data,
      );
    assert.equal((await member({ action: "session" })).user, null);
    assert.ok(
      (
        await member({
          action: "resetFinish",
          username: user,
          email,
          code,
          password: pw,
        })
      ).error,
    );
    assert.ok(
      (await member({ action: "login", username: user, password: pw })).error,
    );
    await open(p);
    await fill("signEmail", email);
    await click("Continue with email");
    await p.locator("[name=code]").waitFor();
    const returning = fs
      .readFileSync(join(mail, fs.readdirSync(mail)[0]), "utf8")
      .match(/\b\d{6}\b/)[0];
    await fill("code", returning);
    await click("Verify and continue");
    await p.getByText(user, { exact: true }).last().waitFor();
    await click("Sign out");
    await p.locator("[name=signEmail]").waitFor();
    assert.ok(
      (await member({ action: "otpFinish", email, code: returning })).error,
    );
    console.log(
      "PASS returning customer email code, existing identity and single use",
    );
    await click("Use password");
    await fill("username", user);
    await fill("password", next);
    await click("Sign in");
    await click("Account security");
    await p.getByText(/Verified email ·/).waitFor();
    console.log("PASS Hindi reset, revoked session, single use, new login");
    await p.evaluate(async () =>
      navigator.serviceWorker.ready.then(() => true),
    );
    const worker = context.serviceWorkers()[0];
    const anchor = await context.newPage();
    await anchor.goto(base + "/health");
    await p.close();
    await q.close();
    const message = await worker.evaluate(async () => {
      let pending, seen;
      const original = self.registration.showNotification;
      try {
        self.registration.showNotification = async (title, opts) => {
          seen = [title, opts.data.owner];
        };
        self.dispatchEvent(
          Object.assign(new Event("push"), {
            data: { json: () => ({ event: "order", lang: "hi" }) },
            waitUntil: (p) => (pending = p),
          }),
        );
        await pending;
        return seen;
      } finally {
        self.registration.showNotification = original;
      }
    });
    assert.deepEqual(message, ["नया ऑर्डर", true]);
    console.log("PASS closed shop tab, simulated push in Edge service worker");
  } finally {
    await browser?.close();
    server.kill();
    for (const f of fs.readdirSync(mail))
      if (/^lkb-[a-f0-9-]+\.txt$/.test(f)) fs.unlinkSync(join(mail, f));
    fs.rmdirSync(mail);
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
