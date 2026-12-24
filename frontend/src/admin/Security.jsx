import { useState } from "react";
import { date } from "./model.js";
export function Authenticator() {
  return (
    <label>
      Authenticator code
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        pattern="[0-9]{6}"
        required
        placeholder="6 digits"
      />
    </label>
  );
}
export function Security({ security, busy, run, dirty }) {
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const events = (security.events || []).filter((e) =>
    [e.event, e.reference, e.actor, e.ip]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  return (
    <div className="account">
      <h3>Two-step sign-in</h3>
      <p>
        {security.mfa
          ? "Enabled. Enter a fresh code from your authenticator when signing in or changing your password."
          : "This private shop uses a password. Set up an authenticator on the host before opening live checkout."}
      </p>
      <details>
        <summary>Change password</summary>
        <form
          onChange={() => {
            dirty.current = true;
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const { password, newPassword, repeat, code } = Object.fromEntries(
              new FormData(e.currentTarget),
            );
            if (newPassword !== repeat)
              return setError("The new passwords must match.");
            setError("");
            run("password", { password, newPassword, code });
          }}
        >
          <label>
            Current password
            <input
              type="password"
              required
              name="password"
              autoComplete="current-password"
              maxLength={128}
            />
          </label>
          <label>
            New password
            <input
              type="password"
              required
              name="newPassword"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              required
              name="repeat"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
            />
          </label>
          {security.mfa && <Authenticator />}
          <p>Use at least 12 characters. This signs out your other devices.</p>
          {error && <p role="alert">{error}</p>}
          <button className="wide primary" disabled={busy}>
            Update password
          </button>
        </form>
      </details>
      <h3>Recent activity</h3>
      <p>Last {security.events?.length || 0} account, catalogue, order and access events</p>
      <input
        type="search"
        aria-label="Filter audit log"
        placeholder="Filter by action or reference"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <ol>
        {events.map(({ at, event, reference }, i) => (
          <li key={i}>
            {event}
            <small>
              {date(at)}
              {reference ? " · " + reference : ""}
            </small>
          </li>
        ))}
        {!events.length && <li>No matching events</li>}
      </ol>
    </div>
  );
}
