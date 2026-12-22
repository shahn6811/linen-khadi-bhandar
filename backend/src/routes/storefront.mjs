import { courierEstimate } from "../integrations/providers.mjs";
const quotes = new Map();
import { google } from "../services/google.mjs";
import { emailAccess } from "../services/recovery.mjs";
import { signCustomer } from "../services/members.mjs";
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
import { settings, customerSettings } from "../services/settings.mjs";
import { signedEvent } from "../integrations/providers.mjs";
import { storefrontProducts } from "../services/catalog.mjs";
import { lookup, sync, order, payment } from "../services/orders.mjs";

export async function storefront(req, res, send) {
  if (req.method === "GET" && req.url.startsWith("/api/google/"))
    return google(req, res);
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
    sync().catch(() => console.error("Reconciliation failed"));
    return send({ ok: true });
  }
  if (req.url === "/health") {
    const ok = !db
      .prepare(
        "SELECT 1 FROM runtime WHERE key='backupError' UNION ALL SELECT 1 FROM push_jobs WHERE attempts>=5 UNION ALL SELECT 1 FROM emails WHERE sent=0 AND attempts>=10 UNION ALL SELECT 1 FROM orders WHERE status IN ('refund-review','refund-failed') OR (status='packed' AND json_extract(details,'$.shipment.review')=1) OR (status='pending' AND unixepoch(json_extract(details,'$.date'))<unixepoch()-3600) LIMIT 1",
      )
      .get();
    res.statusCode = ok ? 200 : 503;
    return send({ ok });
  }

  if (req.url.startsWith("/api/delivery?")) {
    const { pins, features } = settings(),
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
      check(quotes.size < 500);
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
    return send(customerSettings(storefrontProducts()));
  if (req.url === "/api/storefront") {
    const etag = '"' + mode + "-" + revision() + '"';
    res.setHeader("ETag", etag);
    if (req.headers["if-none-match"] === etag) {
      res.statusCode = 304;
      return res.end();
    }
    const ratings = published();
    const products = storefrontProducts().map((p) => ({
      ...p,
      reviews: ratings.get(p.id) || [],
    }));
    return send({ settings: customerSettings(products), products });
  }
  if (req.url.startsWith("/api/status/")) {
    const row = lookup(req.url.slice(12));
    check(row);
    const d = JSON.parse(row.details);
    return send({
      status: row.status,
      invoice: d.invoice,
      cod: d.cod,
      mode: d.mode,
      ...(row.status === "pending"
        ? {
            processing: !d.link,
            ...(d.requestId && d.requestId === req.headers["x-checkout-request"]
              ? { paymentUrl: d.url }
              : {}),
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
    const photo = db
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
    return send(storefrontProducts());
  if (
    req.method === "POST" &&
    ["/api/member", "/api/coupon", "/api/orders"].includes(req.url)
  ) {
    check(req.headers["content-type"] === "application/json");
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      check(raw.length <= (req.url === "/api/member" ? 4050000 : 16000));
    }
    check(
      req.headers.origin ===
        (req.phoneOrigin || origin || "http://" + req.headers.host),
    );
    const data = JSON.parse(raw);
    if (data.action !== "review") check(raw.length <= 16000);
    if (req.url === "/api/member") {
      if (["otpStart", "otpFinish"].includes(data.action)) {
        check(
          settings().features.emailLogin && !customer(req),
          "Check sign-in status.",
        );
        const value = await emailAccess(data);
        return send(
          data.action === "otpStart"
            ? value
            : memberData(signCustomer(req, res, value), { action: "session" }),
        );
      }
      if (data.action === "push") return send(push(customer(req), data));
      if (data.action === "logout") disconnect(customer(req), data.device);
    }
    if (
      req.url === "/api/member" &&
      ["verifyStart", "verifyFinish", "resetStart", "resetFinish"].includes(
        data.action,
      )
    )
      return send(await recovery(customer(req), data));

    if (req.url === "/api/member")
      return send(memberData(await identity(req, res, data), data));
    if (req.url === "/api/coupon") {
      check(settings().features.coupons, "Coupons are currently unavailable.");
      return send({ discount: discount(data.code, data.subtotal) });
    }
    const member = customer(req);
    check(
      (data.accountId ?? null) === member,
      "Check sign-in and refresh the page before ordering.",
    );
    const payload = { ...data, member };
    if (online) return send(await payment(payload));
    return send(order(payload));
  }

  res.statusCode = 404;
  send({ error: "Not found" });
}
