import { t as trDialog } from "../shared/words.js";
const askDialog = (v) => window.confirm(trDialog(v)),
  warnDialog = (v) => window.alert(trDialog(v)),
  copyDialog = (v, ...args) => window.prompt(trDialog(v), ...args);
import { useEffect, useState, useRef } from "react";
import { ScanLine } from "lucide-react";
import { search } from "../shared/language.jsx";
export function Scanner({ scan }) {
  const [live, start] = useState(false),
    [msg, say] = useState("");
  const camera = useRef(null),
    callback = useRef(scan);
  callback.current = scan;
  useEffect(() => {
    if (!live) return;
    let ended = false,
      controller;
    async function open() {
      try {
        const { Reader } = await import("/scanner.js");
        if (ended) return;
        controller = await new Reader().decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          camera.current,
          (result, err, controls) => {
            if (ended || !result) return;
            controls.stop();
            start(false);
            callback.current(result.getText().trim());
          },
        );
        if (ended) controller.stop();
      } catch {
        if (!ended) {
          say("Camera unavailable. Upload a barcode or type the SKU.");
          start(false);
        }
      }
    }
    open();
    return () => {
      ended = true;
      controller?.stop();
    };
  }, [live]);
  return (
    <>
      <div className="pair">
        <button
          className="outline"
          type="button"
          onClick={() => {
            say("");
            start(!live);
          }}
        >
          <ScanLine />
          {live ? "Stop camera" : "Scan barcode"}
        </button>
        <label className="outline scanFile">
          Scan photo
          <input
            aria-label="Scan photo"
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files[0];
              if (!file) return;
              e.target.value = "";
              start(false);
              say("");
              const url = URL.createObjectURL(file);
              try {
                const { Reader } = await import("/scanner.js");
                const result = await new Reader().decodeFromImageUrl(url);
                callback.current(result.getText().trim());
              } catch {
                say("No barcode found. Try a sharper photo.");
              } finally {
                URL.revokeObjectURL(url);
              }
            }}
          />
        </label>
      </div>
      {live && <video className="scanVideo" ref={camera} playsInline muted />}
      {msg && <p role="alert">{msg}</p>}
    </>
  );
}
export function Bulk({ products, costs, save, busy, staff, dirty }) {
  const [query, set] = useState(""),
    [draft, change] = useState(new Map()),
    [price, update] = useState(""),
    [limit, more] = useState(12);
  const matches = products.filter((p) => search(p, query)),
    count = draft.size;
  function modify(p, patch) {
    const next = new Map(draft);
    if (patch === null) next.delete(p.id);
    else
      next.set(p.id, {
        id: p.id,
        original: p.stock,
        stock: p.stock,
        price: p.price,
        cost: costs?.[p.id] ?? "",
        version: p.version,
        ...next.get(p.id),
        ...patch,
      });
    dirty.current = next.size > 0;
    change(next);
  }
  const scan = (code) => {
    const item = products.find((p) => p.id === code.toUpperCase());
    set(item?.id || code);
    if (item && !draft.has(item.id)) modify(item, {});
  };
  return (
    <div className="suite">
      <p>
        {staff
          ? "Change counts for selected products."
          : "Select products to edit quantities, selling prices and unit costs. Cost is per metre or piece."}
      </p>
      <Scanner scan={scan} />
      <input
        type="search"
        placeholder="Name or SKU"
        aria-label="Bulk search"
        value={query}
        onChange={(e) => {
          set(e.target.value);
          more(12);
        }}
      />
      {!staff && count > 0 && (
        <div className="pair">
          <input
            type="number"
            min="1"
            placeholder="Common price ₹"
            aria-label="Common price"
            value={price}
            onChange={(e) => update(e.target.value)}
          />
          <button
            disabled={!(Number(price) > 0)}
            className="outline"
            onClick={() =>
              change(
                new Map([...draft].map(([id, r]) => [id, { ...r, price }])),
              )
            }
          >
            Apply to selected
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const rows = [...draft.values()].map((r) => ({
            ...r,
            price: Number(r.price),
            cost: r.cost === "" ? undefined : Number(r.cost),
            stock: Object.fromEntries(
              Object.entries(r.stock).map(([k, v]) => [k, Number(v)]),
            ),
          }));
          if (
            rows.some((r) =>
              Object.values(r.stock).some((n) => !Number.isFinite(n)),
            ) ||
            [...draft.values()].some((r) => Object.values(r.stock).includes(""))
          ) {
            warnDialog("Fill every quantity.");
            return;
          }
          save({ action: "bulk", rows });
        }}
      >
        {!matches.length && <p>No matching SKU</p>}
        {matches.slice(0, limit).map((p) => {
          const r = draft.get(p.id);
          return (
            <section className="ticket" key={p.id}>
              <label className="pick">
                <input
                  type="checkbox"
                  aria-label={"Select " + p.id}
                  checked={!!r}
                  onChange={() => modify(p, r ? null : {})}
                />
                <img width="38" height="46" alt="" src={p.image} />
                <span>
                  {p.name}
                  <small>{p.id}</small>
                </span>
              </label>
              {r && (
                <div className="fields">
                  {!staff && (
                    <>
                      <label>
                        Price
                        <input
                          type="number"
                          min="1"
                          required
                          value={r.price}
                          onChange={(e) => modify(p, { price: e.target.value })}
                        />
                      </label>
                      <label>
                        Cost per unit
                        <input
                          type="number"
                          min="0"
                          value={r.cost}
                          onChange={(e) => modify(p, { cost: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                  {(p.fabric ? ["roll"] : p.options).map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        type="number"
                        min="0"
                        required
                        step={p.fabric ? 0.5 : 1}
                        value={r.stock[k]}
                        onChange={(e) =>
                          modify(p, {
                            stock: { ...r.stock, [k]: e.target.value },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {matches.length > limit && (
          <button
            type="button"
            className="outline"
            onClick={() => more(limit + 12)}
          >
            Show more
          </button>
        )}
        <div className="save">
          <button className="primary wide" disabled={!count || busy}>
            Save selected · {count}
          </button>
        </div>
      </form>
    </div>
  );
}
