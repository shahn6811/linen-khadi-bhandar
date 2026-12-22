const e = process.env;
export const mode = e.SHOP_MODE || "demo",
  origin = e.PUBLIC_ORIGIN || "",
  shipping = mode === "demo" ? 0 : Number(e.SHIPPING_INR),
  pins = (e.DELIVERY_PINS || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean),
  contact = e.STORE_CONTACT,
  policies = e.STORE_POLICIES;
if (!["demo", "test", "live"].includes(mode)) throw Error("Invalid SHOP_MODE");
if (
  origin &&
  (new URL(origin).origin !== origin ||
    !origin.startsWith("https://") ||
    mode === "demo")
)
  throw Error("Use an HTTPS origin in gateway mode only");
if (e.NODE_ENV === "production" && mode !== "live")
  throw Error("Production requires live configuration");
if (mode === "live" && (!origin || e.LAUNCH_APPROVED !== "yes"))
  throw Error("Complete launch review and store settings");
if (
  mode !== "demo" &&
  (!e.RAZORPAY_KEY_ID?.startsWith("rzp_" + mode + "_") ||
    !e.RAZORPAY_KEY_SECRET ||
    !Number.isSafeInteger(shipping) ||
    shipping < 0 ||
    !e.SHIPPING_INR?.trim() ||
    !pins.length ||
    !pins.every((p) => /^[1-9]\d{5}$/.test(p)))
)
  throw Error("Configure matching Razorpay keys, shipping and PINs");
if (mode === "test" && origin && !e.RAZORPAY_WEBHOOK_SECRET?.trim())
  throw Error("Configure the staging webhook secret.");
export const online = mode !== "demo";
export const port = Number(e.PORT || 4174);
