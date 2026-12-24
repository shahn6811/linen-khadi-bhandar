import { post } from "./Account.jsx";
import { ErrorBoundary } from "../shared/ErrorBoundary.jsx";
import { useRef } from "react";
import { Delivery } from "./Delivery.jsx";
import { Edit, productTitle, CompareTray } from "./Edit.jsx";
import { Invoice } from "../shared/Invoice.jsx";
import { Tools, hi, localise, search } from "../shared/language.jsx";
import { useMemo } from "react";
import { Home, UserRound, Bell } from "lucide-react";
import { Featured } from "./Featured.jsx";
import { featured } from "../shared/featured.js";
import { useDialog } from "../shared/dialog.jsx";
import { useState, useEffect, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  ShoppingBag,
  Heart,
  X,
  ArrowDownUp,
  LayoutGrid,
  Grid2X2,
  ChevronDown,
  Menu,
  CheckCircle,
  SlidersHorizontal,
  Plus,
  Truck,
  Scissors,
  Ruler,
  MapPin,
  Clock,
  Store,
  ShieldCheck,
} from "lucide-react";
import { money } from "../shared/money.js";
import { Brand } from "../shared/Brand.jsx";
import { useStorefront } from "./useStorefront.js";
import { useSaved } from "./useSaved.js";
import { Campaign } from "./Campaign.jsx";
const ProductDetails = lazy(() =>
  import("./ProductDetails.jsx").then((m) => ({ default: m.ProductDetails })),
);
const Bag = lazy(() => import("./Bag.jsx").then((m) => ({ default: m.Bag })));
import { units, options, hasOption } from "./variants.js";
import { VoiceSearchButton, OCCASIONS, colorHex } from "./SmartTools.jsx";
import { Account, useAccount, carryBag } from "./Account.jsx";
const groups = ["All pieces", "Fabrics", "Ready-made"];
function mapHref(c) {
  return (
    c.mapUrl ||
    "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(c.brand + ", " + c.location)
  );
}
function ShopContact({ config: c }) {
  const phone =
      c.phone ||
      c.contact?.match(/(?:\+91[ -]?)?[6-9]\d{9}/)?.[0] ||
      (c.whatsapp ? "+" + c.whatsapp : ""),
    email =
      c.supportEmail || c.contact?.match(/[\w.+-]+@[\w.-]+\.[a-zA-Z]+/)?.[0];
  return (
    <div className="shopContact">
      {phone && <a href={"tel:" + phone.replace(/[^+0-9]/g, "")}>{phone}</a>}
      {c.whatsapp && (
        <a
          target="_blank"
          rel="noopener noreferrer"
          href={
            "https://wa.me/" +
            String(c.whatsapp).replace(/\D/g, "") +
            "?text=" +
            encodeURIComponent(
              hi
                ? "नमस्ते, मुझे " + c.brand + " के बारे में जानकारी चाहिए।"
                : "Hello, I have a question about " + c.brand + ".",
            )
          }
        >
          WhatsApp
        </a>
      )}
      {email && <a href={"mailto:" + email}>{email}</a>}
      {c.hours && (
        <span>
          <Clock size={14} /> {c.hours}
        </span>
      )}
      {c.features?.showMap && (c.mapUrl || c.location) && (
        <a target="_blank" rel="noopener noreferrer" href={mapHref(c)}>
          <MapPin size={16} />
          {c.mapUrl
            ? hi
              ? "Google Maps पर देखें"
              : "View on Google Maps"
            : hi
              ? "Google Maps पर खोजें"
              : "Find on Google Maps"}{" "}
          ↗
        </a>
      )}
    </div>
  );
}
function App() {
  const [compact, setCompact] = useSaved("compact-grid");
  const [limit, setLimit] = useState(12),
    [kind, setKind] = useState(""),
    [occasion, setOccasion] = useState(""),
    [colorFilter, setColorFilter] = useState("");
  const [photo, setPhoto] = useState(0),
    [zoom, setZoom] = useState(false),
    [copied, setCopied] = useState(false),
    [size, setSize] = useState(""),
    [stockOnly, setStockOnly] = useState(false),
    [pin, setPin] = useState("");
  const {
    settings: raw,
    products: inventory,
    refresh,
    offline,
  } = useStorefront();
  const config =
    raw && hi
      ? {
          ...raw,
          story: raw.hindiStory || raw.story,
          policies: raw.hindiPolicies || raw.policies,
          announcement: raw.hindiAnnouncement || raw.announcement,
        }
      : raw;
  const products = useMemo(() => inventory.map(localise), [inventory]);
  const account = useAccount(products, config?.mode === "demo");
  const uid = account.user?.id;
  const identityReady = Object.hasOwn(account, "user") || !!account.error;
  const [browsing, browse] = useState(() =>
    new URLSearchParams(location.search).has("collection"),
  );
  const [recent, setRecent] = useSaved("recent", uid),
    [compare, choose] = useSaved("compare", uid);
  useEffect(() => {
    setPin("");
    setOffer(null);
    setReceipt(null);
    setQuery("");
  }, [uid]);
  const [remind, dismiss] = useState(false);
  useEffect(() => {
    dismiss(
      (() => {
        try {
          return (
            Number(localStorage.getItem("bagUpdated-" + uid)) > 0 &&
            Date.now() - Number(localStorage.getItem("bagUpdated-" + uid)) >
              3600000
          );
        } catch {
          return false;
        }
      })(),
    );
  }, [uid]);
  const [offer, setOffer] = useState(null);
  const loaded = !!config;
  const online = loaded && config.mode !== "demo";
  const [last, setLastOrder] = useSaved("last-order", uid),
    [bag, setBag] = useSaved("bag", uid),
    [guestLikes, setLikes] = useSaved("likes", uid),
    [group, setGroup] = useState(0),
    [panel, setPanel] = useState(""),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState(""),
    [item, setItem] = useState(null),
    [opt, setOption] = useState(""),
    [err, setError] = useState(""),
    [receipt, setReceipt] = useState(null),
    [pickup, setPickup] = useState(false),
    [note, setNote] = useState(""),
    [debouncedQuery, setDebouncedQuery] = useState(""),
    [busy, setBusy] = useState(false),
    [hideNotice, setHideNotice] = useState(() => {
      try {
        return sessionStorage.getItem("lkbHideNotice") === "1";
      } catch {
        return false;
      }
    });
  const pendingReturn = useRef(null);
  const trackFailed = useRef(false);
  useEffect(() => {
    if (uid && pendingReturn.current && panel === "My account") {
      const target = pendingReturn.current;
      pendingReturn.current = null;
      if (target.panel === "Checkout" && target.direct) {
        buy(target.direct);
        show("Checkout");
      } else if (target.panel === "Details" && target.id) {
        const found = product(target.id);
        if (found) openProduct(found);
      }
    }
  }, [uid]);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 150);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    if (!browsing) return;
    const p = new URLSearchParams();
    p.set("collection", String(group));
    if (kind) p.set("kind", kind);
    if (size) p.set("size", size);
    if (occasion) p.set("occasion", occasion);
    if (colorFilter) p.set("color", colorFilter);
    if (stockOnly) p.set("stock", "1");
    if (sort) p.set("sort", String(sort));
    if (debouncedQuery.trim()) p.set("q", debouncedQuery.trim());
    history.replaceState(null, "", "?" + p.toString());
  }, [browsing, group, kind, size, occasion, colorFilter, stockOnly, sort, debouncedQuery]);
  const product = (id) => products.find((p) => p.id === id);
  const [direct, buy] = useState(null);
  const cartKey = JSON.stringify(bag);
  const previousCart = useRef({});
  useEffect(() => {
    const prev = previousCart.current;
    previousCart.current = { uid, cartKey };
    if (!uid || prev.uid !== uid || prev.cartKey === cartKey) return;
    const timer = setTimeout(() => {
      post("member", { action: "cart", items: bag, accountId: uid }).catch(
        () => {},
      );
    }, 600);
    return () => clearTimeout(timer);
  }, [cartKey, uid]);
  const flags = config?.features || {};
  const allowOption = (p, o) =>
    Boolean(p && (p.options.includes(o) || (flags.customCut !== false && hasOption(p, o))));
  const cart = direct && panel === "Checkout" ? [direct] : bag;
  const lines = cart.filter((l) => allowOption(product(l.id), l.option));
  const lost = loaded && lines.length < cart.length;
  const cost = (l) =>
    product(l.id).price * units(product(l.id), l.option) * l.qty;
  const subtotal = Math.round(lines.reduce((n, l) => n + cost(l), 0) * 100) / 100;
  const freeThresh = config?.fulfilment?.freeShippingThreshold || 0;
  const effectiveShipping =
    pickup || (freeThresh > 0 && subtotal >= freeThresh)
      ? 0
      : config?.shipping || 0;
  const deal =
    (offer?.redeem || config?.features?.coupons) &&
    offer?.subtotal === subtotal &&
    (!offer.redeem || offer.redeem === account.user?.id)
      ? offer
      : null;
  const total =
    Math.round((effectiveShipping + subtotal - (deal?.discount || 0)) * 100) /
    100;
  useEffect(() => {
    if (offer && !deal) setOffer(null);
  }, [subtotal, offer]);

  const remaining = (p, o) =>
    p.stock[p.fabric ? "roll" : o] -
    lines
      .filter((l) => l.id === p.id && (p.fabric || l.option === o))
      .reduce((n, l) => n + l.qty * units(p, l.option), 0);
  const available = (p, o) =>
    allowOption(p, o) && remaining(p, o) >= units(p, o);
  const [quote, setQuote] = useState("");
  const currentQuote = JSON.stringify([
    config?.shipping,
    config?.version,
    freeThresh,
    lines.map((l) => [l.id, l.option, l.qty, product(l.id).price]),
  ]);
  const changed = panel === "Checkout" && currentQuote !== quote;
  function show(page) {
    if (
      page === "Details" ||
      page === "Order confirmed" ||
      page === "Order status" ||
      (direct && page !== "Checkout")
    )
      setOffer(null);
    if (page === "My account") account.act();
    if (page !== "Checkout") buy(null);
    if (page === "Checkout") setQuote(currentQuote);
    if (zoom) setZoom(false);
    if (new URLSearchParams(location.search).has("info"))
      history.replaceState(null, "", location.pathname);
    if (
      panel === "Order status" &&
      page !== "Order status" &&
      location.search.includes("order=")
    )
      history.replaceState(null, "", location.pathname);
    if (
      panel === "Details" &&
      page !== "Details" &&
      location.search.includes("product=")
    )
      history.replaceState(
        null,
        "",
        location.pathname + (history.state?.fromCollection || ""),
      );
    if (page !== "Details") document.title = config?.brand || "Shop";
    setError("");
    setPanel(page);
  }
  useDialog(loaded && panel, busy, () => (zoom ? setZoom(false) : show("")));
  const shortage = lines.some((l) => remaining(product(l.id), l.option) < 0);
  function clearFilters() {
    setKind("");
    setSize("");
    setOccasion("");
    setColorFilter("");
    setStockOnly(false);
    setQuery("");
  }
  function openProduct(p) {
    document.querySelector(".drawer.detail")?.scrollTo(0, 0);
    setRecent((r) => [p.id, ...r.filter((id) => id !== p.id)].slice(0, 6));
    setItem(p.id);
    setCopied(false);
    setPhoto(0);
    setZoom(false);
    setOption(
      !p.fabric && size && available(p, size)
        ? size
        : options(p).find((o) => available(p, o)) || options(p)[0],
    );
    show("Details");
    document.title = p.name + " | " + config.brand;
  }
  useEffect(() => {
    const restore = () => {
      const id = new URLSearchParams(location.search).get("product");
      if (!id) {
        const params = new URLSearchParams(location.search);
        browse(params.has("collection"));
        if (params.has("collection")) {
          clearFilters();
          setGroup(Number(params.get("collection")) || 0);
          setKind(params.get("kind") || "");
          setSize(params.get("size") || "");
          setOccasion(params.get("occasion") || "");
          setColorFilter(params.get("color") || "");
          setStockOnly(params.get("stock") === "1");
          setSort(params.get("sort") || "");
          setQuery(params.get("q") || "");
          setDebouncedQuery(params.get("q") || "");
        }
        if (panel === "Details") show("");
        return;
      }
      const found = product(id);
      if (found) {
        openProduct(found);
        const variant = new URLSearchParams(location.search).get("variant");
        if (hasOption(found, variant)) setOption(variant);
      } else if (loaded) {
        setItem("");
        show("Details");
      }
    };
    if (loaded && panel !== "Details") restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [loaded, products, panel === "Details"]);

  function shop(i = 0) {
    browse(false);
    history.replaceState(null, "", location.pathname);
    show("");
    setGroup(i);
    clearFilters();
    requestAnimationFrame(() =>
      document
        .querySelector("#collection")
        ?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  function selectCollection(g, k) {
    browse(true);
    show("");
    clearFilters();
    setGroup(g);
    window.scrollTo(0, 0);
    setKind(k);
    const params = new URLSearchParams({ collection: String(g) });
    if (k) params.set("kind", k);
    history.pushState(null, "", "?" + params.toString());
  }
  function detail(p) {
    history.pushState(
      { fromCollection: browsing ? location.search : null },
      "",
      "?product=" + encodeURIComponent(p.id),
    );
    openProduct(p);
  }
  function adjust(id, option, delta) {
    try {
      localStorage.setItem("bagUpdated-" + uid, String(Date.now()));
    } catch {}
    dismiss(false);
    setBag((prev) => {
      const line = prev.find((l) => l.id === id && l.option === option);
      return line
        ? prev
            .map((l) => (l === line ? { ...l, qty: l.qty + delta } : l))
            .filter((l) => l.qty > 0)
        : delta > 0
          ? [...prev, { id, option, qty: delta }]
          : prev;
    });
  }
  async function track(id) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const r = await fetch("/api/status/" + encodeURIComponent(id), {
        headers:
          last.id === id && last.requestId
            ? { "X-Checkout-Request": last.requestId }
            : {},
        signal: controller.signal,
      });
      const reqId = r.headers.get("x-request-id");
      const ref = reqId ? ` (ref: ${reqId.slice(0, 8)})` : "";
      if (!r.ok) {
        trackFailed.current = true;
        const errBody = await r.json().catch(() => ({}));
        throw Error(
          errBody.error ||
            (r.status === 404
              ? "Order not found. Check your order ID."
              : `Order unavailable (HTTP ${r.status})${ref}.`),
        );
      }
      trackFailed.current = false;
      const data = await r.json();
      setReceipt({ ...data, id });
      show("Order status");
      if (
        ["paid", "packed", "shipped", "delivered"].includes(data.status) &&
        last.id === id &&
        last.cart === JSON.stringify(bag)
      )
        setBag([]);
    } catch (e) {
      show("Order status");
      setReceipt(null);
      setError(
        controller.signal.aborted
          ? "Request timed out. Please retry in a moment."
          : e.message || "Order unavailable. Contact the shop.",
      );
    } finally {
      clearTimeout(timer);
    }
  }
  useEffect(() => {
    if (!identityReady) return;
    const params = new URLSearchParams(location.search);
    if (params.has("collection")) {
      setGroup(
        [1, 2].includes(+params.get("collection"))
          ? +params.get("collection")
          : 0,
      );
      setKind(params.get("kind") || "");
    }
    if (params.has("auth")) {
      if (params.get("auth") === "success" && uid) {
        carryBag(uid, products);
        history.replaceState(null, "", "/shop/");
        localStorage.lkbIdentity = crypto.randomUUID();
      }
      setPanel("My account");
    }
    const info = params.get("info");
    if (info === "policies") setPanel("Delivery & returns");
    if (info === "contact") setPanel("Contact us");
    if (info === "story") setPanel("Our story");
    if (info === "guide") setPanel("Buying guide");
    const id = new URLSearchParams(location.search).get("order");
    if (id && /^[a-f0-9-]{36}$/.test(id)) track(id);
  }, [identityReady]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (
        !config ||
        config.paused ||
        changed ||
        offline ||
        shortage ||
        lost ||
        !lines.length
      ) {
        setError("Please review your bag.");
        return;
      }
      if (!pickup && config.pins.length && !config.pins.includes(pin)) {
        setError("Delivery is unavailable for this PIN code.");
        return;
      }
      const formFields = Object.fromEntries(new FormData(e.target));
      delete formFields.fulfilmentChoice;
      const payload = {
        ...formFields,
        pickup: !!pickup,
        ...(pickup ? { address: "", pin: "", city: "", state: "" } : {}),
        lang: hi ? "hi" : "en",
        accountId: account.user?.id || null,
        fromCart: !direct,
        redeem: !!deal?.redeem,
        coupon: deal?.redeem ? "" : deal?.code || "",
        discount: deal?.discount || 0,
        shipping: effectiveShipping,
        termsVersion: config.version,
        items: lines.map((l) => ({ ...l, price: product(l.id).price })),
      };
      if (online) {
        const digest = Array.from(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(JSON.stringify(payload)),
            ),
          ),
        ).join("-");
        const old = JSON.parse(sessionStorage.getItem("attempt") || "{}");
        payload.requestId =
          old.digest === digest ? old.id : crypto.randomUUID();
        sessionStorage.setItem(
          "attempt",
          JSON.stringify({ id: payload.requestId, digest }),
        );
      }
      let r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45000),
      });
      const reqId = r.headers.get("x-request-id");
      const ref = reqId ? ` (ref: ${reqId.slice(0, 8)})` : "";
      let data = await r.json().catch(() => {
        throw Error(
          `Store unavailable (HTTP ${r.status})${ref}. Check your order list before retrying.`,
        );
      });
      if (!r.ok) {
        sessionStorage.removeItem("attempt");
        setError(
          (data.error || `Order failed (HTTP ${r.status})`) +
            (r.status >= 500 ? ref : ""),
        );
      } else if (data.processing) {
        setLastOrder({
          id: data.id,
          cart: direct ? null : JSON.stringify(bag),
          requestId: payload.requestId,
        });
        setReceipt({ id: data.id, status: "pending", total, processing: true });
        show("Order status");
      } else if (data.url) {
        sessionStorage.removeItem("attempt");
        (uid ? localStorage : sessionStorage).setItem(
          uid ? "lkb:" + uid + ":last-order" : "lkb:guest:last-order",
          JSON.stringify({
            id: data.id,
            cart: direct ? null : JSON.stringify(bag),
            requestId: payload.requestId,
          }),
        );
        location.assign(data.url);
        return;
      } else {
        sessionStorage.removeItem("attempt");
        setLastOrder({ id: data.id });
        setReceipt({ ...data, pickup: !!pickup, note: note.trim() });
        setPickup(false);
        setNote("");
        if (!direct) setBag([]);
        show("Order confirmed");
      }
      await refresh();
    } catch (e) {
      setError(
        e?.message?.startsWith("Store unavailable")
          ? e.message
          : "Connection interrupted. Check your order list before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (panel !== "Order status" || receipt?.status !== "pending") return;
    const timer = setInterval(() => {
      if (!document.hidden && !trackFailed.current) track(receipt.id);
    }, 15000);
    return () => clearInterval(timer);
  }, [panel, receipt?.id, receipt?.status, last.requestId]);
  const p = product(item);
  useEffect(() => {
    if (!config) return;
    document.title =
      panel === "Details"
        ? (p ? p.name : hi ? "उत्पाद नहीं मिला" : "Product not found") +
          " | " +
          config.brand
        : config.brand;
    document.querySelector('meta[name="description"]').content = (
      p && panel === "Details" ? p.description || p.name : config.story
    ).slice(0, 160);
  }, [config, p, panel]);
  useEffect(() => {
    if (p && opt && !hasOption(p, opt)) setOption(p.options[0]);
  }, [p, opt]);
  useEffect(
    () => setLimit(12),
    [size, stockOnly, group, query, sort, kind, occasion, colorFilter],
  );
  const matches = products
    .filter((p) => search(p, debouncedQuery))
    .sort((a, b) => (sort ? (a.price - b.price) * Number(sort) : 0));
  const list = matches.filter(
    (p) =>
      (!kind || p.kind === kind) &&
      (!group || group === (p.fabric ? 1 : 2)) &&
      (!size || (!p.fabric && available(p, size))) &&
      (flags.occasionFilters === false ||
        !occasion ||
        (p.occasion || []).includes(occasion)) &&
      (flags.colourSwatches === false ||
        !colorFilter ||
        String(p.color || "").toLowerCase() === colorFilter.toLowerCase()) &&
      (!stockOnly || options(p).some((o) => available(p, o))),
  );
  const availableColors =
    flags.colourSwatches === false
      ? []
      : [
          ...new Map(
            products
              .filter((p) => p.color?.trim())
              .map((p) => [p.color.trim().toLowerCase(), p.color.trim()]),
          ).values(),
        ].slice(0, 12);
  const activeOccasions =
    flags.occasionFilters === false
      ? []
      : OCCASIONS.filter(([id]) =>
          products.some((p) => (p.occasion || []).includes(id)),
        );
  const buyAgainItems =
    flags.buyAgain !== false && uid
      ? [
          ...new Map(
            (account.orders || [])
              .filter((o) => ["delivered", "shipped", "packed", "paid", "test-paid"].includes(o.status))
              .flatMap((o) => o.lines || [])
              .map((l) => {
                const prod = product(l.id);
                if (!prod || !available(prod, l.option)) return null;
                return [l.id + ":" + l.option, { p: prod, option: l.option }];
              })
              .filter(Boolean),
          ).values(),
        ].slice(0, 6)
      : [];
  const nav = (
    <>
      <button onClick={() => selectCollection(0, "")}>Shop all</button>
      <button onClick={() => selectCollection(1, "")}>Fabrics</button>
      <button onClick={() => selectCollection(2, "")}>Ready-made</button>
      <button onClick={() => show("Our story")}>Our story</button>
    </>
  );
  const likes = uid ? account.likes || [] : guestLikes;
  function heart(p) {
    return (
      <button
        className="heart"
        aria-label={"Save " + p.name}
        aria-pressed={likes.includes(p.id)}
        disabled={account.busy}
        onClick={() =>
          uid
            ? account.act("wishlist", {
                accountId: uid,
                id: p.id,
                saved: !likes.includes(p.id),
              })
            : setLikes(
                likes.includes(p.id)
                  ? likes.filter((i) => i !== p.id)
                  : [...likes, p.id],
              )
        }
      >
        <Heart
          size={18}
          fill={likes.includes(p.id) ? "currentColor" : "none"}
        />
      </button>
    );
  }
  if (!config || !identityReady)
    return (
      <div className="connect" role="status">
        {offline ? (
          <>
            <p>The store is offline.</p>
            <button onClick={refresh}>Try again</button>
          </>
        ) : (
          "Opening the shop…"
        )}
      </div>
    );
  const pieces = featured(products, config.featured);
  const visibleLikes = likes.filter((id) => product(id));
  return (
    <>
      <div className="utility">
        <div className="strip">
          {online
            ? config.mode === "live"
              ? config.announcement ||
                config.contact ||
                config.location
              : "Razorpay test checkout · No real purchases"
            : "Private preview   ·   No real payments"}{" "}
          {last.id && (
            <button onClick={() => track(last.id)}> · Track order →</button>
          )}
        </div>
        <Tools />
      </div>
      {config.mode !== "live" && config.announcement && !hideNotice && (
        <div className="notice-line" style={{ display: "flex", justifyContent: "center", gap: 8 }}>
          <span>{config.announcement}</span>
          <button
            type="button"
            aria-label={hi ? "सूचना बंद करें" : "Dismiss announcement"}
            onClick={() => {
              try {
                sessionStorage.setItem("lkbHideNotice", "1");
              } catch {}
              setHideNotice(true);
            }}
          >
            ×
          </button>
        </div>
      )}
      {config.paused && (
        <div className="notice-line">
          Checkout is paused. You can still browse and save pieces.
        </div>
      )}
      {offline && (
        <button className="notice-line" onClick={refresh}>
          Connection lost. Retry to update stock.
        </button>
      )}
      {uid && account.savedCart?.length > 0 && !panel && (
        <div className="recoverBag">
          <span>
            {hi ? "आपका पिछला बैग सहेजा गया है" : "Your previous bag is saved"}
          </span>
          <button
            onClick={() => {
              if (!bag.length) setBag(account.savedCart);
              else {
                const merged = [...bag];
                for (const l of account.savedCart) {
                  const pr = product(l.id);
                  if (!pr || !pr.options.includes(l.option)) continue;
                  const old = merged.find(
                    (x) => x.id === l.id && x.option === l.option,
                  );
                  if (!old) merged.push(l);
                }
                setBag(merged);
              }
              show("Your bag");
            }}
          >
            {hi ? "बैग देखें" : "Review bag"}
          </button>
          <button
            onClick={() => account.act("cart", { accountId: uid, items: [] })}
          >
            {hi ? "हटाएँ" : "Dismiss"}
          </button>
        </div>
      )}
      <header className="shopHeader">
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => show("Menu")}
        >
          <Menu />
        </button>
        <a className="brand" href="/shop/">
          <svg
            viewBox="-26 -26 52 52"
            width="46"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <path
                key={i}
                transform={"rotate(" + i * 30 + ")"}
                d="M0 -5 Q-9 -14 0 -24 Q9 -14 0 -5Z"
              />
            ))}
            <circle r="3" />
          </svg>
          <Brand name={config.brand} />
        </a>
        <nav>{nav}</nav>
        <aside>
          <button
            aria-label="Search"
            onClick={() => {
              setGroup(0);
              clearFilters();
              show("Search");
            }}
          >
            <Search />
          </button>
          <button
            aria-label="My account"
            title="My account"
            className="profileButton"
            onClick={() => show("My account")}
          >
            <UserRound />
            <span className="accountName">
              {account.user?.username || "My account"}
            </span>
            {account.ready.length > 0 && <b>{account.ready.length}</b>}
          </button>
          <button aria-label="Saved" onClick={() => show("Saved")}>
            <Heart />
            {visibleLikes.length > 0 && <b>{visibleLikes.length}</b>}
          </button>
          <button aria-label="Bag" onClick={() => show("Your bag")}>
            <ShoppingBag />
            {!!lines.length && <b>{lines.reduce((n, l) => n + l.qty, 0)}</b>}
          </button>
        </aside>
      </header>

      {account.ready.length > 0 && (
        <button className="notice-line" onClick={() => show("My account")}>
          Back in stock · {account.ready[0].p.name}
        </button>
      )}
      <div className="phonebar">
        {[
          [
            "Home",
            Home,
            () => {
              browse(false);
              clearFilters();
              setGroup(0);
              history.replaceState(null, "", location.pathname);
              scrollTo(0, 0);
            },
          ],

          [
            "Find",
            Search,
            () => {
              clearFilters();
              setGroup(0);
              show("Search");
            },
          ],
          ["Wishlist", Heart, () => show("Saved")],
          ["Cart", ShoppingBag, () => show("Your bag")],
          ["Account", UserRound, () => show("My account")],
        ].map(([name, Icon, fn]) => (
          <button key={name} onClick={fn}>
            <Icon size={19} />
            {name}
            {name === "Cart" && lines.length > 0 ? " · " + lines.length : ""}
          </button>
        ))}
      </div>
      {!browsing && (
        <>
          {pieces.length > 0 ? (
            <Featured
              texture={
                products.find(
                  (p) =>
                    p.fabric &&
                    p.kind !== "Fabric" &&
                    p.kind !== "कपड़ा" &&
                    p.image,
                )?.image
              }
              pieces={pieces}
              blocked={!!panel}
              detail={detail}
              heart={heart}
            />
          ) : (
            <Campaign banners={config.banners} shop={shop} />
          )}

          <Edit
            {...{ products, detail, heart, show }}
            arrivals={config.arrivals || []}
            select={selectCollection}
          />
        </>
      )}
      <main id="collection">
        {remind && !account.savedCart?.length && !!lines.length && (
          <button
            className="desk"
            onClick={() => {
              dismiss(false);
              show("Your bag");
            }}
          >
            Saved bag · {money(total)} · Open bag
          </button>
        )}
        <div className="heading">
          <h2>
            {browsing
              ? kind || groups[group] || "The collection"
              : "The collection"}{" "}
            <sup>{list.length}</sup>
          </h2>
          <div className="tools">
            <button
              className="layout"
              aria-label="Change grid density"
              aria-pressed={compact === true}
              onClick={() => setCompact(compact !== true)}
            >
              {compact === true ? (
                <Grid2X2 size={18} />
              ) : (
                <LayoutGrid size={18} />
              )}
            </button>
            <button
              aria-label="Filters"
              className="filters"
              onClick={() => show("Filters")}
            >
              <SlidersHorizontal size={17} /> Filters
              {kind || size || stockOnly ? " •" : ""}
            </button>
            <div className="sort">
              <ArrowDownUp size={16} />
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="">Sort by</option>
                <option value="1">Price ↑</option>
                <option value="-1">Price ↓</option>
              </select>
              <ChevronDown className="chev" size={14} />
            </div>
          </div>
        </div>
        <div className="bar">
          {groups.map((g, i) => (
            <button
              key={g}
              aria-pressed={group === i}
              className={group === i ? "active" : ""}
              onClick={() => {
                if (browsing) selectCollection(i, "");
                else {
                  setGroup(i);
                  clearFilters();
                }
              }}
            >
              {g}
            </button>
          ))}
        </div>
        {(activeOccasions.length > 0 || availableColors.length > 1) && (
          <div className="smartFilterStrip">
            {activeOccasions.map(([id, en, hiLabel]) => (
              <button
                key={id}
                type="button"
                aria-pressed={occasion === id}
                className={`occPill${occasion === id ? " active" : ""}`}
                onClick={() => setOccasion(occasion === id ? "" : id)}
              >
                {hi ? hiLabel : en}
              </button>
            ))}
            {availableColors.length > 1 && (
              <div className="colorFilterDots" role="group" aria-label={hi ? "रंग से छाँटें" : "Filter by colour"}>
                {availableColors.map((col) => {
                  const active = colorFilter.toLowerCase() === col.toLowerCase();
                  return (
                    <button
                      key={col}
                      type="button"
                      title={col}
                      aria-label={col}
                      aria-pressed={active}
                      className={`dotBtn${active ? " active" : ""}`}
                      onClick={() => setColorFilter(active ? "" : col)}
                    >
                      <span
                        className="swatchDot"
                        style={{ backgroundColor: colorHex(col) }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {(query || kind || size || occasion || colorFilter || stockOnly) && (
          <button className="reset" onClick={clearFilters}>
            {[
              query,
              kind,
              size,
              occasion
                ? OCCASIONS.find(([id]) => id === occasion)?.[hi ? 2 : 1]
                : "",
              colorFilter,
              stockOnly ? "In stock" : "",
            ]
              .filter(Boolean)
              .join(" · ")}{" "}
            <X size={15} />
          </button>
        )}
        {!panel && err && <p role="alert">{err}</p>}
        <div className={compact === true ? "grid compact" : "grid"}>
          {list.slice(0, limit).map((p, i) => (
            <article key={p.id}>
              <button onClick={() => detail(p)}>
                <div className="frame">
                  <img
                    loading={i < 4 ? "eager" : "lazy"}
                    src={p.image}
                    alt={productTitle(p)}
                    onError={(e) => {
                      e.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  {p.gallery?.length > 0 && (
                    <img
                      className="alternate"
                      loading="lazy"
                      src={p.gallery[0]}
                      alt=""
                    />
                  )}
                  {p.sample && <span className="sample">Sample</span>}
                </div>
                <div className="meta">
                  {p.fabric ? "Fabric" : "Ready-made"}
                  {p.color ? " · " + p.color : ""}
                </div>
                <h3>{productTitle(p)}</h3>
                {!!p.reviews?.length && (
                  <small>
                    ★{" "}
                    {(
                      p.reviews.reduce((s, r) => s + r.stars, 0) /
                      p.reviews.length
                    ).toFixed(1)}{" "}
                    ({p.reviews.length})
                  </small>
                )}
                <div className="price">
                  {money(p.price)}
                  {p.fabric && <small> / metre</small>}
                  {!options(p).some((o) => available(p, o)) && (
                    <small> · Unavailable</small>
                  )}
                </div>
              </button>
              {heart(p)}
              <button
                className="fast"
                disabled={
                  offline ||
                  config.paused ||
                  !options(p).some((o) => available(p, o))
                }
                onClick={() => {
                  setItem(p.id);
                  show("Quick add");
                }}
              >
                <span>{p.fabric ? "Choose length" : "Choose size"}</span>
                <Plus size={16} />
              </button>
            </article>
          ))}
        </div>
        {list.length > limit && (
          <div className="load">
            <small>
              Showing {limit} of {list.length} pieces
            </small>
            <button onClick={() => setLimit((n) => n + 16)}>
              Show more <Plus size={16} />
            </button>
          </div>
        )}
        {!list.length && loaded && (
          <p>
            {products.length ? (
              <button onClick={() => shop()}>
                No matches. View all pieces →
              </button>
            ) : (
              "The collection is being updated. Please check back soon."
            )}
          </p>
        )}
      </main>
      {!browsing && !!pieces.length && (
        <Campaign banners={config.banners} shop={shop} />
      )}
      {config.story && (
        <section className="ourHouse">
          <small>{config.brand}</small>
          <h2>Our story</h2>
          <p>{config.story}</p>
          <button onClick={() => show("Contact us")}>Contact us →</button>
        </section>
      )}
      <div className="service">
        <button onClick={() => show("Buying guide")}>
          <Scissors />
          Fabric cut lengths
        </button>
        <button onClick={() => show("Buying guide")}>
          <Ruler />
          Choosing your size
        </button>
        <button onClick={() => show("Delivery & returns")}>
          <Store />
          {hi ? "दुकान से लें · मुफ़्त" : "Store pickup · Free"}
        </button>
        <button onClick={() => show("Delivery & returns")}>
          <Truck />
          {config.fulfilment?.returnDays > 0
            ? hi
              ? `${config.fulfilment.returnDays} दिन की वापसी`
              : `${config.fulfilment.returnDays}-day returns`
            : "Delivery & returns"}
        </button>
        {config.fulfilment?.limit > 0 && (
          <button onClick={() => show("Delivery & returns")}>
            <ShieldCheck />
            {hi
              ? `COD · ${money(config.fulfilment.limit)} तक`
              : `COD up to ${money(config.fulfilment.limit)}`}
          </button>
        )}
      </div>
      {buyAgainItems.length > 0 && (
        <section className="recent buyAgain">
          <h2>{hi ? "फिर से खरीदें" : "Buy again"}</h2>
          <div>
            {buyAgainItems.map(({ p: it, option: prevOpt }) => (
              <div className="buyAgainCard" key={it.id + prevOpt}>
                <button type="button" onClick={() => detail(it)}>
                  <img loading="lazy" src={it.image} alt={productTitle(it)} />
                  <span>{productTitle(it)}</span>
                  <small>
                    {prevOpt}
                    {it.fabric ? " m" : ""} · {money(it.price * units(it, prevOpt))}
                  </small>
                </button>
                <button
                  type="button"
                  className="outline"
                  disabled={offline || config.paused}
                  onClick={() => {
                    adjust(it.id, prevOpt, 1);
                    show("Your bag");
                  }}
                >
                  <Plus size={14} /> {hi ? "जोड़ें" : "Add"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {recent.some(product) && (
        <section className="recent">
          <h2>Recently viewed</h2>
          <div>
            {recent
              .map(product)
              .filter(Boolean)
              .map((it) => {
                const inStk = options(it).some((o) => available(it, o));
                return (
                  <button key={it.id} onClick={() => detail(it)}>
                    <img loading="lazy" src={it.image} alt={productTitle(it)} />
                    <span>{productTitle(it)}</span>
                    <small>
                      {money(it.price)}
                      {it.fabric ? " / m" : ""}
                      {!inStk ? (hi ? " · उपलब्ध नहीं" : " · Unavailable") : ""}
                    </small>
                  </button>
                );
              })}
          </div>
        </section>
      )}
      <footer>
        <div>
          <h3>{config.brand}</h3>
          <ShopContact config={config} />
          {config.location && (
            <p>
              <MapPin size={16} />
              {config.location}
            </p>
          )}
          <p>{config?.contact}</p>
        </div>
        <div>
          <strong>Shop</strong>
          {nav}
        </div>
        <div>
          <strong>Customer care</strong>
          <a
            className="care-link"
            href="/shop/?info=contact"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
                e.preventDefault();
                show("Contact us");
              }
            }}
          >
            Contact us
          </a>
          <a
            className="care-link"
            href="/shop/?info=policies"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
                e.preventDefault();
                show("Delivery & returns");
              }
            }}
          >
            Policies &amp; privacy
          </a>
          {["Buying guide", "Delivery & returns", "Track order"].map((t) => (
            <button key={t} onClick={() => show(t)}>
              {t}
            </button>
          ))}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            Back to top ↑
          </button>
        </div>
      </footer>
      {panel && (
        <div
          className={
            "overlay " +
            ([
              "Details",
              "Checkout",
              "My account",
              "Order confirmed",
              "Order status",
            ].includes(panel)
              ? "pageLayer"
              : "")
          }
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) show("");
          }}
        >
          <div
            data-view={panel}
            className={"drawer " + (panel === "Details" ? "detail" : "")}
            role="dialog"
            aria-modal="true"
            aria-label={panel}
          >
            <div className="row">
              {[
                "Details",
                "Checkout",
                "My account",
                "Order confirmed",
                "Order status",
              ].includes(panel) && (
                <button
                  className="returnShop"
                  onClick={() => show("")}
                  disabled={busy}
                >
                  ← <span>{config.brand}</span>
                </button>
              )}
              <h2>{panel === "Details" ? "Product details" : panel}</h2>
              <button
                aria-label="Close"
                disabled={busy}
                onClick={() => show("")}
              >
                <X />
              </button>
            </div>
            {panel === "My account" && (
              <Account
                config={config}
                show={show}
                key={uid || "guest"}
                {...{ account, track, detail }}
              />
            )}
            {panel === "Buying guide" && (
              <>
                <h3>Fabric by the metre</h3>
                <p>
                  Select a cut length on the product page. Two cuts of 2 metres
                  means two separate pieces. Check the fabric width and your
                  pattern with your tailor before ordering.
                </p>
                <h3>Ready-made garments</h3>
                <p>
                  Compare the measurements in each garment’s size guide with a
                  similar piece that fits you well. If measurements are missing,
                  contact the shop before ordering.
                </p>
                <p>{config?.contact}</p>
              </>
            )}
            {panel === "Delivery & returns" && (
              <>
                <h3>Delivery</h3>
                <p className="prose">
                  {config?.policies ||
                    (config?.mode === "test"
                      ? hi
                        ? "परीक्षण स्टोर — अभी असली ऑर्डर नहीं भेजे जाते।"
                        : "Test store — no real orders are shipped yet."
                      : config?.mode === "live"
                        ? hi
                          ? "डिलीवरी, पिकअप और वापसी के नियम नीचे देखें।"
                          : "See shipping, pickup and return rules below."
                        : "This is a private preview. No items are shipped.")}
                </p>
                <h3>{hi ? "दुकान से लें · मुफ़्त" : "Store pickup · Free"}</h3>
                <p>
                  {config.location || config.brand}
                  {config.hours ? " · " + config.hours : ""}
                  {config.features?.showMap && (config.mapUrl || config.location) && (
                    <>
                      {" "}
                      <a
                        target="_blank"
                        rel="noopener noreferrer"
                        href={mapHref(config)}
                      >
                        {hi ? "दिशा-निर्देश ↗" : "Directions ↗"}
                      </a>
                    </>
                  )}
                </p>
                {config.fulfilment?.limit > 0 && (
                  <>
                    <h3>{hi ? "डिलीवरी पर भुगतान (COD)" : "Cash on delivery"}</h3>
                    <p>
                      {hi
                        ? `सत्यापित खाते पर ${money(config.fulfilment.limit)} तक उपलब्ध।`
                        : `Available up to ${money(config.fulfilment.limit)} on verified accounts.`}
                    </p>
                  </>
                )}
                {config.fulfilment?.returnDays > 0 && (
                  <>
                    <h3>{hi ? "वापसी और बदलाव" : "Returns & exchanges"}</h3>
                    <p>
                      {hi
                        ? `डिलीवरी के ${config.fulfilment.returnDays} दिनों के भीतर अनुरोध करें।`
                        : `Request within ${config.fulfilment.returnDays} days of delivery.`}
                    </p>
                  </>
                )}
                {(online || !!config.pins.length || !!config.shipping) && (
                  <>
                    <h3>{hi ? "होम डिलीवरी" : "Home delivery"}</h3>
                    <p>Shipping per order · {money(config.shipping)}</p>
                    <input
                      aria-label="Check PIN code"
                      placeholder="6-digit PIN code"
                      inputMode="numeric"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                    />
                    <Delivery config={config} pin={pin} />
                  </>
                )}
                <p>{config?.contact}</p>
              </>
            )}
            {panel === "Track order" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  track(e.target.elements.ref.value.trim());
                }}
              >
                <p>Enter the order ID from your confirmation.</p>
                <input
                  name="ref"
                  aria-label="Order ID"
                  required
                  defaultValue={last.id || ""}
                  pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
                />
                <button className="primary">Check status</button>
              </form>
            )}
            {panel === "Menu" && (
              <div className="menu">
                {nav}
                <button onClick={() => show("Saved")}>Saved pieces</button>
              </div>
            )}
            {panel === "Contact us" && (
              <>
                <h3>{config.brand}</h3>
                <p>{config.location}</p>
                <ShopContact config={config} />
                <p className="prose">
                  {config.contact
                    ? config.contact
                        .replace(
                          config.supportEmail ||
                            /^[\w.+-]+@[\w.-]+\.[a-zA-Z]+$/,
                          "",
                        )
                        .replace(config.phone || /^\d{10}$/, "")
                        .replace(/^[\s·,|]+|[\s·,|]+$/g, "")
                    : !config.phone &&
                      !config.supportEmail &&
                      "Customer support will be available when we open."}
                </p>
                <button
                  className="more"
                  onClick={() => show("Delivery & returns")}
                >
                  View shop policies
                </button>
              </>
            )}
            {panel === "Our story" && <p className="prose">{config.story}</p>}
            {panel === "Search" && (
              <div className="searchRow">
                <input
                  type="search"
                  aria-label="Search collection"
                  autoFocus
                  placeholder={
                    hi
                      ? "लिनन, खादी, सफ़ेद, कुर्ता खोजें…"
                      : "Search fabrics, garments or Hinglish (e.g. safed kurta)"
                  }
                  value={query}
                  onChange={(e) => {
                    setGroup(0);
                    setQuery(e.target.value);
                  }}
                />
                {flags.voiceSearch !== false && (
                  <VoiceSearchButton
                    onResult={(txt) => {
                      setGroup(0);
                      setQuery(txt);
                    }}
                  />
                )}
              </div>
            )}
            {["Search", "Saved"].includes(panel) &&
              (panel === "Saved"
                ? products.filter((p) => likes.includes(p.id))
                : matches
              ).map((p) => {
                const firstOpt = options(p).find((o) => available(p, o));
                return (
                  <div className="line" key={p.id}>
                    <img src={p.image} alt="" loading="lazy" />
                    <button onClick={() => detail(p)}>
                      {productTitle(p)} · {money(p.price)}
                      {p.fabric ? " / m" : ""}
                    </button>
                    {panel === "Saved" && firstOpt && !config.paused && !offline && (
                      <button
                        className="outline"
                        aria-label={`Add ${productTitle(p)} to bag`}
                        onClick={() => {
                          adjust(p.id, firstOpt, 1);
                          show("Your bag");
                        }}
                      >
                        <Plus size={15} />
                      </button>
                    )}
                    {heart(p)}
                  </div>
                );
              })}
            {panel === "Saved" && !visibleLikes.length && (
              <p>Tap a heart to save a piece.</p>
            )}
            {panel === "Search" && !matches.length && (
              <div>
                <p>No matches found.</p>
                <button
                  className="outline"
                  onClick={() => {
                    clearFilters();
                    show("");
                  }}
                >
                  {hi ? "सभी उत्पाद देखें" : "Show all pieces"}
                </button>
              </div>
            )}

            {panel === "Filters" && (
              <>
                {products.some((p) => p.kind) && (
                  <>
                    <h3>Product type</h3>
                    <select
                      className="kind"
                      aria-label="Product type"
                      value={kind}
                      onChange={(e) => {
                        setKind(e.target.value);
                        setSize("");
                      }}
                    >
                      <option value="">All types</option>
                      {[
                        ...new Set(
                          products
                            .filter(
                              (p) => !group || group === (p.fabric ? 1 : 2),
                            )
                            .map((p) => p.kind)
                            .filter(Boolean),
                        ),
                      ]
                        .sort()
                        .map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                    </select>
                  </>
                )}
                <h3>Garment size</h3>
                <div className="bar">
                  {[
                    ...new Set(
                      products
                        .filter((p) => !p.fabric)
                        .flatMap((p) => p.options),
                    ),
                  ].map((k) => (
                    <button
                      key={k}
                      className={size === k ? "active" : ""}
                      onClick={() => {
                        if (products.some((p) => p.kind === kind && p.fabric))
                          setKind("");
                        setSize(size === k ? "" : k);
                        if (group === 1) setGroup(0);
                      }}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={stockOnly}
                    onChange={(e) => setStockOnly(e.target.checked)}
                  />
                  In stock only
                </label>
                <button className="primary" onClick={() => show("")}>
                  Show {list.length} pieces
                </button>
                <button className="more" onClick={clearFilters}>
                  Reset filters
                </button>
              </>
            )}
            {panel === "Quick add" && p && (
              <div className="instant">
                <img alt="" src={p.image} />
                <h3>{productTitle(p)}</h3>
                <p>{p.fabric ? "Fabric by the metre" : "Ready-made"}</p>
                {options(p).map((o) => (
                  <button
                    className="fast"
                    key={o}
                    disabled={!available(p, o)}
                    onClick={() => {
                      adjust(p.id, o, 1);
                      show("Your bag");
                    }}
                  >
                    {o}
                    {p.fabric ? " m" : ""} · {money(p.price * units(p, o))}
                    <Plus size={17} />
                  </button>
                ))}
                <button className="more" onClick={() => detail(p)}>
                  View product
                </button>
              </div>
            )}
            {panel === "Details" && !p && (
              <div className="empty">
                <p>This item is no longer available.</p>
                <button className="primary" onClick={() => selectCollection(0, "")}>
                  Browse collection
                </button>
              </div>
            )}
            {panel === "Details" && p && (
              <>
                <Suspense fallback={<p role="status">Loading…</p>}>
                  <ProductDetails
                  key={p.id}
                  account={account}
                  products={products}
                  onOpenProduct={detail}
                  {...{
                    p,
                    config,
                    photo,
                    zoom,
                    setZoom,
                    setPhoto,
                    opt,
                    setOption,
                    available,
                    remaining,
                    adjust,
                    show,
                    heart,
                    pin,
                    setPin,
                    onAuthRedirect: () => {
                      pendingReturn.current = { panel: "Details", id: p.id };
                    },
                    quick: () => {
                      if (!config.features?.guestCheckout && !uid) {
                        pendingReturn.current = {
                          panel: "Checkout",
                          direct: { id: p.id, option: opt, qty: 1 },
                        };
                        show("My account");
                        return;
                      }
                      buy({ id: p.id, option: opt, qty: 1 });
                      show("Checkout");
                      setQuote(
                        JSON.stringify([
                          config.shipping,
                          config.version,
                          freeThresh,
                          [[p.id, opt, 1, p.price]],
                        ]),
                      );
                    },
                    offline,
                    setCopied,
                    copied,
                    setError,
                  }}
                />
                </Suspense>
                {config.features?.compare && (
                  <section className="compareZone">
                    <button
                      className="outline"
                      disabled={
                        compare.filter(product).length >= 3 &&
                        !compare.includes(p.id)
                      }
                      onClick={() =>
                        choose(
                          compare.includes(p.id)
                            ? compare.filter((x) => x !== p.id)
                            : [...compare.filter(product), p.id],
                        )
                      }
                    >
                      {compare.includes(p.id)
                        ? "Remove from comparison"
                        : "Compare"}
                    </button>
                    {compare.filter(product).length >= 3 &&
                      !compare.includes(p.id) && (
                        <small role="status">
                          {hi
                            ? "तुलना सीमा पूरी (3/3)। नया उत्पाद जोड़ने के लिए एक हटाएँ।"
                            : "Compare limit reached (3/3). Remove an item to add another."}
                        </small>
                      )}
                    <CompareTray {...{ compare, product, choose, detail }} />
                  </section>
                )}
                {(() => {
                  const similar = products
                    .filter((x) => x.id !== p.id && x.fabric === p.fabric)
                    .sort(
                      (a, b) =>
                        Number(options(b).some((o) => available(b, o))) -
                          Number(options(a).some((o) => available(a, o))) ||
                        Number(b.kind === p.kind) - Number(a.kind === p.kind),
                    )
                    .slice(0, 4);
                  if (!similar.length) return null;
                  return (
                    <section className="related recommendations">
                      <h3>Similar products</h3>
                      {similar.map((x) => {
                        const inStk = options(x).some((o) => available(x, o));
                        return (
                          <button key={x.id} onClick={() => detail(x)}>
                            <img alt="" loading="lazy" src={x.image} />
                            {productTitle(x)} · {money(x.price)}
                            {!inStk
                              ? hi
                                ? " · उपलब्ध नहीं"
                                : " · Sold out"
                              : ""}
                          </button>
                        );
                      })}
                    </section>
                  );
                })()}
              </>
            )}
            {["Your bag", "Checkout"].includes(panel) && (
              <Suspense fallback={<p role="status">Loading…</p>}>
                <Bag
                key={panel}
                {...{ account, deal, setDeal: setOffer, subtotal }}
                {...{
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
                  effectiveShipping,
                  offline,
                  changed,
                }}
                removeLost={() => setBag(lines)}
              />
              </Suspense>
            )}
            {panel === "Order status" && receipt && (
              <>
                <h3>
                  {{
                    "cod-review": hi
                      ? "फ़ोन सत्यापन बाकी है"
                      : "Awaiting phone confirmation",
                    "cod-due": "Cash on delivery",
                    "test-paid": "Test payment confirmed",
                    pending: "Awaiting payment confirmation",
                    paid: "Payment received",
                    failed: "Payment could not be started",
                    expired: "Payment link expired",
                    cancelled: "Order cancelled",
                    refunded: "Refund completed",
                    refunding: "Refund in progress",
                    "refund-review": "Refund under review",
                    "refund-failed": "Contact us about your refund",
                    packed: "Packed",
                    shipped: receipt.pickup ? "Ready for pickup" : "Shipped",
                    delivered: receipt.pickup ? "Picked up" : "Delivered",
                  }[receipt.status] || receipt.status}{" "}
                  · {money(receipt.total)}
                </h3>
                <h4>{receipt.brand || config.brand}</h4>
                <p>Order {receipt.id}</p>
                {receipt.date && (
                  <p>
                    {new Date(receipt.date).toLocaleString(
                      hi ? "hi-IN" : "en-IN",
                      {
                        dateStyle: "medium",
                        timeStyle: "short",
                      },
                    )}
                  </p>
                )}
                {receipt.items?.map((l, i) => (
                  <div className="line" key={i}>
                    {l.name} · {l.option}
                    {l.variant === "roll" ? " m" : ""} × {l.qty}
                    {Number.isFinite(l.amount) && (
                      <strong>{money(l.amount)}</strong>
                    )}
                  </div>
                ))}
                {!!receipt.discount && (
                  <p>
                    {receipt.coupon} − {money(receipt.discount)}
                  </p>
                )}
                {Number.isFinite(receipt.shipping) && (
                  <p>
                    {receipt.pickup
                      ? hi
                        ? "दुकान से लें · मुफ़्त"
                        : "Store pickup · Free"
                      : "Delivery · " + money(receipt.shipping)}
                  </p>
                )}
                {receipt.pickup && (
                  <p>
                    {config.location || config.brand}
                    {config.hours ? " · " + config.hours : ""}
                    {config.features?.showMap && (config.mapUrl || config.location) && (
                      <>
                        {" "}
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          href={mapHref(config)}
                        >
                          {hi ? "दिशा-निर्देश ↗" : "Directions ↗"}
                        </a>
                      </>
                    )}
                  </p>
                )}
                {receipt.note && (
                  <p>
                    {hi ? "नोट: " : "Note: "}
                    {receipt.note}
                  </p>
                )}
                {[
                  "test-paid",
                  "cod-review",
                  "cod-due",
                  "paid",
                  "packed",
                  "shipped",
                  "delivered",
                ].includes(receipt.status) && (
                  <ol className="progressTrack">
                    {(receipt.pickup
                      ? ["Order placed", "Packed", "Ready", "Picked up"]
                      : ["Order placed", "Packed", "Shipped", "Delivered"]
                    ).map(
                      (v, i) => (
                        <li
                          key={v}
                          className={
                            i <=
                            Math.max(
                              0,
                              ["", "packed", "shipped", "delivered"].indexOf(
                                receipt.status,
                              ),
                            )
                              ? "complete"
                              : ""
                          }
                        >
                          {v}
                        </li>
                      ),
                    )}
                  </ol>
                )}
                <p>{receipt.tracking}</p>
                {receipt.items && <Invoice o={receipt} config={config} />}
                <p>{config.contact}</p>
                {receipt.status === "pending" && receipt.processing && (
                  <p>
                    We’re confirming the payment link. Stay on this page or save
                    your order ID. Please wait before placing another order.
                  </p>
                )}
                {receipt.status === "pending" &&
                  (receipt.paymentUrl ||
                    (last.id === receipt.id && last.url))?.startsWith(
                    "https://",
                  ) && (
                    <a
                      className="continue"
                      href={receipt.paymentUrl || last.url}
                    >
                      Continue to Razorpay →
                    </a>
                  )}
                {receipt.status === "pending" && online && (
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !confirm(
                          hi
                            ? "क्या आप इस अभुगतान ऑर्डर को रद्द करना चाहते हैं?"
                            : "Cancel this unpaid order and release reserved stock?",
                        )
                      )
                        return;
                      setBusy(true);
                      setError("");
                      try {
                        await post(
                          "orders/cancel-pending",
                          {
                            id: receipt.id,
                            requestId: last.requestId,
                          },
                          last.requestId
                            ? { "x-checkout-request": last.requestId }
                            : {},
                        );
                        await track(receipt.id);
                      } catch (e) {
                        setError(e.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {hi ? "अभुगतान ऑर्डर रद्द करें" : "Cancel unpaid order"}
                  </button>
                )}
                <button className="primary" onClick={() => track(receipt.id)}>
                  Refresh status
                </button>
              </>
            )}
            {panel === "Order confirmed" && (
              <>
                <CheckCircle className="successMark" />
                <h2>{online ? "COD order received" : "Order confirmed"}</h2>
                <h3>
                  {online
                    ? hi
                      ? "फ़ोन सत्यापन बाकी है"
                      : "Awaiting phone confirmation"
                    : "Test order"}{" "}
                  · {money(receipt.total)}
                </h3>
                <p>{receipt.id}</p>
                {receipt.cod ? (
                  <p>
                    {receipt.pickup
                      ? hi
                        ? "दुकान पर भुगतान करें। अभी कोई पैसा नहीं काटा गया।"
                        : "Pay at the shop counter when picking up. Nothing was charged online."
                      : hi
                        ? "डिलीवरी पर भुगतान करें। अभी कोई पैसा नहीं काटा गया।"
                        : "Pay cash on delivery. Nothing was charged online."}
                  </p>
                ) : (
                  <p>{hi ? "कोई पैसा नहीं काटा गया।" : "No money was charged."}</p>
                )}
                {receipt.pickup && (
                  <p>
                    {config.location || config.brand}
                    {config.hours ? " · " + config.hours : ""}
                    {config.features?.showMap && (config.mapUrl || config.location) && (
                      <>
                        {" "}
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          href={mapHref(config)}
                        >
                          {hi ? "दिशा-निर्देश ↗" : "Directions ↗"}
                        </a>
                      </>
                    )}
                  </p>
                )}
                <button className="outline" onClick={() => track(receipt.id)}>
                  Track order
                </button>
                <button className="primary" onClick={() => shop()}>
                  Back to shop
                </button>
              </>
            )}
            {err && <p role="alert">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
