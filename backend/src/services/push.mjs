import webpush from "../webpush-bundle.cjs";
import { db } from "../db.mjs";
import { requireValue as need } from "../validation.mjs";
import { randomUUID } from "node:crypto";
import { storefrontProducts } from "./catalog.mjs";
import { nativeEnabled, validExpo, sendNative, receipts } from "./native.mjs";
function keys() {
  const read = () =>
    db.prepare("SELECT value FROM runtime WHERE key='vapid'").get();
  if (!read())
    db.prepare("INSERT OR IGNORE INTO runtime VALUES('vapid',?)").run(
      JSON.stringify(webpush.generateVAPIDKeys()),
    );
  return JSON.parse(read().value);
}
function valid({ endpoint, keys }) {
  const u = new URL(endpoint);
  need(
    typeof endpoint === "string" &&
      endpoint === u.href &&
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.hash &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(
        u.hostname,
      ) &&
      endpoint.length < 3000 &&
      Buffer.from(keys.auth, "base64url").length === 16 &&
      Buffer.from(keys.p256dh, "base64url").length === 65,
    "Invalid subscription.",
  );
}
export function disconnect(audience, device) {
  if (audience && device)
    db.prepare("DELETE FROM subscriptions WHERE audience=? AND device=?").run(
      audience,
      device,
    );
}
export function push(audience, { device, subscription: s, op, lang }) {
  need(
    audience && typeof device === "string" && /^[a-f0-9-]{36}$/.test(device),
    "Sign in again.",
  );
  if (op === "disable") disconnect(audience, device);
  if (op === "enable") {
    if (s?.expo) {
      need(
        nativeEnabled() && validExpo(s.expo),
        "Native push is not configured.",
      );
      s = { endpoint: "expo:" + s.expo, expo: s.expo };
    } else valid(s);
    disconnect(audience, device);
    db.prepare(
      "DELETE FROM subscriptions WHERE endpoint=? AND (audience='owner')=?",
    ).run(s.endpoint, Number(audience === "owner"));
    need(
      db
        .prepare("SELECT COUNT(*) n FROM subscriptions WHERE audience=?")
        .get(audience).n < 24,
      "Device limit reached.",
    );
    db.prepare("INSERT INTO subscriptions VALUES(?,?,?,?,?,?,unixepoch())").run(
      randomUUID(),
      s.endpoint,
      audience,
      device,
      lang === "hi" ? "hi" : "en",
      JSON.stringify({ endpoint: s.endpoint, keys: s.keys, expo: s.expo }),
    );
  }
  return {
    nativeReady: nativeEnabled(),
    key: keys().publicKey,
    enabled: !!db
      .prepare("SELECT 1 FROM subscriptions WHERE audience=? AND device=?")
      .get(audience, device),
  };
}
let running = false;
let receiptTime = 0;
export async function drain(
  send = webpush.sendNotification.bind(webpush),
  post,
) {
  if (running) return;
  running = true;
  try {
    if (nativeEnabled() && Date.now() > receiptTime) {
      receiptTime = Date.now() + 60000;
      await receipts(post).catch(() =>
        console.error("Native receipts unavailable"),
      );
    }
    db.exec(
      "DELETE FROM push_jobs WHERE created<unixepoch()-3600 OR attempts>=6",
    );
    for (const { id } of db
      .prepare("SELECT id FROM push_jobs WHERE retry<=unixepoch() LIMIT 25")
      .all()) {
      const j = db
        .prepare(
          "SELECT j.*,s.payload,s.lang,s.audience FROM push_jobs j JOIN subscriptions s ON j.sub=s.id WHERE j.id=?",
        )
        .get(id);
      if (!j) continue;
      try {
        const s = JSON.parse(j.payload);
        if (!s.expo) valid(s);
        const p =
          j.event === "stock" &&
          storefrontProducts().find((p) => p.id === j.sku);
        if (
          ["order", "cod", "status"].includes(j.event) ||
          (j.event === "low" &&
            db
              .prepare(
                "SELECT 1 FROM stock WHERE sku=? AND variant=? AND qty<=COALESCE((SELECT json_extract(value,'$.threshold') FROM runtime WHERE key='policy'),3)",
              )
              .get(j.sku, j.variant)) ||
          (p &&
            p.options.includes(j.variant) &&
            (p.fabric
              ? p.stock.roll >= Number(j.variant)
              : p.stock[j.variant] > 0) &&
            db
              .prepare(
                "SELECT 1 FROM watches WHERE member=? AND sku=? AND variant=?",
              )
              .get(j.audience, j.sku, j.variant))
        ) {
          if (s.expo) await sendNative(s.expo, j, post);
          else
            await send(s, JSON.stringify({ event: j.event, lang: j.lang }), {
              TTL: 1800,
              timeout: 8000,
              vapidDetails: {
                ...keys(),
                subject: process.env.VAPID_SUBJECT || "https://127.0.0.1:4174",
              },
            });
        }
        db.prepare("DELETE FROM push_jobs WHERE id=?").run(id);
      } catch (e) {
        if ([404, 410].includes(e.statusCode))
          db.prepare("DELETE FROM subscriptions WHERE id=?").run(j.sub);
        else
          db.prepare(
            "UPDATE push_jobs SET attempts=attempts+1,retry=unixepoch()+? WHERE id=?",
          ).run(15 * 2 ** j.attempts, id);
      }
    }
  } finally {
    running = false;
  }
}
