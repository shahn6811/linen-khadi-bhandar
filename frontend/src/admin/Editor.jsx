import { useState } from "react";
import { Camera, ImagePlus, Minus, Plus, X, ArrowLeft, ArrowRight } from "lucide-react";
import { prepareImage } from "./image.js";
import { money } from "../shared/money.js";
export function Editor({ item, template, run, busy, quick, dirty }) {
  const [p, set] = useState(
    item ||
      template || {
        id: "",
        name: "",
        price: "",
        fabric: true,
        active: true,
        stock: { roll: 0 },
        options: ["1.5", "2", "2.5"],
      },
  );
  const [variants, setVariants] = useState(p.options.join(", "));
  const [pairText, setPairText] = useState((p.pairWith || []).join(", "));
  const selected = variants
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const keys = p.fabric
    ? ["roll"]
    : [...new Set([...selected, ...Object.keys(item?.stock || {})])];
  const change = (patch) => {
    dirty.current = true;
    set((prev) => ({ ...prev, ...patch }));
  };
  const [reading, read] = useState(false),
    [error, err] = useState("");
  async function photo(file, extra = false) {
    if (!file) return;
    read(true);
    err("");
    try {
      const encoded = await prepareImage(file);
      if (extra) change({ gallery: [...(p.gallery || []), encoded] });
      else change({ photo: encoded.split(",")[1] });
    } catch (e) {
      err(e?.message || "Choose a JPG, PNG or WebP up to 20 MB.");
    } finally {
      read(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("product", {
          ...p,
          options: selected,
          pairWith: pairText
            .split(",")
            .map((v) => v.trim().toUpperCase())
            .filter(Boolean),
          rank: Number(p.rank || 0),
          original: item?.stock,
          weight: Number(p.weight || 0),
          color: p.color || "",
          price: Number(p.price),
          stock: Object.fromEntries(
            keys.map((k) => [k, Number(p.stock[k] || 0)]),
          ),
        });
      }}
    >
      {template && (
        <p>
          New listing. Set a unique SKU, upload a cover, check stock and enable
          visibility when ready.
        </p>
      )}
      {quick ? (
        <div className="mini">
          <img src={p.image} alt="" />
          <div>
            {p.name}
            <small>
              {p.id} · {money(p.price)}
              {p.fabric ? " / m" : ""}
            </small>
          </div>
        </div>
      ) : (
        <>
          <label className="upload">
            {p.photo || p.image ? (
              <img
                src={p.photo ? "data:image/jpeg;base64," + p.photo : p.image}
              />
            ) : (
              <ImagePlus />
            )}
            <span>
              {reading
                ? "Preparing photo…"
                : p.image || p.photo
                  ? "Replace photo"
                  : "Upload photo"}
              <small>JPG, PNG or WebP · up to 20 MB</small>
            </span>
            <input
              type="file"
              disabled={reading}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => photo(e.target.files[0])}
            />
          </label>
          <label className="camera">
            <Camera />
            Take cover photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={reading}
              onChange={(e) => photo(e.target.files[0])}
            />
          </label>
          <div className="thumbs">
            {p.gallery?.map((url, i) => (
              <div key={i} className="thumbItem" style={{ display: "grid", gap: 4 }}>
                <button
                  type="button"
                  aria-label={"Remove photo " + (i + 2)}
                  onClick={() =>
                    change({ gallery: p.gallery.filter((_, j) => i !== j) })
                  }
                >
                  <img src={url} alt="" />
                  <X />
                </button>
                {p.gallery.length > 1 && (
                  <div className="pair" style={{ justifyContent: "center", gap: 4 }}>
                    <button
                      type="button"
                      aria-label={`Move photo ${i + 2} left`}
                      disabled={i === 0}
                      onClick={() => {
                        const next = p.gallery.slice();
                        [next[i - 1], next[i]] = [next[i], next[i - 1]];
                        change({ gallery: next });
                      }}
                    >
                      <ArrowLeft size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move photo ${i + 2} right`}
                      disabled={i === p.gallery.length - 1}
                      onClick={() => {
                        const next = p.gallery.slice();
                        [next[i], next[i + 1]] = [next[i + 1], next[i]];
                        change({ gallery: next });
                      }}
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {(p.gallery?.length || 0) < 3 && (
              <label className="upload">
                <ImagePlus />
                Add detail photo
                <input
                  type="file"
                  aria-label="Add detail photo"
                  disabled={reading}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    photo(e.target.files[0], true);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="fields">
            <label>
              Product name
              <input
                required
                maxLength={90}
                value={p.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              SKU
              <input
                disabled={!!item}
                required
                pattern="[A-Z0-9][A-Z0-9_\-]{1,31}"
                placeholder="Unique product code"
                value={p.id}
                onChange={(e) => change({ id: e.target.value.toUpperCase() })}
              />
            </label>
            <label>
              Category
              <select
                disabled={!!item}
                value={p.fabric ? "fabric" : "garment"}
                onChange={(e) => {
                  setVariants(
                    e.target.value === "fabric" ? "1.5, 2, 2.5" : "S, M, L, XL",
                  );
                  change(
                    e.target.value === "fabric"
                      ? { fabric: true, stock: { roll: 0 } }
                      : { fabric: false, stock: { S: 0, M: 0, L: 0, XL: 0 } },
                  );
                }}
              >
                <option value="fabric">Fabric</option>
                <option value="garment">Ready-made</option>
              </select>
            </label>
            <label>
              Product type
              <input
                maxLength={40}
                placeholder={p.fabric ? "Linen fabric" : "Shirt"}
                value={p.kind || ""}
                onChange={(e) => change({ kind: e.target.value })}
              />
            </label>
            <label>
              Display order
              <input
                type="number"
                min="0"
                max="99999"
                value={p.rank ?? 0}
                onChange={(e) => change({ rank: e.target.value })}
              />
            </label>
            <label>
              Colour
              <input
                maxLength={50}
                value={p.color || ""}
                onChange={(e) => change({ color: e.target.value })}
              />
            </label>
            <label>
              Price (₹ / {p.fabric ? "metre" : "piece"})
              <input
                inputMode="numeric"
                type="number"
                required
                min="1"
                value={p.price}
                onChange={(e) => change({ price: e.target.value })}
              />
            </label>
            <label>
              Packed weight (g / {p.fabric ? "metre" : "piece"})
              <input
                type="number"
                min="0"
                value={p.weight || ""}
                onChange={(e) => change({ weight: e.target.value })}
              />
            </label>
          </div>
          <details>
            <summary>Product description, measurements & care</summary>
            {["description", "measurements", "care"].map((k, i) => (
              <label key={k}>
                {
                  [
                    "Description",
                    p.fabric ? "Width and composition" : "Size guide",
                    "Care instructions",
                  ][i]
                }
                <textarea
                  maxLength={1200}
                  rows={3}
                  value={p[k] || ""}
                  onChange={(e) => change({ [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Model &amp; fit note (optional)
              <input
                maxLength={180}
                placeholder={
                  p.fabric
                    ? "e.g., Styling reference photo · 44 in width"
                    : "e.g., Model is 5'9\" wearing M · Relaxed fit"
                }
                value={p.fitNote || ""}
                onChange={(e) => change({ fitNote: e.target.value })}
              />
            </label>
          </details>
          <details>
            <summary>Smart links, occasions &amp; cut options</summary>
            <label>
              Colour group code (optional)
              <input
                maxLength={40}
                placeholder="e.g., PURE-LINEN-KURTA"
                value={p.group || ""}
                onChange={(e) =>
                  change({ group: e.target.value.toUpperCase() })
                }
              />
            </label>
            <small>
              Give different colour SKUs the same group code to show colour
              swatches on the product page.
            </small>
            <label>
              Pair it with SKUs (up to 4, comma-separated)
              <input
                maxLength={140}
                placeholder="e.g., LKB2014, LKB2020"
                value={pairText}
                onChange={(e) => {
                  dirty.current = true;
                  setPairText(e.target.value);
                }}
              />
            </label>
            <fieldset>
              <legend>Occasions</legend>
              {[
                ["summer", "Summer Office"],
                ["festive", "Festive / Wedding"],
                ["daily", "Daily Wear"],
                ["gift", "Gift Ready"],
              ].map(([id, label]) => (
                <label className="toggle" key={id}>
                  <input
                    type="checkbox"
                    checked={(p.occasion || []).includes(id)}
                    onChange={(e) => {
                      const prev = p.occasion || [];
                      change({
                        occasion: e.target.checked
                          ? [...prev, id]
                          : prev.filter((x) => x !== id),
                      });
                    }}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {p.fabric && (
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={!!p.customCut}
                  onChange={(e) => change({ customCut: e.target.checked })}
                />
                Allow custom cut length (0.25 m steps)
              </label>
            )}
            <label className="toggle">
              <input
                type="checkbox"
                checked={!!p.swatchSku}
                onChange={(e) => change({ swatchSku: e.target.checked })}
              />
              Mark as fabric swatch / sample pack
            </label>
          </details>
        </>
      )}
      {!quick && (
        <>
          <small>
            Lower display numbers appear first. Customers can filter by product
            type.
          </small>
          <details>
            <summary>
              हिन्दी · Hindi product details{" "}
              {!p.hindi?.name?.trim() && (
                <span className="badge warn">Hindi missing</span>
              )}
            </summary>
            {[
              "name",
              "color",
              "kind",
              "description",
              "measurements",
              "care",
              "fitNote",
            ].map((k, i) => (
              <label key={k}>
                {["उत्पाद का नाम", "रंग", "प्रकार", "विवरण", "माप", "देखभाल", "मॉडल और फ़िट जानकारी"][i]}
                <textarea
                  rows={i < 3 || k === "fitNote" ? 1 : 3}
                  maxLength={k === "fitNote" ? 180 : i < 3 ? 90 : 1200}
                  value={p.hindi?.[k] || ""}
                  onChange={(e) =>
                    change({ hindi: { ...p.hindi, [k]: e.target.value } })
                  }
                />
              </label>
            ))}
          </details>
          <label className="variants">
            {p.fabric ? "Cut lengths in metres" : "Sizes shown in the shop"}
            <input
              value={variants}
              required
              maxLength={250}
              onChange={(e) => {
                dirty.current = true;
                setVariants(e.target.value);
              }}
            />
          </label>
          <small>
            {p.fabric
              ? "Separate lengths with commas. Use half-metre steps."
              : "Separate sizes with commas. Removed sizes retain their stock and are hidden from customers."}
          </small>
        </>
      )}
      <h3>Available stock</h3>
      <div className="sizes">
        {keys.map((k) => {
          const step = p.fabric ? (p.customCut ? 0.25 : 0.5) : 1;
          const adjust = (delta) =>
            change({
              stock: {
                ...p.stock,
                [k]: Math.max(
                  0,
                  Number((Number(p.stock[k] || 0) + delta).toFixed(2)),
                ),
              },
            });
          return (
            <div className="stepper" key={k}>
              <label htmlFor={"qty" + k}>
                {p.fabric
                  ? "Roll length (m)"
                  : k + (selected.includes(k) ? "" : " · Hidden")}
              </label>
              <button
                type="button"
                aria-label={"Decrease " + k}
                onClick={() => adjust(-step)}
                disabled={!Number(p.stock[k])}
              >
                <Minus />
              </button>
              <input
                id={"qty" + k}
                required
                type="number"
                inputMode={p.fabric ? "decimal" : "numeric"}
                min="0"
                max="100000"
                step={step}
                value={p.stock[k] ?? 0}
                onChange={(e) =>
                  change({ stock: { ...p.stock, [k]: e.target.value } })
                }
              />
              <button
                type="button"
                aria-label={"Increase " + k}
                onClick={() => adjust(step)}
              >
                <Plus />
              </button>
            </div>
          );
        })}
      </div>
      <small>
        {p.fabric
          ? "All cut lengths share this roll."
          : "Use a separate SKU for each colour."}
      </small>
      <label className="toggle">
        <input
          type="checkbox"
          checked={p.active}
          onChange={(e) => {
            if (
              item?.active &&
              !e.target.checked &&
              !window.confirm(
                "Hide this product from the shop? Past orders remain intact.",
              )
            )
              return;
            change({ active: e.target.checked });
          }}
        />{" "}
        Show in storefront
      </label>
      <div className="save">
        <button className="primary wide" disabled={busy || reading || !!error}>
          {busy
            ? "Saving…"
            : quick
              ? "Update stock"
              : item
                ? "Save changes"
                : "Create product"}
        </button>
      </div>
    </form>
  );
}
