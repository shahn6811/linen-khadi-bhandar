import { Desk, Insights } from "./Desk.jsx";
import {
  PackageCheck,
  Contact,
  Truck,
  History,
  FileUp,
  SlidersHorizontal,
} from "lucide-react";
import { t as trDialog } from "../shared/words.js";
const askDialog = (v) => window.confirm(trDialog(v)),
  warnDialog = (v) => window.alert(trDialog(v)),
  copyDialog = (v, ...args) => window.prompt(trDialog(v), ...args);
import { useState, useEffect, useRef } from "react";
import { money } from "../shared/money.js";
import { Permission, notify } from "../shared/Alerts.jsx";
import { hi } from "../shared/words.js";
import { Bulk } from "./Inventory.jsx";
import { api } from "./api.js";
import {
  Activity,
  Package,
  TicketPercent,
  ChartNoAxesCombined,
  Users,
  Star,
} from "lucide-react";
const sumINR = (vals) =>
  Math.round(vals.reduce((n, v) => n + Math.round(Number(v || 0) * 100), 0)) / 100;
const shiftDay = (days) =>
  new Date(Date.now() + 19800000 - days * 86400000).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const features = [
  ["Counter sale", PackageCheck],
  ["Bulk inventory", Package],
  ["Coupons", TicketPercent],
  ["Reviews", Star],
  ["Reports", ChartNoAxesCombined],
  ["Staff", Users],
  ["Requests", PackageCheck],
  ["Customers", Contact],
  ["Purchases", Truck],
  ["Stock history", History],
  ["Import CSV", FileUp],
  ["Store rules", SlidersHorizontal],
  ["System health", Activity],
];
export function BusinessBar({ open, data, go }) {
  const daily = data.orders.filter(
    (o) =>
      o.date &&
      new Date(Date.parse(o.date) + 19800000).toISOString().slice(0, 10) ===
        today(),
  );
  const revenue = sumINR(
    daily
      .filter(
        (o) =>
          (!o.cod || o.status === "delivered") &&
          ["test-paid", "paid", "packed", "shipped", "delivered"].includes(
            o.status,
          ),
      )
      .map((o) => o.total),
  );
  const initial = useRef(null),
    [alerts, set] = useState([]);
  useEffect(() => {
    if (!data.management) return;
    const fresh = data.orders.filter((o) =>
      ["test-paid", "paid", "cod-review", "cod-due"].includes(o.status),
    );
    const added = fresh.filter(
      (o) => initial.current && !initial.current.has(o.id),
    );
    initial.current = new Set(fresh.map((o) => o.id));
    if (added.length) {
      set(added);
      notify(
        "order-" + added[0].id,
        hi ? "नया ऑर्डर" : "New order",
        money(added[0].total),
      );
    }
  }, [data]);
  return (
    <>
      {alerts.some((item) =>
        data.orders.some(
          (o) =>
            o.id === item.id &&
            ["test-paid", "paid", "cod-review", "cod-due"].includes(o.status),
        ),
      ) && (
        <button
          className="wide"
          role="status"
          onClick={() => {
            set([]);
            go("Orders", "To pack");
          }}
        >
          New orders · {alerts.length} →
        </button>
      )}
      <div className="daySales">
        <div>
          <small>{hi ? "आज की बिक्री · भारत" : "Paid sales today · IST"}</small>
          <b>{money(revenue)}</b>
        </div>
        <button onClick={() => go("Orders", hi ? "आज" : "Today")}>
          <span>{hi ? "आज के ऑर्डर" : "Orders today"}</span>
          <b>{daily.length}</b>
        </button>
      </div>
      <aside className="business">
        <h2>{hi ? "स्टोर के टूल" : "Store tools"}</h2>
        {features.map(([title, Icon]) => (
          <button
            disabled={!data.management}
            aria-label={title}
            key={title}
            onClick={() => open({ title, business: true })}
          >
            <Icon />
            {title}
            {title === "Requests" &&
              (() => {
                const n = data.management?.cases.filter((c) =>
                  ["open", "approved"].includes(c.state),
                ).length;
                return n > 0 ? <b className="badge warn">{n}</b> : null;
              })()}
            {title === "Reviews" &&
              (() => {
                const n = data.management?.reviews.filter(
                  (r) => r.status === "pending",
                ).length;
                return n > 0 ? <b className="badge warn">{n}</b> : null;
              })()}
          </button>
        ))}
      </aside>
    </>
  );
}
export function Business({ title, data, save, busy, dirty }) {
  const { management: m, products, orders } = data;
  const [from, start] = useState(today().slice(0, 8) + "01"),
    [to, end] = useState(today()),
    [reviewFilter, setReviewFilter] = useState("all");
  const submit = (action) => (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    for (const k of ["percent", "minimum", "amount"])
      if (k in values) values[k] = Number(values[k]);
    save({ ...values, action });
  };
  const remove = (action) => {
    if (askDialog(hi ? "हटाने की पुष्टि करें" : "Confirm removal?")) save(action);
  };
  const sales = orders
    .filter(
      (o) =>
        (!o.cod || o.status === "delivered") &&
        ["paid", "test-paid", "packed", "shipped", "delivered"].includes(
          o.status,
        ) &&
        o.date,
    )
    .filter((o) => {
      const day = new Date(Date.parse(o.date) + 19800000)
        .toISOString()
        .slice(0, 10);
      return day >= from && day <= to;
    });
  const expenses = m.expenses.filter((x) => x.day >= from && x.day <= to);
  const lines = sales.flatMap((o) => o.lines);
  const total = sumINR(sales.map((o) => o.total)),
    out = sumINR(expenses.map((x) => x.amount));
  const incomplete = lines.some((l) => l.unitCost == null);
  const costs = sumINR(lines.map((l) => (l.unitCost || 0) * l.units));
  return (
    <div
      className="suite"
      onChange={(e) => {
        if (e.target.name) dirty.current = true;
      }}
    >
      {title === "Notifications" && (
        <>
          <Permission owner />
          <h3>Order notifications</h3>
          {orders.length === 0 && <p>No updates yet</p>}
          {orders.slice(0, 12).map((o) => (
            <p className="desk" key={o.id}>
              {o.id.slice(0, 8)} · {o.status} · {money(o.total)}
            </p>
          ))}
          <h3>Requests</h3>
          {m.cases.slice(0, 6).map((c) => (
            <p key={c.id}>
              {c.oid.slice(0, 8)} · {c.kind} · {c.state}
            </p>
          ))}
          <h3>Low stock</h3>
          {products
            .filter(
              (p) =>
                p.active &&
                Object.values(p.stock).some((q) => q <= m.policy.threshold),
            )
            .map((p) => (
              <p key={p.id}>
                {p.id} · {p.name}
              </p>
            ))}
        </>
      )}
      <Desk {...{ title, data, save, busy }} />
      {title === "Reports" && (
        <>
          <Insights sales={sales} />
          <div className="desk">
            <h3>{hi ? "लाभ और ग्राहक" : "Profit and customers"}</h3>
            {[
              [
                hi ? "अनुमानित लाभ प्रतिशत" : "Estimated net margin",
                incomplete || !total
                  ? "—"
                  : (((total - costs - out) * 100) / total).toFixed(1) + "%",
              ],
              [
                hi ? "शिपिंग आय" : "Shipping collected",
                money(sales.reduce((s, o) => s + o.shipping, 0)),
              ],
              [
                hi
                  ? "एक से अधिक खरीद वाले फ़ोन"
                  : "Buyer phones with multiple purchases",
                [
                  ...sales
                    .reduce(
                      (m, o) =>
                        o.phone ? m.set(o.phone, (m.get(o.phone) || 0) + 1) : m,
                      new Map(),
                    )
                    .values(),
                ].filter((n) => n > 1).length,
              ],
              [
                hi ? "सहेजे गए निष्क्रिय बैग (अभी)" : "Inactive saved bags now",
                m.abandoned,
              ],
            ].map(([label, v]) => (
              <p key={label}>
                {label} · {v}
              </p>
            ))}
            <h3>{hi ? "मासिक बिक्री और लाभ" : "Monthly sales and profit"}</h3>
            {[
              ...new Set([
                ...sales.map((o) =>
                  new Date(Date.parse(o.date) + 19800000)
                    .toISOString()
                    .slice(0, 7),
                ),
                ...expenses.map((e) => e.day.slice(0, 7)),
              ]),
            ]
              .sort()
              .reverse()
              .map((month) => {
                const group = sales.filter((o) =>
                    new Date(Date.parse(o.date) + 19800000)
                      .toISOString()
                      .startsWith(month),
                  ),
                  revenue = group.reduce((n, o) => n + o.total, 0),
                  items = group.flatMap((o) => o.lines),
                  profit =
                    revenue -
                    items.reduce((n, l) => n + l.units * l.unitCost, 0) -
                    expenses
                      .filter((e) => e.day.startsWith(month))
                      .reduce((n, e) => n + e.amount, 0);
                return (
                  <p key={month}>
                    {month} · {money(revenue)} /{" "}
                    {items.some((l) => l.unitCost == null)
                      ? "—"
                      : money(Math.round(profit * 100) / 100)}
                  </p>
                );
              })}
          </div>
        </>
      )}
      {title === "Bulk inventory" && (
        <Bulk {...{ products, save, busy, dirty }} costs={m.costs} />
      )}
      {title === "Coupons" && (
        <>
          <p>
            Percentage off merchandise. One code per order. Saving the same code
            replaces its terms.
          </p>
          <form onSubmit={submit("coupon")}>
            <label>
              Coupon code
              <input
                name="code"
                minLength={3}
                required
                maxLength={24}
                onInput={(e) =>
                  (e.target.value = e.target.value.trim().toUpperCase())
                }
              />
            </label>
            <div className="fields">
              <label>
                Discount %
                <input type="number" name="percent" required min="1" max="99" />
              </label>
              <label>
                Minimum ₹
                <input
                  type="number"
                  name="minimum"
                  required
                  min="0"
                  defaultValue="0"
                />
              </label>
            </div>
            <label>
              Valid from (IST)
              <input type="date" name="starts" />
            </label>
            <label>
              Valid through (IST)
              <input name="expires" type="date" required min={today()} />
            </label>
            <button className="primary wide" disabled={busy}>
              Save coupon
            </button>
          </form>
          {!m.coupons.length && (
            <p>No coupons yet. Save a code above to activate it.</p>
          )}
          {m.coupons.map((c) => (
            <div className="entry" key={c.code}>
              <div>
                {c.code} · {c.percent}%
                <small>
                  {c.starts} · {money(c.minimum)}+ · {c.expires}
                </small>
              </div>
              <button
                disabled={busy}
                onClick={() => remove({ action: "removeCoupon", code: c.code })}
              >
                Remove
              </button>
            </div>
          ))}
        </>
      )}
      {title === "Staff" && (
        <>
          <p>
            Stock staff can change quantities only. Dispatch staff can see open
            orders and update packing, shipping and delivery. Live accounts also
            need an authenticator.
          </p>
          <form onSubmit={submit("staff")}>
            <label>
              Staff username
              <input
                required
                minLength={3}
                maxLength={36}
                name="username"
                autoComplete="off"
              />
            </label>
            <label>
              Password
              <input
                required
                minLength={12}
                type="password"
                autoComplete="new-password"
                name="password"
              />
            </label>
            <label>
              Role
              <select name="role">
                <option value="stock">Stock</option>
                <option value="dispatch">Dispatch</option>
              </select>
            </label>
            <button disabled={busy} className="primary wide">
              Create staff account
            </button>
          </form>
          {m.staff.map((s) => (
            <div className="entry" key={s.id}>
              <span>
                {s.username} · {s.role}
              </span>
              <button
                disabled={busy}
                onClick={() => remove({ action: "revoke", id: s.id })}
              >
                Revoke
              </button>
            </div>
          ))}
        </>
      )}
      {title === "Reviews" && (() => {
        const shownReviews = m.reviews.filter(
          (r) => reviewFilter === "all" || r.status === reviewFilter,
        );
        return (
        <>
          <p>Only approved reviews from delivered orders appear in the shop.</p>
          <div className="pair" style={{ flexWrap: "wrap", gap: 6 }}>
            {["all", "pending", "approved", "hidden"].map((st) => (
              <button
                type="button"
                key={st}
                className={reviewFilter === st ? "primary" : "outline"}
                aria-pressed={reviewFilter === st}
                onClick={() => setReviewFilter(st)}
              >
                {st} ({st === "all" ? m.reviews.length : m.reviews.filter((r) => r.status === st).length})
              </button>
            ))}
          </div>
          {!shownReviews.length && <p>No reviews yet.</p>}
          {shownReviews.map((r) => (
            <div key={r.member + r.sku} className="ticket">
              <strong>
                {r.sku} · {"★".repeat(r.stars)}
              </strong>
              <small>
                {r.status}
                {r.at ? " · " + new Date(r.at).toLocaleDateString("en-IN") : ""}
              </small>
              <p>{r.body}</p>
              {r.photo && (
                <img
                  width="150"
                  height="150"
                  style={{ objectFit: "cover", borderRadius: 6 }}
                  alt="Review photo"
                  src={"/api/admin/review/" + r.photo.split("/").pop()}
                />
              )}
              <div className="pair" style={{ flexWrap: "wrap" }}>
                {["approved", "hidden"].map((status) => (
                  <button
                    className="outline"
                    key={status}
                    disabled={busy || r.status === status}
                    onClick={() =>
                      save({
                        action: "moderate",
                        member: r.member,
                        at: r.at,
                        id: r.sku,
                        status,
                      })
                    }
                  >
                    {status === "approved" ? "Approve" : "Hide"}
                  </button>
                ))}
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => {
                    if (
                      askDialog(
                        "Permanently delete this review and its photo?",
                      )
                    )
                      save({
                        action: "deleteReview",
                        member: r.member,
                        at: r.at,
                        id: r.sku,
                      });
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </>
        );
      })()}
      {title === "Reports" && (
        <>
          <div className="pair" style={{ flexWrap: "wrap", gap: 6 }}>
            {[
              ["Today", today(), today()],
              ["7d", shiftDay(6), today()],
              ["30d", shiftDay(29), today()],
              ["Month", today().slice(0, 8) + "01", today()],
            ].map(([label, s, e]) => (
              <button
                type="button"
                key={label}
                className={from === s && to === e ? "primary" : "outline"}
                onClick={() => {
                  start(s);
                  end(e);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="fields">
            <label>
              From
              <input
                type="date"
                value={from}
                max={to}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={to}
                min={from}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </div>
          <p>
            IST · Paid orders including delivery, after discounts. Cancelled,
            pending and refunded orders are excluded. Enter courier, tax and
            provider fees as expenses.
          </p>
          {(() => {
            const rangeOrders = orders.filter((o) => {
              if (!o.date) return false;
              const d = new Date(Date.parse(o.date) + 19800000)
                .toISOString()
                .slice(0, 10);
              return d >= from && d <= to;
            });
            const pendingCod = rangeOrders.filter(
              (o) =>
                o.cod &&
                ["cod-review", "cod-due", "packed", "shipped"].includes(
                  o.status,
                ),
            );
            const cancelledRefunded = rangeOrders.filter((o) =>
              ["cancelled", "refunded", "test-refunded"].includes(o.status),
            );
            const walkIns = (m.counterSales || []).filter(
              (x) => x.day >= from && x.day <= to,
            );
            const walkInTotal = sumINR(walkIns.map((x) => x.amount));
            return [
              ["Orders", sales.length],
              ["Online sales", money(total)],
              [
                "Pending COD / Counter",
                `${pendingCod.length} · ${money(sumINR(pendingCod.map((o) => o.total)))}`,
              ],
              [
                "Cancelled / Refunded",
                `${cancelledRefunded.length} · ${money(sumINR(cancelledRefunded.map((o) => o.total)))}`,
              ],
              ["Walk-in counter sales", `${walkIns.length} · ${money(walkInTotal)}`],
              [
                "Discounts",
                money(sumINR(sales.map((o) => o.discount || 0))),
              ],
              ["Recorded product costs", money(costs)],
              ["Expenses", money(out)],
              [
                "Estimated online profit",
                incomplete
                  ? "Incomplete"
                  : money(Math.round((total - costs - out) * 100) / 100),
              ],
            ];
          })().map(([label, v]) => (
            <div key={label} className="entry">
              <span>{label}</span>
              <b>{v}</b>
            </div>
          ))}
          {incomplete && (
            <p role="status">
              Some sales have no recorded cost. Set unit costs in Bulk inventory
              before future orders.
            </p>
          )}
          <h3>Add expense</h3>
          <form onSubmit={submit("expense")}>
            <label>
              Expense description
              <input name="label" required maxLength={120} />
            </label>
            <div className="fields">
              <label>
                Amount ₹<input type="number" name="amount" min="1" required />
              </label>
              <label>
                Date
                <input
                  type="date"
                  name="day"
                  max={today()}
                  defaultValue={today()}
                  required
                />
              </label>
            </div>
            <button className="primary wide" disabled={busy}>
              Save expense
            </button>
          </form>
          {expenses.map((x) => (
            <div className="entry" key={x.id}>
              <div>
                {x.label} · {money(x.amount)}
                <small>{x.day}</small>
              </div>
              <button
                onClick={() => remove({ action: "removeExpense", id: x.id })}
              >
                Remove
              </button>
            </div>
          ))}
          <h3>Order notifications</h3>
          <Permission owner />
          <p>Receive alerts for new paid orders.</p>
        </>
      )}
    </div>
  );
}
export function Team({ back }) {
  const [state, set] = useState({}),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [stockMode, setStockMode] = useState("bulk"),
    [orderFilter, setOrderFilter] = useState("all"),
    [saleSku, setSaleSku] = useState(""),
    [revision, bump] = useState(0),
    dirty = useRef(false);
  async function run(input) {
    wait(true);
    fail("");
    try {
      const result = await api("team", input);
      set(result);
      dirty.current = false;
      setSaleSku("");
      bump((x) => x + 1);
    } catch (e) {
      fail(e.message);
      if (e.message === "Sign in again.") set({});
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run({ action: "session" });
  }, []);
  const form = (action, extra) => (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target));
    if (action === "counterSale") raw.qty = Number(raw.qty);
    run({ ...raw, ...extra, action });
  };
  return (
    <main className="suite team">
      <h1>Staff</h1>
      {error && <p role="alert">{error}</p>}
      {!state.user ? (
        <>
          <form onSubmit={form("login")}>
            <label>
              Staff username
              <input required name="username" autoComplete="username" />
            </label>
            <label>
              Password
              <input
                name="password"
                required
                type="password"
                autoComplete="current-password"
              />
            </label>
            <label>
              Authenticator code (live)
              <input name="code" inputMode="numeric" />
            </label>
            <button className="primary wide" disabled={busy}>
              Staff sign in
            </button>
          </form>
          <button onClick={back}>Owner sign in</button>
        </>
      ) : (
        <>
          <div className="entry">
            {state.user.username} · {state.user.role}
            <button disabled={busy} onClick={() => run({ action: "logout" })}>
              Sign out
            </button>
          </div>
          <button
            className="outline"
            disabled={busy}
            onClick={() => {
              if (!dirty.current || askDialog("Discard unsaved changes?"))
                run({ action: "session" });
            }}
          >
            Refresh
          </button>
          {state.products ? (
            <>
              <div className="pair" style={{ gap: 8 }}>
                <button
                  type="button"
                  className={stockMode === "bulk" ? "primary" : "outline"}
                  onClick={() => setStockMode("bulk")}
                >
                  Bulk inventory
                </button>
                <button
                  type="button"
                  className={stockMode === "counter" ? "primary" : "outline"}
                  onClick={() => setStockMode("counter")}
                >
                  Counter sale
                </button>
              </div>
              {stockMode === "bulk" ? (
                <Bulk
                  key={revision}
                  products={state.products}
                  save={run}
                  busy={busy}
                  staff
                  dirty={dirty}
                />
              ) : (() => {
                const p = state.products.find((x) => x.id === saleSku);
                if (!p)
                  return state.products.slice(0, 40).map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className="outline wide"
                      onClick={() => setSaleSku(item.id)}
                    >
                      {item.id} · {item.name}
                    </button>
                  ));
                return (
                  <form
                    className="desk"
                    onSubmit={form("counterSale", { id: p.id, version: p.version })}
                  >
                    <div className="entry">
                      <strong>{p.id} · {p.name}</strong>
                      <button type="button" className="outline" onClick={() => setSaleSku("")}>
                        Change
                      </button>
                    </div>
                    {p.fabric ? (
                      <input type="hidden" name="variant" value="roll" />
                    ) : (
                      <label>
                        Size
                        <select name="variant" required>
                          {p.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt} ({p.stock[opt] ?? 0})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      {p.fabric ? "Metres sold" : "Quantity sold"}
                      <input
                        name="qty"
                        type="number"
                        required
                        min={p.fabric ? "0.5" : "1"}
                        step={p.fabric ? "0.5" : "1"}
                        defaultValue={p.fabric ? "2" : "1"}
                      />
                    </label>
                    <button className="primary wide" disabled={busy}>
                      Record walk-in sale
                    </button>
                  </form>
                );
              })()}
            </>
          ) : (
            <>
              <div className="pair" style={{ gap: 6, flexWrap: "wrap" }}>
                {["all", "delivery", "pickup"].map((f) => (
                  <button
                    type="button"
                    key={f}
                    className={orderFilter === f ? "primary" : "outline"}
                    onClick={() => setOrderFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              {!state.orders.length && <p>No open orders</p>}
              {state.orders
                .filter(
                  (o) =>
                    orderFilter === "all" ||
                    (orderFilter === "pickup" ? !!o.pickup : !o.pickup),
                )
                .map((o) => {
                const next =
                  o.status === "packed"
                    ? "shipped"
                    : o.status === "shipped"
                      ? "delivered"
                      : "packed";
                return (
                  <div key={o.id} className="ticket">
                    <small>{o.id}</small>
                    <h3>
                      {o.name} ·{" "}
                      {o.pickup && o.status === "shipped"
                        ? "Ready for pickup"
                        : o.status}
                      {o.pickup ? " · Pickup" : ""}
                    </h3>
                    <p>
                      {o.phone}
                      {o.pickup
                        ? " · Store pickup"
                        : " · " + o.address + " " + (o.city || "") + " " + (o.state || "") + " " + (o.pin || "")}
                    </p>
                    {o.note && <p>Note · {o.note}</p>}
                    {o.cod && (
                      <strong>
                        {o.pickup ? "Pay at counter · " : "Cash on delivery · "}
                        {money(o.total)}
                      </strong>
                    )}
                    {o.gift && <p>Gift wrap · {o.message}</p>}
                    {o.lines.map((l, i) => (
                      <p key={i}>
                        {l.id} · {l.name} · {l.option} × {l.qty}
                      </p>
                    ))}
                    <form
                      onSubmit={form("dispatch", {
                        id: o.id,
                        next,
                        status: o.status,
                      })}
                    >
                      {next === "shipped" && !o.pickup && (
                        <label>
                          Courier and tracking number
                          <input required name="tracking" maxLength={120} />
                        </label>
                      )}
                      <button
                        disabled={busy || o.review}
                        className="primary wide"
                      >
                        {o.review
                          ? "Owner review needed"
                          : o.pickup
                            ? next === "shipped"
                              ? "Mark ready for pickup"
                              : next === "delivered"
                                ? "Mark picked up"
                                : "Mark " + next
                            : o.cod && next === "delivered"
                              ? "Confirm cash received and delivered"
                              : "Mark " + next}
                      </button>
                    </form>
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </main>
  );
}
