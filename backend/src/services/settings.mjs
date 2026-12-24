const defaultsFlags = {
  compare: false,
  coupons: false,
  guestCheckout: true,
  showMap: true,
  emailLogin: true,
  googleLogin: true,
  courierEstimate: true,
  cutCalculator: true,
  sizeFinder: true,
  textureLoupe: true,
  daylightVideo: true,
  voiceSearch: true,
  colourSwatches: true,
  occasionFilters: true,
  pairWith: true,
  swatchPromo: true,
  customCut: true,
  freeShippingBar: true,
  dispatchEstimate: true,
  giftMode: true,
  buyAgain: true,
};
import { publicPolicy } from "./operations.mjs";
import { db, transaction } from "../db.mjs";
import { requireValue } from "../validation.mjs";
import { mode, shipping, pins, contact, policies, online } from "../config.mjs";
import { photoFromDataURL, removePhoto } from "./media.mjs";

import { defaults } from "./defaults.mjs";
const stored = async () =>
  JSON.parse(
    (await db.prepare("SELECT data FROM settings WHERE id=1").get())?.data || "{}",
  );
export async function settings() {
  const { delivery, ...values } = await stored();
  return {
    ...defaults,
    contact: contact || "",
    policies: policies || "",
    ...values,
    features: { ...defaultsFlags, ...values.features },
    googleReady: !!(
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.PUBLIC_ORIGIN
    ),
    mode,
    ...(delivery?.[mode] || { shipping, pins: online ? pins : [] }),
  };
}
const pickText = (data, key, max, optional = false) => {
  const value = data[key];
  requireValue(
    typeof value === "string" &&
      value.length <= max &&
      (optional || value.trim()),
    "Check " + key + " (up to " + max + " characters).",
  );
  return value.trim();
};
export async function saveSettings(input) {
  return transaction(async () => {
    const current = await settings();
    requireValue(
      input.version === current.version,
      "Store settings changed. Refresh and try again.",
    );
    const { shipping, pins, paused, banners } = input;
    requireValue(
      Number.isSafeInteger(shipping) && shipping >= 0 && shipping <= 100000,
      "Check delivery fee.",
    );
    requireValue(
      Array.isArray(pins) &&
        pins.length <= 10000 &&
        (!online || pins.length) &&
        pins.every((v) => typeof v === "string" && /^[1-9]\d{5}$/.test(v)),
      "Use six-digit delivery PIN codes.",
    );
    requireValue(
      typeof paused === "boolean" &&
        Array.isArray(banners) &&
        banners.length === 2,
      "Check storefront settings.",
    );
    const whatsapp = pickText(
      { whatsapp: input.whatsapp ?? current.whatsapp ?? "" },
      "whatsapp",
      15,
      true,
    );
    requireValue(
      !whatsapp || /^91[6-9][0-9]{9}$/.test(whatsapp),
      "Use 91 followed by the ten-digit WhatsApp number.",
    );
    const features = { ...current.features };
    for (const k of Object.keys(defaultsFlags)) {
      if (input.features && Object.hasOwn(input.features, k)) {
        requireValue(
          typeof input.features[k] === "boolean",
          "Check feature settings.",
        );
        features[k] = input.features[k];
      }
    }
    const phone = String(input.phone ?? current.phone ?? "").trim(),
      supportEmail = String(
        input.supportEmail ?? current.supportEmail ?? "",
      ).trim(),
      mapUrl = String(input.mapUrl ?? current.mapUrl ?? "").trim();
    requireValue(
      !phone || /^\+?[0-9 ()-]{7,24}$/.test(phone),
      "Check phone number.",
    );
    requireValue(
      !supportEmail ||
        (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail) &&
          supportEmail.length <= 180),
      "Check email address.",
    );
    requireValue(
      !mapUrl ||
        (mapUrl.length <= 600 &&
          /^https:\/\/(?:share\.google\/|maps\.app\.goo\.gl\/|(?:www\.)?google\.com\/maps[/?]|maps\.google\.com\/)/i.test(
            mapUrl,
          )),
      "Use a Google Maps location link.",
    );
    const data = {
      features,
      phone,
      supportEmail,
      mapUrl,
      whatsapp,
      hindiStory: pickText(
        { h: input.hindiStory ?? current.hindiStory ?? "" },
        "h",
        2000,
        true,
      ),
      hindiPolicies: pickText(
        { h: input.hindiPolicies ?? current.hindiPolicies ?? "" },
        "h",
        6000,
        true,
      ),
      spotlight: current.spotlight,
      version: current.version + 1,
      paused,
      brand: pickText(input, "brand", 40),
      location: pickText(input, "location", 180, true),
      hours: pickText(
        { h: input.hours ?? current.hours ?? "" },
        "h",
        120,
        true,
      ),
      contact: pickText(input, "contact", 180, mode !== "live"),
      policies: pickText(input, "policies", 6000, mode !== "live"),
      announcement: pickText(input, "announcement", 100, true),
      hindiAnnouncement: pickText(
        { h: input.hindiAnnouncement ?? current.hindiAnnouncement ?? "" },
        "h",
        100,
        true,
      ),
      story: pickText(input, "story", 2000),
      delivery: {
        ...(await stored()).delivery,
        [mode]: { shipping, pins: [...new Set(pins)] },
      },
      banners: await Promise.all(
        banners.map(async (banner, i) => {
          const old = current.banners[i];
          let image = old.image;
          if (banner.image !== image) {
            image = banner.image === "" ? "" : await photoFromDataURL(banner.image);
            await removePhoto(old.image);
          }
          requireValue([0, 1, 2].includes(banner.target), "Select a collection.");
          return {
            image,
            preview: !!old.preview && image === old.image,
            title: pickText(banner, "title", 42),
            emphasis: pickText(banner, "emphasis", 42, true),
            caption: pickText(banner, "caption", 55),
            description: pickText(banner, "description", 130),
            button: pickText(banner, "button", 30),
            target: banner.target,
          };
        }),
      ),
    };
    await db.prepare("INSERT OR REPLACE INTO settings VALUES(1,?)").run(
      JSON.stringify(data),
    );
  });
}

