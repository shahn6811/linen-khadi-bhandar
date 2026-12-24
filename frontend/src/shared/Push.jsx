import { useEffect, useState } from "react";
import { hi } from "./words.js";
export function Permission({ owner = false }) {
  const [state, set] = useState(null),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const [tested, report] = useState(false);
  const supported =
    window.Notification && window.PushManager && navigator.serviceWorker;
  async function update(op, subscription) {
    const device = (localStorage.lkbDevice ||= crypto.randomUUID());
    const r = await fetch(owner ? "/api/admin/push" : "/api/member", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "push",
        device,
        op,
        subscription,
        lang: hi ? "hi" : "en",
      }),
    });
    if (!r.ok) throw Error();
    const v = await r.json();
    if (v.enabled && op === "status") {
      const worker = await navigator.serviceWorker.ready;
      if (
        Notification.permission !== "granted" ||
        !(await worker.pushManager.getSubscription())
      )
        return update("disable");
    }
    localStorage[owner ? "lkbOrders" : "lkbStock"] = String(v.enabled);
    set(v);
  }
  useEffect(() => {
    if (supported) update("status").catch(() => fail(true));
  }, []);
  if (!supported)
    return (
      <small>
        {hi
          ? "iPhone पर Safari से होम स्क्रीन पर जोड़ें और ऐप खोलें।"
          : "On iPhone, add this site to your Home Screen from Safari, then open the installed app. In-app updates remain available."}
      </small>
    );
  if (Notification.permission === "denied")
    return (
      <p role="status">
        {hi
          ? "सूचनाएँ बंद हैं। साइट या ऐप सेटिंग में सूचनाएँ चालू करके ऐप फिर खोलें।"
          : "Notifications are blocked. Allow notifications in your browser’s site settings or your phone’s app settings, then reopen the app."}
      </p>
    );
  async function toggle() {
    wait(true);
    fail(false);
    try {
      if (!state) return await update("status");
      if (state.enabled) return await update("disable");
      if ((await Notification.requestPermission()) !== "granted") throw Error();
      const { pushManager: m } = await navigator.serviceWorker.ready;
      const padded = state.key.replaceAll("-", "+").replaceAll("_", "/");
      const key = Uint8Array.from(
        atob(padded + "=".repeat((4 - (padded.length % 4)) % 4)),
        (x) => x.charCodeAt(0),
      );
      await update(
        "enable",
        (await m.getSubscription()) ||
          (await m.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key,
          })),
      );
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="outline"
        disabled={busy || (!state && !error)}
        onClick={toggle}
      >
        {state?.enabled
          ? "Disable background alerts"
          : "Enable background alerts"}
      </button>
      {state?.enabled && (
        <button
          type="button"
          className="outline"
          onClick={async () => {
            try {
              await (
                await navigator.serviceWorker.ready
              ).showNotification(hi ? "परीक्षण सूचना" : "Test notification", {
                body: owner ? "LKB · Admin" : "LKB · Shop",
                data: { owner },
                tag: "lkb-preview",
              });
              report(true);
            } catch {
              fail(true);
            }
          }}
        >
          Test device notification
        </button>
      )}
      {tested && (
        <small role="status">
          Test requested. Check system notification settings if hidden.
        </small>
      )}
      {!state?.enabled && (
        <small>
          {Notification.permission === "denied"
            ? "Notifications blocked. Allow them in browser site settings."
            : "Enable on each device to receive background alerts."}
        </small>
      )}
      {error && (
        <small role="alert">
          Check notification permissions and try again.
        </small>
      )}
    </>
  );
}
