import { useState } from "react";
import { hi } from "../shared/words.js";
export function Recovery({ account, post, resetOnly }) {
  const verify = !!account.user;
  const [sent, set] = useState(false),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [done, finish] = useState(false),
    [preview, local] = useState(false);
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
      }
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  if (done)
    return <p role="status">Password reset. Sign in with your new password.</p>;
  return (
    <section className="recovery">
      {account.user?.email && (
        <p role="status">Verified email · {account.user.email}</p>
      )}
      <details open={resetOnly || undefined}>
        <summary hidden={resetOnly}>
          {verify
            ? account.user.email
              ? "Change email"
              : "Verify email"
            : "Forgot password?"}
        </summary>
        <form onSubmit={submit}>
          {!sent && (
            <small>
              {verify
                ? "Verify your email to recover your password."
                : "Enter your username and verified email."}
            </small>
          )}
          {!verify && (
            <label>
              Username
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
            Email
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
                  ? "Private demo · Check preview-mail on the store PC for a matching account."
                  : "If the details match, check your inbox. Codes expire in 10 minutes."}
              </small>
              <label>
                8-digit code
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
          {verify !== sent && (
            <label key={String(sent)}>
              {sent ? "New password" : "Current password"}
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
              Use at least 12 characters. This signs out your other devices.
            </small>
          )}
          {message && <p role="alert">{message}</p>}
          <button className="primary" disabled={busy}>
            {sent ? (verify ? "Confirm email" : "Reset password") : "Send code"}
          </button>
          {sent && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                set(false);
                say("");
              }}
            >
              Start again
            </button>
          )}
        </form>
      </details>
    </section>
  );
}
