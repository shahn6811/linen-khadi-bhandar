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
export function Campaign({ banners, shop }) {
  const [slide, setSlide] = useState(0);
  const banner = banners[slide];
  const background = (i) =>
    banners[i].image
      ? 'url("' + banners[i].image + '")'
      : "linear-gradient(115deg,#303e2b,#7b8563)";
  return (
    <section
      className={"campaign slide" + slide + (banner.image ? "" : " text-only")}
      aria-label="Featured collections"
      style={{ "--cover": background(0), "--fabric": background(1) }}
    >
      <div className="campaign-copy" aria-live="polite" key={slide}>
        <div className="eyebrow">
          <i />
          {banner.caption}
        </div>
        <h1>{headline(banner)}</h1>
        <p>{banner.description}</p>
        <div className="campaign-actions">
          <button className="cta" onClick={() => shop(banner.target)}>
            {banner.button} <ArrowRight size={18} />
          </button>
          <button
            className="secondary"
            onClick={() => shop(banner.target === 1 ? 2 : 1)}
          >
            {banner.target === 1 ? "Explore ready-made" : "Explore fabrics"}
          </button>
        </div>
      </div>
      <div className="slide-controls">
        <div className="counter">
          <span>0{slide + 1}</span>
          <div className="track">
            <div />
          </div>
          <span>02</span>
        </div>
        <div className="arrows">
          <button
            aria-label="Previous collection"
            onClick={() => setSlide((v) => 1 - v)}
          >
            <ArrowLeft size={19} />
          </button>
          <button
            aria-label="Next collection"
            onClick={() => setSlide((v) => 1 - v)}
          >
            <ArrowRight size={19} />
          </button>
        </div>
      </div>
    </section>
  );
}
