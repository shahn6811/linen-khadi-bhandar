import { hi } from "../shared/words.js";
import { productTitle } from "./Edit.jsx";
import { useState } from "react";
import { Delivery } from "./Delivery.jsx";
import { Trash2, ArrowLeft } from "lucide-react";
import { money } from "../shared/money.js";
import { Addresses, Coupon } from "./Account.jsx";
export function Bag({
  account,
  deal,
  setDeal,
  subtotal,
  panel,
  direct,
  lines,
  product,
  adjust,
  available,
  cost,
  lost,
  shortage,
  config,
  total,
  show,
  shop,
  submit,
  online,
  busy,
  pin,
  setPin,
  removeLost,
  offline,
  changed,
}) {
  const [payment, advance] = useState(false);
  const [preview, simulate] = useState("success");
  const eligible =
    config.fulfilment?.limit > 0 &&
    (!online || !!account.user?.email) &&
    total <= config.fulfilment.limit &&
    (!config.fulfilment.pins.length || config.fulfilment.pins.includes(pin));
  const method = preview === "cod" && !eligible ? "success" : preview;
  return (
    <>
      {panel === "Checkout" && (
        <ol className="progressTrack">
          <li className="complete">Delivery</li>
          <li className={payment ? "complete" : ""}>Payment</li>
          <li>Confirmation</li>
        </ol>
      )}
      <div className="orderLayout">
        <div className="orderSummary">
          <h3>Order summary</h3>
          {lines.map((l) => {
            let p = product(l.id);
            return (
              <div className="line" key={l.id + l.option}>
                <img src={p.image} alt="" />
                <div>
                  {productTitle(p)} · {l.option}
                  {p.fabric ? " m" : ""}
                  {panel === "Checkout" ? (
                    " × " + l.qty
                  ) : (
                    <div className="qty">
                      <button
                        aria-label="Reduce quantity"
                        onClick={() => adjust(l.id, l.option, -1)}
                      >
                        {l.qty === 1 ? <Trash2 size={15} /> : "−"}
                      </button>
                      {l.qty}
                      <button
                        aria-label="Increase quantity"
                        disabled={!available(p, l.option) || l.qty >= 99}
                        onClick={() => adjust(l.id, l.option, 1)}
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
                {money(cost(l))}
              </div>
            );
          })}
          {lost && (
            <p role="alert">
              An item is no longer listed.{" "}
              <button onClick={removeLost}>Remove unavailable items</button>
            </p>
          )}
          {shortage && (
            <p role="alert">
              Stock has changed. Reduce the quantity before checkout.
            </p>
          )}
          {changed && (
            <p role="alert">
              Your bag or delivery fee changed. Select Edit bag to review the
              new total.
            </p>
          )}
          {config.paused && <p role="alert">Checkout is temporarily paused.</p>}
          {offline && <p role="alert">Reconnect before checking out.</p>}
          {!lines.length ? (
            <p>Your bag is empty.</p>
          ) : (
            <div>
              {(online || !!config.shipping) && (
                <p>Shipping · {money(config.shipping)}</p>
              )}
              {(config.features?.coupons || deal?.redeem) && (
                <Coupon {...{ deal, setDeal, subtotal }} />
              )}
              {!deal && account.points > 0 && subtotal >= 2 && (
                <button
                  onClick={() =>
                    setDeal({
                      redeem: account.user.id,
                      code: "Points",
                      subtotal,
                      discount: Math.min(
                        account.points,
                        Math.floor(subtotal - 1),
                      ),
                    })
                  }
                >
                  Use reward points
                </button>
              )}
              <h3>Total · {money(total)}</h3>
            </div>
          )}
        </div>
        {panel === "Your bag" ? (
          <div className="bagActions">
            {!!lines.length && (
              <button
                className="primary"
                disabled={lost || shortage || config.paused || offline}
                onClick={() =>
                  show(
                    !config.features?.guestCheckout && !account.user
                      ? "My account"
                      : "Checkout",
                  )
                }
              >
                {!config.features?.guestCheckout && !account.user
                  ? hi
                    ? "लॉगिन करें"
                    : "Sign in to checkout"
                  : "Checkout →"}
              </button>
            )}
            <button className="more" onClick={() => shop()}>
              Continue shopping
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              if (!payment) {
                e.preventDefault();
                advance(true);
                e.currentTarget.closest(".drawer").scrollTop = 0;
                return;
              }
              submit(e);
            }}
          >
            <div hidden={payment}>
              <button
                type="button"
                className="copy"
                onClick={() => show("Your bag")}
              >
                <ArrowLeft size={16} /> {direct ? "Your bag" : "Edit bag"}
              </button>
              <h3>Delivery details</h3>
              <Addresses {...{ account, setPin }} />
              {online ? (
                <>
                  <details open>
                    <summary>Delivery, returns &amp; privacy</summary>
                    <p className="prose">{config.policies}</p>
                    <p>{config.contact}</p>
                  </details>
                  <p>We check delivery availability before payment.</p>
                </>
              ) : (
                <p>
                  Test only. Use fictional delivery details. No payment or
                  shipment will be made.
                </p>
              )}

              {[
                "name",
                "phone",
                "address",
                "pin",
                ...(online ? ["city", "state", "email"] : []),
              ].map((k, i) => (
                <label className="field" key={k}>
                  {
                    [
                      "Full name",
                      "Mobile number",
                      online
                        ? "House number and street"
                        : "Street, city and state",
                      "PIN code",
                      "City",
                      "State",
                      "Email for order updates",
                    ][i]
                  }
                  <input
                    required
                    type={
                      k === "email" ? "email" : k === "phone" ? "tel" : "text"
                    }
                    autoComplete={
                      [
                        "name",
                        "tel-national",
                        "street-address",
                        "postal-code",
                        "address-level2",
                        "address-level1",
                        "email",
                      ][i]
                    }
                    inputMode={
                      k === "pin" || k === "phone" ? "numeric" : undefined
                    }
                    name={k}
                    placeholder={
                      k === "phone"
                        ? "10 digits"
                        : k === "pin"
                          ? "6 digits"
                          : ""
                    }
                    pattern={
                      [undefined, "[6-9][0-9]{9}", undefined, "[1-9][0-9]{5}"][
                        i
                      ]
                    }
                    maxLength={k === "phone" ? 10 : k === "pin" ? 6 : 150}
                    {...(k === "pin"
                      ? {
                          value: pin,
                          onChange: (e) =>
                            setPin(e.target.value.replace(/[^0-9]/g, "")),
                        }
                      : {})}
                  />
                </label>
              ))}
              <Delivery
                {...{ config, pin }}
                grams={lines.reduce(
                  (s, l) =>
                    s +
                    Math.ceil(
                      (product(l.id).weight || 0) *
                        l.qty *
                        (product(l.id).fabric ? Number(l.option) : 1),
                    ),
                  0,
                )}
              />
            </div>
            {payment && (
              <>
                <h3>Payment</h3>
                <button
                  type="button"
                  className="copy"
                  onClick={() => advance(false)}
                >
                  ← Edit delivery
                </button>
                {online ? (
                  <>
                    <input type="hidden" name="result" value={method} />
                    {eligible && (
                      <label className="toggle">
                        <input
                          type="checkbox"
                          checked={method === "cod"}
                          onChange={(e) =>
                            simulate(e.target.checked ? "cod" : "success")
                          }
                        />
                        {hi
                          ? "डिलीवरी पर भुगतान · सत्यापित ईमेल का उपयोग करें"
                          : "Cash on delivery · use your verified account email"}
                      </label>
                    )}
                    {method !== "cod" && (
                      <p>Continue to Razorpay to choose your payment method.</p>
                    )}
                  </>
                ) : (
                  <p>Private preview · No money will be charged.</p>
                )}
              </>
            )}
            {payment && config.whatsappAlerts && (
              <label className="toggle">
                <input name="whatsappOptIn" type="checkbox" value="yes" />
                {hi
                  ? "इस ऑर्डर के अपडेट WhatsApp पर भेजें"
                  : "Send updates for this order to my WhatsApp number"}
              </label>
            )}
            {payment && online && (
              <label className="toggle" key={config.version}>
                <input
                  name="acceptTerms"
                  type="checkbox"
                  required
                  value="yes"
                />
                I agree to the delivery, returns and privacy terms.
              </label>
            )}
            {payment && !online && (
              <>
                <input type="hidden" name="result" value={method} />
                <label className="paymentChoice">
                  <input
                    type="radio"
                    name="paymentChoice"
                    checked={method !== "cod"}
                    onChange={() => simulate("success")}
                  />
                  Online payment · Preview
                </label>
                {eligible && (
                  <label className="paymentChoice">
                    <input
                      type="radio"
                      name="paymentChoice"
                      checked={method === "cod"}
                      onChange={() => simulate("cod")}
                    />
                    Cash on delivery
                  </label>
                )}
                {method !== "cod" && (
                  <details className="testing">
                    <summary>Testing options</summary>
                    <select
                      aria-label="Payment simulation"
                      value={method}
                      onChange={(e) => simulate(e.target.value)}
                    >
                      <option value="success">
                        Simulate successful payment
                      </option>
                      <option value="fail">Simulate failed payment</option>
                    </select>
                  </details>
                )}
              </>
            )}
            <button
              className="primary"
              disabled={
                busy ||
                (pin.length === 6 &&
                  (!/^[1-9][0-9]{5}$/.test(pin) ||
                    (config.pins.length > 0 && !config.pins.includes(pin)))) ||
                changed ||
                config.paused ||
                offline ||
                shortage ||
                lost ||
                !lines.length
              }
            >
              {!payment
                ? "Continue to payment"
                : online
                  ? method === "cod"
                    ? hi
                      ? "ऑर्डर अनुरोध भेजें"
                      : "Request COD order"
                    : "Pay with Razorpay"
                  : "Place test order"}{" "}
              · {money(total)}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
