import { createHmac, timingSafeEqual } from "node:crypto";
const env = process.env;
async function request(url, headers, body) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { ...headers, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("Provider response " + res.status);
  return res.json();
}
export function signedEvent(
  raw,
  signature,
  secret = env.RAZORPAY_WEBHOOK_SECRET,
) {
  if (!secret || !signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", secret).update(raw).digest(),
    Buffer.from(signature, "hex"),
  );
}
export async function fullRefund(id, d) {
  const auth = {
    Authorization:
      "Basic " +
      Buffer.from(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET).toString(
        "base64",
      ),
  };
  const base = "https://api.razorpay.com/v1/";
  const amount = Math.round(d.total * 100);
  let payment = d.payment;
  if (!payment) {
    const l = await request(
      base + "payment_links/" + encodeURIComponent(d.link),
      auth,
    );
    if (
      l.id !== d.link ||
      l.reference_id !== id ||
      l.amount_paid !== amount ||
      l.currency !== "INR" ||
      l.status !== "paid"
    )
      throw Error("Check paid link");
    const match = l.payments?.find((p) => p.amount === amount && p.payment_id);
    payment = match?.payment_id;
  }
  if (!/^pay_[a-zA-Z0-9]+$/.test(payment)) throw Error("Missing payment");
  const r = d.refundId
    ? await request(base + "refunds/" + encodeURIComponent(d.refundId), auth)
    : await request(
        base + "payments/" + payment + "/refund",
        { ...auth, "X-Refund-Idempotency": id },
        { amount, receipt: id },
      );
  if (
    !/^rfnd_[a-zA-Z0-9]+$/.test(r.id) ||
    r.payment_id !== payment ||
    r.amount !== amount ||
    r.currency !== "INR" ||
    (d.refundId && d.refundId !== r.id)
  )
    throw Error("Refund mismatch");
  return {
    payment,
    refundId: r.id,
    state:
      r.status === "processed"
        ? "refunded"
        : r.status === "failed"
          ? "refund-failed"
          : "refunding",
  };
}
export function parcel(id, d, box) {
  const dims = {};
  for (const k of ["length", "breadth", "height", "weight"]) {
    const n = Number(box[k]);
    if (!Number.isFinite(n) || n < (k === "weight" ? 0.01 : 1) || n > 500)
      throw Error("Admin: Check package measurements.");
    dims[k] = n;
  }
  const order_items = d.lines.map((l) => ({
    name: l.name + " " + l.option + (l.variant === "roll" ? " m" : ""),
    sku: l.id + "-" + l.option,
    units: l.qty,
    selling_price: (l.price * l.units) / l.qty,
  }));
  return {
    order_id: id.replaceAll("-", "").slice(0, 20),
    order_date: new Date(Date.parse(d.date) + 19800000)
      .toISOString()
      .slice(0, 16)
      .replace("T", " "),
    pickup_location: env.SHIPROCKET_PICKUP,
    billing_customer_name: d.name,
    billing_last_name: "",
    billing_address: d.address,
    billing_city: d.city,
    billing_pincode: d.pin,
    billing_state: d.state,
    billing_country: "India",
    billing_email: d.email,
    billing_phone: d.phone,
    shipping_is_billing: true,
    order_items,
    payment_method: d.cod ? "COD" : "Prepaid",
    shipping_charges: d.shipping,
    ...(d.discount ? { total_discount: d.discount } : {}),
    sub_total:
      Math.round((d.total - d.shipping + (d.discount || 0)) * 100) / 100,
    ...dims,
  };
}
const base = "https://apiv2.shiprocket.in/v1/external/";
let cached = null;
let pendingLogin;
async function authenticateCourier() {
  const login = await request(
    base + "auth/login",
    {},
    { email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD },
  );
  if (!login.token) throw Error("API login failed");
  cached = {
    headers: { Authorization: "Bearer " + login.token },
    until: Date.now() + 30 * 60 * 1000,
  };
  return cached.headers;
}
async function courierHeaders() {
  if (cached?.until > Date.now()) return cached.headers;
  pendingLogin ??= authenticateCourier().finally(() => {
    pendingLogin = null;
  });
  return pendingLogin;
}
export async function serviceable(payload) {
  return (await courierEstimate(payload)).available;
}
export async function courierEstimate(payload) {
  const headers = await courierHeaders();
  const query = new URLSearchParams({
    pickup_postcode: env.PICKUP_PIN,
    delivery_postcode: payload.billing_pincode,
    cod: payload.cod || payload.payment_method === "COD" ? "1" : "0",
    weight: String(payload.weight),
    ...(payload.length
      ? {
          length: String(payload.length),
          breadth: String(payload.breadth),
          height: String(payload.height),
        }
      : {}),
  });
  let rates;
  try {
    rates = await request(base + "courier/serviceability/?" + query, headers);
  } catch (e) {
    cached = null;
    throw e;
  }
  const list = rates.data?.available_courier_companies;
  if (!Array.isArray(list)) throw Error("Missing courier results");
  const days = list
    .map((x) => Number(x.estimated_delivery_days))
    .filter((n) => Number.isInteger(n) && n > 0 && n <= 90);
  return {
    available: list.length > 0,
    days: days.length ? Math.min(...days) : null,
  };
}
export async function ship(payload) {
  if (!(await serviceable(payload))) throw Error("No available courier");
  return submitParcel(payload);
}
export async function submitParcel(payload) {
  const headers = await courierHeaders();
  const r = await request(base + "orders/create/adhoc", headers, payload);
  if (!r.order_id || !r.shipment_id) throw Error("Check Shiprocket dashboard");
  return { order: r.order_id, shipment: r.shipment_id };
}
export async function notify(id, d, status) {
  const hi = d.lang === "hi",
    label = d.pickup
      ? hi
        ? {
            paid: "भुगतान हुआ",
            shipped: "पिकअप के लिए तैयार",
            delivered: "ले लिया गया",
            refunded: "रिफ़ंड हुआ",
          }[status] || status
        : { shipped: "ready for pickup", delivered: "picked up" }[status] ||
          status
      : hi
        ? {
            paid: "भुगतान हुआ",
            shipped: "भेज दिया गया",
            delivered: "पहुंच गया",
            refunded: "रिफ़ंड हुआ",
          }[status] || status
        : status;
  const recipient = env.SHOP_MODE === "test" ? env.TEST_EMAIL : d.email;
  if (!recipient || !env.RESEND_API_KEY || !env.MAIL_FROM)
    throw Error("Mail settings missing");
  const r = await request(
    "https://api.resend.com/emails",
    {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Idempotency-Key": id + "-" + status,
    },
    {
      from: env.MAIL_FROM,
      to: [recipient],
      subject: (d.brand || (hi ? "ऑर्डर" : "Order")) + " · " + label,
      text: [
        (hi ? "ऑर्डर " : "Order ") + id,
        (hi ? "स्थिति · " : "Status · ") + label,
        ...d.lines.map(
          (item) =>
            ((hi && item.nameHi) || item.name) +
            " · " +
            item.option +
            (item.variant === "roll" ? " m" : "") +
            " × " +
            item.qty +
            " · INR " +
            item.price * item.units,
        ),
        (hi ? "डिलीवरी ₹" : "Delivery INR ") + d.shipping,
        ...(d.discount ? [(hi ? "छूट ₹" : "Discount INR ") + d.discount] : []),
        (hi ? "कुल ₹" : "Total INR ") + d.total,
        d.tracking,
        env.PUBLIC_ORIGIN && env.PUBLIC_ORIGIN + "/?order=" + id,
        d.contact || env.STORE_CONTACT,
      ]
        .filter(Boolean)
        .join("\n"),
    },
  );
  if (!r.id) throw Error("Email not accepted");
}

