import { useState, useEffect } from "react";
import { hi } from "../shared/words.js";
export function Recovery({ account, post, resetOnly }) {
  const verify = !!account.user;
  const passwordless = verify && !!account.user.passwordless;
  const [sent, set] = useState(false),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [done, finish] = useState(false),
    [preview, local] = useState(false),
    [cooldown, tick] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const t = setTimeout(() => tick(cooldown - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      v = Object.fromEntries(new FormData(form));
    wait(true);
    say("");
    try {
      const result = await post("member", {
        action: (verify ? "verify" : "reset") + (sent ? "Finish" : "Start"),
        lang: hi ? "hi" : "en",
        email: v.contactEmail,
        username: v.resetUser,
        password: v.secret,
        code: v.pinCode,
      });
      if (sent) {
        form.reset();
        set(false);
        if (verify) await account.act();
        else finish(true);
      } else {
        local(result.preview);
        set(true);
        tick(30);
      }
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  if (done)
    return (
      <p role="status">
        {hi
          ? "पासवर्ड बदल दिया गया। नए पासवर्ड से साइन इन करें।"
          : "Password reset. Sign in with your new password."}
      </p>
    );
  return (
    <section className="recovery">
      {account.user?.email && (
        <p role="status">
          {hi ? "सत्यापित ईमेल · " : "Verified email · "}
          {account.user.email}
        </p>
      )}
      <details open={resetOnly || undefined}>
        <summary hidden={resetOnly}>
          {verify
            ? account.user.email
              ? hi
                ? "ईमेल बदलें"
                : "Change email"
              : hi
                ? "ईमेल सत्यापित करें"
                : "Verify email"
            : hi
              ? "पासवर्ड भूल गए?"
              : "Forgot password?"}
        </summary>
        <form onSubmit={submit}>
          {!sent && (
            <small>
              {verify
                ? passwordless
                  ? hi
                    ? "ऑर्डर रिमाइंडर और रिफ़ंड सहायता के लिए अपना ईमेल जोड़ें।"
                    : "Verify an email address for order updates and refund help."
                  : hi
                    ? "पासवर्ड रिकवरी के लिए अपना ईमेल सत्यापित करें।"
                    : "Verify your email to recover your password."
                : hi
                  ? "अपना यूज़रनेम और सत्यापित ईमेल दर्ज करें।"
                  : "Enter your username and verified email."}
            </small>
          )}
          {!verify && (
            <label>
              {hi ? "यूज़रनेम" : "Username"}
              <input
                name="resetUser"
                readOnly={sent}
                autoComplete="username"
                required
                maxLength={36}
              />
            </label>
          )}
          <label>
            {hi ? "ईमेल" : "Email"}
            <input
              type="email"
              name="contactEmail"
              readOnly={sent}
              required
              autoComplete="email"
              maxLength={180}
            />
          </label>
          {sent && (
            <>
              <small role="status">
                {preview
                  ? hi
                    ? "निजी डेमो · स्टोर PC पर preview-mail फ़ोल्डर देखें।"
                    : "Private demo · Check preview-mail on the store PC for a matching account."
                  : hi
                    ? "विवरण सही होने पर अपना इनबॉक्स देखें। कोड १० मिनट तक मान्य है।"
                    : "If the details match, check your inbox. Codes expire in 10 minutes."}
              </small>
              <label>
                {hi ? "८ अंकों का कोड" : "8-digit code"}
                <input
                  name="pinCode"
                  inputMode="numeric"
                  pattern="[0-9]{8}"
                  required
                  autoComplete="one-time-code"
                />
              </label>
            </>
          )}
          {verify !== sent && !(verify && !sent && passwordless) && (
            <label key={String(sent)}>
              {sent
                ? hi
                  ? "नया पासवर्ड"
                  : "New password"
                : hi
                  ? "वर्तमान पासवर्ड"
                  : "Current password"}
              <input
                type="password"
                name="secret"
                minLength={12}
                maxLength={128}
                autoComplete={sent ? "new-password" : "current-password"}
                required
              />
            </label>
          )}
          {sent && !verify && (
            <small>
              {hi
                ? "कम से कम १२ अक्षर रखें। इससे अन्य डिवाइस से साइन आउट हो जाएगा।"
                : "Use at least 12 characters. This signs out your other devices."}
            </small>
          )}
          {message && <p role="alert">{message}</p>}
          <button className="primary" disabled={busy}>
            {sent
              ? verify
                ? hi
                  ? "ईमेल की पुष्टि करें"
                  : "Confirm email"
                : hi
                  ? "पासवर्ड बदलें"
                  : "Reset password"
              : hi
                ? "कोड भेजें"
                : "Send code"}
          </button>
          {sent && (
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={() => {
                set(false);
                say("");
              }}
            >
              {hi ? "फिर से शुरू करें" : "Start again"}
              {cooldown > 0 ? ` (${cooldown}s)` : ""}
            </button>
          )}
        </form>
      </details>
    </section>
  );
}
