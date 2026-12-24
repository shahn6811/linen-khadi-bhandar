import { origin } from "../config.mjs";
const e = process.env;
export async function findLink(id, total) {
  const response = await fetch(
    "https://api.razorpay.com/v1/payment_links?" +
      new URLSearchParams({ reference_id: id }),
    {
      headers: auth(),
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    },
  );
  if (response.status === 404) return null;
  if (!response.ok)
    throw Error("Razorpay lookup failed (HTTP " + response.status + ").");
  const result = await response.json();
  if (!Array.isArray(result.payment_links) || result.payment_links.length > 1)
    throw Error("Multiple Razorpay links found; review in Razorpay dashboard.");
  if (!result.payment_links.length) return null;
  const item = result.payment_links[0];
  validate(item, id, Math.round(total * 100));
  if (new URL(item.short_url).protocol !== "https:")
    throw Error("Invalid link");
  return { id: item.id, url: item.short_url };
}
function auth() {
  return {
    Authorization:
      "Basic " +
      Buffer.from(e.RAZORPAY_KEY_ID + ":" + e.RAZORPAY_KEY_SECRET).toString(
        "base64",
      ),
    "Content-Type": "application/json",
  };
}
function validate(d, id, amount) {
  if (
    d.reference_id !== id ||
    d.amount !== amount ||
    d.currency !== "INR" ||
    !/^plink_[a-zA-Z0-9]+$/.test(d.id)
  )
    throw Error("Payment mismatch");
}
export async function gateway(id, total, link, brand) {
  const amount = Math.round(total * 100);
  const res = await fetch(
    "https://api.razorpay.com/v1/payment_links" +
      (link ? "/" + encodeURIComponent(link) : ""),
    {
      method: link ? "GET" : "POST",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      headers: auth(),
      body: link
        ? undefined
        : JSON.stringify({
            amount,
            currency: "INR",
            reference_id: id,
            accept_partial: false,
            description: brand || "Store order",
            expire_by: Math.floor(Date.now() / 1000) + 1800,
            notify: { sms: false, email: false },
            ...(origin
              ? {
                  callback_url: origin + "/?order=" + id,
                  callback_method: "get",
                }
              : {}),
          }),
    },
  );
  if (!res.ok)
    throw Error("Razorpay check failed (HTTP " + res.status + ").");
  const d = await res.json();
  validate(d, id, amount);
  if (link) {
    if (d.id !== link) throw Error("Payment mismatch");
    if (d.status === "partially_paid") return "partially_paid";
    if (d.status === "paid" ? d.amount_paid !== amount : d.amount_paid !== 0)
      throw Error("Payment amount mismatch");
    return d.status;
  }
  if (new URL(d.short_url).protocol !== "https:") throw Error("Invalid link");
  return { id: d.id, url: d.short_url };
}
export async function cancelLink(id, total, link) {
  const amount = Math.round(total * 100);
  const res = await fetch(
    "https://api.razorpay.com/v1/payment_links/" +
      encodeURIComponent(link) +
      "/cancel",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      headers: auth(),
    },
  );
  if (!res.ok)
    throw Error("Razorpay cancellation failed (HTTP " + res.status + ").");
  const d = await res.json();
  validate(d, id, amount);
  if (d.id !== link) throw Error("Payment mismatch");
  return d.status;
}
