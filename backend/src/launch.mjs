import { readiness } from "./readiness.mjs";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { frontend, database, dataHome } from "./paths.mjs";
import { readKey } from "./services/totp.mjs";

export async function liveChecks(db, env = process.env) {
  const checks = [];
  const add = (label, ok) => checks.push({ label, ok: !!ok });
  add("Node 24 or newer", Number(process.versions.node.split(".")[0]) >= 24);
  add(
    "SHOP_MODE=live and NODE_ENV=production",
    env.SHOP_MODE === "live" && env.NODE_ENV === "production",
  );
  add(
    "Dedicated persistent SHOP_DB",
    env.SHOP_DB &&
      database !== ":memory:" &&
      resolve(database) !== resolve(dataHome, "shop.sqlite"),
  );
  add(
    "HTTPS PUBLIC_ORIGIN",
    (() => {
      try {
        return (
          new URL(env.PUBLIC_ORIGIN).origin === env.PUBLIC_ORIGIN &&
          env.PUBLIC_ORIGIN.startsWith("https://")
        );
      } catch {
        return false;
      }
    })(),
  );
  add(
    "Frontend build or API_ONLY",
    env.API_ONLY === "1" ||
      [
        "index.html",
        "admin.html",
        "admin.js",
        "scanner.js",
        "mobile.css",
        "shop.webmanifest",
        "manager.webmanifest",
        "sw.js",
        "offline.html",
        "app.js",
        "style.css",
        "admin.css",
      ].every((f) => existsSync(join(frontend, f))),
  );
  add("Razorpay live key ID", /^rzp_live_.+/.test(env.RAZORPAY_KEY_ID || ""));
  for (const k of [
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "SHIPROCKET_EMAIL",
    "SHIPROCKET_PASSWORD",
    "SHIPROCKET_PICKUP",
    "MAIL_FROM",
    "RESEND_API_KEY",
  ])
    add(k, env[k]?.trim());
  add(
    "Separate payment and webhook secrets",
    env.RAZORPAY_KEY_SECRET &&
      env.RAZORPAY_WEBHOOK_SECRET &&
      env.RAZORPAY_KEY_SECRET !== env.RAZORPAY_WEBHOOK_SECRET,
  );
  add("Pickup PIN", /^[1-9]\d{5}$/.test(env.PICKUP_PIN));
  add(
    "Default delivery fee and PINs",
    /^\d+$/.test(env.SHIPPING_INR) &&
      Number(env.SHIPPING_INR) <= 100000 &&
      env.DELIVERY_PINS?.split(",").every((p) => /^[1-9]\d{5}$/.test(p.trim())),
  );
  let enrolled = false;
  try {
    enrolled = !!readKey(env.ADMIN_TOTP_FILE);
  } catch {}
  add("Private ADMIN_TOTP_FILE", enrolled);
  add("Database accessible", !!db);
  if (db) {
    add(
      "Database integrity",
      env.TURSO_DATABASE_URL
        ? (await db.prepare("SELECT 1 AS ok").get())?.ok === 1
        : (await db.prepare("PRAGMA quick_check").get())?.quick_check === "ok",
    );
    add(
      "Store owner created",
      await db.prepare("SELECT 1 FROM owner WHERE id=1").get(),
    );
    const pinned = (await db
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='runtime'",
      )
      .get())
      ? await db.prepare("SELECT value FROM runtime WHERE key='environment'").get()
          ?.value
      : null;
    add("Separate from staging", !pinned || pinned === "live");
    const stored = JSON.parse(
      (await db.prepare("SELECT data FROM settings WHERE id=1").get())?.data || "{}",
    );
    add(
      "Customer contact and policy text",
      (stored.contact ?? env.STORE_CONTACT)?.trim() &&
        (stored.policies ?? env.STORE_POLICIES)?.trim(),
    );
    const photos = new Set(
      (await db
        .prepare("SELECT id FROM photos WHERE length(image)>0")
        .all()
      ).map((r) => r.id),
    );
    add(
      "No preview or missing banner photos",
      (stored.banners || []).every(
        (b) => !b.image || (!b.preview && photos.has(b.image)),
      ),
    );
    add(
      "No preview or test orders",
      !(await db
        .prepare(
          "SELECT 1 FROM orders WHERE json_extract(details,'$.mode') IS NOT 'live' LIMIT 1",
        )
        .get()),
    );
    const items = (await db
      .prepare("SELECT data FROM inventory")
      .all()
    ).map((r) => JSON.parse(r.data));
    const audit = await readiness(db);
    add("Seller details for receipts", audit.seller);
    add("At least one purchasable non-sample listing", audit.ready > 0);
    const active = items.filter((p) => p.active);
    add(
      "Real catalogue without sample records",
      items.length > 0 && items.every((p) => !p.sample),
    );
    add(
      "Visible products have price, photo, colour and weight",
      active.length > 0 &&
        active.every(
          (p) =>
            Number.isInteger(p.price) &&
            p.price > 0 &&
            p.color?.trim() &&
            Number.isInteger(p.weight) &&
            p.weight > 0 &&
            [p.image, ...(p.gallery || [])].every((url) => photos.has(url)),
        ),
    );
  }
  add(
    "Owner approval for restricted live pilot",
    env.LAUNCH_APPROVED === "yes",
  );
  return checks;
}
export async function assertEnvironment(db, mode) {
  const pinned = (await db
    .prepare("SELECT value FROM runtime WHERE key='environment'")
    .get())?.value;
  if (pinned && pinned !== mode)
    throw Error("Choose a separate database for each environment.");
  if (mode === "demo") return;
  if (!(await db.prepare("SELECT 1 FROM owner WHERE id=1").get()))
    throw Error("Create the owner locally before enabling payment services.");
  if (mode === "live") {
    // Selling the final unit must never prevent a restart or order fulfilment.
    const missing = (await liveChecks(db)).filter(
      (c) =>
        !c.ok &&
        !(
          pinned === "live" &&
          c.label === "At least one purchasable non-sample listing"
        ),
    );
    if (missing.length)
      throw Error(
        "Launch checks incomplete. " + missing.map((c) => c.label).join(", "),
      );
  }
  await db.prepare("INSERT OR IGNORE INTO runtime VALUES('environment',?)").run(mode);
}
