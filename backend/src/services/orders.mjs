import { courierStatus, whatsapp } from "../integrations/providers.mjs";
import { policy, points } from "./operations.mjs";
import { randomUUID } from "node:crypto";
import { mode, online } from "../config.mjs";
import { db, transaction } from "../db.mjs";
import { check, requireValue } from "../validation.mjs";
import { gateway, findLink, cancelLink } from "../integrations/payments.mjs";
import {
  fullRefund,
  notify,
  parcel,
  serviceable,
  submitParcel,
} from "../integrations/providers.mjs";
import { settings } from "./settings.mjs";
import { products } from "./catalog.mjs";
import { discount as priceCut } from "./management.mjs";
export async function order({
  member = null,
  gift = "",
  message = "",
  redeem = false,
  coupon = "",
  discount = 0,
  items,
  name,
  phone,
  address,
  pin,
  pickup = false,
  note = "",
  result,
  whatsappOptIn,
  fromCart,
  email,
  city,
  state,
  lang,
  requestId,
  shipping: quotedShipping,
  termsVersion,
  acceptTerms,
}) {
  const { shipping, pins, brand, location, contact, paused, version, policies } =
    await settings();
  check(typeof pickup === "boolean", "Check delivery option.");
  const cleanNote = typeof note === "string" ? note.trim() : "";
  check(
    typeof note === "string" && cleanNote.length <= 200,
    "Order note must be 200 characters or fewer.",
  );
  const rules = await policy();
  if (online)
    check(
      termsVersion === version && acceptTerms === "yes",
      "Check the latest shop terms and confirm your order.",
    );
  const flags = (await settings()).features;
  check(member || flags.guestCheckout, "Sign in before placing an order.");
  check(!coupon || flags.coupons, "Coupons are currently unavailable.");
  check(!paused, "Check back soon. Checkout is temporarily paused.");
  if (!pickup && !online && pins.length)
    check(pins.includes(pin), "Check delivery PIN. This area is not served.");
  check(Array.isArray(items) && items.length && items.length <= 100);
  check(
    typeof name === "string" &&
      name.trim() &&
      name.length < 300 &&
      typeof phone === "string" &&
      /^[6-9]\d{9}$/.test(phone),
  );
  const orderAddress = pickup
      ? "Store pickup — " + (location || brand)
      : address,
    orderPin = pickup ? "" : pin,
    orderCity = pickup ? "" : city,
    orderState = pickup ? "" : state;
  if (!pickup) {
    check(
      [address, pin].every(
        (x) => typeof x === "string" && x.trim() && x.length < 300,
      ) && /^[1-9]\d{5}$/.test(pin),
    );
  }
  if (online) {
    check(
      typeof email === "string" &&
        email.trim() &&
        email.length < 160 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        /^[a-f0-9-]{36}$/.test(requestId),
    );
    if (!pickup) {
      check(
        [city, state].every(
          (x) => typeof x === "string" && x.trim() && x.length < 160,
        ),
      );
      check(pins.includes(pin), "Check delivery PIN. This area is not served.");
    }
  } else
    check(
      result === "success" || result === "cod",
      "Test payment declined. Nothing was charged.",
    );
  return transaction(async () => {
    let subtotalAmt = 0;
    const available = new Map(
      (await products())
        .filter((p) => p.active)
        .map((p) => [p.id, p]),
    );
    const lines = [];
    for (const { id, option, qty, price } of items) {
      const p = available.get(id);
      check(
        p && Number.isInteger(qty) && qty > 0 && qty <= 99 && price === p.price,
        "Check your bag. A product or price changed.",
      );
      const customOk =
        flags.customCut !== false &&
        p.fabric &&
        p.customCut &&
        typeof option === "string" &&
        /^\d+(?:\.\d{1,2})?$/.test(option) &&
        String(Number(option)) === option &&
        Number(option) >= 0.5 &&
        Number(option) <= 25 &&
        Math.abs(Math.round(Number(option) * 4) - Number(option) * 4) < 1e-6;
      check(p.options.includes(option) || customOk, "Check selected cut length or size.");
      const variant = p.fabric ? "roll" : option,
        units = Math.round(qty * (p.fabric ? Number(option) : 1) * 100) / 100;
      check(
        (await db
          .prepare(
            "UPDATE stock SET qty=ROUND(qty-?,2) WHERE sku=? AND variant=? AND qty>=?",
          )
          .run(units, id, variant, units)).changes,
        "Stock changed. Please review your bag.",
      );
      subtotalAmt = Math.round((subtotalAmt + units * p.price) * 100) / 100;
      lines.push({
        id,
        name: p.name,
        nameHi: p.hindi?.name,
        unitCost: (await db.prepare("SELECT amount FROM costs WHERE sku=?").get(id))?.amount ?? null,
        variant,
        units,
        qty,
        option,
        price,
        grams: p.weight ? Math.ceil(p.weight * units) : 0,
      });
    }
    const effectiveShipping =
      pickup ||
      (rules.freeShippingThreshold > 0 &&
        subtotalAmt >= rules.freeShippingThreshold)
        ? 0
        : shipping;
    check(
      (quotedShipping === undefined && effectiveShipping === 0) ||
        quotedShipping === effectiveShipping,
      "Check delivery charges. Review your bag again.",
    );
    let total = Math.round((subtotalAmt + effectiveShipping) * 100) / 100;
    const isGift = gift === "yes";
    check(
      !isGift || flags.giftMode !== false,
      "Gift orders are currently unavailable.",
    );
    check(
      (!gift || gift === "yes") &&
        typeof message === "string" &&
        message.length <= 180,
      "Keep gift message under 180 characters.",
    );
    const giftMsg = isGift ? message.trim() : "";
    const used =
      redeem && !coupon
        ? Math.min(
            await points(member),
            Math.max(0, Math.floor(total - effectiveShipping - 1)),
          )
        : 0;
    const saving = coupon ? await priceCut(coupon, total - effectiveShipping) : used;
    check(discount === saving, "Check the latest coupon amount.");
    total = Math.round((total - saving) * 100) / 100;
    const id = randomUUID();
    const cod = result === "cod";
    if (cod)
      check(
        (mode === "demo" ||
          (process.env.ENABLE_COD === "yes" &&
            member &&
            ((await db
              .prepare(
                "SELECT 1 FROM verified_emails WHERE member=? AND lower(email)=lower(?)",
              )
              .get(member, email)) ||
              (await db
                .prepare(
                  "SELECT 1 FROM verified_phones WHERE member=? AND phone=?",
                )
                .get(member, phone))))) &&
          total <= rules.limit &&
          rules.limit > 0 &&
          (pickup || !rules.pins.length || rules.pins.includes(pin)),
        "Check cash on delivery eligibility.",
      );
    const invoice = {
      seller: rules.seller,
      tax: rules.tax,
      gstin: rules.gstin,
    };
    await db.prepare("INSERT INTO orders VALUES(?,?,?)").run(
      id,
      JSON.stringify({
        member,
        fromCart: fromCart === true,
        whatsappOptIn: whatsappOptIn === "yes",
        pickup,
        note: cleanNote,
        points: used,
        gift: isGift,
        message: giftMsg,
        cod,
        invoice,
        coupon,
        discount: saving,
        name,
        phone,
        address: orderAddress,
        pin: orderPin,
        email,
        city: orderCity,
        state: orderState,
        lang: lang === "hi" ? "hi" : "en",
        requestId: online ? requestId : undefined,
        lines,
        ...(online ? { termsVersion, policies } : {}),
        brand,
        contact,
        total,
        shipping: effectiveShipping,
        mode,
        date: new Date(),
      }),
      online ? "pending" : cod ? "cod-due" : "test-paid",
    );
    if (!online && member && fromCart)
      await db.prepare("DELETE FROM carts WHERE member=?").run(member);
    return { id, total, ...(cod ? { cod: true } : {}) };
  });
}
export const lookup = async (id) =>
  db.prepare("SELECT * FROM orders WHERE id=?").get(id);
