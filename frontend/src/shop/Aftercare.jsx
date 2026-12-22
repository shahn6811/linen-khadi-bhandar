import { hi } from "../shared/words.js";
import { useState } from "react";
import { Invoice } from "../shared/Invoice.jsx";
export function Aftercare({ o, a, show }) {
  const [kind, set] = useState("return");
  const cancel = [
    "test-paid",
    "paid",
    "cod-review",
    "cod-due",
    "packed",
  ].includes(o.status);
  const options = o.lines.flatMap((l, i) =>
    l.variant === "roll"
      ? []
      : (a.products.find((p) => p.id === l.id)?.options || [])
          .filter((v) => v !== l.option)
          .map((v) => ({ i, v, name: l.name, old: l.option })),
  );
  return (
    <div className="aftercare">
      <Invoice o={o} />
      {o.mode !== "demo" && (
        <details>
          <summary>{hi ? "ऑर्डर में मदद" : "Get help with this order"}</summary>
          <p>
            {hi
              ? "रद्द करने, वापसी या धनवापसी के लिए दुकान को यह ऑर्डर नंबर दें।"
              : "For cancellation, returns or refund help, share this order ID with the shop."}
          </p>
          <p style={{ overflowWrap: "anywhere" }}>{o.id}</p>
          <button
            type="button"
            className="outline"
            onClick={() => show("Contact us")}
          >
            Contact us
          </button>
          <button
            type="button"
            className="outline"
            onClick={() => show("Delivery & returns")}
          >
            Delivery &amp; returns
          </button>
        </details>
      )}
      {o.cases.map((c, i) => (
        <p key={i}>
          {c.kind} · {c.state} {c.size} {c.note}
          {c.pickup && (
            <small>
              {hi ? "वापसी पिकअप" : "Return pickup"} · {c.pickup}
            </small>
          )}
          {c.payout && (
            <small>
              {o.mode === "demo" ? "Preview · " : ""}
              {hi ? "रिफ़ंड" : "Refund"} · {c.payout}
            </small>
          )}
        </p>
      ))}
      {(cancel || o.status === "delivered") &&
        !o.cases.some((c) => ["open", "approved"].includes(c.state)) && (
          <details>
            <summary>
              {cancel ? "Request cancellation" : "Return or exchange"}
            </summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  target = options[Number(f.get("option"))];
                a.act("request", {
                  id: o.id,
                  kind: cancel ? "cancel" : kind,
                  reason: f.get("reason"),
                  line: target?.i,
                  size: target?.v,
                });
              }}
            >
              {!cancel && (
                <label>
                  Request type
                  <select value={kind} onChange={(e) => set(e.target.value)}>
                    <option value="return">Return entire order</option>
                    {!!options.length && (
                      <option value="exchange">Exchange size</option>
                    )}
                  </select>
                </label>
              )}
              {!cancel && kind === "exchange" && (
                <label>
                  Replacement size
                  <select name="option">
                    {options.map(({ name, old, v }, i) => (
                      <option value={i} key={i}>
                        {name} · {old} → {v}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Reason
                <textarea required name="reason" maxLength={300} />
              </label>
              <button disabled={a.busy}>Send request</button>
            </form>
          </details>
        )}
    </div>
  );
}
export function Fit({ p }) {
  const [value, set] = useState(""),
    [cm, toggle] = useState(true);
  const rows = (p.measurements || "")
    .split(/[;,\n]/)
    .map((v) => v.trim().match(/^([\w-]+)\s*:\s*(\d+(?:\.\d+)?)\s*cm$/i))
    .filter((v) => v && p.options.includes(v[1]))
    .sort((a, b) => a[2] - b[2]);
  const fit = rows.find((v) => Number(v[2]) >= Number(value) * (cm ? 1 : 2.54));
  return (
    <div className="aftercare">
      <label>
        Chest of a well-fitting garment
        <input
          type="number"
          min="1"
          step="any"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          toggle(!cm);
          set("");
        }}
      >
        {cm ? "cm → in" : "in → cm"}
      </button>
      {Number(value) > 0 && (
        <p role="status">
          {(cm ? value / 2.54 : value * 2.54).toFixed(1)} {cm ? "in" : "cm"} ·{" "}
          {fit ? fit[1] : "Confirm size with the shop"}
        </p>
      )}
    </div>
  );
}
