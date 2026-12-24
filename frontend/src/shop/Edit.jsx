import { ArrowUpRight, ArrowRight, ArrowLeft } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { money } from "../shared/money.js";
import { hi } from "../shared/words.js";
export function productTitle(p) {
  const desc = p.keywords || p.name;
  if (p.fabric && /\bkurta\b/i.test(desc) && /\blinen\b/i.test(desc) && p.color)
    return hi ? p.color + " लिनन कपड़ा" : p.color + " linen fabric";
  return p.name;
}
function Rail({ title, items, detail, heart }) {
  const ref = useRef();
  const [bounds, setBounds] = useState({ start: true, end: false });
  const syncBounds = () => {
    const el = ref.current;
    if (!el) return;
    setBounds({
      start: el.scrollLeft <= 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
    });
  };
  useEffect(() => {
    syncBounds();
  }, [items.length]);
  const move = (dir) =>
    ref.current?.scrollBy({
      left: dir * ref.current.clientWidth * 0.8,
      behavior: "smooth",
    });
  if (!items.length) return null;
  return (
    <section className="editRail">
      <div className="editHead">
        <h2>{title}</h2>
        <div>
          <button
            aria-label="Previous"
            disabled={bounds.start}
            onClick={() => move(-1)}
          >
            <ArrowLeft />
          </button>
          <button
            aria-label="Next"
            disabled={bounds.end}
            onClick={() => move(1)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="railTrack" ref={ref} onScroll={syncBounds}>
        {items.map((p) => (
          <article key={p.id}>
            <button className="editItem" onClick={() => detail(p)}>
              <img
                loading="lazy"
                src={p.image}
                alt={productTitle(p)}
                onError={(e) => {
                  e.currentTarget.style.visibility = "hidden";
                }}
              />
              <span>{productTitle(p)}</span>
              <small>
                {money(p.price)}
                {p.fabric ? " / m" : ""}
              </small>
            </button>
            {heart(p)}
          </article>
        ))}
      </div>
    </section>
  );
}
export function Edit({ products, detail, heart, select, arrivals }) {
  const raw = (p) => p.keywords || p.kind + " " + p.name;
  const cloth = products.filter((p) => p.fabric),
    fashion = products.filter((p) => !p.fabric);
  const kinds = [...new Set(fashion.map((p) => p.kind))];
  const by = (re) => fashion.find((p) => re.test(raw(p)));
  const choices = [
    by(/kurta/i),
    by(/shirt/i),
    by(/dress/i),
    by(/tunic/i),
    ...kinds.map((k) => fashion.find((p) => p.kind === k)),
  ].filter(Boolean);
  const rows = [...new Map(choices.map((x) => [x.kind, x])).values()].slice(
    0,
    4,
  );
  const groups = rows.map((p) => [p, p.kind, 2, p.kind]);
  if (cloth.length)
    groups.splice(2, 0, [
      cloth.find((p) => /patterned/i.test(raw(p))) ||
        cloth.find((p) => p.kind !== "Fabric") ||
        cloth[0],
      "Fabrics",
      1,
      "",
    ]);
  const reviews = products.filter((p) => p.reviews?.length);
  if (products.length < 3) return null;
  return (
    <div className="storeEdit">
      <section>
        <div className="editHead">
          <h2>Shop by category</h2>
          <button onClick={() => select(0, "")}>
            Shop all <ArrowRight size={18} />
          </button>
        </div>
        <div className="editCategories">
          {groups.map(([p, label, g, k]) => (
            <button key={p.id} onClick={() => select(g, k)}>
              <img loading="lazy" src={p.image} alt="" />
              <span>
                {label}
                <ArrowUpRight size={18} />
              </span>
            </button>
          ))}
        </div>
      </section>
      <Rail
        title="New arrivals"
        items={arrivals
          .map((id) => products.find((p) => p.id === id))
          .filter(Boolean)}
        {...{ detail, heart }}
      />
      <Rail
        title="The ready-to-wear edit"
        items={fashion.slice(0, 10)}
        {...{ detail, heart }}
      />
      {cloth.length > 0 && (
        <section className="weave">
          <img
            loading="lazy"
            src={
              (
                cloth.find((p) =>
                  /indigo linen/i.test(raw(p) + " " + p.name),
                ) || cloth.at(-1)
              ).image
            }
            alt=""
          />
          <div>
            <small>From the roll</small>
            <h2>Fabric by the metre</h2>
            <p>
              Choose your cloth, select a cut length and see the price for your
              piece.
            </p>
            <button onClick={() => select(1, "")}>
              Explore fabrics <ArrowRight size={17} />
            </button>
          </div>
        </section>
      )}
      <Rail
        title="Linen & khadi"
        items={cloth.slice(0, 10)}
        {...{ detail, heart }}
      />
      {reviews.length > 0 && (
        <Rail
          title="Reviewed by customers"
          items={reviews.slice(0, 10)}
          {...{ detail, heart }}
        />
      )}
    </div>
  );
}
export function CompareTray({ compare, product, choose, detail }) {
  const items = compare.map(product).filter(Boolean);
  if (!items.length) return null;
  const rows = [
    [
      hi ? "प्रकार" : "Type",
      (p) => (p.fabric ? (hi ? "कपड़ा" : "Fabric") : hi ? "रेडीमेड" : "Ready-made"),
    ],
    [hi ? "रंग" : "Colour", (p) => p.color || "—"],
    [
      hi ? "कीमत" : "Price",
      (p) => money(p.price) + (p.fabric ? (hi ? " / मी" : " / m") : ""),
    ],
    [
      hi ? "विकल्प" : "Options",
      (p) =>
        p.options.map((o) => (p.fabric ? o + " m" : o)).join(" · "),
    ],
    [
      hi ? "उपलब्धता" : "Stock",
      (p) => {
        const ok = p.options.some((o) =>
          p.fabric ? p.stock.roll >= Number(o) : p.stock[o] > 0,
        );
        return ok
          ? hi
            ? "उपलब्ध"
            : "In stock"
          : hi
            ? "उपलब्ध नहीं"
            : "Sold out";
      },
    ],
    [hi ? "देखभाल" : "Care", (p) => p.care || "—"],
  ];
  return (
    <div className="compareScroll" style={{ overflowX: "auto" }}>
      <table className="compareTable">
        <thead>
          <tr>
            <th />
            {items.map((p) => (
              <th key={p.id}>
                <button
                  type="button"
                  onClick={() => detail(p)}
                  style={{ display: "grid", gap: 6, textAlign: "left" }}
                >
                  <img
                    loading="lazy"
                    src={p.image}
                    alt={productTitle(p)}
                    style={{ width: 72, aspectRatio: "4/5", objectFit: "cover", borderRadius: 6 }}
                  />
                  <span>{productTitle(p)}</span>
                </button>
                <button
                  type="button"
                  aria-label={"Remove " + productTitle(p)}
                  onClick={() => choose(compare.filter((v) => v !== p.id))}
                >
                  × {hi ? "हटाएँ" : "Remove"}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, fn]) => (
            <tr key={label}>
              <th>{label}</th>
              {items.map((p) => (
                <td key={p.id}>{fn(p)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
