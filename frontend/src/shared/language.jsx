import { useState, useEffect } from "react";
import { hi, t } from "./words.js";
export { hi };
const aliases = {
  safed: "white",
  safedh: "white",
  swet: "white",
  ivory: "white",
  offwhite: "white",
  kora: "cream",
  badami: "beige",
  khaki: "beige",
  bhura: "brown",
  bhuri: "brown",
  kurta: "kurta",
  kurtha: "kurta",
  kameez: "kurta",
  kamij: "kurta",
  pajama: "trouser",
  pyjama: "trouser",
  salwar: "trouser",
  कुर्ता: "kurta",
  सफेद: "white",
  सफ़ेद: "white",
  क्रीम: "cream",
  लिनन: "linen",
  linin: "linen",
  leinen: "linen",
  खादी: "khadi",
  khadee: "khadi",
  कपड़ा: "fabric",
  kapda: "fabric",
  kapde: "fabric",
  कपड़े: "fabric",
  शर्ट: "shirt",
  shart: "shirt",
  नीला: "blue",
  neela: "blue",
  nila: "blue",
  neel: "indigo",
  indigo: "indigo",
  navy: "blue",
  लाल: "red",
  laal: "red",
  lal: "red",
  maroon: "maroon",
  mehroon: "maroon",
  काला: "black",
  kala: "black",
  kaala: "black",
  हरा: "green",
  hara: "green",
  hari: "green",
  sage: "green",
  olive: "green",
  mehndi: "green",
  सूती: "cotton",
  suti: "cotton",
  कॉटन: "cotton",
  coton: "cotton",
  साड़ी: "saree",
  कुर्ती: "kurti",
  पीला: "yellow",
  peela: "yellow",
  pila: "yellow",
  haldi: "yellow",
  mustard: "yellow",
  गुलाबी: "pink",
  gulabi: "pink",
  भूरा: "brown",
  स्लेटी: "grey",
  slati: "grey",
  gray: "grey",
  grey: "grey",
  नारंगी: "orange",
  gerua: "orange",
  rust: "rust",
  बैंगनी: "purple",
  baingani: "purple",
  रेडीमेड: "ready-made",
  readymade: "ready-made",
  garmi: "summer",
  shaadi: "festive",
  shadi: "festive",
  tyohar: "festive",
  tohfa: "gift",
};
function norm(s) {
  return String(s || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((x) => (Object.hasOwn(aliases, x) ? aliases[x] : x))
    .join(" ");
}
function nearMatch(word, tokens) {
  if (word.length < 4) return false;
  for (const tok of tokens) {
    if (tok.length < 4 || Math.abs(tok.length - word.length) > 1) continue;
    let i = 0,
      j = 0,
      diffs = 0;
    while (i < word.length && j < tok.length) {
      if (word[i] === tok[j]) {
        i++;
        j++;
      } else {
        diffs++;
        if (diffs > 1) break;
        if (word.length === tok.length) {
          i++;
          j++;
        } else if (word.length > tok.length) i++;
        else j++;
      }
    }
    diffs += word.length - i + (tok.length - j);
    if (diffs <= 1) return true;
  }
  return false;
}
export function search(p, q) {
  if (!String(q || "").trim()) return true;
  const text = norm(
    [
      p.name,
      p.kind,
      p.color,
      p.id,
      p.fabric ? "fabric" : "ready-made",
      p.keywords,
      ...(p.occasion || []),
      p.hindi?.name,
      p.hindi?.color,
      p.hindi?.kind,
    ].join(" "),
  );
  const tokens = text.split(" ").filter(Boolean);
  return norm(q)
    .split(" ")
    .filter(Boolean)
    .every((w) => text.includes(w) || nearMatch(w, tokens));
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
