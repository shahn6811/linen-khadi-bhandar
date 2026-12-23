import { db, transaction } from "../db.mjs";
import { mode, origin } from "../config.mjs";
import {
  reversePickup,
  payoutLink,
  reminderEmail,
} from "../integrations/providers.mjs";
import { change } from "./operations.mjs";
import { settings } from "./settings.mjs";
import { products } from "./catalog.mjs";
import { requireValue as need } from "../validation.mjs";
import { randomUUID } from "node:crypto";
import { join, dirname } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { database, validateLocation } from "../paths.mjs";
const env = process.env,
  demo = mode === "demo";
const load = async (id) =>
  await db.prepare("SELECT c.*,o.details,o.status FROM cases c JOIN orders o ON o.id=c.oid WHERE c.id=?").get(id);
const job = async (id, kind) =>
  await db.prepare("SELECT * FROM service_jobs WHERE cid=? AND kind=?").get(id, kind);
const mark = async (id, kind, state, ref = "") =>
  await db.prepare("UPDATE service_jobs SET state=?,ref=?,updated=unixepoch() WHERE cid=? AND kind=?").run(state, ref, id, kind);
const enabled = () =>
  mode === "live" &&
  env.ENABLE_COD_REFUNDS === "yes" &&
  env.RZX_KEY_ID &&
  env.RZX_KEY_SECRET &&
  env.RZX_ACCOUNT;
