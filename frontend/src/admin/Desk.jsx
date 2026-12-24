import { hi } from "../shared/words.js";
import { useState } from "react";
import { money } from "../shared/money.js";
import { date } from "./model.js";
import { Scanner } from "./Inventory.jsx";
const template =
  "id,name,type,color,price,weight,options,quantity\nTEST01,Sample shirt,garment,Blue,999,300,S|M|L,2|3|4\nTEST02,Sample roll,fabric,White,450,120,1|1.5|2,15";
function splitCsvLine(line) {
  const out = [];
  let cur = "",
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (quoted) throw Error("Unclosed quote in CSV row.");
  out.push(cur.trim());
  return out;
}
function parse(csv) {
  const cleaned = csv.replace(/^\uFEFF/, "").trim();
  const [header, ...lines] = cleaned.split(/\r?\n/).filter((l) => l.trim());
  if (header !== template.split("\n")[0] || !lines.length || lines.length > 100)
    throw Error("Check header row and keep between 1 and 100 data rows.");
  return lines.map((line, idx) => {
    const fields = splitCsvLine(line);
    if (fields.length !== 8 || fields.some((x) => !x))
      throw Error(`Row ${idx + 2}: expected 8 non-empty columns.`);
    const [id, name, type, color, price, weight, options, qty] = fields;
    const pNum = Number(price),
      wNum = Number(weight),
      opts = options.split("|").map((x) => x.trim()).filter(Boolean),
      quantity = qty.split("|").map((x) => (x.trim() ? Number(x) : NaN));
    if (
      !["fabric", "garment"].includes(type) ||
      !Number.isInteger(pNum) ||
      pNum <= 0 ||
      !Number.isInteger(wNum) ||
      wNum < 0 ||
      !opts.length ||
      quantity.length !== (type === "fabric" ? 1 : opts.length) ||
      quantity.some(
        (n) => !Number.isFinite(n) || n < 0 || !Number.isInteger(n * (type === "fabric" ? 2 : 1)),
      )
    )
      throw Error(
        `Row ${idx + 2}: check type (fabric/garment), whole-rupee price, weight, options and stock increments.`,
      );
    return {
      id,
      name,
      type,
      color,
      price: pNum,
      weight: wNum,
      options: opts,
      quantity,
    };
  });
}
const paid = (o) =>
  ["test-paid", "paid", "packed", "shipped", "delivered"].includes(o.status) &&
  (!o.cod || o.status === "delivered");
