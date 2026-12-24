import { Invoice } from "../shared/Invoice.jsx";
import { t as trDialog } from "../shared/words.js";
const askDialog = (v) => window.confirm(trDialog(v)),
  warnDialog = (v) => window.alert(trDialog(v)),
  copyDialog = (v, ...args) => window.prompt(trDialog(v), ...args);
import { createPortal } from "react-dom";
import { useState, useEffect } from "react";
import { labels, date, actions, verbs } from "./model.js";
import { money } from "../shared/money.js";
export function Order({ o, run, busy, dirty }) {
  const [box, setBox] = useState({});
  const [tracking, setTracking] = useState("");
  const [slip, setSlip] = useState(false);
  useEffect(() => {
    if (!slip) return;
    const t = setTimeout(() => {
      window.print();
      setSlip(false);
    }, 150);
    return () => clearTimeout(t);
  }, [slip]);
  const subtotal = Math.round(
    o.lines.reduce((n, l) => n + l.price * l.units, 0) * 100,
  ) / 100;
  return (
    <>
      <span className="badge">
        {o.pickup && o.status === "shipped"
          ? "Ready for pickup"
          : o.pickup && o.status === "delivered"
            ? "Picked up"
            : labels[o.status]}
      </span>
      {o.pickup && <span className="badge">Store pickup · Free</span>}
      <p>{date(o.date)}</p>
      <small>{o.id}</small>
      <div className="pair">
        <Invoice o={o} />
        <button
          type="button"
          className="outline"
          onClick={() => setSlip(true)}
        >
          Print packing slip
        </button>
      </div>
      {slip &&
        createPortal(
          <article className="paper">
            <h1>Packing Slip</h1>
            <p>Order #{o.id.slice(0, 8)} · {o.id}</p>
            <p>{date(o.date)}</p>
            <p>
              <strong>{o.pickup ? "STORE PICKUP" : "HOME DELIVERY"}</strong>
              {o.cod ? (o.pickup ? " · Pay at counter" : " · COD") : " · Prepaid"}
            </p>
            <p>
              <strong>{o.name}</strong> · {o.phone}
            </p>
            {!o.pickup && (
              <p>
                {o.address} {o.city} {o.state} {o.pin}
              </p>
            )}
            {o.note && (
              <p style={{ border: "1px solid #000", padding: 8 }}>
                <strong>Customer / Cutting Note:</strong> {o.note}
              </p>
            )}
            {o.gift && (
              <p style={{ border: "2px solid #000", padding: 8 }}>
                <strong>GIFT ORDER — DO NOT INCLUDE PRICES</strong>
                {o.message ? " · " + o.message : ""}
              </p>
            )}
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Item</th>
                  <th>Cut / Size</th>
                  <th>Qty</th>
                </tr>
              </thead>
              <tbody>
                {o.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.id}</td>
                    <td>{l.name}</td>
                    <td>
                      {l.option}
                      {l.variant === "roll" ? " m" : ""}
                    </td>
                    <td>{l.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>,
          document.body,
        )}
      {o.trackingError && <p>Courier update pending. Check Shiprocket.</p>}
      {o.cod && <strong>{o.pickup ? "Pay at counter" : "Cash on delivery"}</strong>}
      <h3>
        {o.name} · <a href={"tel:" + o.phone}>{o.phone}</a>
      </h3>
      <p>
        {o.address} {o.city} {o.state} {o.pin ? "· " + o.pin : ""}{" "}
        {o.email ? "· " + o.email : ""}
      </p>
      {o.note && (
        <p className="desk" style={{ borderLeft: "4px solid #803b29", padding: "8px 12px" }}>
          <strong>Note ·</strong> {o.note}
        </p>
      )}
      {o.gift && (
        <p className="desk" style={{ borderLeft: "4px solid #294939", padding: "8px 12px" }}>
          <strong>Gift order (hide price) ·</strong> {o.message || "No gift message"}
        </p>
      )}
      {o.lines.map((l, i) => (
        <div className="row" key={i}>
          <div>
            {l.name}
            <small>
              {l.id} · {l.option}
              {l.variant === "roll" ? " m" : ""} × {l.qty}
            </small>
          </div>
          {money(l.price * l.units)}
        </div>
      ))}
      <p>Subtotal · {money(subtotal)}</p>
      {!!o.discount && (
        <p>
          {o.coupon || "Discount"} − {money(o.discount)}
        </p>
      )}
      <p>
        {o.pickup ? "Store pickup · Free" : "Shipping · " + money(o.shipping || 0)}
      </p>
      <h3>Total · {money(o.total)}</h3>
      {o.status === "pending" && !o.link && (
        <p role="status">
          Checking for a payment link. Keep the stock reserved until the
          provider confirms the status.
        </p>
      )}
      {o.status === "pending" && o.mode && o.mode !== "demo" && (
        <>
          <button
            type="button"
            className="wide outline"
            disabled={busy}
            onClick={() => {
              if (
                askDialog(
                  "Verify payment with Razorpay, cancel the link if unpaid, and release reserved stock?",
                )
              )
                run("operations", { task: "cancel-pending", id: o.id });
            }}
          >
            Verify &amp; cancel pending order
          </button>
          {!o.link && Date.now() - Date.parse(o.date) > 3600000 && (
            <button
              type="button"
              className="wide outline"
              disabled={busy}
              onClick={() => {
                if (
                  askDialog(
                    "Confirm you checked Razorpay and NO payment was received for this order. Force-cancel and restock items?",
                  )
                )
                  run("operations", {
                    task: "cancel-pending",
                    id: o.id,
                    force: true,
                  });
              }}
            >
              Force-cancel (verified unpaid in Razorpay)
            </button>
          )}
        </>
      )}
      {o.tracking && <p>Tracking · {o.tracking}</p>}
      {o.status === "packed" && (
        <label>
          {o.pickup
            ? "Pickup note (optional)"
            : "Courier and tracking number"}
          <input
            maxLength={120}
            placeholder={o.pickup ? "Ready at counter" : ""}
            value={tracking}
            onChange={(e) => {
              dirty.current = true;
              setTracking(e.target.value);
            }}
          />
        </label>
      )}
      <p>
        {o.mode && o.mode !== "demo"
          ? "Razorpay " +
            o.mode +
            " · " +
            (o.link || "") +
            " · Shipping " +
            money(o.shipping) +
            ". Confirm any return before restocking."
          : "Test order only. No money moves and no courier or customer is contacted."}
      </p>
      {o.mailPending > 0 && (
        <button
          className="wide"
          disabled={busy}
          onClick={() => run("retry-mail", { id: o.id })}
        >
          Retry unsent emails · {o.mailPending}
        </button>
      )}
      {o.shipment && (
        <p>
          Shiprocket ·{" "}
          {o.shipment.order || "Check reference " + o.shipment.reference} ·{" "}
          {o.shipment.shipment ||
            "Verify in Shiprocket before booking manually."}
        </p>
      )}
      {!o.pickup && o.mode === "live" && o.status === "packed" && !o.shipment && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (askDialog("Create this prepaid order in Shiprocket?"))
              run("operations", { task: "shipment", id: o.id, box });
          }}
        >
          <h3>Packed parcel</h3>
          <div className="fields">
            {["length", "breadth", "height", "weight"].map((k) => (
              <label key={k}>
                {k} ({k === "weight" ? "kg" : "cm"})
                <input
                  type="number"
                  required
                  step="0.01"
                  min={k === "weight" ? 0.01 : 1}
                  max="500"
                  onChange={(e) => setBox({ ...box, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <button disabled={busy} className="wide">
            Create Shiprocket order
          </button>
          <small>
            Choose the courier and request pickup in Shiprocket, then enter
            tracking above.
          </small>
        </form>
      )}
      {o.refundId && <p>Refund · {o.refundId}</p>}
      {o.mode &&
        o.mode !== "demo" &&
        !o.cod &&
        ["paid", "packed", "shipped", "delivered", "refund-review"].includes(
          o.status,
        ) && (
          <button
            className="wide"
            disabled={busy}
            onClick={() => {
              if (
                askDialog(
                  "Refund " +
                    money(o.total) +
                    " in Razorpay? Cancel any shipment separately. Stock stays unchanged.",
                )
              )
                run("operations", { task: "refund", id: o.id });
            }}
          >
            Request full refund · {money(o.total)}
          </button>
        )}
      {actions[o.status]
        ?.filter(
          (n) =>
            !(o.cod && n === "test-refunded" && o.status !== "delivered") &&
            (!o.mode ||
              o.mode === "demo" ||
              (n === "cancelled" && o.cod && !o.shipment) ||
              !["test-refunded", "cancelled"].includes(n)),
        )
        .map((next) => {
          const nextVerb = o.pickup
            ? next === "shipped"
              ? "Mark ready for pickup"
              : next === "delivered"
                ? o.cod
                  ? "Confirm payment received and picked up"
                  : "Mark picked up"
                : verbs[next]
            : o.cod && next === "delivered"
              ? "Confirm cash received and delivered"
              : verbs[next];
          return (
            <button
              key={next}
              className={
                "wide " +
                (["cancelled", "test-refunded"].includes(next) ? "" : "primary")
              }
              disabled={busy || (next === "shipped" && !o.pickup && !tracking.trim())}
              onClick={() => {
                if (
                  ["cancelled", "test-refunded"].includes(next) &&
                  !askDialog(nextVerb + " and return all items to stock?")
                )
                  return;
                if (
                  next === "cod-due" &&
                  !askDialog("Buyer confirmed the address and amount by phone?")
                )
                  return;
                run("order", {
                  id: o.id,
                  status: o.status,
                  next,
                  tracking:
                    o.pickup && next === "shipped"
                      ? tracking.trim() || "Ready for store pickup"
                      : tracking,
                });
              }}
            >
              {nextVerb}
            </button>
          );
        })}
    </>
  );
}
