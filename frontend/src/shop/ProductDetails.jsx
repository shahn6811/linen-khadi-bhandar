import { useRef, useEffect, useState, lazy, Suspense } from "react";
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
  Camera,
} from "lucide-react";
import { money } from "../shared/money.js";
import { hi } from "../shared/words.js";
import { units, options } from "./variants.js";
import { Feedback } from "./Account.jsx";
const PhotoPreview = lazy(() =>
  import("./PhotoPreview.jsx").then((m) => ({ default: m.PhotoPreview })),
);
export function ProductDetails({
  account,
  p,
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
  const [previewOpen, setPreviewOpen] = useState(false);
  const gallery = p ? [p.image, ...(p.gallery || [])] : [];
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
        <button
          className="zoom"
          aria-label="Enlarge photo"
          onClick={() => setZoom(true)}
        >
          <img className="photo" src={gallery[photo] || p.image} alt={p.name} />
          <ZoomIn />
        </button>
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
        <button
          type="button"
          className="previewTrigger"
          onClick={() => setPreviewOpen(true)}
        >
          <Camera size={16} />
          <span>
            {p.fabric ? "Match with your photo" : "Preview on your photo"}
          </span>
        </button>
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
          {Number(Math.max(0, remaining(p, opt)).toFixed(1))}{" "}
          {p.fabric ? "m left on roll" : "available in this size"}
        </small>
        {p.fitNote && (
          <p className="cutNotice" role="note">
            {p.fitNote}
          </p>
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
      {previewOpen && (
        <Suspense fallback={null}>
          <PhotoPreview
            p={p}
            brand={config?.brand}
            gallery={gallery}
            photo={photo}
            setPhoto={setPhoto}
            onClose={() => setPreviewOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
