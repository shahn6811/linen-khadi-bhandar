import { prepareImage } from "../admin/image.js";
import { Aftercare } from "./Aftercare.jsx";
import { Recovery } from "./Recovery.jsx";
import { useState, useEffect, useRef } from "react";
import { Bell, UserRound, MapPin, Trash2 } from "lucide-react";
import { money } from "../shared/money.js";
import { hi } from "../shared/words.js";
import { notify, Permission } from "../shared/Alerts.jsx";
export async function post(url, data) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const r = await fetch("/api/" + url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    const reqId = r.headers.get("x-request-id");
    const ref = reqId ? ` (ref: ${reqId.slice(0, 8)})` : "";
    if (r.status === 401) throw Error("Sign in again.");
    const result = await r.json().catch(() => {
      throw Error(`Store unavailable (HTTP ${r.status})${ref}. Please retry.`);
    });
    if (!r.ok)
      throw Error(
        (result.error || `Request failed (HTTP ${r.status})`) +
          (r.status >= 500 ? ref : ""),
      );
    return result;
  } catch (e) {
    if (controller.signal.aborted)
      throw Error("Request timed out. Please retry in a moment.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
const fields = ["name", "phone", "address", "city", "state", "pin", "email"];
const labels = [
  "Full name",
  "Mobile number",
  "Street address",
  "City",
  "State",
  "PIN code",
  "Email",
];
const inStock = (p, o) =>
  p?.options.includes(o) &&
  (p.fabric ? p.stock.roll >= Number(o) : p.stock[o] > 0);
export function useAccount(products, demo) {
  const [data, set] = useState({}),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const serial = useRef(0);
  async function act(action = "session", fields = {}) {
    const key = ++serial.current;
    fail("");
    wait(true);
    try {
      const result = await post("member", { ...fields, action });
      if (key === serial.current) set(result);
      if (
        ["register", "login", "logout", "otpFinish", "phoneOtpFinish"].includes(
          action,
        )
      ) {
        try {
          if (result.user?.id) carryBag(result.user.id);
          localStorage.lkbIdentity = crypto.randomUUID();
          sessionStorage.removeItem("attempt");
          for (const k of ["likes", "bag", "recent", "compare", "last-order"])
            sessionStorage.removeItem("lkb:guest:" + k);
        } catch {}
      }
      return true;
    } catch (e) {
      if (key === serial.current) {
        fail(e.message);
        if (e.message === "Sign in again.") set({});
      }
      return false;
    } finally {
      if (key === serial.current) wait(false);
    }
  }
  useEffect(() => {
    act();
    const sync = (e) => {
      if (e.key === "lkbIdentity") location.replace("/shop/");
    };
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("storage", sync);
      serial.current++;
    };
  }, []);
  useEffect(() => {
    if (!data.user?.id) return;
    const refresh = async () => {
      if (document.hidden || busy) return;
      const key = serial.current;
      try {
        const v = await post("member", { action: "session" });
        if (key === serial.current) {
          if (v.user?.id !== data.user.id) location.replace("/shop/");
          else set(v);
        }
      } catch {}
    };
    const timer = setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [data.user?.id, busy]);
  const watches = (data.watches || []).map((w) => ({
    ...w,
    p: products.find((p) => p.id === w.id),
  }));
  const ready = watches.filter((w) => inStock(w.p, w.option));
  useEffect(() => {
    for (const w of ready)
      notify(
        "stock-" + data.user.id + w.id + w.option,
        hi ? "फिर उपलब्ध" : "Back in stock",
        w.p.name + " · " + w.option,
      );
  }, [data, products]);
  return {
    demo,
    products,
    ...data,
    error,
    clearError: () => fail(""),
    busy,
    act,
    watches,
    ready,
  };
}
export function carryBag(uid) {
  try {
    const k = "lkb:" + uid + ":bag",
      guest = JSON.parse(sessionStorage.getItem("lkb:guest:bag") || "[]"),
      bag = JSON.parse(localStorage.getItem(k) || "[]");
    if (guest.length) {
      for (const l of guest) {
        const old = bag.find((x) => x.id === l.id && x.option === l.option);
        if (old) old.qty = Math.min(99, old.qty + l.qty);
        else bag.push(l);
      }
      localStorage.setItem(k, JSON.stringify(bag));
      sessionStorage.removeItem("lkb:guest:bag");
    }
  } catch {}
}
export function Account({ account: a, track, detail, show, config }) {
  const [section, go] = useState("My orders");
  const [savingReminder, previewReminder] = useState(null);
  const defaultStep =
    config.phoneLoginReady && config.mode !== "demo"
      ? "phone"
      : config.features?.emailLogin
        ? "email"
        : config.phoneLoginReady
          ? "phone"
          : "password";
  const [step, page] = useState(defaultStep),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [profileName, setProfileName] = useState(""),
    [status, message] = useState(""),
    [sending, send] = useState(false),
    [seconds, tick] = useState(0),
    [reveal, eye] = useState(false);
  const create = step === "create",
    password = create || step === "password";
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => tick(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  const switchTo = (v) => {
    page(v);
    eye(false);
    message("");
    a.clearError();
  };
  async function requestCode(e) {
    e.preventDefault();
    send(true);
    message("");
    a.clearError();
    try {
      await post("member", {
        action: "otpStart",
        email,
        lang: hi ? "hi" : "en",
      });
      page("code");
      tick(30);
    } catch (err) {
      message(err.message);
    } finally {
      send(false);
    }
  }
  async function requestPhoneCode(e) {
    e.preventDefault();
    send(true);
    message("");
    a.clearError();
    try {
      await post("member", {
        action: "phoneOtpStart",
        phone,
        lang: hi ? "hi" : "en",
      });
      page("phoneCode");
      tick(30);
    } catch (err) {
      message(err.message);
    } finally {
      send(false);
    }
  }
  const [address, add] = useState(false);
  const [review, rate] = useState("");
  const [photoError, problem] = useState(false);
  const form = (action, after) => async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    if (v.stars) {
      v.stars = Number(v.stars);
      problem(false);
      try {
        if (v.photo?.size) v.photo = await prepareImage(v.photo);
        else delete v.photo;
      } catch {
        problem(true);
        return;
      }
    }
    if (await a.act(action, v)) after?.();
  };
  return (
    <div className={"suite profile " + (a.user ? "member" : "guest")}>
      {a.error && <p role="alert">{a.error}</p>}
      {!a.user ? (
        <>
          <div className="accessBox">
            <h3>
              {step === "code"
                ? hi
                  ? "कोड दर्ज करें"
                  : "Check your email"
                : step === "reset"
                  ? hi
                    ? "खाता पुनर्प्राप्ति"
                    : "Recover your account"
                  : create
                    ? "Create account"
                    : hi
                      ? "स्वागत है"
                      : "Welcome"}
            </h3>
            {config.phoneLoginReady &&
              config.features?.emailLogin &&
              ["phone", "phoneCode", "email", "code"].includes(step) && (
                <div className="memberTabs">
                  <button
                    type="button"
                    aria-pressed={step === "phone" || step === "phoneCode"}
                    onClick={() => switchTo("phone")}
                  >
                    {hi ? "मोबाइल (+91)" : "Mobile (+91)"}
                  </button>
                  <button
                    type="button"
                    aria-pressed={step === "email" || step === "code"}
                    onClick={() => switchTo("email")}
                  >
                    {hi ? "ईमेल" : "Email"}
                  </button>
                </div>
              )}
            {step === "phone" && (
              <>
                <p>
                  {hi
                    ? "10 अंकों के मोबाइल नंबर से लॉगिन करें या खाता बनाएँ।"
                    : "Enter your 10-digit mobile number to sign in or create an account."}
                </p>
                <form onSubmit={requestPhoneCode}>
                  <label>
                    {hi ? "मोबाइल नंबर (+91)" : "Mobile number (+91)"}
                    <input
                      name="signPhone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      pattern="[6-9][0-9]{9}"
                      required
                      maxLength={10}
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/[^0-9]/g, ""))
                      }
                    />
                  </label>
                  <button className="primary" disabled={sending || a.busy}>
                    {sending ? "…" : hi ? "OTP भेजें" : "Send OTP"}
                  </button>
                </form>
              </>
            )}
            {step === "phoneCode" && (
              <>
                <p>
                  {config.mode === "demo"
                    ? hi
                      ? "निजी टेस्ट मेलबॉक्स देखें"
                      : "Check the private test mailbox"
                    : "+91 " + phone}{" "}
                  · {hi ? "१० मिनट तक मान्य" : "Valid for 10 minutes"}
                </p>
                <form onSubmit={form("phoneOtpFinish")}>
                  <input type="hidden" name="phone" value={phone} />
                  <label>
                    {hi ? "६ अंकों का कोड" : "6-digit code"}
                    <input
                      autoFocus
                      required
                      name="code"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                    />
                  </label>
                  <button className="primary" disabled={a.busy || sending}>
                    {hi ? "पुष्टि करें" : "Verify and continue"}
                  </button>
                </form>
                <button
                  disabled={!!seconds || sending || a.busy}
                  onClick={requestPhoneCode}
                >
                  {hi ? "फिर भेजें" : "Resend code"} {seconds || ""}
                </button>
              </>
            )}
            {step === "email" && (
              <>
                <p>
                  {hi
                    ? "ईमेल से लॉगिन करें या नया खाता बनाएँ।"
                    : "Use your email to sign in or create an account."}
                </p>
                <form onSubmit={requestCode}>
                  <label>
                    {hi ? "ईमेल" : "Email address"}
                    <input
                      name="signEmail"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      required
                      maxLength={180}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <button className="primary" disabled={sending || a.busy}>
                    {sending ? "…" : hi ? "कोड भेजें" : "Continue with email"}
                  </button>
                </form>
                {config.googleReady && config.features.googleLogin && (
                  <a className="outline googleLink" href="/api/google/start">
                    {hi ? "Google से जारी रखें" : "Continue with Google"}
                  </a>
                )}
                {new URLSearchParams(location.search).get("auth") ===
                  "failed" && (
                  <p role="alert">
                    {hi
                      ? "Gmail से दोबारा कोशिश करें या ईमेल कोड लें।"
                      : "Try a Gmail account or use an email code."}
                  </p>
                )}
                {config.mode === "demo" && (
                  <small>
                    {hi
                      ? "कोड केवल निजी टेस्ट मेलबॉक्स में आएगा।"
                      : "Preview codes go to the private test mailbox only."}
                  </small>
                )}
              </>
            )}
            {step === "code" && (
              <>
                <p>
                  {config.mode === "demo"
                    ? hi
                      ? "निजी टेस्ट मेलबॉक्स देखें"
                      : "Check the private test mailbox"
                    : email}{" "}
                  · {hi ? "१० मिनट तक मान्य" : "Valid for 10 minutes"}
                </p>
                <form onSubmit={form("otpFinish")}>
                  <input type="hidden" name="email" value={email} />
                  <label>
                    {hi ? "६ अंकों का कोड" : "6-digit code"}
                    <input
                      autoFocus
                      required
                      name="code"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                    />
                  </label>
                  <button className="primary" disabled={a.busy || sending}>
                    {hi ? "पुष्टि करें" : "Verify and continue"}
                  </button>
                </form>
                <button
                  disabled={!!seconds || sending || a.busy}
                  onClick={requestCode}
                >
                  {hi ? "फिर भेजें" : "Resend code"} {seconds || ""}
                </button>
              </>
            )}
            {status && <p role="alert">{status}</p>}
            {password && (
              <>
                <form onSubmit={form(create ? "register" : "login")}>
                  <label>
                    Username
                    <input
                      name="username"
                      required
                      minLength={3}
                      maxLength={36}
                      autoComplete="username"
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type={reveal ? "text" : "password"}
                      name="password"
                      autoComplete={
                        create ? "new-password" : "current-password"
                      }
                      required
                      minLength={12}
                      maxLength={128}
                    />
                  </label>
                  <button
                    type="button"
                    className="reveal"
                    onClick={() => eye(!reveal)}
                  >
                    {reveal
                      ? hi
                        ? "छिपाएँ"
                        : "Hide password"
                      : hi
                        ? "पासवर्ड देखें"
                        : "Show password"}
                  </button>
                  {create && (
                    <label>
                      Referral username (optional)
                      <input name="referral" maxLength={36} />
                    </label>
                  )}
                  <button className="primary" disabled={a.busy}>
                    {create ? "Create account" : "Sign in"}
                  </button>
                </form>
              </>
            )}
            {step === "reset" && <Recovery account={a} post={post} resetOnly />}
            <div className="accessNav">
              {step !== "email" && config.features?.emailLogin && (
                <button onClick={() => switchTo("email")}>
                  {hi ? "ईमेल कोड लें" : "Use email code"}
                </button>
              )}
              {step !== "password" && step !== "code" && (
                <button onClick={() => switchTo("password")}>
                  {hi ? "पासवर्ड से लॉगिन" : "Use password"}
                </button>
              )}
              {(step === "email" || step === "password") && (
                <>
                  <button onClick={() => switchTo("reset")}>
                    Forgot password?
                  </button>
                  <button onClick={() => switchTo("create")}>
                    Create account
                  </button>
                </>
              )}
            </div>
            {config.features?.guestCheckout && step === "email" && (
              <button className="guestBack" onClick={() => show("Your bag")}>
                {hi ? "बिना लॉगिन बैग देखें" : "Continue as guest"}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="pair memberName">
            <strong>
              <UserRound size={18} />{" "}
              {a.user.name ||
                a.user.email ||
                (a.user.phone ? "+91 " + a.user.phone : a.user.username)}
            </strong>
            <button
              className="outline"
              onClick={() => {
                page(defaultStep);
                add(false);
                rate("");
                a.act("logout", { device: localStorage.lkbDevice });
              }}
            >
              Sign out
            </button>
          </div>
          {!a.user.name && (
            <form
              className="desk"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await a.act("profile", {
                    accountId: a.user.id,
                    name: profileName.trim(),
                  })
                )
                  setProfileName("");
              }}
            >
              <label>
                {hi ? "आपका नाम" : "What should we call you?"}
                <input
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder={hi ? "पूरा नाम" : "Full name"}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                />
              </label>
              <button className="outline" disabled={a.busy || !profileName.trim()}>
                {hi ? "नाम सहेजें" : "Save name"}
              </button>
            </form>
          )}
          <div className="memberTabs">
            {[
              "My orders",
              "Saved addresses",
              "Notifications",
              "Account security",
              "Wishlist",
              "Help & support",
            ].map((name) => (
              <button
                key={name}
                aria-pressed={section === name}
                onClick={() => {
                  if (name === "Wishlist") show("Saved");
                  else if (name === "Help & support") show("Contact us");
                  else go(name);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="memberContent">
            {section === "Notifications" && (
              <section className="desk">
                <h3>Notifications</h3>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={savingReminder ?? !!a.cartMail}
                    disabled={a.busy || !a.user.email}
                    onChange={async (e) => {
                      previewReminder(e.target.checked);
                      await a.act("cartMail", {
                        accountId: a.user.id,
                        enabled: e.target.checked,
                        lang: hi ? "hi" : "en",
                      });
                      previewReminder(null);
                    }}
                  />
                  {hi
                    ? "बैग में सामान छूटने पर ईमेल भेजें"
                    : "Email me a reminder when I leave items in my bag"}
                </label>
                <small>
                  {!a.user.email
                    ? hi
                      ? "पहले ईमेल सत्यापित करें"
                      : "Verify your email in Account security first."
                    : a.demo
                      ? hi
                        ? "केवल निजी परीक्षण मेलबॉक्स"
                        : "Private test mailbox only"
                      : hi
                        ? "३० मिनट बाद · दिन में अधिकतम एक बार"
                        : "After 30 minutes · at most once a day"}
                </small>
                <Permission />
                {a.orders.length === 0 && !a.ready.length && (
                  <p>No updates yet</p>
                )}
                {a.orders.slice(0, 8).map((o) => (
                  <button
                    key={o.id}
                    className="outline"
                    onClick={() => track(o.id)}
                  >
                    {o.id.slice(0, 8)} · {o.status} {o.cases[0]?.state}
                  </button>
                ))}
                {a.ready.map((w) => (
                  <p key={w.id + w.option}>Back in stock · {w.p.name}</p>
                ))}
              </section>
            )}
            {section === "Account security" && (
              <Recovery key={a.user.id} account={a} post={post} />
            )}
            {section === "My orders" && (
              <details className="desk">
                <summary>Reward points · {a.points}</summary>
                <p>
                  Earn one point per ₹100 of delivered merchandise and 25 for a
                  referred customer’s first delivery. Share your username. One
                  point saves ₹1.
                </p>
              </details>
            )}
            {section === "Saved addresses" && (
              <>
                <h3>Saved addresses</h3>
                {a.addresses.map((v) => (
                  <div className="entry" key={v.id}>
                    <div>
                      {v.name}
                      <small>
                        {v.address} · {v.city} {v.state} {v.pin}
                      </small>
                    </div>
                    <button
                      aria-label="Remove address"
                      onClick={() => {
                        if (confirm(hi ? "पता हटाएँ?" : "Remove this address?"))
                          a.act("removeAddress", { id: v.id });
                      }}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
                <button className="outline" onClick={() => add(!address)}>
                  <MapPin size={16} />
                  {address ? "Cancel" : "Add address"}
                </button>
                {address && (
                  <form onSubmit={form("address", () => add(false))}>
                    {fields.map((k, i) => (
                      <label key={k}>
                        {labels[i]}
                        <input
                          name={k}
                          required={k !== "email"}
                          type={k === "email" ? "email" : "text"}
                          maxLength={k === "phone" ? 10 : k === "pin" ? 6 : 150}
                          inputMode={
                            ["pin", "phone"].includes(k) ? "numeric" : undefined
                          }
                        />
                      </label>
                    ))}
                    <button disabled={a.busy} className="primary">
                      Save address
                    </button>
                  </form>
                )}
              </>
            )}
            {section === "Notifications" && (
              <>
                <h3>Stock alerts</h3>
                {!a.watches.length && (
                  <p>
                    Choose an unavailable size or length on a product page to
                    follow it.
                  </p>
                )}
                {a.watches.map((w) => (
                  <div className="entry" key={w.id + ":" + w.option}>
                    <button onClick={() => detail(w.p)} disabled={!w.p}>
                      {w.p?.name || w.id} · {w.option} ·{" "}
                      {inStock(w.p, w.option) ? "Available" : "Waiting"}
                    </button>
                    <button
                      aria-label="Stop alert"
                      onClick={() =>
                        a.act("unwatch", { id: w.id, option: w.option })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </>
            )}
            {section === "My orders" && (
              <>
                <h3>My orders</h3>
                {!a.orders.length && (
                  <p>Orders placed while signed in appear here.</p>
                )}
                {a.orders.map((o) => (
                  <section className="ticket" key={o.id}>
                    <div className="pair">
                      <strong>{money(o.total)}</strong>
                      <button className="outline" onClick={() => track(o.id)}>
                        Track order
                      </button>
                    </div>
                    <small>
                      {new Date(o.date).toLocaleDateString("en-IN")} ·{" "}
                      {o.status}
                    </small>
                    <Aftercare o={o} a={a} show={show} />
                    {o.lines.map((l, i) => {
                      const id = o.id + i,
                        previous = a.reviews.find((r) => r.sku === l.id);
                      return (
                        <div key={id} className="orderPiece">
                          {a.products.find((p) => p.id === l.id)?.image && (
                            <img
                              width="54"
                              loading="lazy"
                              alt=""
                              src={a.products.find((p) => p.id === l.id).image}
                            />
                          )}
                          <p>
                            {l.name} · {l.option}
                            {l.variant === "roll" ? " m" : ""} × {l.qty}
                          </p>
                          {o.status === "delivered" && (
                            <button
                              className="outline"
                              onClick={() => rate(review === id ? "" : id)}
                            >
                              {previous ? "Edit review" : "Write review"}{" "}
                              {previous?.status}
                            </button>
                          )}
                          {review === id && (
                            <form onSubmit={form("review", () => rate(""))}>
                              <input type="hidden" name="id" value={l.id} />
                              <label>
                                Rating
                                <select
                                  name="stars"
                                  defaultValue={previous?.stars || 5}
                                >
                                  {[5, 4, 3, 2, 1].map((n) => (
                                    <option value={n} key={n}>
                                      {"★".repeat(n)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                Review
                                <textarea
                                  name="body"
                                  required
                                  maxLength={800}
                                  defaultValue={previous?.body}
                                />
                              </label>
                              <label>
                                Review photo (optional)
                                <input
                                  name="photo"
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                />
                              </label>
                              {photoError && (
                                <p role="alert">
                                  Choose a JPG, PNG or WebP up to 20 MB.
                                </p>
                              )}
                              <p>Published anonymously after approval.</p>
                              <button disabled={a.busy} className="primary">
                                Submit review
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </section>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
export function Feedback({ account: a, p, show }) {
  const missing = p.options.filter((o) => !inStock(p, o));
  const reviews = p.reviews || [];
  return (
    <div className="suite">
      {missing.length > 0 && (
        <>
          <h3>Stock alerts</h3>
          {missing.map((option) => {
            const watching = a.watches.some(
              (w) => w.id === p.id && w.option === option,
            );
            return (
              <button
                className="outline"
                key={option}
                disabled={a.busy}
                onClick={() =>
                  a.user
                    ? a.act(watching ? "unwatch" : "watch", {
                        id: p.id,
                        option,
                      })
                    : show("My account")
                }
              >
                <Bell size={15} />
                {watching
                  ? "Stop alert"
                  : a.user
                    ? "Notify me"
                    : "Sign in for alerts"}{" "}
                · {option}
                {p.fabric ? " m" : ""}
              </button>
            );
          })}
          {a.error && <p role="alert">{a.error}</p>}
        </>
      )}
      <h3>Customer reviews</h3>
      <p>
        Signed-in buyers can review delivered orders. Reviews appear after
        approval.
      </p>
      <button
        type="button"
        className="outline"
        onClick={() => show("My account")}
      >
        {a.user ? "Go to my orders" : "Sign in to review"}
      </button>
      {!reviews.length ? (
        <p>No reviews yet.</p>
      ) : (
        <>
          <strong>
            ★{" "}
            {(
              reviews.reduce((n, r) => n + r.stars, 0) / reviews.length
            ).toFixed(1)}{" "}
            / 5 · {reviews.length}
          </strong>
          {reviews.map((r, i) => (
            <div className="ticket" key={i}>
              <small>{"★".repeat(r.stars)} · Verified purchase</small>
              <p>{r.body}</p>
              {r.photo && (
                <img
                  loading="lazy"
                  width="150"
                  src={r.photo}
                  alt="Review photo"
                />
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
export function Addresses({ account, setPin }) {
  if (!account.addresses?.length) return null;
  return (
    <label className="field">
      Saved addresses
      <select
        defaultValue=""
        onChange={(e) => {
          const v = account.addresses.find((row) => row.id === e.target.value);
          for (const k of fields) {
            if (k === "pin") setPin(v?.pin || "");
            else if (e.target.form.elements[k])
              e.target.form.elements[k].value = v?.[k] || "";
          }
          if (v && !e.target.form.elements.city)
            e.target.form.elements.address.value = [v.address, v.city, v.state]
              .filter(Boolean)
              .join(", ");
        }}
      >
        <option value="">Enter manually</option>
        {account.addresses.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name} · {v.address} {v.pin}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Coupon({ subtotal, deal, setDeal }) {
  const [text, edit] = useState(""),
    [message, say] = useState("");
  return (
    <div className="suite">
      {deal ? (
        <div className="entry">
          <strong>
            {deal.code} − {money(deal.discount)}
          </strong>
          <button
            className="outline"
            type="button"
            onClick={() => {
              setDeal(null);
              say("");
            }}
          >
            Remove
          </button>
        </div>
      ) : (
        <>
          <small>Enter a code from the shop. One coupon per order.</small>
          <div className="pair">
            <input
              aria-label="Coupon code"
              placeholder="Coupon code"
              value={text}
              maxLength={24}
              onChange={(e) => edit(e.target.value.toUpperCase())}
            />
            <button
              type="button"
              className="outline"
              disabled={!text.trim()}
              onClick={async () => {
                try {
                  const code = text.trim();
                  const { discount } = await post("coupon", { code, subtotal });
                  setDeal({ code, discount, subtotal });
                  say("");
                } catch (e) {
                  say(e.message);
                }
              }}
            >
              Apply
            </button>
          </div>
          {message && <p role="alert">{message}</p>}
        </>
      )}
    </div>
  );
}
