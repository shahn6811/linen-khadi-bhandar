import { useRef, useEffect, useState } from "react";
import { productTitle } from "./Edit.jsx";
import { Delivery } from "./Delivery.jsx";
import { Fit } from "./Aftercare.jsx";
import {
  ZoomIn,
  X,
  Copy,
  Share2,
  ChevronLeft,
  ChevronRight,
  Video,
  Sparkles,
  Plus,
} from "lucide-react";
import { money } from "../shared/money.js";
import { hi } from "../shared/words.js";
import { units, options, isCustomCut } from "./variants.js";
import { Feedback } from "./Account.jsx";
import {
  CutCalculator,
  SizeFinder,
  TextureLoupe,
  DispatchEstimator,
  colorHex,
} from "./SmartTools.jsx";
export function ProductDetails({
  account,
  p,
  products = [],
  onOpenProduct,
  config,
  photo,
  zoom,
  setZoom,
  setPhoto,
  opt,
  setOption,
  available,
  remaining,
  adjust,
  show,
  heart,
  setCopied,
  copied,
  pin,
  setPin,
  quick,
  offline,
  setError,
  onAuthRedirect,
}) {
  const start = useRef(null);
  const [customVal, setCustomVal] = useState(() =>
    isCustomCut(p, opt) ? opt : "",
  );
  useEffect(() => {
    if (isCustomCut(p, opt)) setCustomVal(opt);
  }, [p, opt]);
  const f = config?.features || {};
  const gallery = p ? [p.image, ...(p.gallery || [])] : [];
  const colourSiblings =
    f.colourSwatches !== false && p.group
      ? products.filter((x) => x.active && x.group === p.group)
      : [];
  const pairedItems =
    f.pairWith !== false
      ? (p.pairWith || [])
          .map((id) => products.find((x) => x.active && x.id === id && x.id !== p.id))
          .filter(Boolean)
      : [];
  const swatchPack =
    f.swatchPromo !== false && p.fabric && !p.swatchSku
      ? products.find(
          (x) =>
            x.active &&
            x.swatchSku &&
            x.id !== p.id &&
            options(x).some((o) => available(x, o)),
        )
      : null;
  useEffect(() => {
    if (!zoom || gallery.length < 2) return;
    const onKey = (e) => {
      if (e.key === "ArrowRight")
        setPhoto((v) => (v + 1) % gallery.length);
      if (e.key === "ArrowLeft")
        setPhoto((v) => (v - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, gallery.length, setPhoto]);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(t);
  }, [copied, setCopied]);
  const shareUrl = (() => {
    try {
      const u = new URL(location.href);
      u.searchParams.set("product", p.id);
      if (opt) u.searchParams.set("variant", opt);
      return u.toString();
    } catch {
      return location.href;
    }
  })();
  const linePrice = units(p, opt) * p.price;

  return (
    <div className="spread">
      <div
        className="gallery"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const distance = e.changedTouches[0].clientX - start.current;
          if (gallery.length > 1 && Math.abs(distance) > 50)
            setPhoto(
              (photo + (distance < 0 ? 1 : -1) + gallery.length) %
                gallery.length,
            );
        }}
      >
        {f.textureLoupe !== false ? (
          <TextureLoupe
            src={gallery[photo] || p.image}
            alt={p.name}
            onClick={() => setZoom(true)}
          />
        ) : (
          <button
            className="zoom"
            aria-label="Enlarge photo"
            onClick={() => setZoom(true)}
          >
            <img className="photo" src={gallery[photo] || p.image} alt={p.name} />
            <ZoomIn />
          </button>
        )}
        {gallery.length > 1 && (
          <div className="thumbs">
            {gallery.map((url, i) => (
              <button
                className={photo === i ? "current" : ""}
                key={i}
                onClick={() => setPhoto(i)}
                aria-label={"Photo " + (i + 1)}
              >
                <img alt="" src={url} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="info">
        <div className="meta">
          {p.fabric ? "Fabric" : "Ready-made"} · {p.id}
          {p.sample ? " · Sample" : ""}
        </div>
        <h2>{productTitle(p)}</h2>
        {p.fabric && (
          <p className="cutNotice">
            Unstitched fabric · Any garment shown is a styling reference.
          </p>
        )}
        <strong>
          {money(p.price)} {p.fabric ? "/ metre" : ""}
        </strong>
        {p.color && <p>Colour · {p.color}</p>}
        {colourSiblings.length > 1 && (
          <div className="colorGroup" aria-label={hi ? "अन्य रंग" : "More colours"}>
            <small>
              {hi
                ? `${colourSiblings.length} रंगों में उपलब्ध`
                : `Also in ${colourSiblings.length} colours`}
            </small>
            <div className="swatchRow">
              {colourSiblings.map((sib) => {
                const active = sib.id === p.id;
                return (
                  <button
                    key={sib.id}
                    type="button"
                    aria-pressed={active}
                    className={`swatchBtn${active ? " active" : ""}`}
                    onClick={() => !active && onOpenProduct?.(sib)}
                  >
                    <span
                      className="swatchDot"
                      style={{ backgroundColor: colorHex(sib.color) }}
                    />
                    <span>{sib.color || sib.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <p className="prose">{p.description}</p>
        <div className="sizeLabel">
          <p>{p.fabric ? "Select cut length" : "Select size"}</p>
          <button
            onClick={(e) => {
              const el = e.currentTarget
                .closest(".info")
                .querySelector("details");
              el.open = true;
              el.scrollIntoView({ block: "center" });
            }}
          >
            {p.fabric ? "Fabric details" : "Size guide"} ↗
          </button>
        </div>
        <div className="bar">
          {options(p).map((o) => {
            const ok = available(p, o);
            return (
              <button
                key={o}
                disabled={!ok}
                aria-label={`${o}${p.fabric ? " m" : ""}${ok ? "" : hi ? " · उपलब्ध नहीं" : " · sold out"}`}
                aria-pressed={o === opt}
                className={o === opt ? "active" : ""}
                style={!ok ? { textDecoration: "line-through", opacity: 0.55 } : undefined}
                onClick={() => setOption(o)}
              >
                {o}
                {p.fabric ? " m" : ""}
              </button>
            );
          })}
        </div>
        <small className="stockText">
          {Number(Math.max(0, remaining(p, opt)).toFixed(2))}{" "}
          {p.fabric ? "m left on roll" : "available in this size"}
        </small>
        {f.customCut !== false && p.fabric && p.customCut && (
          <div className="customCutBox">
            <label>
              <span>
                {hi
                  ? "कस्टम लंबाई (0.25 m के अंतर में, 0.5–25 m)"
                  : "Custom cut length (0.25 m steps, 0.5–25 m)"}
              </span>
              <div className="customCutRow">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.5"
                  max="25"
                  step="0.25"
                  placeholder="e.g., 1.75"
                  value={customVal}
                  onChange={(e) => setCustomVal(e.target.value)}
                />
                <button
                  type="button"
                  className="outline"
                  onClick={() => {
                    const n = Number(customVal);
                    const normalized = Number.isFinite(n)
                      ? String(Math.round(n * 4) / 4)
                      : "";
                    if (!isCustomCut(p, normalized)) {
                      setError(
                        hi
                          ? "0.5 से 25 मीटर के बीच 0.25 m के चरण में मान दर्ज करें।"
                          : "Enter a length between 0.5 and 25 m in 0.25 m steps.",
                      );
                      return;
                    }
                    setError("");
                    setOption(normalized);
                    setCustomVal(normalized);
                  }}
                >
                  {hi ? "लागू करें" : "Apply"}
                </button>
              </div>
            </label>
            {isCustomCut(p, opt) && (
              <small className="customCutActive">
                {hi
                  ? `चुनी गई कस्टम लंबाई: ${opt} m · ${money(units(p, opt) * p.price)}`
                  : `Selected custom cut: ${opt} m · ${money(units(p, opt) * p.price)}`}
              </small>
            )}
          </div>
        )}
        {p.fitNote && (
          <p className="cutNotice" role="note">
            {p.fitNote}
          </p>
        )}
        {p.fabric
          ? f.cutCalculator !== false && (
              <CutCalculator p={p} setOption={setOption} remaining={remaining} />
            )
          : f.sizeFinder !== false && (
              <SizeFinder p={p} setOption={setOption} available={available} />
            )}
        {f.dispatchEstimate !== false && (
          <DispatchEstimator config={config} pickup={false} />
        )}
        <label className="checkpin">
          Delivery PIN
          <input
            aria-label="Delivery PIN"
            placeholder="6 digits"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ""))}
          />
        </label>
        <Delivery
          {...{ config, pin }}
          grams={Math.ceil(p.weight * units(p, opt))}
        />
        <div className="purchase">
          <button
            className="primary"
            disabled={!available(p, opt)}
            onClick={() => {
              adjust(p.id, opt, 1);
              show("Your bag");
            }}
          >
            {available(p, opt)
              ? "Add to bag · " + money(units(p, opt) * p.price)
              : "Unavailable"}
          </button>
          <button
            className="express"
            disabled={!available(p, opt) || offline || config.paused}
            onClick={quick}
          >
            Buy now
          </button>
          {heart(p)}
        </div>
        <a
          className="enquiry"
          target="_blank"
          rel="noopener noreferrer"
          href={
            "https://wa.me/" +
            (config.whatsapp || "") +
            "?text=" +
            encodeURIComponent(
              (hi
                ? "इस उत्पाद के बारे में बताएं"
                : "Please tell me about") +
                " " +
                productTitle(p) +
                " (" +
                p.id +
                ") " +
                opt +
                (p.fabric ? " m" : "") +
                " · " +
                money(linePrice) +
                " " +
                shareUrl,
            )
          }
        >
          {config.whatsapp ? "Ask on WhatsApp" : "Share on WhatsApp"}
        </a>
        {f.daylightVideo !== false && config.whatsapp && (
          <a
            className="videoReq"
            target="_blank"
            rel="noopener noreferrer"
            href={
              "https://wa.me/" +
              config.whatsapp +
              "?text=" +
              encodeURIComponent(
                (hi
                  ? "कृपया इस उत्पाद का 10-सेकंड का दिन की रोशनी वाला वीडियो भेजें:"
                  : "Please share a 10-sec daylight video of:") +
                  " " +
                  productTitle(p) +
                  " (" +
                  p.id +
                  (p.color ? ", " + p.color : "") +
                  ") " +
                  opt +
                  (p.fabric ? " m" : "") +
                  " " +
                  shareUrl,
              )
            }
          >
            <Video size={15} />
            <span>
              {hi
                ? "दिन की रोशनी में 10-सेकंड का वीडियो मँगवाएँ"
                : "Request a 10-sec daylight video on WhatsApp"}
            </span>
          </a>
        )}
        {swatchPack && (
          <div className="swatchPromo">
            <Sparkles size={16} />
            <div>
              <strong>
                {hi
                  ? "पहले कपड़ा छूकर देखें"
                  : "Feel the fabric before ordering"}
              </strong>
              <small>
                {productTitle(swatchPack)} · {money(swatchPack.price)}
              </small>
            </div>
            <button
              type="button"
              className="outline"
              onClick={() => onOpenProduct?.(swatchPack)}
            >
              {hi ? "देखें" : "View"} →
            </button>
          </div>
        )}
        {pairedItems.length > 0 && (
          <section className="pairSection">
            <h3>{hi ? "इसके साथ मैच करें" : "Pair it with"}</h3>
            {pairedItems.map((pair) => {
              const pairOpt = options(pair).find((o) => available(pair, o));
              const canBoth =
                !offline &&
                !config.paused &&
                available(p, opt) &&
                Boolean(pairOpt);
              return (
                <div className="pairCard" key={pair.id}>
                  <img
                    src={pair.image}
                    alt={productTitle(pair)}
                    loading="lazy"
                    onClick={() => onOpenProduct?.(pair)}
                  />
                  <div>
                    <button
                      type="button"
                      className="pairTitle"
                      onClick={() => onOpenProduct?.(pair)}
                    >
                      {productTitle(pair)}
                    </button>
                    <small>
                      {money(pair.price)}
                      {pair.fabric ? " / m" : ""}
                      {pairOpt ? " · " + pairOpt + (pair.fabric ? " m" : "") : ""}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="outline pairAddBtn"
                    disabled={!canBoth}
                    onClick={() => {
                      adjust(p.id, opt, 1);
                      adjust(pair.id, pairOpt, 1);
                      show("Your bag");
                    }}
                  >
                    <Plus size={14} />{" "}
                    {hi ? "दोनों जोड़ें" : "Add both"}
                  </button>
                </div>
              );
            })}
          </section>
        )}
        {[
          [
            p.fabric ? "Fabric details" : "Size guide",
            p.measurements ||
              (p.fabric
                ? "Each quantity is a separate cut from the same roll."
                : "Check measurements with the shop before ordering."),
          ],
          ["Care instructions", p.care],
          [
            "Delivery & returns",
            config?.policies || "Preview only. No items will be shipped.",
          ],
        ].map(
          ([title, body]) =>
            body && (
              <details key={title}>
                <summary>{title}</summary>
                <p className="prose">{body}</p>
                {title === "Size guide" && <Fit p={p} />}
              </details>
            ),
        )}
        <Feedback {...{ p, account, show, onAuthRedirect }} />
        <div className="pair">
          <button
            className="copy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                setCopied(true);
              } catch {
                try {
                  const ta = document.createElement("textarea");
                  ta.value = shareUrl;
                  ta.style.position = "fixed";
                  ta.style.opacity = "0";
                  document.body.appendChild(ta);
                  ta.select();
                  const ok = document.execCommand("copy");
                  ta.remove();
                  if (!ok) throw Error();
                  setCopied(true);
                } catch {
                  setError("Copy the link from the address bar.");
                }
              }
            }}
          >
            <Copy size={15} /> {copied ? "Link copied" : "Copy product link"}
          </button>
          {typeof navigator.share === "function" && (
            <button
              type="button"
              className="copy"
              onClick={() =>
                navigator
                  .share({
                    title: productTitle(p),
                    text: `${productTitle(p)} · ${money(linePrice)}`,
                    url: shareUrl,
                  })
                  .catch(() => {})
              }
            >
              <Share2 size={15} /> {hi ? "साझा करें" : "Share"}
            </button>
          )}
        </div>
      </div>
      {zoom && (
        <div className="lightbox" onClick={() => setZoom(false)}>
          {gallery.length > 1 && (
            <button
              aria-label="Previous photo"
              style={{ left: 16, right: "auto" }}
              onClick={(e) => {
                e.stopPropagation();
                setPhoto((v) => (v - 1 + gallery.length) % gallery.length);
              }}
            >
              <ChevronLeft />
            </button>
          )}
          <img
            src={gallery[photo] || p.image}
            alt={productTitle(p)}
            onClick={(e) => e.stopPropagation()}
          />
          {gallery.length > 1 && (
            <button
              aria-label="Next photo"
              style={{ right: 64 }}
              onClick={(e) => {
                e.stopPropagation();
                setPhoto((v) => (v + 1) % gallery.length);
              }}
            >
              <ChevronRight />
            </button>
          )}
          <button
            aria-label="Close enlarged photo"
            autoFocus
            onClick={() => setZoom(false)}
          >
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
