import { courierEstimate } from "../integrations/providers.mjs";
const quotes = new Map();
const rateBuckets = new Map();
function allowRate(req, res, bucket, max, windowMs = 60000) {
  const ip =
    String(req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim() ||
    req.socket?.remoteAddress ||
    "local";
  const key = bucket + ":" + ip;
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets) if (v.until <= now) rateBuckets.delete(k);
  }
  const cur = rateBuckets.get(key);
  if (!cur || cur.until <= now) {
    rateBuckets.set(key, { count: 1, until: now + windowMs });
    return true;
  }
  if (cur.count >= max) {
    res.statusCode = 429;
    res.setHeader("Retry-After", String(Math.ceil((cur.until - now) / 1000)));
    return false;
  }
  cur.count++;
  return true;
}
import { google } from "../services/google.mjs";
import { emailAccess, phoneAccess } from "../services/recovery.mjs";
import { signCustomer, signCustomerByPhone } from "../services/members.mjs";
import { push, disconnect } from "../services/push.mjs";
import {
  identity,
  memberData,
  customer,
  published,
} from "../services/members.mjs";
import { recovery } from "../services/recovery.mjs";
import { discount } from "../services/management.mjs";
import { db, revision } from "../db.mjs";
import { mode, origin, online } from "../config.mjs";
import { check } from "../validation.mjs";
import { settings, customerSettings, phoneLoginReady } from "../services/settings.mjs";
import { signedEvent } from "../integrations/providers.mjs";
import { storefrontProducts } from "../services/catalog.mjs";
import { lookup, sync, order, payment, cancelPending } from "../services/orders.mjs";