export function Desk({
  title,
  data: { management: m, orders, products },
  busy,
  save,
}) {
  const [search, set] = useState(""),
    [segment, filter] = useState("all"),
    [caseState, setCaseState] = useState("active"),
    [custLimit, setCustLimit] = useState(25),
    [rows, preview] = useState([]),
    [csvError, setCsvError] = useState(""),
    [sku, pick] = useState("");
  const selected = products.find((p) => p.id === sku),
    rules = m.policy;
  const submit =
    (action, extra = {}) =>
    (e) => {
      e.preventDefault();
      const input = Object.fromEntries(new FormData(e.currentTarget));
      for (const k of ["limit", "freeShippingThreshold", "days", "returnDays", "threshold", "cost", "qty", "tax"])
        if (k in input) input[k] = Number(input[k]);
      if (action === "policy")
        input.pins = input.pins.split(/[,\s]+/).filter(Boolean);
      save({ ...input, ...extra, action });
    };
  const find = (...args) =>
    args.join(" ").toLowerCase().includes(search.toLowerCase());
  const field = (
    <label>
      Search
      <input
        type="search"
        value={search}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
  if (title === "Counter sale") {
    const saleSku = selected;
    return (
      <>
        <p>
          {hi
            ? "दुकान पर हुई बिक्री तुरंत स्टॉक से घटाएँ ताकि ऑनलाइन ओवरसेलिंग न हो।"
            : "Deduct walk-in counter sales immediately so online stock stays accurate and revenue appears in Reports."}
        </p>
        <Scanner
          scan={(code) => {
            const match = products.find((p) => p.id === code.toUpperCase());
            if (match) pick(match.id);
            else set(code);
          }}
        />
        {field}
        {!saleSku ? (
          products
            .filter((p) => find(p.id, p.name, p.color))
            .slice(0, 30)
            .map((p) => (
              <button
                type="button"
                key={p.id}
                className="outline wide"
                onClick={() => pick(p.id)}
              >
                {p.id} · {p.name} (
                {p.fabric
                  ? (p.stock.roll ?? 0) + " m"
                  : p.options.reduce((a, k) => a + (p.stock[k] ?? 0), 0) +
                    " pcs"}
                )
              </button>
            ))
        ) : (
          <form
            className="desk"
            onSubmit={submit("counterSale", {
              id: saleSku.id,
              version: saleSku.version,
            })}
          >
            <div className="entry">
              <strong>
                {saleSku.id} · {saleSku.name}
              </strong>
              <button
                type="button"
                className="outline"
                onClick={() => pick("")}
              >
                Change
              </button>
            </div>
            <p>
              {money(saleSku.price)}
              {saleSku.fabric ? " / metre" : ""}
            </p>
            {saleSku.fabric ? (
              <input type="hidden" name="variant" value="roll" />
            ) : (
              <label>
                Size
                <select name="variant" required>
                  {saleSku.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt} ({saleSku.stock[opt] ?? 0} in stock)
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {saleSku.fabric
                ? `Sold length in metres (${saleSku.stock.roll ?? 0} m on roll)`
                : "Sold quantity (pcs)"}
              <input
                name="qty"
                type="number"
                required
                min={saleSku.fabric ? "0.5" : "1"}
                step={saleSku.fabric ? "0.5" : "1"}
                defaultValue={saleSku.fabric ? "2" : "1"}
              />
            </label>
            <button className="primary wide" disabled={busy}>
              Record walk-in sale
            </button>
          </form>
        )}
        {!!(m.counterSales?.length) && (
          <div className="desk">
            <h3>{hi ? "हाल की काउंटर बिक्री" : "Recent counter sales"}</h3>
            {m.counterSales.slice(0, 10).map((s) => (
              <p key={s.id}>
                {s.sku} · {s.variant === "roll" ? `${s.qty} m` : `${s.variant} × ${s.qty}`} ·{" "}
                <b>{money(s.amount)}</b>
                <small>{date(s.at)} · {s.actor}</small>
              </p>
            ))}
          </div>
        )}
      </>
    );
  }
  if (title === "Requests") {
    const visibleCases = m.cases.filter(
      (c) =>
        find(c.oid, c.kind, c.state, c.reason) &&
        (caseState === "all" ||
          (caseState === "active"
            ? ["open", "approved"].includes(c.state)
            : c.state === caseState)),
    );
    return (
      <>
        {field}
        <div className="pair" style={{ flexWrap: "wrap", gap: 6 }}>
          {["active", "open", "approved", "completed", "declined", "all"].map((st) => (
            <button
              type="button"
              key={st}
              className={caseState === st ? "primary" : "outline"}
              aria-pressed={caseState === st}
              onClick={() => setCaseState(st)}
            >
              {st}
            </button>
          ))}
        </div>
        {!visibleCases.length && <p>No requests yet</p>}
        {visibleCases.map((c) => {
            const o = orders.find((o) => o.id === c.oid),
              l = o?.lines?.[c.line],
              codReturn = c.kind === "return" && o?.cod,
              payout = c.jobs?.find((j) => j.kind === "refund");
            return (
              <section className="desk" key={c.id}>
                <strong>
                  {c.kind} · {c.state}
                </strong>
                <small>
                  {date(c.at)} · {o?.name || "Order not loaded"}
                  {o ? " · " + money(o.total) : ""}
                </small>
                <small>{c.oid}</small>
                {l && (
                  <p>
                    {l.name} · {l.option} → {c.size} × {l.qty}
                  </p>
                )}
                <p>{c.reason}</p>{" "}
                {c.jobs?.map((j) => (
                  <p key={j.kind} style={{ overflowWrap: "anywhere" }}>
                    {o?.mode === "demo" ? "Preview · " : ""}
                    {j.kind} · {j.state} {j.ref}
                  </p>
                ))}
                {c.state === "open" && c.kind !== "cancel" && (
                  <small>
                    {o?.mode === "demo"
                      ? "Approval simulates reverse pickup."
                      : "Check pickup address before approval. Enabled pickup automation books the return."}
                  </small>
                )}
                {payout?.state === "review" && (
                  <p>
                    Check RazorpayX receipt {c.id}. Enter the existing link ID
                    to reconcile. Do not issue another payout.
                  </p>
                )}
                {["open", "approved"].includes(c.state) ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextState = e.nativeEvent.submitter.value;
                      if (
                        nextState === "declined" &&
                        !window.confirm("Decline this customer request?")
                      )
                        return;
                      save({
                        action:
                          codReturn && nextState === "completed"
                            ? "codRefund"
                            : "case",
                        inspected: e.currentTarget.elements.inspected?.checked,
                        reference: e.currentTarget.elements.reference?.value,
                        id: c.id,
                        next: nextState,
                        note: e.currentTarget.elements.note.value,
                      });
                    }}
                  >
                    <label>
                      Reply to customer
                      <textarea
                        name="note"
                        defaultValue={c.note}
                        maxLength={240}
                      />
                    </label>
                    {c.state === "approved" &&
                      o &&
                      o.mode !== "demo" &&
                      !o.cod &&
                      c.kind !== "exchange" &&
                      o.status !== "refunded" && (
                        <p>
                          Issue the refund in Orders after inspection. Wait for
                          confirmation before completing.
                        </p>
                      )}
                    {c.state === "approved" && (
                      <label>
                        <input type="checkbox" name="inspected" required />{" "}
                        {codReturn
                          ? hi
                            ? "सामान जाँचा · पूरी राशि वापस करें"
                            : "Received and inspected · authorize full COD refund"
                          : o?.mode !== "demo"
                            ? c.kind === "exchange"
                              ? "Received and inspected · enter new tracking in reply"
                              : o?.cod && c.kind === "return"
                                ? "Items inspected and cash refunded manually"
                                : "Confirm stock can be restored and any shipment is cancelled"
                            : c.kind === "cancel"
                              ? "Confirm cancellation and restock"
                              : "Items received and inspected"}
                      </label>
                    )}
                    <button
                      className="primary"
                      disabled={busy || !o || (!!payout && payout.state !== "review")}
                      value={c.state === "open" ? "approved" : "completed"}
                    >
                      {c.state === "open"
                        ? "Approve"
                        : codReturn
                          ? payout
                            ? "Check payout"
                            : o?.mode === "demo"
                              ? "Simulate COD refund"
                              : "Issue COD refund link"
                          : "Complete and adjust stock"}
                    </button>
                    {payout?.state === "review" && (
                      <label>
                        Existing payout link ID
                        <input
                          name="reference"
                          required
                          pattern="poutlk_[A-Za-z0-9]+"
                        />
                      </label>
                    )}
                    <button
                      formNoValidate
                      disabled={busy || !!payout}
                      value="declined"
                    >
                      Decline
                    </button>
                  </form>
                ) : (
                  <p>{c.note}</p>
                )}
              </section>
            );
          })}
      </>
    );
  }
  if (title === "Customers") {
    const filteredCustomers = m.customers
      .map((c) => {
        const history = orders.filter((o) => o.member === c.id);
        const sales = history.filter(paid);
        return { c, history, sales };
      })
      .filter(
        ({ c, history, sales }) =>
          find(
            c.username,
            c.name,
            c.email,
            c.phone,
            c.note,
            ...history.map((o) => o.phone),
          ) &&
          !(segment === "new" && sales.length) &&
          !(segment === "repeat" && sales.length < 2),
      );
    return (
      <>
        {field}
        <label>
          Customer segment
          <select value={segment} onChange={(e) => filter(e.target.value)}>
            <option value="all">All</option>
            <option value="new">No purchases</option>
            <option value="repeat">Repeat buyers</option>
          </select>
        </label>
        {!filteredCustomers.length && <p>No registered customers</p>}
        {filteredCustomers.slice(0, custLimit).map(({ c, history, sales }) => (
          <details className="desk" key={c.id}>
            <summary>
              {c.name || c.username} ·{" "}
              {money(Math.round(sales.reduce((s, o) => s + o.total, 0) * 100) / 100)}
              {" · "}{sales.length} {sales.length === 1 ? "order" : "orders"}
            </summary>
            <small>
              {c.username}
              {c.phone ? " · +91 " + c.phone + " ✓" : ""}
              {c.email ? " · " + c.email + " ✓" : ""}
              {typeof c.points === "number" ? " · " + c.points + " pts" : ""}
            </small>
            {history.map((o) => (
              <p key={o.id}>
                {date(o.date)} · {o.status} · {money(o.total)}
                <small>{o.id}</small>
              </p>
            ))}
            <form onSubmit={submit("note", { id: c.id })}>
              <label>
                Private note
                <textarea name="note" maxLength={500} defaultValue={c.note} />
              </label>
              <button disabled={busy}>Save note</button>
            </form>
          </details>
        ))}
        {filteredCustomers.length > custLimit && (
          <button
            type="button"
            className="outline wide"
            onClick={() => setCustLimit((n) => n + 25)}
          >
            Show more ({filteredCustomers.length - custLimit})
          </button>
        )}
      </>
    );
  }
  if (title === "Purchases")
    return (
      <>
        <form onSubmit={submit("purchase")}>
          <label>
            Supplier
            <input name="supplier" list="vendors" required maxLength={100} />
          </label>
          <datalist id="vendors">
            {[...new Set(m.purchases.map((p) => p.supplier))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </datalist>
          <label>
            Product
            <select
              name="id"
              required
              value={sku}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Select</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Variant
            <select name="variant" required>
              {selected &&
                Object.keys(selected.stock).map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
          <label>
            Quantity
            <input
              required
              name="qty"
              type="number"
              min={selected?.fabric ? 0.5 : 1}
              step={selected?.fabric ? 0.5 : 1}
            />
          </label>
          <label>
            Unit cost
            <input required name="cost" type="number" min="0" />
          </label>
          <button className="primary" disabled={busy}>
            Receive stock and update cost
          </button>
        </form>
        {m.purchases.map((p, i) => (
          <p className="desk" key={i}>
            {p.supplier} · {money(p.cost * p.qty)}
            <small>
              {date(p.at)} · {p.sku} · {p.variant} × {p.qty}
            </small>
          </p>
        ))}
      </>
    );
  if (title === "Stock history")
    return (
      <>
        {!!m.demand?.length && (
          <div className="desk">
            <h3>{hi ? "स्टॉक की माँग (अलर्ट)" : "Back-in-stock demand"}</h3>
            <small>
              {hi
                ? "जिन विकल्पों पर ग्राहकों ने अलर्ट लगाया है।"
                : "Active customer watch requests by SKU and variant."}
            </small>
            {m.demand.map((d) => (
              <p key={d.sku + ":" + d.variant}>
                <strong>{d.sku}</strong> · {d.variant} — {d.count}{" "}
                {d.count === 1 ? "customer" : "customers"}
              </p>
            ))}
          </div>
        )}
        {field}
        {!m.movements.length && <p>No adjustments yet</p>}
        {m.movements
          .filter((r) => find(r.sku, r.variant))
          .map((r, i) => (
            <div className="desk" key={i}>
              {r.sku} · {r.variant} · {r.before} → {r.after}
              <small>{date(r.at.replace(" ", "T") + "Z")}</small>
            </div>
          ))}
      </>
    );
  if (title === "Import CSV")
    return (
      <>
        <p>
          Use UTF-8 CSV with up to 100 new products. Quoted commas are
          supported. Add photos before publishing.
        </p>
        <a
          download="products.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(template)}
        >
          Download template
        </a>
        <label>
          Choose CSV
          <input
            type="file"
            accept=".csv"
            onChange={async (e) => {
              const f = e.target.files[0];
              if (!f) return;
              preview([]);
              setCsvError("");
              try {
                if (f.size > 150000) throw Error("Choose a CSV under 150 KB.");
                preview(parse(await f.text()));
              } catch (err) {
                preview(null);
                setCsvError(err?.message || "Check CSV rows.");
              }
            }}
          />
        </label>
        {!rows ? (
          <p role="alert">{csvError || "Check CSV rows."}</p>
        ) : (
          !!rows.length && (() => {
            const existing = new Set(products.map((p) => p.id));
            const dupes = rows.filter((r) => existing.has(r.id)).map((r) => r.id);
            return (
              <>
                {dupes.length > 0 && (
                  <p role="alert">
                    Duplicate existing SKUs found: {dupes.join(", ")}. Remove or rename before importing.
                  </p>
                )}
                <button
                  disabled={busy || dupes.length > 0}
                  onClick={() => save({ action: "import", rows })}
                >
                  Import hidden drafts · {rows.length}
                </button>
                {rows.map((r, i) => (
                  <p key={i}>
                    {r.id} · {r.name} · {money(r.price)}
                    {existing.has(r.id) ? " (EXISTS)" : ""}
                  </p>
                ))}
              </>
            );
          })()
        )}
      </>
    );
  if (title === "Store rules")
    return (
      <>
        <form onSubmit={submit("policy")}>
          {[
            ["limit", "COD maximum ₹ · 0 disables"],
            ["freeShippingThreshold", "Free delivery above ₹ · 0 off"],
            ["days", "Estimated days · 0 hides"],
            ["returnDays", "Return window (days · 0 manual)"],
            ["threshold", "Low stock threshold"],
            ["tax", "Included GST % · practice only"],
          ].map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                name={k}
                type="number"
                min="0"
                max={k === "returnDays" || k === "days" ? 90 : undefined}
                step={k === "tax" ? 0.01 : 1}
                required
                defaultValue={rules[k] ?? 0}
              />
            </label>
          ))}
          <label>
            COD PIN codes · blank allows all served areas
            <input name="pins" defaultValue={rules.pins.join(", ")} />
          </label>
          <label>
            Seller and address
            <textarea
              name="seller"
              maxLength={220}
              defaultValue={rules.seller}
            />
          </label>
          <label>
            GSTIN
            <input
              name="gstin"
              pattern="[A-Z0-9]{15}"
              defaultValue={rules.gstin}
            />
          </label>
          <button disabled={busy} className="primary">
            Save rules
          </button>
        </form>
      </>
    );
  if (title === "System health")
    return (
      <>
        <div className="desk">
          <p>Uptime in minutes · {m.metrics.minutes}</p>
          <p>Requests since restart · {m.metrics.requests}</p>
          <p>Server errors · {m.metrics.failures}</p>
          {m.metrics.latest && <small>{date(m.metrics.latest)}</small>}
        </div>
        {m.readiness && (
          <div className="desk launchReview">
            <h3>{hi ? "लॉन्च की तैयारी" : "Launch readiness"}</h3>
            <p>
              {hi
                ? "खरीद के लिए उपलब्ध गैर-नमूना उत्पाद"
                : "Purchasable non-sample products"}{" "}
              · {m.readiness.ready} / {m.readiness.real}
            </p>
            <p>
              {hi ? "नमूने" : "Samples"} · {m.readiness.samples} &nbsp;{" "}
              {hi ? "छिपे उत्पाद" : "Hidden non-samples"} · {m.readiness.hidden}
            </p>
            {m.readiness.samples > 0 && (
              <p>
                {hi
                  ? "लाइव स्टोर में नमूने शामिल नहीं होंगे।"
                  : "The clean store excludes samples. Check stock and photo rights before launch."}
              </p>
            )}
            {!m.readiness.seller && (
              <p>
                {hi
                  ? "स्टोर नियम में विक्रेता की जानकारी भरें।"
                  : "Add seller details in Store rules for receipts."}
              </p>
            )}
            {m.readiness.issues.map(({ id, reasons }) => (
              <p key={id}>
                {id} ·{" "}
                {reasons
                  .map((v) =>
                    hi
                      ? {
                          Price: "मूल्य",
                          Colour: "रंग",
                          Weight: "वज़न",
                          Stock: "स्टॉक",
                          Photo: "फ़ोटो",
                        }[v]
                      : v,
                  )
                  .join(", ")}
              </p>
            ))}
            <small>
              {hi
                ? "भुगतान, डिलीवरी और ईमेल की अलग से जाँच करें।"
                : "Verify payments, shipping and email separately."}
            </small>
          </div>
        )}
        <p>
          WhatsApp · {m.waPending}{" "}
          {hi ? "लंबित या जाँच आवश्यक" : "pending or needing review"}
        </p>
        {m.waReview?.map((j) => (
          <div className="desk" key={j.oid + j.state}>
            <p>
              {j.oid} · {j.state}
            </p>
            <button
              disabled={busy}
              className="outline"
              onClick={() => {
                if (
                  window.confirm(
                    hi
                      ? "WhatsApp स्थिति जाँच ली?"
                      : "Checked delivery in WhatsApp Manager and handled any missed update?",
                  )
                )
                  save({ action: "resolveMessage", id: j.oid, state: j.state });
              }}
            >
              {hi ? "जाँच पूरी" : "Mark reviewed"}
            </button>
          </div>
        ))}
        <h3>{hi ? "बैग रिमाइंडर" : "Cart reminders"}</h3>
        {m.cartMailStats?.map((s) => (
          <p key={s.state}>
            {s.state || "Opted in"} · {s.n}
          </p>
        ))}
        <p>Pending emails · {m.metrics.mail}</p>
        {m.metrics.backupError && (
          <p role="alert">Backup failed · {date(m.metrics.backupError)}</p>
        )}
        <p>Last automatic backup · {m.backup ? date(m.backup) : "—"}</p>
        <p>Push queue · {m.jobs.queued}</p>
        <p>Retrying · {m.jobs.retrying}</p>
        {m.health && (
          <div className="desk">
            <h3>
              {hi ? "हेल्थ जाँच (/health)" : "Health checks (/health)"} ·{" "}
              <span
                className={
                  "badge " +
                  (m.health.backupError ||
                  m.health.pushFailed > 0 ||
                  m.health.emailFailed > 0 ||
                  m.health.refundStuck > 0 ||
                  m.health.shipmentReview > 0 ||
                  m.health.stalePending > 0
                    ? "warn"
                    : "")
                }
              >
                {m.health.backupError ||
                m.health.pushFailed > 0 ||
                m.health.emailFailed > 0 ||
                m.health.refundStuck > 0 ||
                m.health.shipmentReview > 0 ||
                m.health.stalePending > 0
                  ? "Action needed"
                  : "Healthy"}
              </span>
            </h3>
            <p>
              Backup warning ·{" "}
              {m.health.backupError ? "YES (causes 503)" : "OK"}
            </p>
            <p>Failed pushes (≥5 tries) · {m.health.pushFailed}</p>
            <p>Failed emails (≥10 tries) · {m.health.emailFailed}</p>
            <p>Refund review/failed · {m.health.refundStuck}</p>
            <p>Shipment review · {m.health.shipmentReview}</p>
            <p>Stale pending orders (&gt;1h) · {m.health.stalePending}</p>
            <p>
              Owner push devices · {m.health.ownerDevices} · Native push{" "}
              {m.health.nativePush ? "ON" : "OFF"}
            </p>
            {m.health.integrations && (
              <div className="desk">
                <h3>{hi ? "इंटीग्रेशन स्थिति" : "Integrations status (read-only)"}</h3>
                {[
                  ["Razorpay", m.health.integrations.razorpay],
                  ["Razorpay webhook", m.health.integrations.razorpayWebhook ? "on" : "off"],
                  ["Shiprocket", m.health.integrations.shiprocket ? "on" : "off"],
                  ["Resend email", m.health.integrations.resend ? "on" : "off"],
                  ["Google OAuth", m.health.integrations.googleOAuth ? "on" : "off"],
                  ["WhatsApp alerts", m.health.integrations.whatsappAlerts ? "on" : "off"],
                  ["Phone OTP", m.health.integrations.phoneOtp],
                  ["COD", m.health.integrations.cod ? "on" : "off"],
                  ["Cart reminders", m.health.integrations.cartEmail ? "on" : "off"],
                  ["Merchant XML", m.health.integrations.merchantFeed ? "on" : "off"],
                  ["Owner MFA", m.health.integrations.ownerMfa ? "on" : "off"],
                  ["VAPID subject", m.health.integrations.vapidSubject ? "on" : "off"],
                ].map(([label, state]) => (
                  <p key={label} className="entry" style={{ margin: "4px 0" }}>
                    <span>{label}</span>
                    <span className={"badge " + (state === "off" ? "warn" : "")}>
                      {String(state).toUpperCase()}
                    </span>
                  </p>
                ))}
              </div>
            )}
            {m.health.backupError && (
              <button
                className="outline"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      hi
                        ? "पुराना बैकअप अलर्ट हटाएँ?"
                        : "Clear stale backup warning? (Safe when using Turso backups.)",
                    )
                  )
                    save({ action: "clearBackupError" });
                }}
              >
                {hi ? "बैकअप चेतावनी हटाएँ" : "Clear backup warning"}
              </button>
            )}
          </div>
        )}
      </>
    );
  return null;
}
export function Insights({ sales }) {
  const map = new Map();
  for (const o of sales)
    for (const l of o.lines) {
      const v = map.get(l.id) || { qty: 0, value: 0 };
      v.qty += l.units;
      v.value += l.units * l.price;
      map.set(l.id, v);
    }
  return (
    !!sales.length && (
      <details className="desk">
        <summary>Top products before discounts</summary>
        <p>
          Average order ·{" "}
          {money(
            Math.round(sales.reduce((a, o) => a + o.total, 0) / sales.length),
          )}
        </p>
        {[...map]
          .sort((a, b) => b[1].value - a[1].value)
          .slice(0, 10)
          .map(([id, v]) => (
            <p key={id}>
              {id} · {v.qty} · {money(v.value)}
            </p>
          ))}
      </details>
    )
  );
}
