import { useEffect, useState } from "react";
import { hi } from "../shared/words.js";
export function Delivery({ config, pin, grams }) {
  const valid = /^[1-9][0-9]{5}$/.test(pin),
    allowed = !config.pins.length || config.pins.includes(pin);
  const [result, set] = useState(null);
  const key =
    valid &&
    allowed &&
    config.features?.courierEstimate &&
    config.mode === "live" &&
    grams > 0
      ? "/api/delivery?pin=" + pin + "&grams=" + grams
      : null;
  useEffect(() => {
    set(null);
    if (!key) return;
    const ac = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(key, {
          signal: AbortSignal.any([ac.signal, AbortSignal.timeout(10000)]),
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!ac.signal.aborted) set({ key, ...data });
      } catch {
        if (!ac.signal.aborted) set({ key, unavailable: true });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [key]);
  if (!pin) return null;
  const quote = result?.key === key ? result : null;
  const days =
    quote?.days ||
    (!key && config.features?.courierEstimate && config.fulfilment?.days) ||
    0;
  const noService = !allowed || quote?.available === false;
  return (
    <div className="pinResult" role="status" data-error={!valid || noService}>
      <span>
        {!valid
          ? "Enter a six-digit PIN starting with 1–9."
          : noService
            ? "Delivery unavailable for this PIN code"
            : key
              ? !quote
                ? hi
                  ? "जाँच जारी है…"
                  : "Checking couriers…"
                : quote.unavailable
                  ? hi
                    ? "अभी जाँच उपलब्ध नहीं है।"
                    : "Courier check unavailable. Try again at checkout."
                  : hi
                    ? "कूरियर उपलब्ध है"
                    : "Courier available"
              : !config.pins.length
                ? config.mode === "test"
                  ? hi
                    ? "पिन का प्रारूप सही है। परीक्षण मोड में कूरियर जाँच बंद है।"
                    : "PIN format accepted. Live courier check is paused in test mode."
                  : "PIN format accepted. Courier availability is not checked in preview."
                : config.mode === "demo"
                  ? "Delivery available"
                  : "In delivery area. Courier confirmed at checkout."}
      </span>
      {valid && !noService && days > 0 && (
        <p>
          {quote
            ? hi
              ? "सबसे तेज़ अनुमान"
              : "Fastest courier estimate"
            : hi
              ? "दुकान का सामान्य अनुमान"
              : "Standard store estimate"}{" "}
          · {days} {hi ? "दिन" : days === 1 ? "day" : "days"} ·{" "}
          {new Date(Date.now() + 86400000 * days).toLocaleDateString(
            hi ? "hi-IN" : "en-IN",
            { day: "numeric", month: "short", timeZone: "Asia/Kolkata" },
          )}
        </p>
      )}
    </div>
  );
}
