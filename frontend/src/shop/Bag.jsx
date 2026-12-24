import { hi } from "../shared/words.js";
import { productTitle } from "./Edit.jsx";
import { useState, useEffect } from "react";
import { Delivery } from "./Delivery.jsx";
import { Trash2, ArrowLeft, Gift, Truck } from "lucide-react";
import { money } from "../shared/money.js";
import { Addresses, Coupon } from "./Account.jsx";
import { DispatchEstimator, readTailorNote } from "./SmartTools.jsx";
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
  pickup,
  setPickup,
  note,
  setNote,
  effectiveShipping = 0,
  removeLost,
  offline,
  changed,
}) {
  const [payment, advance] = useState(false);
  const [preview, simulate] = useState("success");
  const [isGift, setIsGift] = useState(false);
  const [giftMsg, setGiftMsg] = useState("");
  const f = config.features || {};
  const savedTailor = f.buyAgain !== false ? readTailorNote() : "";
  const freeThreshold = config.fulfilment?.freeShippingThreshold || 0;
  const freeRemaining = Math.max(0, Math.round((freeThreshold - subtotal) * 100) / 100);
  const freePct =
    freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 0;
  const [draft, setDraft] = useState(() => {
    const def = account.addresses?.find((x) => x.isDefault);
    return {
      name: def?.name || account.user?.name || "",
      phone: def?.phone || account.user?.phone || "",
      address: def?.address || "",
      city: def?.city || "",
      state: def?.state || "",
      email: def?.email || account.user?.email || "",
    };
  });
  useEffect(() => {
    const def = account.addresses?.find((x) => x.isDefault);
    if (def && !pin && def.pin) setPin(def.pin);
    setDraft((prev) => ({
      name: prev.name || def?.name || account.user?.name || "",
      phone: prev.phone || def?.phone || account.user?.phone || "",
      address: prev.address || def?.address || "",
      city: prev.city || def?.city || "",
      state: prev.state || def?.state || "",
      email: prev.email || def?.email || account.user?.email || "",
    }));
  }, [account.user?.id, account.user?.name, account.user?.phone, account.user?.email, account.addresses?.length]);
  const contactMatchesVerified =
    !online ||
    (!!account.user?.email &&
      draft.email.trim().toLowerCase() === account.user.email.toLowerCase()) ||
    (!!account.user?.phone && draft.phone.trim() === account.user.phone);
  const hasVerifiedContact =
    !online || !!account.user?.email || !!account.user?.phone;
  const eligible =
    config.fulfilment?.limit > 0 &&
    hasVerifiedContact &&
    contactMatchesVerified &&
    total <= config.fulfilment.limit &&
    (pickup ||
      !config.fulfilment.pins.length ||
      config.fulfilment.pins.includes(pin));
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
                        aria-label={`Reduce ${productTitle(p)} ${l.option}`}
                        onClick={() => adjust(l.id, l.option, -1)}
                      >
                        {l.qty === 1 ? <Trash2 size={15} /> : "−"}
                      </button>
                      {l.qty}
                      <button
                        aria-label={`Increase ${productTitle(p)} ${l.option}`}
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
                <p>
                  {pickup
                    ? hi
                      ? "दुकान से लें · मुफ़्त"
                      : "Store pickup · Free"
                    : effectiveShipping === 0 && freeThreshold > 0 && subtotal >= freeThreshold
                      ? hi
                        ? "डिलीवरी · मुफ़्त"
                        : "Shipping · Free"
                      : "Shipping · " + money(effectiveShipping)}
                </p>
              )}
              {f.freeShippingBar !== false && !pickup && freeThreshold > 0 && config.shipping > 0 && (
                <div className="freeShipBar" role="status">
                  <div className="freeShipHead">
                    <Truck size={14} />
                    <span>
                      {freeRemaining > 0
                        ? hi
                          ? `मुफ़्त डिलीवरी के लिए ${money(freeRemaining)} और जोड़ें — या ₹0 में दुकान से लें`
                          : `Add ${money(freeRemaining)} more for FREE delivery — or pick up at our shop for ₹0`
                        : hi
                          ? "मुफ़्त डिलीवरी अनलॉक हो गई!"
                          : "Free delivery unlocked!"}
                    </span>
                  </div>
                  <div className="freeShipTrack" aria-hidden="true">
                    <span style={{ width: `${freePct}%` }} />
                  </div>
                </div>
              )}
              {f.dispatchEstimate !== false && (
                <DispatchEstimator config={config} pickup={pickup} />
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
                  {hi
                    ? `रिवॉर्ड अंक उपयोग करें (₹${Math.min(account.points, Math.floor(subtotal - 1))})`
                    : `Use reward points (₹${Math.min(account.points, Math.floor(subtotal - 1))})`}
                </button>
              )}
              {deal && !deal.redeem && account.points > 0 && (
                <small>
                  {hi
                    ? "कूपन के साथ रिवॉर्ड अंक एक साथ लागू नहीं होते।"
                    : "Reward points cannot be combined with a coupon."}
                </small>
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
              <h3>{pickup ? "Pickup details" : "Delivery details"}</h3>
              <div className="paymentChoice" style={{ display: "flex", gap: 12 }}>
                <label className="toggle">
                  <input
                    type="radio"
                    name="fulfilmentChoice"
                    checked={!pickup}
                    onChange={() => setPickup(false)}
                  />
                  {hi ? "होम डिलीवरी" : "Home delivery"}
                </label>
                <label className="toggle">
                  <input
                    type="radio"
                    name="fulfilmentChoice"
                    checked={!!pickup}
                    onChange={() => setPickup(true)}
                  />
                  {hi ? "दुकान से लें · मुफ़्त" : "Store pickup · Free"}
                </label>
              </div>
              {pickup && (
                <p>
                  {config.location || config.brand}
                  {config.hours ? " · " + config.hours : ""}
                </p>
              )}
              {!pickup && (
                <Addresses
                  {...{ account, setPin }}
                  onSelect={(v) => {
                    if (!v) return;
                    setPin(v.pin || "");
                    setDraft({
                      name: v.name || "",
                      phone: v.phone || "",
                      address: online
                        ? v.address || ""
                        : [v.address, v.city, v.state]
                            .filter(Boolean)
                            .join(", "),
                      city: v.city || "",
                      state: v.state || "",
                      email: v.email || account.user?.email || "",
                    });
                  }}
                />
              )}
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
                ...(!pickup ? ["address", "pin"] : []),
                ...(online
                  ? [...(!pickup ? ["city", "state"] : []), "email"]
                  : []),
              ].map((k) => {
                const labelMap = {
                  name: "Full name",
                  phone: "Mobile number",
                  address: online
                    ? "House number and street"
                    : "Street, city and state",
                  pin: "PIN code",
                  city: "City",
                  state: "State",
                  email: "Email for order updates",
                };
                const autoMap = {
                  name: "name",
                  phone: "tel-national",
                  address: "street-address",
                  pin: "postal-code",
                  city: "address-level2",
                  state: "address-level1",
                  email: "email",
                };
                const defaultVal =
                  k === "name"
                    ? account.user?.name || ""
                    : k === "phone"
                      ? account.user?.phone || ""
                      : k === "email"
                        ? account.user?.email || ""
                        : undefined;
                return (
                  <label className="field" key={k}>
                    {labelMap[k]}
                    <input
                      required
                      type={
                        k === "email" ? "email" : k === "phone" ? "tel" : "text"
                      }
                      autoComplete={autoMap[k]}
                      inputMode={
                        k === "pin" || k === "phone" ? "numeric" : undefined
                      }
                      name={k}
                      value={k === "pin" ? pin : draft[k] ?? ""}
                      onChange={(e) => {
                        const rawVal = e.target.value;
                        if (k === "pin")
                          setPin(rawVal.replace(/[^0-9]/g, ""));
                        else if (k === "phone")
                          setDraft((d) => ({
                            ...d,
                            phone: rawVal.replace(/[^0-9]/g, ""),
                          }));
                        else setDraft((d) => ({ ...d, [k]: rawVal }));
                      }}
                      placeholder={
                        k === "phone"
                          ? "10 digits"
                          : k === "pin"
                            ? "6 digits"
                            : ""
                      }
                      pattern={
                        k === "phone"
                          ? "[6-9][0-9]{9}"
                          : k === "pin"
                            ? "[1-9][0-9]{5}"
                            : undefined
                      }
                      maxLength={k === "phone" ? 10 : k === "pin" ? 6 : 150}
                    />
                  </label>
                );
              })}
              <label className="field">
                {hi ? "ऑर्डर नोट (वैकल्पिक)" : "Order note (optional)"}
                <input
                  type="text"
                  name="note"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    hi
                      ? "जैसे: 2.5 मीटर के 2 टुकड़े"
                      : "e.g., cut into 2 pieces of 2.5 m"
                  }
                />
                <small>{note.length}/200</small>
              </label>
              {savedTailor && (
                <button
                  type="button"
                  className="outline tailorInsert"
                  onClick={() =>
                    setNote((prev) =>
                      prev.includes(savedTailor)
                        ? prev
                        : ((prev ? prev + " · " : "") + savedTailor).slice(0, 200),
                    )
                  }
                >
                  {hi
                    ? "मेरी सहेजी सिलाई पसंद जोड़ें"
                    : "Insert my saved tailoring note"}
                </button>
              )}
              {f.giftMode !== false && (
                <div className="giftBox">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      name="gift"
                      value="yes"
                      checked={isGift}
                      onChange={(e) => setIsGift(e.target.checked)}
                    />
                    <Gift size={15} />
                    <span>
                      {hi
                        ? "यह उपहार है — पैकिंग स्लिप पर कीमत छिपाएँ"
                        : "This is a gift — hide prices on the packing slip"}
                    </span>
                  </label>
                  {isGift && (
                    <label className="field">
                      <span>{hi ? "उपहार संदेश (वैकल्पिक)" : "Gift message (optional)"}</span>
                      <textarea
                        name="message"
                        rows={2}
                        maxLength={180}
                        value={giftMsg}
                        onChange={(e) => setGiftMsg(e.target.value)}
                        placeholder={
                          hi
                            ? "जैसे: शुभ विवाह / जन्मदिन की शुभकामनाएँ!"
                            : "e.g., Wishing you a wonderful celebration!"
                        }
                      />
                      <small>{giftMsg.length}/180</small>
                    </label>
                  )}
                </div>
              )}
              {!pickup && (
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
              )}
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
                    {!eligible &&
                      config.fulfilment?.limit > 0 &&
                      hasVerifiedContact &&
                      !contactMatchesVerified &&
                      total <= config.fulfilment.limit && (
                        <small role="status">
                          {hi
                            ? "कैश ऑन डिलीवरी के लिए अपना सत्यापित ईमेल या मोबाइल नंबर दर्ज करें।"
                            : "Use your verified email or mobile number for cash on delivery."}
                        </small>
                      )}
                    {eligible && (
                      <label className="toggle">
                        <input
                          type="checkbox"
                          checked={method === "cod"}
                          onChange={(e) =>
                            simulate(e.target.checked ? "cod" : "success")
                          }
                        />
                        {pickup
                          ? hi
                            ? "दुकान पर भुगतान करें"
                            : "Pay at shop counter"
                          : hi
                            ? "डिलीवरी पर भुगतान · सत्यापित खाता"
                            : "Cash on delivery · verified phone or email"}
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
                    {pickup
                      ? hi
                        ? "दुकान पर भुगतान"
                        : "Pay at shop counter"
                      : "Cash on delivery"}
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
                (!pickup &&
                  pin.length === 6 &&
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
