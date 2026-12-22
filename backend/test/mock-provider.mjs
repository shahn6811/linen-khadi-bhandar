// Loaded only in the isolated test server.
if (
  process.env.SHOP_MODE !== "test" ||
  process.env.RAZORPAY_KEY_SECRET !== "fixture"
)
  throw Error("Test fixture only");
let link, refund;
globalThis.fetch = async (url, options) => {
  const body = options.body && JSON.parse(options.body);
  if (url.endsWith("/payment_links")) {
    link = {
      ...body,
      id: "plink_fixture",
      short_url: "https://example.test/checkout",
      status: "paid",
      amount_paid: body.amount,
      payments: [{ amount: body.amount, payment_id: "pay_fixture" }],
    };
    return Response.json(link);
  }
  if (url.endsWith("/payment_links/plink_fixture")) return Response.json(link);
  if (
    url.endsWith("/payments/pay_fixture/refund") &&
    options.headers["X-Refund-Idempotency"] === link.reference_id
  ) {
    refund = {
      id: "rfnd_fixture",
      payment_id: "pay_fixture",
      amount: body.amount,
      currency: "INR",
      status: "processed",
    };
    return Response.json(refund);
  }
  if (url.endsWith("/emails") && body.to[0] === "test@example.test")
    return Response.json({ id: "mail" });
  throw Error("Unexpected provider URL");
};
