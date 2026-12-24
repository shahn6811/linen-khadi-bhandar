import { createPortal } from "react-dom";
import { useState, useEffect } from "react";
import { money } from "./money.js";
import { hi } from "./words.js";
export function Invoice({ o, config }) {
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
  const statusLabel = o.pickup
    ? hi
      ? {
          paid: "भुगतान मिला",
          "test-paid": "टेस्ट भुगतान सफल",
          packed: "पैक हुआ",
          shipped: "पिकअप के लिए तैयार",
          delivered: "ले लिया गया",
          "cod-due": "दुकान पर भुगतान",
        }[o.status] || o.status
      : { shipped: "Ready for pickup", delivered: "Picked up" }[o.status] ||
        o.status
    : hi
      ? {
          paid: "भुगतान मिला",
          "test-paid": "टेस्ट भुगतान सफल",
          packed: "पैक हुआ",
          shipped: "भेजा गया",
          delivered: "पहुँच गया",
          "cod-due": "डिलीवरी पर भुगतान",
        }[o.status] || o.status
      : {
          paid: "Paid",
          "test-paid": "Test paid",
          packed: "Packed",
          shipped: "Shipped",
          delivered: "Delivered",
          "cod-due": "Cash on delivery",
        }[o.status] || o.status;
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
              {o.cod
                ? o.pickup
                  ? hi
                    ? "दुकान पर भुगतान"
                    : "Pay at counter"
                  : hi
                    ? "डिलीवरी पर भुगतान"
                    : "Cash on delivery"
                : hi
                  ? "अग्रिम भुगतान"
                  : "Prepaid"}{" "}
              · {statusLabel}
            </p>
            {o.pickup && (
              <p>
                {hi ? "वितरण · दुकान से लें" : "Fulfilment · Store pickup"}
                {config?.location ? " · " + config.location : ""}
                {config?.hours ? " · " + config.hours : ""}
              </p>
            )}
            {o.note && (
              <p>
                {hi ? "नोट · " : "Note · "}
                {o.note}
              </p>
            )}
            {o.gift && (
              <p>
                {hi ? "उपहार ऑर्डर" : "Gift order"}
                {o.message ? " · " + o.message : ""}
              </p>
            )}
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