// Home merchandising is versioned separately from checkout terms.
export async function saveSpotlight({ version, ids }) {
  return transaction(async () => {
    const current = await stored();
    requireValue(
      (current.spotlight?.version ?? 0) === version,
      "Slider changed. Refresh the list and try again.",
    );
    requireValue(
      Array.isArray(ids) && ids.length <= 6 && new Set(ids).size === ids.length,
      "Choose up to six different products.",
    );
    const find = db.prepare("SELECT 1 FROM inventory WHERE id=?");
    for (const id of ids) {
      requireValue(typeof id === "string" && await find.get(id), "Check your selected products.");
    }
    current.spotlight = { ids, version: version + 1 };
    await db.prepare("INSERT OR REPLACE INTO settings VALUES(1,?)").run(
      JSON.stringify(current),
    );
  });
}
export const phoneLoginReady = () =>
  mode === "demo" ||
  !!(
    (process.env.MSG91_AUTH_KEY && process.env.MSG91_OTP_TEMPLATE_ID) ||
    (process.env.WA_OTP_TEMPLATE &&
      process.env.WA_TOKEN &&
      process.env.WA_PHONE_ID &&
      /^v[0-9]+[.]0$/.test(process.env.WA_VERSION || ""))
  );
export async function customerSettings(visible = []) {
  const { spotlight, ...config } = await settings();
  const active = new Set(visible.map((p) => p.id));
  return {
    ...config,
    phoneLoginReady: phoneLoginReady(),
    whatsappAlerts:
      mode === "live" &&
      process.env.ENABLE_WHATSAPP === "yes" &&
      !!process.env.WA_TEMPLATE &&
      !!process.env.WA_TOKEN &&
      !!process.env.WA_PHONE_ID &&
      !!process.env.WA_VERSION,
    fulfilment: await publicPolicy(),
    arrivals: (await db
      .prepare("SELECT id FROM inventory ORDER BY rowid DESC")
      .all())
      .filter((r) => active.has(r.id))
      .slice(0, 10)
      .map((r) => r.id),
    featured: (spotlight?.ids || []).filter((id) => active.has(id)),
  };
}