async function release(id, status) {
  return transaction(async () => {
    const row = await lookup(id);
    if (!row) return;
    if (row.status !== "pending") return;
    for (const l of JSON.parse(row.details).lines)
      await db.prepare("UPDATE stock SET qty=ROUND(qty+?,2) WHERE sku=? AND variant=?").run(
        l.units,
        l.id,
        l.variant,
      );
    await db.prepare("UPDATE orders SET status=? WHERE id=?").run(status, id);
  });
}
export async function cancelPending({
  id,
  requestId,
  member = null,
  ownerOverride = false,
  force = false,
}) {
  check(typeof id === "string" && id.trim(), "Order unavailable.");
  const row = await lookup(id.trim());
  check(row, "Order unavailable.");
  const d = JSON.parse(row.details);
  check(d.mode === mode, "Order unavailable.");
  check(
    ownerOverride ||
      (requestId && d.requestId && d.requestId === requestId) ||
      (member && d.member === member),
    "Sign in or use the same device to cancel this pending order.",
  );
  check(row.status === "pending", "This order can no longer be cancelled here.");
  const ownerForce = ownerOverride && force === true;
  if (online && !d.cod && !ownerForce) {
    let linkId = d.link;
    try {
      if (!linkId) {
        const recovered = await findLink(row.id, d.total);
        if (recovered?.id) {
          linkId = recovered.id;
          d.link = recovered.id;
          d.url = recovered.url;
          await db
            .prepare("UPDATE orders SET details=? WHERE id=? AND status='pending'")
            .run(JSON.stringify(d), row.id);
        } else if (Date.now() - Date.parse(d.date) < 60000) {
          check(
            false,
            "Payment link is still being confirmed. Wait a minute and try again.",
          );
        }
      }
      if (linkId) {
        const state = await gateway(row.id, d.total, linkId);
        if (state === "paid") {
          await db
            .prepare("UPDATE orders SET status='paid' WHERE id=? AND status='pending'")
            .run(row.id);
          check(false, "Payment already received. Refresh your order status.");
        }
        if (state === "partially_paid") {
          check(false, "Payment is partially received. Contact the shop.");
        }
        if (state === "created") {
          const cancelled = await cancelLink(row.id, d.total, linkId);
          if (cancelled === "paid") {
            await db
              .prepare("UPDATE orders SET status='paid' WHERE id=? AND status='pending'")
              .run(row.id);
            check(false, "Payment already received. Refresh your order status.");
          }
          check(
            ["cancelled", "expired"].includes(cancelled),
            "Could not cancel payment link yet. Please retry in a moment.",
          );
        }
      }
    } catch (e) {
      if (e.public || e.message?.startsWith("Admin: ")) throw e;
      throw Error(
        (ownerOverride ? "Admin: " : "") +
          (e.message || "Could not verify payment status with Razorpay."),
      );
    }
  }
  await release(row.id, "cancelled");
  return { ok: true, status: "cancelled" };
}
export async function payment(data) {
  check(typeof data.requestId === "string");
  const prior = await db
    .prepare("SELECT * FROM orders WHERE json_extract(details,'$.requestId')=?")
    .get(data.requestId);
  if (prior) {
    const d = JSON.parse(prior.details);
    check(
      (d.member ?? null) === (data.member ?? null) &&
        (d.coupon || "") === (data.coupon || "") &&
        (d.discount || 0) === (data.discount || 0) &&
        d.phone === data.phone &&
        d.email === data.email &&
        d.shipping === data.shipping &&
        Boolean(d.pickup) === Boolean(data.pickup) &&
        Boolean(d.gift) === (data.gift === "yes") &&
        (d.message || "") === (data.gift === "yes" && typeof data.message === "string" ? data.message.trim() : "") &&
        (d.note || "") === (typeof data.note === "string" ? data.note.trim() : "") &&
        d.name === data.name &&
        (d.pickup ||
          ["address", "pin", "city", "state"].every((k) => data[k] === d[k])) &&
        d.lines.length === data.items?.length &&
        d.lines.every((line, i) =>
          ["id", "price", "qty", "option"].every(
            (k) => data.items[i]?.[k] === line[k],
          ),
        ) &&
        d.mode === mode &&
        d.cod === (data.result === "cod") &&
        (prior.status === "pending" ||
          (d.cod &&
            [
              "cod-review",
              "cod-due",
              "packed",
              "shipped",
              "delivered",
            ].includes(prior.status))),
      "Check the previous order before retrying.",
    );
    if (d.cod && prior.status !== "pending")
      return { id: prior.id, cod: true, total: d.total };
    return d.url
      ? { id: prior.id, url: d.url }
      : { id: prior.id, processing: true };
  }
  check(
    !(await db
      .prepare(
        "SELECT 1 FROM orders WHERE status='pending' AND json_extract(details,'$.phone')=?",
      )
      .get(String(data.phone))),
    "Check your previous order. A payment is pending for this phone.",
  );
  const { id, total, cod } = await order(data);
  if (mode === "live" && !data.pickup) {
    const weights = JSON.parse((await lookup(id)).details).lines.map(
      (item) => item.grams,
    );
    const weight = Math.max(
      0.01,
      Math.ceil(weights.reduce((a, b) => a + b, 0) / 10) / 100,
    );
    try {
      const ok = await serviceable({ billing_pincode: data.pin, weight, cod });
      if (!ok) throw Error("unsupported");
      const current = await settings();
      if (current.paused || current.version !== data.termsVersion)
        throw Error("changed");
    } catch (err) {
      await release(id, "failed");
      throw Error(
        err.message === "unsupported"
          ? "Check delivery PIN. No courier is available for this parcel."
          : err.message === "changed"
            ? "Check updated shop terms before ordering."
            : "Check delivery availability again shortly. No payment was taken.",
      );
    }
  }
  if (cod) {
    check(
      (await db
        .prepare(
          "UPDATE orders SET status='cod-review' WHERE id=? AND status='pending'",
        )
        .run(id)).changes,
    );
    return { id, total, cod: true };
  }
  try {
    const currentSettings = await settings();
    const link = await gateway(id, total, undefined, currentSettings.brand);
    const details = JSON.parse((await lookup(id)).details);
    await db.prepare("UPDATE orders SET details=? WHERE id=?").run(
      JSON.stringify({ ...details, link: link.id, url: link.url }),
      id,
    );
    return { id, url: link.url };
  } catch (err) {
    // A timeout can occur after the provider created a payable link.
    console.error("Confirming payment link by reference", id, err?.message || "");
    return { id, processing: true };
  }
}
export async function operations({ id, task, box }) {
  const row = await lookup(id);
  requireValue(online && row, "Order unavailable.");
  const d = JSON.parse(row.details);
  requireValue(d.mode === mode, "Wrong shop mode.");
  if (task === "shipment") {
    requireValue(!d.pickup, "Store pickup orders do not need a courier shipment.");
    requireValue(
      mode === "live" && row.status === "packed" && !d.shipment,
      "Check existing shipment.",
    );
    const payload = parcel(id, d, box);
    // Check serviceability before recording a non-repeatable submission.
    let available;
    try {
      available = await serviceable(payload);
    } catch {
      throw Error("Admin: Courier check unavailable. Retry later.");
    }
    requireValue(
      available,
      "No courier is available for this parcel. Check the measurements.",
    );
    const latest = await lookup(id);
    requireValue(
      latest.status === "packed" && latest.details === row.details,
      "Order changed. Refresh the list.",
    );
    d.shipment = { reference: payload.order_id, review: true };
    await db.prepare(
      "UPDATE orders SET details=?,status='submitting' WHERE id=?",
    ).run(JSON.stringify(d), id);
    try {
      Object.assign(d.shipment, await submitParcel(payload), { review: false });
    } catch {
      d.shipment.review = true;
    }
    await db.prepare("UPDATE orders SET details=?,status='packed' WHERE id=?").run(
      JSON.stringify(d),
      id,
    );
    requireValue(
      !d.shipment.review,
      "Check Shiprocket for " +
        payload.order_id +
        " before creating any shipment manually.",
    );
    return;
  }
  requireValue(
    task === "refund" &&
      !d.cod &&
      ["paid", "packed", "shipped", "delivered", "refund-review"].includes(
        row.status,
      ),
    "Check refund status.",
  );
  await db.prepare("UPDATE orders SET status='refunding' WHERE id=?").run(id);
  await reconcileRefund(id, d);
}
const refundBusy = new Set();
async function reconcileRefund(id, d) {
  if (refundBusy.has(id)) return;
  refundBusy.add(id);
  try {
    const { state, ...refs } = await fullRefund(id, d);
    await db.prepare("UPDATE orders SET status=?,details=? WHERE id=?").run(
      state,
      JSON.stringify({ ...d, ...refs }),
      id,
    );
  } catch {
    await db.prepare("UPDATE orders SET status='refund-review' WHERE id=?").run(id);
  } finally {
    refundBusy.delete(id);
  }
}
let syncing = false;
export async function sync() {
  if (syncing) return;
  syncing = true;
  try {
    for (const row of await db
      .prepare("SELECT * FROM orders WHERE status='pending'")
      .all()) {
      const d = JSON.parse(row.details);
      if (d.mode !== mode) continue;
      try {
        if (!d.link) {
          const age = Date.now() - Date.parse(d.date);
          if (age < 60000) continue;
          if (d.cod) {
            await release(row.id, "failed");
            continue;
          }
          const recovered = await findLink(row.id, d.total);
          if (!recovered) {
            if (age >= 2400000) await release(row.id, "failed");
            continue;
          }
          d.link = recovered.id;
          d.url = recovered.url;
          await db.prepare(
            "UPDATE orders SET details=? WHERE id=? AND status='pending'",
          ).run(JSON.stringify(d), row.id);
        }
        const state = await gateway(row.id, d.total, d.link);
        if (state === "paid")
            await db.prepare(
            "UPDATE orders SET status='paid' WHERE id=? AND status='pending'",
          ).run(row.id);
        if (["cancelled", "expired"].includes(state)) await release(row.id, state);
      } catch {
        console.error("Payment reconciliation needs attention", row.id);
      }
    }
    for (const row of await db
      .prepare("SELECT * FROM orders WHERE status='refunding'")
      .all()) {
      const d = JSON.parse(row.details);
      if (d.mode === mode) await reconcileRefund(row.id, d);
    }
    for (const job of await db
      .prepare(
        "SELECT * FROM emails WHERE sent=0 AND attempts<10 ORDER BY rowid LIMIT 20",
      )
      .all()) {
      const d = JSON.parse((await lookup(job.id)).details);
      if (d.mode !== mode) continue;
      try {
        await notify(job.id, d, job.status);
        await db.prepare("UPDATE emails SET sent=1 WHERE id=? AND status=?").run(
          job.id,
          job.status,
        );
      } catch {
        await db.prepare(
          "UPDATE emails SET attempts=attempts+1 WHERE id=? AND status=?",
        ).run(job.id, job.status);
        console.error("Email pending", job.id);
      }
    }
  } finally {
    syncing = false;
  }
}
export async function refund(id, status = "test-refunded") {
  return transaction(async () => {
    const row = await db
      .prepare(
        "SELECT details FROM orders WHERE id=? AND status IN ('cod-due','test-paid','packed','shipped','delivered')",
      )
      .get(id);
    check(
      row && ["demo", undefined].includes(JSON.parse(row.details).mode),
      "No refundable test order",
    );
    for (const l of JSON.parse(row.details).lines)
      await db.prepare("UPDATE stock SET qty=ROUND(qty+?,2) WHERE sku=? AND variant=?").run(
        l.units,
        l.id,
        l.variant,
      );
    await db.prepare("UPDATE orders SET status=? WHERE id=?").run(status, id);
  });
}
export async function updateOrder({ id, status, next, tracking }) {
  const transitions = {
    "cod-review": ["cod-due", "cancelled"],
    "cod-due": ["packed", "cancelled"],
    paid: ["packed"],
    "test-paid": ["packed", "cancelled", "test-refunded"],
    packed: ["shipped", "cancelled", "test-refunded"],
    shipped: ["delivered", "test-refunded"],
    delivered: ["test-refunded"],
  };
  const row = await db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  requireValue(
    row && row.status === status && transitions[status]?.includes(next),
    "Order changed. Refresh the list.",
  );
  const parsedDetails = JSON.parse(row.details);
  requireValue(
    !parsedDetails.mode || parsedDetails.mode === mode,
    "Wrong shop mode.",
  );
  requireValue(
    !(await db
      .prepare(
        "SELECT 1 FROM cases WHERE oid=? AND state IN ('open','approved')",
      )
      .get(id)),
    "Resolve the customer request first.",
  );
  if (JSON.parse(row.details).cod && next === "test-refunded")
    requireValue(status === "delivered", "Payment not collected.");
  if (next === "cancelled" && online && JSON.parse(row.details).cod) {
    requireValue(
      !JSON.parse(row.details).shipment &&
        ["cod-review", "cod-due", "packed"].includes(status),
      "Check shipment before cancellation.",
    );
    return transaction(async () => {
      for (const l of JSON.parse(row.details).lines)
        await db.prepare("UPDATE stock SET qty=qty+? WHERE sku=? AND variant=?").run(
          l.units,
          l.id,
          l.variant,
        );
      await db.prepare("UPDATE orders SET status='cancelled' WHERE id=?").run(id);
    });
  }
  if (["cancelled", "test-refunded"].includes(next)) return await refund(id, next);
  const details = JSON.parse(row.details);
  if (next === "shipped") {
    if (details.pickup) {
      const text = typeof tracking === "string" ? tracking.trim() : "";
      requireValue(text.length <= 120, "Enter courier and tracking details.");
      details.tracking = text || "Ready for store pickup";
    } else {
      requireValue(
        typeof tracking === "string" && tracking.trim() && tracking.length <= 120,
        "Enter courier and tracking details.",
      );
      details.tracking = tracking.trim();
      if (details.shipment) details.shipment.review = false;
    }
  }
  if (next === "delivered") details.deliveredAt = new Date().toISOString();
  await db.prepare("UPDATE orders SET status=?,details=? WHERE id=?").run(
    next,
    JSON.stringify(details),
    id,
  );
}