export async function courierStatus(shipment) {
  const r = await request(
    base + "courier/track/shipment/" + encodeURIComponent(shipment),
    await courierHeaders(),
  );
  const track = r.tracking_data?.shipment_track?.[0];
  if (
    !track?.awb_code ||
    !track.current_status ||
    String(track.shipment_id) !== String(shipment)
  )
    throw Error("Waiting for matching shipment");
  return {
    awb: String(track.awb_code).slice(0, 60),
    state: String(track.current_status).slice(0, 90),
  };
}
export async function whatsapp(id, d, state) {
  if (
    env.SHOP_MODE !== "live" ||
    env.ENABLE_WHATSAPP !== "yes" ||
    !d.whatsappOptIn ||
    !/^v[0-9]+[.]0$/.test(env.WA_VERSION) ||
    !/^\d+$/.test(env.WA_PHONE_ID) ||
    !env.WA_TOKEN ||
    !env.WA_TEMPLATE
  )
    throw Error("WhatsApp unavailable");
  const result = await request(
    "https://graph.facebook.com/" +
      env.WA_VERSION +
      "/" +
      env.WA_PHONE_ID +
      "/messages",
    { Authorization: "Bearer " + env.WA_TOKEN },
    {
      messaging_product: "whatsapp",
      to: "91" + d.phone,
      type: "template",
      template: {
        name: env.WA_TEMPLATE,
        language: { code: env.WA_LANGUAGE || "en" },
        components: [
          {
            type: "body",
            parameters: [id, state.replaceAll("-", " ")].map((text) => ({
              type: "text",
              text,
            })),
          },
        ],
      },
    },
  );
  if (!result.messages?.[0]?.id) throw Error("Message unconfirmed");
}

