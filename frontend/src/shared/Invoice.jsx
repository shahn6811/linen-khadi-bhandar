import { createPortal } from "react-dom";
import { useState, useEffect } from "react";
import { money } from "./money.js";
import { hi } from "./words.js";
export function Invoice({ o }) {
  const [print, set] = useState(false);
  useEffect(() => {
    if (print) {
      const timer = setTimeout(() => {
        window.print();
        set(false);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [print]);
  if (
    ![
      "paid",
      "test-paid",
      "packed",
      "shipped",
      "delivered",
      "cod-due",
    ].includes(o.status)
  )
    return null;
  const { seller, tax, gstin } = o.invoice || {};
  return (
    <>
      <button type="button" className="outline" onClick={() => set(true)}>
        Print / save PDF
      </button>
      {print &&
        createPortal(
          <article className="paper">
            <h1>{o.brand}</h1>
            <h2>{o.mode === "demo" ? "Practice invoice" : "Order receipt"}</h2>
            <p>{seller}</p>
            {gstin && <p>GSTIN · {gstin}</p>}
            <p>
              {o.id} ·{" "}
              {new Date(o.date).toLocaleDateString(hi ? "hi-IN" : "en-IN")}
            </p>
            <p>
              {o.cod ? (o.pickup ? "Pay at counter" : "Cash on delivery") : "Prepaid"} ·{" "}
              {o.pickup && o.status === "shipped"
                ? "Ready for pickup"
                : o.pickup && o.status === "delivered"
                  ? "Picked up"
                  : o.status}
            </p>
            {o.pickup && <p>Fulfilment · Store pickup</p>}
            {o.note && <p>Note · {o.note}</p>}
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Variant</th>
                  <th>Quantity</th>
                  <th>Price INR</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {(o.lines || o.items).map((l, i) => (
                  <tr key={i}>
                    <td>{l.name}</td>
                    <td>
                      {l.option}
                      {l.variant === "roll" ? " m" : ""}
                    </td>
                    <td>{l.qty}</td>
                    <td>{money(l.price)}</td>
                    <td>{money(l.amount ?? l.price * l.units)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Discount · {money(o.discount || 0)}</p>
            <p>Delivery · {money(o.shipping || 0)}</p>
            {tax > 0 && (
              <p>
                GST · {tax}% ·{" "}
                {money(((o.total - o.shipping) * tax) / (100 + tax))}
              </p>
            )}
            <h2>Total · {money(o.total)}</h2>
            <small>Not a tax invoice</small>
          </article>,
          document.body,
        )}
    </>
  );
}
