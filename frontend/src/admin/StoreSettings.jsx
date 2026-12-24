import { hi } from "../shared/words.js";
import { useState } from "react";
import { ImagePlus, Save } from "lucide-react";
import { prepareImage } from "./image.js";

export function StoreSettings({ item, run, busy, dirty }) {
  const [form, setForm] = useState({ ...item, pins: item.pins.join(", ") });
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const change = (patch) => {
    dirty.current = true;
    setForm((prev) => ({ ...prev, ...patch }));
  };
  const update = (i, patch) => {
    dirty.current = true;
    setForm((prev) => ({
      ...prev,
      banners: prev.banners.map((b, index) =>
        i === index ? { ...b, ...patch } : b,
      ),
    }));
  };
  async function upload(file, i) {
    if (!file) return;
    setReading(true);
    setError("");
    try {
      update(i, { image: await prepareImage(file) });
    } catch (e) {
      setError(e?.message || "Choose a JPG, PNG or WebP file under 20 MB.");
    } finally {
      setReading(false);
    }
  }
  const field = (key, label, max, rows = 0, required = false) => {
    const Tag = rows ? "textarea" : "input";
    return (
      <label>
        {label}
        <Tag
          rows={rows || undefined}
          value={form[key] ?? ""}
          maxLength={max}
          required={required}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      </label>
    );
  };
  function submit(event) {
    event.preventDefault();
    if (
      form.paused &&
      !item.paused &&
      !window.confirm(
        "Pause checkout across the entire store? Shoppers will not be able to place orders.",
      )
    )
      return;
    run("settings", {
      ...form,
      shipping: Number(form.shipping),
      pins: form.pins.split(/[,\s]+/).filter(Boolean),
    });
  }
  return (
    <form className="settings" onSubmit={submit}>
      <p>
        Save to publish changes to the shop. Open pages refresh automatically.
      </p>
      <h3>Shop details</h3>
      {field("brand", "Shop name", 40, 0, true)}
      {field("location", "Shop location", 180)}
      {field("hours", hi ? "खुलने का समय" : "Opening hours", 120)}
      {field("mapUrl", hi ? "Google Maps लिंक" : "Google Maps listing URL (https://maps.app.goo.gl/...)", 600)}
      {field("phone", hi ? "दुकान का फ़ोन" : "Public shop phone", 24)}
      {field("supportEmail", hi ? "सहायता ईमेल" : "Support email", 180)}
      <fieldset>
        <legend>{hi ? "दुकान की सुविधाएँ" : "Shopping features"}</legend>
        {Object.entries({
          compare: ["Compare products", "उत्पाद तुलना"],
          coupons: ["Allow coupons", "कूपन"],
          guestCheckout: ["Guest checkout", "बिना लॉगिन खरीदारी"],
          showMap: ["Google Maps link", "नक्शा"],
          emailLogin: ["Email sign-in codes", "ईमेल कोड"],
          googleLogin: ["Google sign-in", "Google से लॉगिन"],
          courierEstimate: ["Courier estimates", "डिलीवरी अनुमान"],
        }).map(([k, l]) => (
          <label className="toggle" key={k}>
            <input
              type="checkbox"
              checked={!!form.features?.[k]}
              onChange={(e) =>
                change({
                  features: { ...form.features, [k]: e.target.checked },
                })
              }
            />
            {l[hi ? 1 : 0]}
          </label>
        ))}
        {!item.googleReady && (
          <small>
            {hi
              ? "Google सेटअप बाकी है"
              : "Google sign-in needs provider configuration."}
          </small>
        )}
      </fieldset>
      <fieldset>
        <legend>{hi ? "स्मार्ट दुकान सुविधाएँ" : "Smart shop features"}</legend>
        {(() => {
          const smartFlags = {
            cutCalculator: ["Fabric cut calculator", "कपड़ा लंबाई कैलकुलेटर"],
            sizeFinder: ["Size finder quiz", "साइज़ फ़ाइंडर"],
            textureLoupe: ["2.5× fabric weave magnifier", "2.5× बुनावट ज़ूम"],
            daylightVideo: ["WhatsApp daylight video link", "WhatsApp वीडियो लिंक"],
            voiceSearch: ["Voice search (mic)", "बोलकर खोजें (माइक)"],
            colourSwatches: ["Colour swatches & filters", "रंग स्वैच और फ़िल्टर"],
            occasionFilters: ["Occasion filter pills", "अवसर फ़िल्टर"],
            pairWith: ["Pair it with / Add both", "साथ में जोड़ें सुझाव"],
            swatchPromo: ["Swatch / sample pack prompt", "स्वैच पैक सुझाव"],
            customCut: ["Custom cut length (0.25 m)", "कस्टम लंबाई (0.25 m)"],
            freeShippingBar: ["Free-shipping progress bar", "मुफ़्त डिलीवरी बार"],
            dispatchEstimate: ["IST dispatch / pickup estimator", "डिस्पैच / पिकअप समय अनुमान"],
            giftMode: ["Gift order & hidden-price slip", "उपहार ऑर्डर (कीमत छिपाएँ)"],
            buyAgain: ["Buy again & tailoring note", "फिर खरीदें व सिलाई नोट"],
          };
          const setAll = (val) =>
            change({
              features: {
                ...form.features,
                ...Object.fromEntries(Object.keys(smartFlags).map((k) => [k, val])),
              },
            });
          return (
            <>
              <div className="pair">
                <button type="button" className="outline" onClick={() => setAll(true)}>
                  {hi ? "सभी चालू करें" : "Turn all on"}
                </button>
                <button type="button" className="outline" onClick={() => setAll(false)}>
                  {hi ? "सभी बंद करें" : "Turn all off"}
                </button>
              </div>
              {Object.entries(smartFlags).map(([k, l]) => (
                <label className="toggle" key={k}>
                  <input
                    type="checkbox"
                    checked={form.features?.[k] !== false}
                    onChange={(e) =>
                      change({
                        features: { ...form.features, [k]: e.target.checked },
                      })
                    }
                  />
                  {l[hi ? 1 : 0]}
                </label>
              ))}
            </>
          );
        })()}
      </fieldset>
      {field("contact", "Customer care contact", 180, 0, item.mode === "live")}
      {field("announcement", "Announcement", 100)}
      <small>{(form.announcement || "").length}/100 · Empty hides the bar on live store.</small>
      {field("hindiAnnouncement", "घोषणा (हिन्दी)", 100)}
      {field("story", "Our story", 2000, 4, true)}
      {field("whatsapp", "WhatsApp number (91 + 10 digits)", 12)}
      {field("hindiStory", "हमारी कहानी", 2000, 3)}
      {field("hindiPolicies", "डिलीवरी और वापसी की शर्तें", 6000, 4)}
      <h3>Home page</h3>
      <p>
        Choose a landscape photo with the subject on the right. Check the crop
        on your phone. Leave blank to display the clean gradient banner.
      </p>
      {form.banners.map((banner, i) => (
        <details key={i}>
          <summary>
            Banner {i + 1} · {banner.title}
          </summary>
          {banner.preview && banner.image && (
            <small>Preview photo · Replace or remove before launch.</small>
          )}
          {banner.image && (
            <img
              className="landscape"
              src={banner.image}
              alt={"Banner " + (i + 1)}
            />
          )}
          <div className="picture-actions">
            <label className="upload">
              <ImagePlus />
              {banner.image ? "Change photo" : "Add photo"}
              <input
                type="file"
                aria-label={"Banner " + (i + 1) + " photo"}
                accept="image/jpeg,image/png,image/webp"
                disabled={reading || busy}
                onChange={(e) => {
                  upload(e.target.files[0], i);
                  e.target.value = "";
                }}
              />
            </label>
            {banner.image && (
              <button
                type="button"
                disabled={reading || busy}
                onClick={() => update(i, { image: "" })}
              >
                Remove
              </button>
            )}
          </div>
          {[
            ["caption", "Collection label", 55],
            ["title", "Headline", 42],
            ["emphasis", "Italic phrase in headline", 42],
            ["description", "Short description", 130],
            ["button", "Button text", 30],
          ].map(([key, label, max]) => (
            <label key={key}>
              {label}
              <input
                required={key !== "emphasis"}
                maxLength={max}
                value={banner[key]}
                onChange={(e) => update(i, { [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Button opens
            <select
              value={banner.target}
              onChange={(e) => update(i, { target: Number(e.target.value) })}
            >
              <option value="0">All pieces</option>
              <option value="1">Fabrics</option>
              <option value="2">Ready-made</option>
            </select>
          </label>
        </details>
      ))}
      <h3>Delivery &amp; checkout</h3>
      <p>
        Delivery fees and PIN codes are saved separately for preview, test and
        live stores.
      </p>
      <label>
        Shipping per order (₹)
        <input
          type="number"
          min="0"
          max="100000"
          required
          value={form.shipping}
          onChange={(e) => change({ shipping: e.target.value })}
        />
      </label>
      {field("pins", "Delivery PIN codes", 80000, 2, item.mode !== "demo")}
      <small>
        Separate codes with commas. Leave blank to allow any valid PIN in
        preview.
      </small>
      {field(
        "policies",
        "Delivery, returns & privacy policies",
        6000,
        6,
        item.mode === "live",
      )}
      <label className="toggle">
        <input
          type="checkbox"
          checked={form.paused}
          onChange={(e) => change({ paused: e.target.checked })}
        />
        Pause checkout
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="save">
        <button className="primary wide" disabled={busy || reading}>
          <Save />
          {reading
            ? "Preparing photo…"
            : busy
              ? "Publishing…"
              : "Save store settings"}
        </button>
      </div>
    </form>
  );
}