export async function pickup(id) {
  const c = await load(id);
  if (
    !c ||
    c.state !== "approved" ||
    c.status !== "delivered" ||
    c.kind === "cancel" ||
    !(demo || (mode === "live" && env.ENABLE_REVERSE === "yes"))
  )
    return;
  if (
    !(await db
      .prepare(
        "UPDATE service_jobs SET state='sending',updated=unixepoch() WHERE cid=? AND kind='pickup' AND state='queued'",
      )
      .run(id)).changes
  )
    return;
  try {
    const ref = demo
      ? "PREVIEW-" + id.slice(0, 8)
      : await reversePickup(c, JSON.parse(c.details));
    await mark(id, "pickup", demo ? "simulated" : "scheduled", ref);
  } catch {
    await mark(id, "pickup", "review", "R" + id.replaceAll("-", "").slice(0, 19));
  }
}
export async function refundRequest({ id, note = "", inspected, reference }) {
  const c = await load(id),
    d = c && JSON.parse(c.details);
  need(
    c?.kind === "return" &&
      c.state === "approved" &&
      c.status === "delivered" &&
      d.cod &&
      d.mode === mode &&
      inspected === true &&
      typeof note === "string" &&
      note.length <= 240,
    "Check inspected COD return.",
  );
  need(
    demo ||
      (enabled() &&
        (await db.prepare(
          "SELECT 1 FROM verified_emails WHERE member=? AND lower(email)=lower(?)",
        ).get(d.member, d.email))),
    "Check payout configuration and original verified email.",
  );
  const old = await job(id, "refund");
  if (old) {
    need(
      !demo &&
        old.state === "review" &&
        typeof reference === "string" &&
        /^poutlk_[a-zA-Z0-9]+$/.test(reference),
      "Check existing payout.",
    );
    await mark(id, "refund", "pending", reference);
  } else
    await transaction(async () => {
      await db.prepare("INSERT INTO service_jobs(cid,kind,state) VALUES(?,'refund','queued')").run(id);
      await db.prepare("UPDATE cases SET note=? WHERE id=?").run(note.trim(), id);
    });
  await payout(id);
}
async function payout(id) {
  const c = await load(id),
    j = await job(id, "refund");
  if (!c || c.state !== "approved" || c.status !== "delivered" || !j) return;
  if (j.state === "processed") {
    await change({ action: "case", id, next: "completed", note: c.note });
    return;
  }
  if (!demo && !enabled()) return;
  if (
    !(await db
      .prepare(
        "UPDATE service_jobs SET state='sending',updated=unixepoch() WHERE cid=? AND kind='refund' AND state IN ('queued','pending')",
      )
      .run(id)).changes
  )
    return;
  let result;
  try {
    result = demo
      ? { state: "processed", ref: "PREVIEW-" + id.slice(0, 8) }
      : await payoutLink(c, JSON.parse(c.details), j.ref);
  } catch (error) {
    await mark(id, "refund", j.ref && !error.mismatch ? "pending" : "review", j.ref);
    return;
  }
  await mark(id, "refund", result.state, result.ref);
  if (result.state === "processed")
    await change({ action: "case", id, next: "completed", note: c.note });
}
export async function reminders() {
  if (!demo && !(mode === "live" && env.ENABLE_CART_EMAIL === "yes")) return;
  const store = await settings();
  if (store.paused) return;
  const rows = await db
    .prepare(
      `SELECT p.*,c.touched,c.items FROM carts c JOIN cart_consent p USING(member) JOIN verified_emails v ON v.member=p.member AND v.email=p.email
 WHERE c.touched BETWEEN unixepoch()-86400 AND unixepoch()-1800 AND c.touched>=p.since AND p.last<unixepoch()-86400 AND p.last<c.touched
 AND NOT EXISTS(SELECT 1 FROM orders WHERE json_extract(details,'$.member')=c.member AND status NOT IN ('failed','expired','cancelled') AND unixepoch(json_extract(details,'$.date'))>=c.touched)
 ORDER BY c.touched LIMIT 25`,
    )
    .all();
  if (!rows.length) return;
  const catalog = new Map(
    (await products())
      .filter((p) => p.active)
      .map((p) => [p.id, p]),
  );
  for (const r of rows) {
    const items = JSON.parse(r.items).filter((l) => {
      const p = catalog.get(l.id);
      return (
        p?.options.includes(l.option) &&
        (p.fabric
          ? p.stock.roll >= Number(l.option) * l.qty
          : p.stock[l.option] >= l.qty)
      );
    });
    if (!items.length) {
      await db.prepare(
        "UPDATE cart_consent SET last=unixepoch(),state='unavailable' WHERE member=?",
      ).run(r.member);
      continue;
    }
    if (
      !(await db
        .prepare(
          "UPDATE cart_consent SET last=unixepoch(),state='review' WHERE member=? AND email=? AND last=? AND EXISTS(SELECT 1 FROM carts WHERE member=? AND touched=? AND items=?) AND NOT EXISTS(SELECT 1 FROM orders WHERE json_extract(details,'$.member')=? AND unixepoch(json_extract(details,'$.date'))>=?)",
        )
        .run(
          r.member,
          r.email,
          r.last,
          r.member,
          r.touched,
          r.items,
          r.member,
          r.touched,
        )).changes
    )
      continue;
    const hi = r.lang === "hi",
      subject =
        store.brand + (hi ? " · आपका बैग सहेजा गया है" : " · Your bag is saved");
    const text = [
      hi
        ? "खरीदने से पहले कीमत और स्टॉक जाँचें।"
        : "Sign in to review current prices and stock.",
      ...items.map((l) => catalog.get(l.id).name + " × " + l.qty),
      (origin || "http://127.0.0.1:4174") + "/shop/",
      hi
        ? "ईमेल बंद करें · मेरा खाता → सूचनाएँ"
        : "Stop reminders in My account → Notifications.",
    ].join("\n");
    try {
      if (demo) {
        const path =
          env.LKB_TEST_MAILBOX ||
          (database !== ":memory:" && join(dirname(database), "preview-mail"));
        if (!path) continue;
        validateLocation(path);
        mkdirSync(path, { recursive: true, mode: 0o700 });
        writeFileSync(
          join(path, "lkb-" + randomUUID() + ".txt"),
          ["Private demo • No email sent", r.email, subject, text].join("\n"),
          { flag: "wx", mode: 0o600 },
        );
      } else
        await reminderEmail(
          r.email,
          subject,
          text,
          "cart-" + r.member + "-" + r.touched,
        );
      await db.prepare("UPDATE cart_consent SET state=? WHERE member=?").run(
        demo ? "preview" : "accepted",
        r.member,
      );
    } catch {
      console.error("Cart reminder needs review");
    }
  }
}
let running = false;
export async function automate() {
  if (running) return;
  running = true;
  try {
    for (const j of await db
      .prepare(
        "SELECT j.* FROM service_jobs j JOIN cases c ON c.id=j.cid WHERE c.state='approved' AND (j.state='queued' OR (j.kind='refund' AND j.state IN ('pending','processed') AND j.updated<=unixepoch()-60)) ORDER BY updated LIMIT 20",
      )
      .all()) {
      if (j.kind === "pickup") await pickup(j.cid);
      else await payout(j.cid);
    }
    await reminders();
  } finally {
    running = false;
  }
}
export async function startAutomation() {
  await db.exec("UPDATE service_jobs SET state='review' WHERE state='sending'");
  const tick = () =>
    automate().catch(() => console.error("Review service jobs"));
  tick();
  setInterval(tick, 60000).unref();
}