export async function reversePickup(c, d) {
  const dest = JSON.parse(env.RETURN_ADDRESS_JSON || "{}");
  const lines = c.kind === "exchange" ? [d.lines[c.line]] : d.lines;
  const items = lines.map((l) => ({
    name: l.name + " " + l.option,
    sku: l.id + "-" + l.option,
    units: l.qty,
    selling_price: (l.price * l.units) / l.qty,
  }));
  const payload = {
    order_id: "R" + c.id.replaceAll("-", "").slice(0, 19),
    order_date: new Date(Date.now() + 19800000).toISOString().slice(0, 10),
    payment_method: "PREPAID",
    request_pickup: true,
    order_items: items,
    sub_total: items.reduce((n, l) => n + l.units * l.selling_price, 0),
    weight: Math.max(
      0.01,
      Math.ceil(lines.reduce((n, l) => n + l.grams, 0) / 10) / 100,
    ),
  };
  for (const k of ["length", "breadth", "height"]) {
    if (!(Number(dest[k]) >= 1 && Number(dest[k]) <= 500))
      throw Error("Check return box");
    payload[k] = Number(dest[k]);
  }
  for (const [prefix, a] of [
    ["pickup", d],
    ["shipping", dest],
  ]) {
    for (const [key, field] of Object.entries({
      customer_name: "name",
      address: "address",
      city: "city",
      state: "state",
      phone: "phone",
      pincode: "pin",
      email: "email",
    })) {
      if (!a[field]) throw Error("Check return address");
      payload[prefix + "_" + key] = a[field];
    }
    payload[prefix + "_country"] = "India";
    payload[prefix + "_last_name"] = "";
  }
  const reply = await request(
    base + "shipments/create/return-shipment",
    await courierHeaders(),
    payload,
  );
  const r = reply.data || reply;
  if (
    !r.shipment_id ||
    !r.awb_code ||
    !(Number(r.pickup_status) === 1 || r.pickup_scheduled_date)
  )
    throw Error("Review reverse booking");
  return String(r.awb_code);
}
export async function payoutLink(c, d, ref) {
  const auth = {
    Authorization:
      "Basic " +
      Buffer.from(env.RZX_KEY_ID + ":" + env.RZX_KEY_SECRET).toString("base64"),
  };
  const amount = Math.round(d.total * 100);
  const url = "https://api.razorpay.com/v1/payout-links";
  const r = await request(
    url + (ref ? "/" + encodeURIComponent(ref) : ""),
    auth,
    ref
      ? undefined
      : {
          account_number: env.RZX_ACCOUNT,
          amount,
          currency: "INR",
          purpose: "refund",
          description: "COD return " + c.id,
          receipt: c.id,
          contact: { name: d.name, email: d.email, contact: "+91" + d.phone },
          send_email: true,
          send_sms: false,
        },
  );
  if (
    !/^poutlk_[A-Za-z0-9]+$/.test(r.id) ||
    (ref && r.id !== ref) ||
    r.amount !== amount ||
    r.receipt !== c.id ||
    r.currency !== "INR" ||
    r.contact?.email?.toLowerCase() !== d.email.toLowerCase()
  )
    throw Object.assign(Error("Check payout reference"), { mismatch: true });
  return {
    ref: r.id,
    state:
      r.status === "processed"
        ? "processed"
        : ["issued", "pending", "processing"].includes(r.status)
          ? "pending"
          : "review",
  };
}
export async function reminderEmail(email, subject, text, key) {
  const result = await request(
    "https://api.resend.com/emails",
    { Authorization: "Bearer " + env.RESEND_API_KEY, "Idempotency-Key": key },
    { from: env.MAIL_FROM, to: [email], subject, text },
  );
  if (!result.id) throw Error("Mail unconfirmed");
}