let running = false;
export async function dispatch() {
  if (mode !== "live" || running) return;
  running = true;
  try {
    if (process.env.ENABLE_WHATSAPP === "yes") {
      for (const job of await db
        .prepare(
          "SELECT * FROM messages WHERE delivery='queued' ORDER BY rowid LIMIT 10",
        )
        .all()) {
        const row = await lookup(job.oid);
        const mark = (v) =>
          db
            .prepare("UPDATE messages SET delivery=? WHERE oid=? AND state=?")
            .run(v, job.oid, job.state);
        if (!row || row.status !== job.state) {
          await mark("skipped");
          continue;
        }
        await mark("sending");
        try {
          await whatsapp(job.oid, JSON.parse(row.details), job.state);
          await mark("sent");
        } catch {
          await mark("review");
          console.error("Review WhatsApp status", job.oid);
        }
      }
    }
    if (process.env.ENABLE_TRACKING !== "yes") return;
    for (const row of await db
      .prepare(
        "SELECT * FROM orders WHERE status IN ('packed','shipped') AND json_extract(details,'$.shipment.shipment') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM cases WHERE oid=orders.id AND state IN ('open','approved')) ORDER BY coalesce(json_extract(details,'$.checkedAt'),0) LIMIT 12",
      )
      .all()) {
      const d = JSON.parse(row.details);
      if (d.mode !== "live" || d.checkedAt > Date.now() - 900000) continue;
      d.checkedAt = Date.now();
      let status = row.status;
      try {
        const { awb, state } = await courierStatus(d.shipment.shipment);
        d.tracking = awb + " · " + state;
        d.trackingError = false;
        if (
          /^(in transit|picked up|out for delivery|shipped|delivered)$/i.test(
            state,
          )
        )
          status = "shipped";
        if (/^delivered$/i.test(state) && !d.cod) {
          status = "delivered";
          d.deliveredAt = new Date().toISOString();
        }
      } catch {
        d.trackingError = true;
      }
      await db.prepare(
        "UPDATE orders SET details=?,status=? WHERE id=? AND status=? AND details=? AND NOT EXISTS(SELECT 1 FROM cases WHERE oid=? AND state IN ('open','approved'))",
      ).run(JSON.stringify(d), status, row.id, row.status, row.details, row.id);
    }
  } finally {
    running = false;
  }
}
