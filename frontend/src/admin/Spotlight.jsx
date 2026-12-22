import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Plus,
  X,
  Search,
  Check,
  RotateCcw,
} from "lucide-react";
import { eligible, featured } from "../shared/featured.js";
import { money } from "../shared/money.js";
export function Spotlight({ products, value, run, busy, dirty }) {
  const [ids, setIds] = useState(value?.ids || []);
  const [query, setQuery] = useState("");
  const pinnedCount = useRef(null);
  const current = featured(products, ids);
  const matches = products.filter(
    (p) =>
      eligible(p) &&
      !ids.includes(p.id) &&
      [p.id, p.name, p.color, p.kind]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const update = (next) => {
    dirty.current = true;
    setIds(next);
  };
  const shift = (i, delta) => {
    const next = ids.slice();
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    update(next);
  };
  return (
    <div className="curator">
      <p>
        Pin up to six pieces in the order you want shoppers to see them. The
        remaining places fill automatically by display order. Hidden and
        sold-out items are skipped.
      </p>
      <div className="edit-strip">
        {current.map((p, i) => (
          <figure key={p.id}>
            <img src={p.image} alt={p.name} />
            <figcaption>{i + 1}</figcaption>
          </figure>
        ))}
      </div>
      <div className="pin-title">
        <h3 aria-live="polite" ref={pinnedCount} tabIndex={-1}>
          Pinned · {ids.length}/6
        </h3>
        <button disabled={!ids.length} onClick={() => update([])}>
          <RotateCcw />
          Use auto order
        </button>
      </div>
      {ids.map((id, i) => {
        const p = products.find((p) => p.id === id);
        return (
          <div key={id} className="pinned">
            {p && <img src={p.image} alt="" />}
            <div>
              {p?.name || id}
              <small>{eligible(p) ? p.id : "Skipped · unavailable"}</small>
            </div>
            <button
              aria-label={"Move " + id + " up"}
              onClick={() => shift(i, -1)}
              disabled={!i}
            >
              <ArrowUp />
            </button>
            <button
              aria-label={"Move " + id + " down"}
              onClick={() => shift(i, 1)}
              disabled={i === ids.length - 1}
            >
              <ArrowDown />
            </button>
            <button
              aria-label={"Unpin " + id}
              onClick={() => update(ids.filter((v) => v !== id))}
            >
              <X />
            </button>
          </div>
        );
      })}
      {ids.length < 6 && (
        <>
          <label className="pick-search">
            <Search />
            <input
              type="search"
              aria-label="Find products to feature"
              placeholder="Search pieces by name or SKU"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="choices">
            {matches.map((p) => (
              <button
                key={p.id}
                aria-label={"Pin " + p.id}
                className="pinned"
                onClick={() => {
                  update([...ids, p.id]);
                  setQuery("");
                  pinnedCount.current.focus({ preventScroll: true });
                  pinnedCount.current.closest(".panel").scrollTop = 0;
                }}
              >
                <img src={p.image} loading="lazy" alt="" />
                <div>
                  {p.name}
                  <small>
                    {p.id} · {money(p.price)}
                    {p.fabric && " / m"}
                  </small>
                </div>
                <Plus />
              </button>
            ))}
            {!matches.length && <p>No matching pieces in stock.</p>}
          </div>
        </>
      )}
      <div className="save">
        <button
          className="primary wide"
          disabled={busy}
          onClick={() =>
            run("spotlight", { ids, version: value?.version ?? 0 })
          }
        >
          <Check />
          {busy ? "Saving…" : "Save slider"}
        </button>
      </div>
    </div>
  );
}
