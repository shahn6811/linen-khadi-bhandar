import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Ruler, Scissors, Clock, ZoomIn } from "lucide-react";
import { hi } from "../shared/words.js";

const COLOR_MAP = {
  white: "#f7f4ee",
  ivory: "#f4efe2",
  "off-white": "#f3eee3",
  cream: "#efe6cf",
  beige: "#d8c3a5",
  sand: "#d3be9c",
  khaki: "#b8a378",
  tan: "#c29b70",
  brown: "#6e4c36",
  coffee: "#4f3728",
  black: "#23201e",
  charcoal: "#403e3b",
  grey: "#8e8d8a",
  gray: "#8e8d8a",
  silver: "#c2c4c6",
  blue: "#355f8f",
  sky: "#8bb2d6",
  navy: "#1f3250",
  indigo: "#2b4269",
  teal: "#2c6b6f",
  green: "#3e6b4d",
  sage: "#7d927b",
  olive: "#5f6b3e",
  mint: "#9ec4ae",
  red: "#9e2e2b",
  maroon: "#642228",
  wine: "#5b1f31",
  rust: "#a3472c",
  terracotta: "#b35b3d",
  orange: "#cc6c33",
  peach: "#e8b498",
  coral: "#d97562",
  pink: "#d9929c",
  rose: "#c4707c",
  yellow: "#d9b44a",
  mustard: "#c49428",
  gold: "#b9933c",
  purple: "#6b4d7c",
  lavender: "#a996b8",
  सफेद: "#f7f4ee",
  क्रीम: "#efe6cf",
  नीला: "#355f8f",
  हरा: "#3e6b4d",
  लाल: "#9e2e2b",
  काला: "#23201e",
  पीला: "#d9b44a",
  गुलाबी: "#d9929c",
  भूरा: "#6e4c36",
  स्लेटी: "#8e8d8a",
};

export function colorHex(name) {
  const s = String(name || "").toLowerCase().trim();
  if (!s) return "";
  if (COLOR_MAP[s]) return COLOR_MAP[s];
  for (const [k, hex] of Object.entries(COLOR_MAP)) {
    if (s.includes(k)) return hex;
  }
  return "#a89886";
}

export const OCCASIONS = [
  ["summer", "Summer Office", "गर्मी / ऑफ़िस"],
  ["festive", "Festive / Wedding", "त्योहार / शादी"],
  ["daily", "Daily Wear", "रोज़ाना पहनने को"],
  ["gift", "Gift Ready", "उपहार के लिए"],
];

export const TAILOR_KEY = "lkb-tailor-note";
export const FIT_KEY = "lkb-fit-profile";

export function readTailorNote() {
  try {
    return localStorage.getItem(TAILOR_KEY) || "";
  } catch {
    return "";
  }
}

export function saveTailorNote(text) {
  try {
    const clean = String(text || "").trim().slice(0, 160);
    if (clean) localStorage.setItem(TAILOR_KEY, clean);
    else localStorage.removeItem(TAILOR_KEY);
    return clean;
  } catch {
    return "";
  }
}

function readFitProfile() {
  try {
    return JSON.parse(localStorage.getItem(FIT_KEY) || "null");
  } catch {
    return null;
  }
}

function saveFitProfile(data) {
  try {
    localStorage.setItem(FIT_KEY, JSON.stringify(data));
  } catch {}
}

// 1. Smart Fabric Cut Calculator
const GARMENT_METRES = {
  shirtHalf: { label: ["Half-sleeve shirt", "आधी बाजू शर्ट"], m: 1.75 },
  shirtFull: { label: ["Full-sleeve shirt", "पूरी बाजू शर्ट"], m: 2.25 },
  kurta: { label: ["Kurta", "कुर्ता"], m: 2.5 },
  kurti: { label: ["Kurti", "कुर्ती"], m: 2.0 },
  pajama: { label: ["Pajama / Trouser", "पायजामा / पैंट"], m: 2.0 },
  kurtaSet: { label: ["Kurta + Pajama", "कुर्ता + पायजामा"], m: 4.5 },
  suit: { label: ["Salwar suit", "सलवार सूट"], m: 5.0 },
};

const BUILD_ADD = {
  slim: { label: ["Slim", "पतला"], add: -0.25 },
  regular: { label: ["Regular", "सामान्य"], add: 0 },
  plus: { label: ["Plus / XL+", "बड़ा / XL+"], add: 0.5 },
  tall: { label: ["Tall (5'11\"+)", "लंबा (5'11\"+)"], add: 0.25 },
};

