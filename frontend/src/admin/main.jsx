import { t as trDialog } from "../shared/words.js";
const askDialog = (v) => window.confirm(trDialog(v)),
  warnDialog = (v) => window.alert(trDialog(v)),
  copyDialog = (v, ...args) => window.prompt(trDialog(v), ...args);
import { Tools, hi, localise, search } from "../shared/language.jsx";
import { useMemo } from "react";
import { Home, Bell } from "lucide-react";
import { featured } from "../shared/featured.js";
import { GalleryHorizontalEnd, ArrowRight } from "lucide-react";
import { Security, Authenticator } from "./Security.jsx";
import { Brand } from "../shared/Brand.jsx";
import { money } from "../shared/money.js";
import { labels, date, stock } from "./model.js";
import { api } from "./api.js";
import { download } from "./download.js";
import { Settings } from "lucide-react";
import { useDialog } from "../shared/dialog.jsx";
import React, { useState, useEffect, Suspense, lazy } from "react";
const Spotlight = lazy(() =>
  import("./Spotlight.jsx").then((m) => ({ default: m.Spotlight })),
);
const StoreSettings = lazy(() =>
  import("./StoreSettings.jsx").then((m) => ({ default: m.StoreSettings })),
);
const Order = lazy(() =>
  import("./Order.jsx").then((m) => ({ default: m.Order })),
);
const Editor = lazy(() =>
  import("./Editor.jsx").then((m) => ({ default: m.Editor })),
);
import { ErrorBoundary } from "../shared/ErrorBoundary.jsx";
import { createRoot } from "react-dom/client";
import {
  Package,
  ShoppingBag,
  LogOut,
  RefreshCw,
  Plus,
  ArrowUpRight,
  Search,
  Pencil,
  Warehouse,
  Truck,
  AlertTriangle,
  Download,
  Boxes,
  Check,
  X,
  ChevronRight,
} from "lucide-react";
import { Business, BusinessBar, Team } from "./Business.jsx";
function App() {
  const [team, setTeam] = useState(false);
  const [profile, setProfile] = useState(null);
  const dirty = React.useRef(false);
  const [mode, setMode] = useState(""),
    [updated, setUpdated] = useState(null);
  const [session, setSession] = useState(null),
    [data, setData] = useState({ products: [], orders: [], totalOrders: 0 }),
    [orderLimit, setOrderLimit] = useState(150),
    [tab, setTab] = useState(() => {
      const t = new URLSearchParams(location.search).get("tab");
      return ["Products", "Stock", "Orders"].includes(t) ? t : "Products";
    }),
    [filter, setFilter] = useState(
      () => new URLSearchParams(location.search).get("filter") || "All",
    ),
    [sortBy, setSortBy] = useState("rank"),
    [q, setQuery] = useState(
      () => new URLSearchParams(location.search).get("q") || "",
    ),
    [modal, setModal] = useState(null),
    [visibleCount, setVisibleCount] = useState(25),
    [showPw, setShowPw] = useState(false),
    [totpModal, setTotpModal] = useState(null),
    [totpSaved, setTotpSaved] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    const p = new URLSearchParams();
    if (tab !== "Products") p.set("tab", tab);
    if (filter !== "All") p.set("filter", filter);
    if (q.trim()) p.set("q", q.trim());
    const qs = p.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
  }, [tab, filter, q]);
  async function run(path, payload, nextLimit = orderLimit) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (path === "session" || path === "login") {
        const s = await api(path, payload);
        setSession(s);
        if (!s.signed) return;
      } else if (path !== "data") {
        const response = await api(path, payload);
        if (response.setup) {
          setTotpSaved(false);
          setTotpModal(response.setup);
        }
        if (path === "logout") {
          setTab("Products");
          setFilter("All");
          setData({ products: [], orders: [], totalOrders: 0 });
          setSession({ mfa: session?.mfa });
          setQuery("");
          return;
        }
        dirty.current = false;
        const stayOpen =
          path === "manage" &&
          modal?.business &&
          [
            "Counter sale",
            "Coupons",
            "Reviews",
            "Staff",
            "Requests",
            "Customers",
            "Purchases",
            "Reports",
            "System health",
            "Store rules",
          ].includes(modal.title);
        if (!stayOpen) setModal(null);
        setNotice(
          path === "manage"
            ? "Changes saved"
            : path === "spotlight"
              ? "Home slider updated"
              : path === "password"
                ? "Password updated. Other devices signed out."
                : path === "settings"
                  ? "Store settings published"
                  : path === "sample-visibility"
                    ? "Sample visibility updated"
                    : path === "product"
                      ? "Product saved"
                      : "Order updated",
        );
      }
      const result = await api("data?limit=" + nextLimit + "&offset=0");
      setData(result);
      setProfile(result.settings);
      setMode(result.settings.mode);
      setUpdated(new Date());
    } catch (e) {
      setError(e.message);
      if (e.message === "Sign in again.") {
        dirty.current = false;
        setModal(null);
        setSession({ mfa: session?.mfa });
        setData({ products: [], orders: [], totalOrders: 0 });
      }
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    run("session");
    fetch("/api/settings")
      .then((r) => r.json())
      .then((s) => {
        setMode(s.mode);
        setProfile(s);
      })
      .catch(() => {});
    const before = (e) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, []);
  const { products, orders } = data;
  const low = (p) =>
    p.active &&
    Object.values(p.stock).some(
      (q) => q <= (data.management?.policy?.threshold ?? 3),
    );
  const pieces = featured(products, data.settings?.spotlight?.ids);
  const shop = tab !== "Orders",
    quick = tab === "Stock";
  useEffect(() => {
    if (!session?.signed || busy || modal) return;
    const timer = setInterval(() => {
      if (!document.hidden) run("data");
    }, 20000);
    return () => clearInterval(timer);
  }, [session, busy, modal, tab]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  useDialog(modal, busy, () => open(null));
  const todayFilter = hi ? "आज" : "Today";
  const indiaDay = (d) =>
    new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
  const filters = shop
    ? [
        "All",
        "Visible",
        "Fabric",
        "Ready-made",
        "Low stock",
        "Out of stock",
        "Missing Hindi",
        "Hidden",
        "Samples",
        "My products",
      ]
    : [
        "All",
        todayFilter,
        "To pack",
        "Ready for pickup",
        "Pickup",
        "Delivery",
        "COD",
        "Prepaid",
        ...new Set(Object.values(labels)),
      ];
  const matches = (...values) =>
    values.join(" ").toLowerCase().includes(q.toLowerCase().trim());
  const list = shop
    ? products
        .filter(
          (p) =>
            search(p, q) &&
            (filter === "All" ||
              (filter === "Visible" && p.active) ||
              (filter === "Out of stock" && stock(p) <= 0) ||
              (filter === "Missing Hindi" && !p.hindi?.name?.trim()) ||
              (filter === "Samples"
                ? p.sample
                : filter === "My products"
                  ? !p.sample
                  : filter === "Low stock"
                    ? low(p)
                    : filter === "Hidden"
                      ? !p.active
                      : filter === (p.fabric ? "Fabric" : "Ready-made"))),
        )
        .sort((a, b) =>
          sortBy === "price-asc"
            ? a.price - b.price
            : sortBy === "price-desc"
              ? b.price - a.price
              : sortBy === "stock"
                ? stock(a) - stock(b)
                : sortBy === "name"
                  ? a.name.localeCompare(b.name)
                  : (a.rank ?? 0) - (b.rank ?? 0),
        )
    : orders.filter(
        (o) =>
          matches(o.name, o.id, o.phone, o.email) &&
          (filter === "All" ||
            (filter === todayFilter &&
              o.date &&
              indiaDay(o.date) === indiaDay(Date.now())) ||
            (filter === "To pack" &&
              ["test-paid", "paid", "cod-review", "cod-due"].includes(
                o.status,
              )) ||
            (filter === "Ready for pickup" &&
              !!o.pickup &&
              o.status === "shipped") ||
            (filter === "Pickup" && !!o.pickup) ||
            (filter === "Delivery" && !o.pickup) ||
            (filter === "COD" && !!o.cod) ||
            (filter === "Prepaid" && !o.cod) ||
            labels[o.status] === filter),
      );
  const [atHome, setAtHome] = useState(true);
  useEffect(() => {
    if (!session?.signed) return;
    const update = () =>
      setAtHome(
        (document.getElementById("records")?.getBoundingClientRect().top ??
          Infinity) >
          window.innerHeight * 0.45,
      );
    update();
    window.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [session?.signed]);
  function go(t, f = "All") {
    requestAnimationFrame(() =>
      document.getElementById("records")?.scrollIntoView({ block: "start" }),
    );
    setTab(t);
    setFilter(f);
    setQuery("");
    setVisibleCount(25);
    setNotice("");
  }
  function open(m) {
    if (!m && dirty.current && !askDialog("Discard unsaved changes?")) return;
    dirty.current = false;
    setModal(m);
    setNotice("");
    setError("");
  }
  useEffect(() => {
    document.title = "Shop manager · " + (profile?.brand || "Dashboard");
  }, [profile?.brand]);
  const alert = error && <p role="alert">{error}</p>;
  const brand = (
    <div className="brand">
      <img src="/mark.svg" alt="" />
      <Brand name={profile?.brand || "Shop"} />
    </div>
  );
  if (!session?.signed && team) return <Team back={() => setTeam(false)} />;
  if (!session?.signed)
    return (
      <div
        className="welcome"
        style={{
          "--cover": profile?.banners?.[0]?.image
            ? 'url("' + profile.banners[0].image + '")'
            : "linear-gradient(120deg,#b6b59a,#2a3626)",
        }}
      >
        <main className="login">
          <Tools />
          {brand}
          {session && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const { password, repeat, code } = Object.fromEntries(
                  new FormData(e.target),
                );
                if (session.setup && password !== repeat)
                  return setError("Passwords must match.");
                run("login", { password, code, setup: !!session.setup });
              }}
            >
              <h1>
                {session.setup ? "Set up your dashboard" : "Shop manager"}
              </h1>
              <p>
                {session.setup
                  ? "Create a private password of at least 12 characters. Save it in your password manager."
                  : "Sign in to manage products and orders."}
              </p>
              <label>
                Password
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete={
                    session.setup ? "new-password" : "current-password"
                  }
                  name="password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
              <button
                type="button"
                className="outline"
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? "Hide password" : "Show password"}
              </button>
              {session.setup && (
                <label>
                  Confirm password
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    name="repeat"
                  />
                </label>
              )}
              {session.mfa && <Authenticator />}
              <button className="primary wide" disabled={busy}>
                {session.setup ? "Create password" : "Sign in"}
              </button>
            </form>
          )}
          {alert}
          {session && !session.setup && (
            <button className="wide" onClick={() => setTeam(true)}>
              Staff sign in
            </button>
          )}
          <a href="/">← Back to the store</a>
        </main>
      </div>
    );
  return (
    <>
      <header>
        {brand}
        <span className="env">
          {mode === "live"
            ? "Live"
            : mode === "test"
              ? "Test payments"
              : "Private preview"}
        </span>
        <a href="/" target="_blank" rel="noopener" aria-label="View shop">
          View shop <ArrowUpRight />
        </a>
        <button
          className="store-link"
          aria-label="Store settings"
          title="Store settings"
          disabled={busy || !data.settings}
          onClick={() => open({ title: "Store settings", item: data.settings })}
        >
          <Settings />
          <span>Settings</span>
        </button>
        <button
          disabled={busy}
          onClick={() => run("logout", { device: localStorage.lkbDevice })}
          aria-label="Sign out"
        >
          <LogOut />
        </button>
      </header>
      <Tools>
        <button
          className="alertLink"
          onClick={() => open({ title: "Notifications", business: true })}
        >
          <Bell size={16} /> Notifications
        </button>
      </Tools>
      <main className="manager">
        <div className="title top">
          <div>
            <small className="eyebrow">Store overview</small>
            <h1>Shop manager</h1>
          </div>
          <div className="sync">
            {updated && (
              <small>
                Updated{" "}
                {updated.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
            )}
            <button
              aria-label="Refresh"
              disabled={busy}
              onClick={() => run("data")}
            >
              <RefreshCw />
            </button>
            <button
              className="export"
              aria-label="Export CSV"
              onClick={() => download(list, shop)}
            >
              <Download />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
        {data.settings?.paused && (
          <p className="notice">
            Checkout is paused. Resume it in Store settings.
          </p>
        )}
        <div className="overview">
          <BusinessBar {...{ open, data, go }} />
          <div className="cards">
            {[
              [
                "Visible products",
                products.filter((p) => p.active).length,
                "Products",
                "Visible",
                Boxes,
              ],
              [
                "Low stock",
                products.filter(low).length,
                "Stock",
                "Low stock",
                AlertTriangle,
              ],
              [
                "New orders",
                orders.filter((o) =>
                  ["test-paid", "paid", "cod-review", "cod-due"].includes(
                    o.status,
                  ),
                ).length,
                "Orders",
                "To pack",
                ShoppingBag,
              ],
              [
                "To ship",
                orders.filter((o) => o.status === "packed").length,
                "Orders",
                "Packed",
                Truck,
              ],
              [
                "Pickups ready",
                orders.filter((o) => o.pickup && o.status === "shipped").length,
                "Orders",
                "Ready for pickup",
                ShoppingBag,
              ],
            ].map(([title, n, t, f, Icon]) => (
              <button key={title} onClick={() => go(t, f)}>
                <span className="metric">
                  <Icon />
                </span>
                <span>{title}</span>
                <strong>{n}</strong>
                <ChevronRight />
              </button>
            ))}
          </div>
          <button
            className="open-slider"
            aria-label="Home slider"
            onClick={() => open({ title: "Home slider" })}
            disabled={!data.settings || busy}
          >
            <span className="slider-icon">
              <GalleryHorizontalEnd />
            </span>
            <span className="slider-caption">
              Home slider
              <small>
                {pieces.length
                  ? pieces.length +
                    " featured " +
                    (pieces.length === 1 ? "piece" : "pieces") +
                    " · " +
                    (data.settings?.spotlight?.ids.length
                      ? "Custom order"
                      : "Auto order")
                  : "Add in-stock products to get started"}
              </small>
            </span>
            <span className="samples-strip">
              {pieces.map((p) => (
                <img key={p.id} src={p.image} alt="" />
              ))}
            </span>
            <span className="manage">
              Manage <ArrowRight />
            </span>
          </button>
        </div>
        <div id="records">
          <nav aria-label="Store management">
            <button
              className="overviewLink"
              aria-pressed={atHome}
              onClick={() => window.scrollTo(0, 0)}
            >
              <Home />
              {hi ? "होम" : "Home"}
            </button>
            {[
              ["Products", Package],
              ["Stock", Warehouse],
              ["Orders", ShoppingBag],
            ].map(([t, Icon]) => (
              <button
                key={t}
                aria-pressed={tab === t}
                className={tab === t ? "active" : ""}
                onClick={() => go(t)}
              >
                <Icon />
                {t}
              </button>
            ))}
            <button
              className="primary add"
              onClick={() => open({ title: "Add product" })}
            >
              <Plus />
              Add product
            </button>
          </nav>
          <div className="mobile-title" aria-live="polite">
            <h2>{tab}</h2>
            <small>
              {list.length} {shop ? "items" : "orders"}
            </small>
          </div>
        </div>
        <section className="records">
          <div className="tools">
            <Search />
            <input
              type="search"
              aria-label="Search"
              placeholder={shop ? "Name or SKU" : "Name, phone or ID"}
              value={q}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {filters.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            {shop && (
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="rank">Display order</option>
                <option value="name">Name</option>
                <option value="price-asc">Price ↑</option>
                <option value="price-desc">Price ↓</option>
                <option value="stock">Stock ↑</option>
              </select>
            )}
            {(q || filter !== "All") && (
              <button
                type="button"
                className="resetList"
                onClick={() => go(tab)}
              >
                {hi ? "हटाएँ" : "Clear"}
              </button>
            )}
          </div>
          {shop && mode === "demo" && filter === "Samples" && (
            <div className="sample-actions">
              <span>{products.filter((p) => p.sample).length} samples</span>
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  disabled={busy}
                  onClick={() => {
                    if (
                      askDialog(
                        (v ? "Show" : "Hide") +
                          " all sample items in the private shop?",
                      )
                    )
                      run("sample-visibility", { visible: v });
                  }}
                >
                  {v ? "Show all" : "Hide all"}
                </button>
              ))}
            </div>
          )}
          {!modal && alert}
          {notice && (
            <p role="status" className="notice">
              <Check />
              {notice}
            </p>
          )}
          <div className={"columns record " + (shop ? "" : "order")}>
            {(shop
              ? ["", "Product", "Price", "Stock", "Visibility", ""]
              : ["Customer", "Placed", "Total", "Status", ""]
            ).map((v, i) => (
              <span key={i}>{v}</span>
            ))}
          </div>
          {list.slice(0, visibleCount).map((p) =>
            shop ? (
              <button
                className="record"
                key={p.id}
                onClick={() =>
                  open({
                    title: quick ? "Adjust stock" : "Edit product",
                    item: p,
                  })
                }
              >
                <img alt="" loading="lazy" src={p.image} />
                <div>
                  {p.name}
                  <small>
                    {p.sample ? "Sample · " : ""}
                    {p.id} · {p.color || (p.fabric ? "Fabric" : "Ready-made")}
                  </small>
                </div>
                <div>
                  {money(p.price)}
                  {p.fabric ? " / m" : ""}
                </div>
                <div>
                  {stock(p)} {p.fabric ? "m" : "pcs"}
                </div>
                <span
                  className={"badge " + (!p.active || low(p) ? "warn" : "")}
                >
                  {!p.active ? "Hidden" : low(p) ? "Low stock" : "Visible"}
                </span>
                <Pencil />
              </button>
            ) : (
              <button
                key={p.id}
                className="record order"
                onClick={() => open({ title: "Order details", item: p })}
              >
                <div>
                  {p.name}
                  <small>#{p.id.slice(0, 8)}</small>
                </div>
                <div>{date(p.date)}</div>
                <div>{money(p.total)}</div>
                <span className="badge">
                  {p.pickup && p.status === "shipped"
                    ? "Ready for pickup"
                    : p.pickup && p.status === "delivered"
                      ? "Picked up"
                      : labels[p.status]}
                  {p.pickup ? " · Pickup" : ""}
                </span>
                <ChevronRight />
              </button>
            ),
          )}
          {list.length > visibleCount && (
            <button
              className="outline wide"
              onClick={() => setVisibleCount((n) => n + 25)}
            >
              Show more ({list.length - visibleCount} remaining)
            </button>
          )}
          {!shop && (data.totalOrders || 0) > orders.length && (
            <button
              className="outline wide"
              disabled={busy}
              onClick={() => {
                const next = orderLimit + 150;
                setOrderLimit(next);
                run("data", undefined, next);
              }}
            >
              Load older orders ({(data.totalOrders || 0) - orders.length} more)
            </button>
          )}
          {(filter !== "All" || q) && (
            <button
              className="outline"
              onClick={() => {
                setFilter("All");
                setQuery("");
                setVisibleCount(25);
              }}
            >
              Clear filters
            </button>
          )}
          {!list.length && (
            <p className="empty">
              {busy
                ? "Loading…"
                : shop && !products.length
                  ? "Add your first product to open your collection."
                  : !shop && !orders.length
                    ? "Your first order will appear here."
                    : "No matches. Try a different filter."}
            </p>
          )}
        </section>
      </main>
      {modal && (
        <div className="overlay">
          <div
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-label={modal.title}
          >
            <div className="title">
              <h2>{modal.title}</h2>
              <button
                disabled={busy}
                aria-label="Close"
                onClick={() => open(null)}
              >
                <X />
              </button>
            </div>
            {modal.business ? (
              <Business
                title={modal.title}
                {...{ data, busy, dirty }}
                save={(payload) => run("manage", payload)}
              />
            ) : modal.title === "Home slider" ? (
              <Suspense fallback={<p role="status">Loading…</p>}>
                <Spotlight
                  products={products}
                  value={data.settings.spotlight}
                  run={run}
                  busy={busy}
                  dirty={dirty}
                />
              </Suspense>
            ) : modal.title === "Account security" ? (
              <Security
                security={data.security}
                run={run}
                busy={busy}
                dirty={dirty}
              />
            ) : modal.title === "Store settings" ? (
              <>
                <button
                  className="security-link"
                  type="button"
                  onClick={() => {
                    if (
                      !dirty.current ||
                      askDialog(
                        "Discard settings edits and open account security?",
                      )
                    )
                      open({ title: "Account security" });
                  }}
                >
                  Account security <ChevronRight />
                </button>
                <Suspense fallback={<p role="status">Loading…</p>}>
                  <StoreSettings
                    item={modal.item}
                    run={run}
                    busy={busy}
                    dirty={dirty}
                  />
                </Suspense>
              </>
            ) : modal.title !== "Order details" ? (
              <>
                {modal.title === "Edit product" && (
                  <button
                    className="wide"
                    disabled={busy}
                    onClick={() => {
                      if (
                        dirty.current &&
                        !askDialog(
                          "Use the saved version and discard unsaved edits?",
                        )
                      )
                        return;
                      const {
                        name,
                        price,
                        fabric,
                        color,
                        kind,
                        weight,
                        options,
                        description,
                        care,
                        measurements,
                        fitNote,
                        group,
                        pairWith,
                        occasion,
                        customCut,
                        swatchSku,
                        hindi,
                      } = modal.item;
                      open({
                        title: "Add product",
                        template: {
                          name,
                          price,
                          fabric,
                          color,
                          kind,
                          weight,
                          options,
                          description,
                          care,
                          measurements,
                          fitNote,
                          group,
                          pairWith,
                          occasion,
                          customCut,
                          swatchSku,
                          hindi,
                          id: "",
                          active: false,
                          stock: Object.fromEntries(
                            (fabric ? ["roll"] : options).map((k) => [k, 0]),
                          ),
                        },
                      });
                    }}
                  >
                    Duplicate product
                  </button>
                )}
                <Suspense fallback={<p role="status">Loading…</p>}>
                  <Editor
                    key={modal.title}
                    template={modal.template}
                    dirty={dirty}
                    quick={modal.title === "Adjust stock"}
                    item={modal.item}
                    run={run}
                    busy={busy}
                  />
                </Suspense>
              </>
            ) : (
              <Suspense fallback={<p role="status">Loading…</p>}>
                <Order dirty={dirty} o={modal.item} run={run} busy={busy} />
              </Suspense>
            )}
            {alert}
            {notice && modal.business && (
              <p role="status" className="notice">
                <Check />
                {notice}
              </p>
            )}
          </div>
        </div>
      )}
      {totpModal && (
        <div className="overlay">
          <div className="panel" role="dialog" aria-modal="true" aria-label="Staff authenticator setup key">
            <div className="title">
              <h2>One-time staff authenticator key</h2>
            </div>
            <p>
              Copy this key into the staff member’s authenticator app now. It is never shown again.
            </p>
            <code
              style={{
                display: "block",
                padding: 12,
                background: "#f4efe8",
                borderRadius: 6,
                userSelect: "all",
                overflowWrap: "anywhere",
                fontSize: "1.05rem",
              }}
            >
              {totpModal}
            </code>
            <button
              type="button"
              className="outline wide"
              onClick={() => navigator.clipboard?.writeText(totpModal).catch(() => {})}
            >
              Copy key
            </button>
            <label className="toggle">
              <input
                type="checkbox"
                checked={totpSaved}
                onChange={(e) => setTotpSaved(e.target.checked)}
              />
              I have saved this setup key safely
            </label>
            <button
              type="button"
              className="primary wide"
              disabled={!totpSaved}
              onClick={() => {
                setTotpModal(null);
                setTotpSaved(false);
              }}
            >
              Done
            </button>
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