export async function storefront(req, res, send) {
  if (req.method === "GET" && req.url.startsWith("/api/google/"))
    return await google(req, res);
  if (req.url === "/webhooks/razorpay" && online && req.method === "POST") {
    let size = 0,
      chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      check(size <= 262144);
      chunks.push(chunk);
    }
    check(
      signedEvent(Buffer.concat(chunks), req.headers["x-razorpay-signature"]),
    );
    await sync().catch(() => console.error("Reconciliation failed"));
    return send({ ok: true });
  }
  if (req.url === "/health") {
    const ok = !(await db
      .prepare(
        "SELECT 1 FROM runtime WHERE key='backupError' UNION ALL SELECT 1 FROM push_jobs WHERE attempts>=5 UNION ALL SELECT 1 FROM emails WHERE sent=0 AND attempts>=10 UNION ALL SELECT 1 FROM orders WHERE status IN ('refund-review','refund-failed') OR (status='packed' AND json_extract(details,'$.shipment.review')=1) OR (status='pending' AND unixepoch(json_extract(details,'$.date'))<unixepoch()-3600) LIMIT 1",
      )
      .get());
    res.statusCode = ok ? 200 : 503;
    return send({ ok });
  }

  if (req.url.startsWith("/api/delivery?")) {
    const { pins, features } = await settings(),
      params = new URL(req.url, "http://localhost").searchParams,
      pin = params.get("pin"),
      grams = Number(params.get("grams"));
    check(
      features.courierEstimate &&
        mode === "live" &&
        pins.includes(pin) &&
        Number.isSafeInteger(grams) &&
        grams > 0 &&
        grams <= 500000,
    );
    const key = pin + "-" + grams;
    for (const [id, v] of quotes) if (v.until < Date.now()) quotes.delete(id);
    if (!quotes.has(key)) {
      while (quotes.size >= 500) quotes.delete(quotes.keys().next().value);
      quotes.set(key, {
        until: Date.now() + 300000,
        result: courierEstimate({
          billing_pincode: pin,
          weight: Math.max(0.01, Math.ceil(grams / 10) / 100),
        }).catch(() => {
          quotes.delete(key);
          return { unavailable: true };
        }),
      });
    }
    return send(await quotes.get(key).result);
  }
  if (req.url === "/api/settings")
    return send(await customerSettings(await storefrontProducts()));
  if (req.url === "/api/storefront") {
    const etag = '"' + mode + "-" + (await revision()) + '"';
    res.setHeader("ETag", etag);
    if (req.headers["if-none-match"] === etag) {
      res.statusCode = 304;
      return res.end();
    }
    const ratings = await published();
    const products = (await storefrontProducts()).map((p) => ({
      ...p,
      reviews: ratings.get(p.id) || [],
    }));
    return send({ settings: await customerSettings(products), products });
  }
  if (req.url.startsWith("/api/status/")) {
    if (!allowRate(req, res, "status", 60))
      return send({ error: "Too many requests. Please wait a moment and try again." });
    const row = await lookup(req.url.slice(12).split("?")[0]);
    check(row);
    const d = JSON.parse(row.details);
    check(d.mode === mode);
    const matchReq =
      !!d.requestId && d.requestId === req.headers["x-checkout-request"];
    const signedId = await customer(req);
    const isOwner = !!signedId && signedId === d.member;
    return send({
      status: row.status,
      invoice: d.invoice,
      cod: d.cod,
      pickup: !!d.pickup,
      note: d.note || "",
      mode: d.mode,
      deliveredAt: d.deliveredAt || null,
      ...(row.status === "pending"
        ? {
            processing: !d.link,
            ...(matchReq || isOwner ? { paymentUrl: d.url } : {}),
          }
        : {}),
      discount: d.discount || 0,
      coupon: d.coupon,
      total: d.total,
      shipping: d.shipping,
      brand: d.brand,
      tracking: d.tracking,
      date: d.date,
      items: d.lines.map(({ name, option, variant, qty, price, units }) => ({
        price,
        amount: price * units,
        name,
        option,
        variant,
        qty,
      })),
    });
  }
  if (req.url.startsWith("/photos/")) {
    const photo = await db
      .prepare(
        "SELECT image FROM photos WHERE id=? AND NOT EXISTS(SELECT 1 FROM review_media rm JOIN reviews USING(member,sku) WHERE rm.photo=photos.id AND status<>'approved')",
      )
      .get(req.url);
    if (!photo) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "private, max-age=86400, immutable");
    return res.end(photo.image);
  }

  if (req.method === "GET" && req.url === "/api/products")
    return send(await storefrontProducts());
  if (
    req.method === "POST" &&
    ["/api/member", "/api/coupon", "/api/orders", "/api/orders/cancel-pending"].includes(req.url)
  ) {
    check(/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""));
    const limitKey =
      req.url === "/api/member"
        ? "member"
        : req.url === "/api/coupon"
          ? "coupon"
          : req.url === "/api/orders"
            ? "orders"
            : "cancel";
    const maxReq =
      limitKey === "member" ? 120 : limitKey === "coupon" ? 30 : 20;
    if (!allowRate(req, res, limitKey, maxReq))
      return send({ error: "Too many requests. Please wait a moment and try again." });
    const maxBytes = req.url === "/api/member" ? 4050000 : 16000;
    const declared = Number(req.headers["content-length"] || 0);
    if (Number.isFinite(declared) && declared > maxBytes) {
      res.statusCode = 413;
      return send({ error: "Request payload is too large." });
    }
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      check(raw.length <= maxBytes);
    }
    check(
      req.headers.origin ===
        (req.phoneOrigin || origin || "http://" + req.headers.host),
    );
    const data = JSON.parse(raw);
    if (data.action !== "review") check(raw.length <= 16000);
    if (req.url === "/api/member") {
      if (["phoneOtpStart", "phoneOtpFinish"].includes(data.action)) {
        check(
          phoneLoginReady() && !(await customer(req)),
          "Phone OTP sign-in is unavailable right now.",
        );
        const value = await phoneAccess(data);
        return send(
          data.action === "phoneOtpStart"
            ? value
            : await memberData(await signCustomerByPhone(req, res, value), {
                action: "session",
              }),
        );
      }
      if (["otpStart", "otpFinish"].includes(data.action)) {
        check(
          (await settings()).features.emailLogin && !(await customer(req)),
          "Check sign-in status.",
        );
        const value = await emailAccess(data);
        return send(
          data.action === "otpStart"
            ? value
            : await memberData(await signCustomer(req, res, value), {
                action: "session",
              }),
        );
      }
      if (data.action === "push")
        return send(await push(await customer(req), data));
      if (data.action === "logout")
        await disconnect(await customer(req), data.device);
    }
    if (
      req.url === "/api/member" &&
      ["verifyStart", "verifyFinish", "resetStart", "resetFinish"].includes(
        data.action,
      )
    )
      return send(await recovery(await customer(req), data));

    if (req.url === "/api/member") {
      const result = await memberData(await identity(req, res, data), data);
      if (result.deleted) await identity(req, res, { action: "logout" });
      return send(result);
    }
    if (req.url === "/api/coupon") {
      check(
        (await settings()).features.coupons,
        "Coupons are currently unavailable.",
      );
      return send({ discount: await discount(data.code, data.subtotal) });
    }
    const member = await customer(req);
    if (req.url === "/api/orders/cancel-pending") {
      return send(
        await cancelPending({
          id: data.id,
          requestId: req.headers["x-checkout-request"] || data.requestId,
          member,
        }),
      );
    }
    check(
      (data.accountId ?? null) === member,
      "Check sign-in and refresh the page before ordering.",
    );
    const payload = { ...data, member };
    if (online) return send(await payment(payload));
    return send(await order(payload));
  }

  res.statusCode = 404;
  send({ error: "Not found" });
}