export function CutCalculator({ p, setOption, remaining }) {
  const autoWide = /\b(56|58|60)\s*(?:in|"|inch)/i.test(
    `${p.measurements || ""} ${p.fitNote || ""}`,
  );
  const [garment, setGarment] = useState("kurta");
  const [build, setBuild] = useState("regular");
  const [width, setWidth] = useState(autoWide ? "58" : "44");

  const base = GARMENT_METRES[garment].m + BUILD_ADD[build].add;
  const adjusted = width === "58" ? base * 0.8 : base;
  const step = p.customCut ? 0.25 : 0.5;
  const rawRec = Math.max(1, Math.ceil(adjusted / step) * step);
  const sortedOpts = p.options
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  const matched = p.customCut
    ? String(rawRec)
    : String(sortedOpts.find((n) => n >= rawRec) ?? sortedOpts.at(-1) ?? rawRec);
  const enough = remaining(p, matched) >= Number(matched);

  return (
    <details className="smartBox">
      <summary>
        <Scissors size={15} />
        <span>
          {hi ? "कितना कपड़ा चाहिए? कैलकुलेटर" : "How many metres do I need?"}
        </span>
      </summary>
      <div className="smartGrid">
        <label>
          <span>{hi ? "क्या सिलवाना है" : "Garment"}</span>
          <select value={garment} onChange={(e) => setGarment(e.target.value)}>
            {Object.entries(GARMENT_METRES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label[hi ? 1 : 0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{hi ? "शरीर की बनावट" : "Build"}</span>
          <select value={build} onChange={(e) => setBuild(e.target.value)}>
            {Object.entries(BUILD_ADD).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label[hi ? 1 : 0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{hi ? "कपड़े का पन्ना (चौड़ाई)" : "Fabric width"}</span>
          <select value={width} onChange={(e) => setWidth(e.target.value)}>
            <option value="44">{hi ? '44" (सामान्य)' : '44" (Standard)'}</option>
            <option value="58">{hi ? '58" (बड़ा पन्ना)' : '58" (Wide width)'}</option>
          </select>
        </label>
      </div>
      <div className="smartResult">
        <p>
          {hi ? "सुझाई गई लंबाई:" : "Recommended:"}{" "}
          <strong>{matched} m</strong>
          {!enough && (
            <small className="smartWarn">
              {" "}
              ·{" "}
              {hi
                ? "रोल पर पर्याप्त कपड़ा नहीं है"
                : "Not enough left on this roll"}
            </small>
          )}
        </p>
        <button
          type="button"
          className="outline"
          disabled={!enough}
          onClick={() => setOption(matched)}
        >
          {hi ? `${matched} m चुनें` : `Select ${matched} m`}
        </button>
      </div>
    </details>
  );
}

// 2. Smart Size Finder
const STD_CHEST_IN = { XS: 36, S: 38, M: 40, L: 42, XL: 44, XXL: 46, "2XL": 46, "3XL": 48 };

function parseSizeCharts(text, options) {
  const out = {};
  const src = String(text || "");
  for (const o of options) {
    const rx = new RegExp(`\\b${o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:\\-]\\s*(\\d{2,3}(?:\\.\\d)?)\\s*(cm|in|"|inch)?`, "i");
    const m = src.match(rx);
    if (m) {
      const val = Number(m[1]);
      out[o] = m[2]?.toLowerCase() === "cm" || val > 60 ? val / 2.54 : val;
    } else if (STD_CHEST_IN[o.toUpperCase()]) {
      out[o] = STD_CHEST_IN[o.toUpperCase()];
    }
  }
  return out;
}

export function SizeFinder({ p, setOption, available }) {
  const saved = useRef(readFitProfile());
  const [height, setHeight] = useState(saved.current?.height || "170");
  const [weight, setWeight] = useState(saved.current?.weight || "70");
  const [chest, setChest] = useState(saved.current?.chest || "");
  const [fit, setFit] = useState(saved.current?.fit || "regular");
  const [rec, setRec] = useState(saved.current?.size || "");

  function compute(e) {
    e.preventDefault();
    const h = Number(height);
    const w = Number(weight);
    const c = Number(chest);
    const estChest =
      chest && c >= 30 && c <= 58
        ? c
        : Math.max(36, Math.min(50, Math.round((w * 0.31 + (h > 0 ? (200 - h) * 0.04 : 0) + 18) * 2) / 2));
    const target = estChest + (fit === "relaxed" ? 1.5 : 0);
    const chart = parseSizeCharts(p.measurements, p.options);
    const entries = Object.entries(chart);
    let pick = p.options[0];
    if (entries.length) {
      pick =
        entries
          .sort((a, b) => a[1] - b[1])
          .find(([, inches]) => inches >= target)?.[0] ||
        entries.sort((a, b) => b[1] - a[1])[0][0];
    }
    setRec(pick);
    saveFitProfile({ height, weight, chest, fit, size: pick });
  }

  return (
    <details className="smartBox">
      <summary>
        <Ruler size={15} />
        <span>
          {hi ? "मेरा सही साइज़ क्या है?" : "What's my size?"}
          {rec && p.options.includes(rec) && (
            <em className="smartTag">
              {hi ? `सुझाव: ${rec}` : `Saved: ${rec}`}
            </em>
          )}
        </span>
      </summary>
      <form className="smartGrid" onSubmit={compute}>
        <label>
          <span>{hi ? "ऊँचाई (cm)" : "Height (cm)"}</span>
          <input
            type="number"
            min="120"
            max="220"
            inputMode="numeric"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
        </label>
        <label>
          <span>{hi ? "वज़न (kg)" : "Weight (kg)"}</span>
          <input
            type="number"
            min="30"
            max="180"
            inputMode="numeric"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </label>
        <label>
          <span>{hi ? "सीना (इंच, वैकल्पिक)" : "Chest (in, optional)"}</span>
          <input
            type="number"
            min="30"
            max="58"
            step="0.5"
            inputMode="decimal"
            placeholder={hi ? "जैसे 40" : "e.g. 40"}
            value={chest}
            onChange={(e) => setChest(e.target.value)}
          />
        </label>
        <label>
          <span>{hi ? "फ़िट पसंद" : "Fit preference"}</span>
          <select value={fit} onChange={(e) => setFit(e.target.value)}>
            <option value="regular">{hi ? "नियमित (Regular)" : "Regular"}</option>
            <option value="relaxed">{hi ? "ढीला (Relaxed)" : "Relaxed"}</option>
          </select>
        </label>
        <button type="submit" className="outline smartCalcBtn">
          {hi ? "साइज़ जानें" : "Find my size"}
        </button>
      </form>
      {rec && p.options.includes(rec) && (
        <div className="smartResult">
          <p>
            {hi ? "आपके लिए सुझाव:" : "Suggested size:"}{" "}
            <strong>{rec}</strong>
            {!available(p, rec) && (
              <small className="smartWarn">
                {" "}
                · {hi ? "फ़िलहाल स्टॉक समाप्त" : "Currently sold out"}
              </small>
            )}
          </p>
          <button
            type="button"
            className="outline"
            disabled={!available(p, rec)}
            onClick={() => setOption(rec)}
          >
            {hi ? `${rec} चुनें` : `Select ${rec}`}
          </button>
        </div>
      )}
    </details>
  );
}

// 3. 2.5× Fabric Texture Magnifier (Loupe)
export function TextureLoupe({ src, alt, onClick }) {
  const [pos, setPos] = useState(null);
  const [touchZoom, setTouchZoom] = useState(false);

  function handleMove(e) {
    if (e.pointerType === "touch" && !touchZoom) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setPos({ x, y });
  }

  return (
    <div className="loupeWrap">
      <button
        type="button"
        className="zoom"
        aria-label="Enlarge photo"
        onClick={() => {
          if (touchZoom) {
            setTouchZoom(false);
            setPos(null);
          } else {
            onClick();
          }
        }}
        onPointerMove={handleMove}
        onPointerLeave={() => {
          if (!touchZoom) setPos(null);
        }}
      >
        <img className="photo" src={src} alt={alt} />
        {pos && (
          <span
            aria-hidden="true"
            className="loupeLens"
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              backgroundImage: `url("${src}")`,
              backgroundPosition: `${pos.x}% ${pos.y}%`,
            }}
          />
        )}
        <ZoomIn />
      </button>
      <button
        type="button"
        className={`loupeBtn${touchZoom ? " active" : ""}`}
        aria-pressed={touchZoom}
        onClick={() => {
          setTouchZoom((v) => {
            if (v) setPos(null);
            else setPos({ x: 50, y: 50 });
            return !v;
          });
        }}
      >
        <ZoomIn size={14} />
        <span>
          {touchZoom
            ? hi
              ? "मैग्निफ़ायर बंद"
              : "Close loupe"
            : hi
              ? "बुनावट ज़ूम (2.5×)"
              : "Weave zoom (2.5×)"}
        </span>
      </button>
    </div>
  );
}

// 4. Live IST Dispatch / Pickup Estimator
function parseHourMinutes(hoursStr) {
  const m = String(hoursStr || "").match(
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i,
  );
  if (!m) return null;
  const toMin = (h, min, ap) => {
    let hr = Number(h);
    const mn = Number(min || 0);
    if (ap?.toLowerCase() === "pm" && hr < 12) hr += 12;
    if (ap?.toLowerCase() === "am" && hr === 12) hr = 0;
    return hr * 60 + mn;
  };
  const open = toMin(m[1], m[2], m[3]);
  const close = toMin(m[4], m[5], m[6] || "pm");
  if (close <= open || open < 0 || close > 24 * 60) return null;
  return { open, close };
}

export function DispatchEstimator({ config, pickup }) {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const istParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(new Date(tick));
  const part = (type) => istParts.find((x) => x.type === type)?.value || "";
  const nowMin = Number(part("hour")) * 60 + Number(part("minute"));
  const day = part("weekday");
  const isSun = day === "Sun";
  const parsed = parseHourMinutes(config?.hours);
  const days = config?.fulfilment?.days || 0;

  let text = "";
  if (pickup) {
    if (parsed && nowMin < parsed.close - 120) {
      const left = parsed.close - 120 - nowMin;
      const hrs = Math.floor(left / 60);
      const mins = left % 60;
      text = hi
        ? `${hrs > 0 ? hrs + " घंटे " : ""}${mins} मिनट में ऑर्डर करें — आज ही दुकान से लेने के लिए तैयार`
        : `Order within ${hrs > 0 ? hrs + "h " : ""}${mins}m — ready for pickup today`;
    } else {
      text = hi
        ? "कल दुकान खुलने पर पिकअप के लिए तैयार"
        : "Ready for pickup tomorrow when the shop opens";
    }
  } else if (!isSun && nowMin < 14 * 60) {
    text = hi
      ? `आज ही डिस्पैच${days > 0 ? ` · अनुमानित ${days} दिनों में डिलीवरी` : ""}`
      : `Dispatches today${days > 0 ? ` · Est. delivery in ${days} days` : ""}`;
  } else {
    text = hi
      ? `अगले कार्यदिवस पर डिस्पैच${days > 0 ? ` · अनुमानित ${days} दिनों में डिलीवरी` : ""}`
      : `Dispatches next working day${days > 0 ? ` · Est. delivery in ${days} days` : ""}`;
  }

  return (
    <p className="istEstimate">
      <Clock size={14} />
      <span>{text}</span>
    </p>
  );
}

// 5. Voice Search Button (Web Speech API)
export function VoiceSearchButton({ onResult }) {
  const SR =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const [listening, setListening] = useState(false);
  const [msg, setMsg] = useState("");
  const recRef = useRef(null);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {}
    };
  }, []);

  if (!SR) return null;

  function toggle() {
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {}
      setListening(false);
      return;
    }
    setMsg("");
    try {
      const rec = new SR();
      rec.lang = hi ? "hi-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) onResult(transcript.trim());
      };
      rec.onerror = (ev) => {
        const code = ev?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setMsg(
            hi
              ? "माइक्रोफ़ोन की अनुमति दें (ब्राउज़र सेटिंग में)।"
              : "Allow microphone access in browser site settings.",
          );
        } else if (code === "audio-capture") {
          setMsg(
            hi ? "माइक्रोफ़ोन नहीं मिला।" : "No microphone found on this device.",
          );
        } else if (code === "network") {
          setMsg(
            hi
              ? "वॉइस खोज के लिए इंटरनेट कनेक्शन जाँचें।"
              : "Voice service needs an internet connection.",
          );
        } else if (code === "no-speech") {
          setMsg(hi ? "कुछ सुनाई नहीं दिया। फिर बोलें।" : "No speech heard. Try again.");
        } else {
          setMsg(hi ? "आवाज़ नहीं सुनी जा सकी।" : "Could not hear voice input.");
        }
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setMsg(hi ? "वॉइस खोज शुरू नहीं हो सकी।" : "Could not start voice search.");
    }
  }

  return (
    <span className="voiceWrap">
      <button
        type="button"
        className={`voiceBtn${listening ? " active" : ""}`}
        aria-label={
          listening
            ? hi
              ? "सुनना बंद करें"
              : "Stop voice search"
            : hi
              ? "बोलकर खोजें"
              : "Voice search"
        }
        aria-pressed={listening}
        title={msg || (hi ? "बोलकर खोजें" : "Voice search")}
        onClick={toggle}
      >
        {listening ? <MicOff size={18} /> : <Mic size={18} />}
      </button>
      {msg && (
        <small className="voiceMsg" role="status">
          {msg}
        </small>
      )}
    </span>
  );
}
