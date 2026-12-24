import { useState, useEffect } from "react";
import { hi, t } from "./words.js";
export { hi };
const aliases = {
  safed: "white",
  safedh: "white",
  kurta: "kurta",
  कुर्ता: "kurta",
  सफेद: "white",
  सफ़ेद: "white",
  लिनन: "linen",
  खादी: "khadi",
  कपड़ा: "fabric",
  kapda: "fabric",
  कपड़े: "fabric",
  शर्ट: "shirt",
  नीला: "blue",
  neela: "blue",
  लाल: "red",
  laal: "red",
  काला: "black",
  kala: "black",
  हरा: "green",
  hara: "green",
  सूती: "cotton",
  कॉटन: "cotton",
  साड़ी: "saree",
  कुर्ती: "kurti",
  पीला: "yellow",
  रेडीमेड: "ready-made",
};
function norm(s) {
  return s
    .normalize("NFC")
    .toLowerCase()
    .split(/\s+/)
    .map((x) => (Object.hasOwn(aliases, x) ? aliases[x] : x))
    .join(" ");
}
export function search(p, q) {
  const text = norm(
    [
      p.name,
      p.kind,
      p.color,
      p.id,
      p.fabric ? "fabric" : "ready-made",
      p.keywords,
      p.hindi?.name,
      p.hindi?.color,
      p.hindi?.kind,
    ].join(" "),
  );
  return norm(q)
    .split(" ")
    .every((w) => text.includes(w));
}
export function localise(p) {
  if (!hi) return p;
  const result = { ...p, keywords: [p.name, p.kind, p.color].join(" ") };
  for (const k of [
    "name",
    "color",
    "kind",
    "care",
    "description",
    "measurements",
    "fitNote",
  ])
    result[k] = p.hindi?.[k]?.trim() || t(p[k] || "");
  return result;
}
let prompt;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  prompt = e;
});
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
export function Tools({ children }) {
  const [help, show] = useState(location.search.includes("install=1"));
  const [installed, set] = useState(
    () =>
      matchMedia("(display-mode: standalone)").matches ||
      !!navigator.standalone,
  );
  useEffect(() => {
    const done = () => set(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  return (
    <div className="appTools">
      {children}
      <button
        onClick={() => {
          const lang = hi ? "en" : "hi";
          try {
            localStorage.setItem("language", lang);
          } catch {}
          const u = new URL(location.href);
          u.searchParams.set("lang", lang);
          location.replace(u);
        }}
      >
        {hi ? "English" : "हिन्दी"}
      </button>
      {!installed && (
        <button
          onClick={async () => {
            if (!["/admin/", "/shop/"].includes(location.pathname)) {
              location.assign(
                (location.pathname === "/admin" ? "/admin/" : "/shop/") +
                  "?install=1",
              );
              return;
            }
            if (prompt) {
              const event = prompt;
              prompt = null;
              await event.prompt();
            } else show(!help);
          }}
        >
          Install app
        </button>
      )}
      {help && (
        <p>
          {hi
            ? "Android में Chrome मेन्यू → होम स्क्रीन पर जोड़ें। iPhone में Safari → शेयर → होम स्क्रीन पर जोड़ें।"
            : "Android · Chrome menu → Add to Home screen. iPhone · Safari → Share → Add to Home Screen → Open as Web App."}
        </p>
      )}
    </div>
  );
}
