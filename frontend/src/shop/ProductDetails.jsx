import { useRef } from "react";
import { productTitle } from "./Edit.jsx";
import { Delivery } from "./Delivery.jsx";
import { Fit } from "./Aftercare.jsx";
import { ZoomIn, X, Copy } from "lucide-react";
import { money } from "../shared/money.js";
import { units, options } from "./variants.js";
import { Feedback } from "./Account.jsx";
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
}) {
  const start = useRef(null);
  const gallery = p ? [p.image, ...(p.gallery || [])] : [];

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
          {options(p).map((o) => (
            <button
              key={o}
              disabled={!available(p, o)}
              aria-pressed={o === opt}
              className={o === opt ? "active" : ""}
              onClick={() => setOption(o)}
            >
              {o}
              {p.fabric ? " m" : ""}
            </button>
          ))}
        </div>
        <small className="stockText">
          {Math.max(0, remaining(p, opt))}{" "}
          {p.fabric ? "m left on roll" : "available in this size"}
        </small>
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
              (document.documentElement.lang === "hi"
                ? "इस उत्पाद के बारे में बताएं"
                : "Please tell me about") +
                " " +
                p.name +
                " (" +
                p.id +
                ") " +
                opt +
                (p.fabric ? " m" : "") +
                " " +
                location.href,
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
        <Feedback {...{ p, account, show }} />
        <button
          className="copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href);
              setCopied(true);
            } catch {
              setError("Copy the link from the address bar.");
            }
          }}
        >
          <Copy size={15} /> {copied ? "Link copied" : "Copy product link"}
        </button>
      </div>
      {zoom && (
        <div className="lightbox" onClick={() => setZoom(false)}>
          <img src={gallery[photo] || p.image} alt={p.name} />
          <button aria-label="Close enlarged photo" autoFocus>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
