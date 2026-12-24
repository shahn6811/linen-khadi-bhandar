import { useState, useEffect, useRef } from "react";
import { ArrowUpRight, ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { money } from "../shared/money.js";
import { productTitle } from "./Edit.jsx";
const delay = 5200;
const pad = (n) => String(n).padStart(2, "0");
function Title({ name }) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return name;
  const accent = words.pop();
  const lead = words.join(" ");
  return (
    <>
      {lead}{" "}
      <em
        className={
          document.documentElement.lang !== "hi" &&
          lead.length <= 13 &&
          accent.length <= 10
            ? "own-line"
            : ""
        }
      >
        {accent}
      </em>
    </>
  );
}
export function Featured({ pieces, detail, heart, blocked, texture }) {
  const [{ index, previous, step }, select] = useState({
    index: 0,
    previous: null,
    step: 1,
  });
  const [pause, setPause] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [focus, setFocus] = useState(false);
  const [hover, setHover] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [hidden, setHidden] = useState(document.hidden);
  const root = useRef(null),
    start = useRef(null),
    moved = useRef(false);
  const total = pieces.length;
  const active = Math.min(index, total - 1),
    piece = pieces[active];
  const playing =
    total > 1 && !pause && !blocked && !focus && !hover && onScreen && !hidden;
  const order = pieces.map((p) => p.id).join(",");
  useEffect(() => {
    select({ index: 0, previous: null, step: 1 });
  }, [order]);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.1 },
    );
    observer.observe(root.current);
    const change = () => setHidden(document.hidden);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const prefer = (e) => {
      if (e.matches) setPause(true);
    };
    document.addEventListener("visibilitychange", change);
    motion.addEventListener("change", prefer);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", change);
      motion.removeEventListener("change", prefer);
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      select({ index: (active + 1) % total, previous: active, step: 1 });
    }, delay);
    return () => clearTimeout(timer);
  }, [playing, active, order, total]);
  function go(by) {
    if (by && total > 1)
      select({
        index: (active + by + total) % total,
        previous: active,
        step: Math.sign(by),
      });
  }
  const swipes = {
    onTouchStart: (e) => {
      const t = e.touches[0];
      moved.current = false;
      start.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null;
    },
    onTouchCancel: () => {
      start.current = null;
    },
    onTouchEnd: (e) => {
      if (!start.current) return;
      const t = e.changedTouches[0],
        dx = t.clientX - start.current[0],
        dy = t.clientY - start.current[1];
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        moved.current = true;
        go(dx < 0 ? 1 : -1);
      }
      start.current = null;
    },
    onClickCapture: (e) => {
      if (moved.current && e.detail) {
        moved.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    onPointerDown: () => {
      moved.current = false;
    },
  };
  const hoverGuard = {
    onMouseEnter: () => {
      if (matchMedia("(hover:hover)").matches) setHover(true);
    },
    onMouseLeave: () => setHover(false),
  };
  return (
    <section
      ref={root}
      className="feature editorial"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured products"
      style={{ "--speed": delay + "ms", "--step": step }}
      onKeyDown={(e) => {
        if (total > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          e.preventDefault();
          go(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onFocus={(e) => setFocus(e.target.matches(":focus-visible"))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
      {...swipes}
    >
      <div className="editorialCopy">
        {texture && <img className="weaveTexture" alt="" src={texture} />}
        <div
          className="edition"
          key={piece.id}
          aria-live={playing ? "off" : "polite"}
        >
          <div className="collectionMark">
            <i />
            {piece.fabric
              ? "Unstitched · by the metre"
              : "The ready-to-wear edit"}
          </div>
          <h1 className={productTitle(piece).length > 32 ? "longTitle" : ""}>
            <Title name={productTitle(piece)} />
          </h1>
          <div className="editionPrice">
            {money(piece.price)}
            {piece.fabric && <span> / metre</span>}
            {piece.sample && <span> · Sample</span>}
          </div>
          <div className="feature-actions" {...hoverGuard}>
            <button className="primary" onClick={() => detail(piece)}>
              View product <ArrowUpRight size={19} />
            </button>
            {heart(piece)}
          </div>
        </div>
        {total > 1 && (
          <div className="feature-controls" {...hoverGuard}>
            <button
              aria-label="Previous featured product"
              onClick={() => go(-1)}
            >
              <ArrowLeft />
            </button>
            <span>{pad(active + 1)}</span>
            <div className="editionSteps">
              {pieces.map((p, i) => (
                <button
                  key={p.id}
                  aria-label={"Show " + p.name}
                  className={playing && i === active ? "countdown" : ""}
                  aria-pressed={i === active}
                  onClick={() => go(i - active)}
                />
              ))}
            </div>
            <span>{pad(total)}</span>
            <button aria-label="Next featured product" onClick={() => go(1)}>
              <ArrowRight />
            </button>
            <button
              className="toggle-play"
              aria-label={pause ? "Play slideshow" : "Pause slideshow"}
              onClick={() => {
                setPause((v) => !v);
                setFocus(false);
              }}
            >
              {pause ? <Play size={15} /> : <Pause size={15} />}
            </button>
          </div>
        )}
      </div>
      <button
        className="portrait"
        aria-label={"Open " + productTitle(piece)}
        onClick={() => detail(piece)}
        {...hoverGuard}
      >
        {pieces.map((p, i) => (
          <img
            key={p.id}
            src={p.image}
            alt={productTitle(p)}
            aria-hidden={active !== i}
            fetchPriority={i === 0 ? "high" : "auto"}
            draggable="false"
            onError={(e) => {
              e.currentTarget.style.opacity = "0";
            }}
            className={
              (active === i ? "show" : "") + (p.fabric ? " textile" : "")
            }
          />
        ))}
      </button>
      {total > 1 && (
        <button
          className="nextLook"
          aria-label="Next look"
          onClick={() => go(1)}
          {...hoverGuard}
        >
          <img src={pieces[(active + 1) % total].image} alt="" />
          <span>
            Up next <ArrowRight size={17} />
          </span>
        </button>
      )}
    </section>
  );
}
