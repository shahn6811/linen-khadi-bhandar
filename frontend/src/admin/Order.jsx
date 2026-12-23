import { Invoice } from "../shared/Invoice.jsx";
import { t as trDialog } from "../shared/words.js";
const askDialog = (v) => window.confirm(trDialog(v)),
  warnDialog = (v) => window.alert(trDialog(v)),
  copyDialog = (v, ...args) => window.prompt(trDialog(v), ...args);
import { useState } from "react";
import { labels, date, actions, verbs } from "./model.js";
import { money } from "../shared/money.js";
export function Order({ o, run, busy, dirty }) {
  const [box, setBox] = useState({});
  const [tracking, setTracking] = useState("");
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
      <Invoice o={o} />
      {o.trackingError && <p>Courier update pending. Check Shiprocket.</p>}
      {o.cod && <strong>{o.pickup ? "Pay at counter" : "Cash on delivery"}</strong>}
      <h3>
        {o.name} · <a href={"tel:" + o.phone}>{o.phone}</a>
      </h3>
      <p>
        {o.address} {o.city} {o.state} {o.pin ? "· " + o.pin : ""}{" "}
        {o.email ? "· " + o.email : ""}
      </p>
      {o.note && <p>Note · {o.note}</p>}
      {o.gift && <p>Gift wrap · {o.message}</p>}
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
      {!!o.discount && (
        <p>
          {o.coupon} − {money(o.discount)}
        </p>
      )}
      <h3>Total · {money(o.total)}</h3>
      {o.status === "pending" && !o.link && (
        <p role="status">
          Checking for a payment link. Keep the stock reserved until the
          provider confirms the status.
        </p>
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
