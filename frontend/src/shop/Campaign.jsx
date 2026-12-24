import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { t } from "../shared/words.js";
function headline({ title, emphasis }) {
  if (t(title) !== title) return t(title);
  const pos = emphasis ? title.indexOf(emphasis) : -1;
  return pos === -1 ? (
    title
  ) : (
    <>
      {title.slice(0, pos)}
      <em>{emphasis}</em>
      {title.slice(pos + emphasis.length)}
    </>
  );
}
export function Campaign({ banners = [], shop }) {
  const [slide, setSlide] = useState(0);
  const [broken, setBroken] = useState({});
  const list = Array.isArray(banners) ? banners.filter(Boolean) : [];
  if (!list.length) return null;
  const active = Math.min(slide, list.length - 1);
  const banner = list[active];
  const imgUrl = banner.image && !broken[active] ? banner.image : "";
  const background = (i) =>
    list[i]?.image && !broken[i]
      ? 'url("' + list[i].image + '")'
      : "linear-gradient(115deg,#303e2b,#7b8563)";
  return (
    <section
      className={"campaign slide" + active + (imgUrl ? "" : " text-only")}
      aria-label="Featured collections"
      style={{ "--cover": background(0), "--fabric": background(1) }}
    >
      {banner.image && !broken[active] && (
        <img
          src={banner.image}
          alt=""
          aria-hidden="true"
          style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
          onError={() => setBroken((prev) => ({ ...prev, [active]: true }))}
        />
      )}
      <div className="campaign-copy" aria-live="polite" key={active}>
        <div className="eyebrow">
          <i />
          {t(banner.caption)}
        </div>
        <h1>{headline(banner)}</h1>
        <p>{t(banner.description)}</p>
        <div className="campaign-actions">
          <button className="cta" onClick={() => shop(banner.target)}>
            {t(banner.button)} <ArrowRight size={18} />
          </button>
          <button
            className="secondary"
            onClick={() => shop(banner.target === 1 ? 2 : 1)}
          >
            {banner.target === 1 ? t("Explore ready-made") : t("Explore fabrics")}
          </button>
        </div>
      </div>
      {list.length > 1 && (
        <div className="slide-controls">
          <div className="counter">
            <span>0{active + 1}</span>
            <div className="track">
              <div />
            </div>
            <span>0{list.length}</span>
          </div>
          <div className="arrows">
            <button
              aria-label="Previous collection"
              onClick={() => setSlide((v) => (v - 1 + list.length) % list.length)}
            >
              <ArrowLeft size={19} />
            </button>
            <button
              aria-label="Next collection"
              onClick={() => setSlide((v) => (v + 1) % list.length)}
            >
              <ArrowRight size={19} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
