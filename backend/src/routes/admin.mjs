import { push, disconnect } from "../services/push.mjs";
import { identity } from "../services/members.mjs";
import { dashboard, manage, teamData } from "../services/management.mjs";
import {
  authenticate,
  history,
  logout,
  mfa,
  record,
  signed,
} from "../services/access.mjs";
import { owner, db, transaction } from "../db.mjs";
import { origin, online } from "../config.mjs";
import { requireValue, check } from "../validation.mjs";
import { products, saveProduct } from "../services/catalog.mjs";
import {
  settings,
  saveSettings,
  saveSpotlight,
} from "../services/settings.mjs";
import { operations, updateOrder, cancelPending } from "../services/orders.mjs";

const clientIp = (req) =>
  String(req.headers["x-forwarded-for"] || "")
    .split(",")[0]
    .trim() ||
  req.socket?.remoteAddress ||
  "";

async function body(req, max = 16384) {
  check(
    req.method === "POST" &&
      /^application\/json(?:;|$)/i.test(req.headers["content-type"] || "") &&
      req.headers.origin ===
        (req.phoneOrigin || origin || "http://" + req.headers.host),
  );
  let raw = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    raw += chunk;
    check(raw.length <= max);
  }
  return JSON.parse(raw);
}

export async function admin(req, res, send) {
  const urlObj = new URL(req.url, "http://localhost");
  const path = urlObj.pathname.slice(11);
  const current = req.headers.cookie
    ?.split(/;\s*/)
    .find((x) => x.startsWith("lkb="))
    ?.slice(4);
  if (path === "team") {
    const input = await body(req, 200000);
    return send(await teamData(await identity(req, res, input, true), input));
  }
  if (path === "session" && req.method === "GET")
    return send({ setup: !(await owner()), signed: await signed(current), mfa });
  if (path === "login")
    return send(await authenticate(req, res, current, await body(req, 2048)));
  if (!(await signed(current))) {
    await record("Denied admin access", path.slice(0, 40), {
      actor: "anonymous",
      ip: clientIp(req),
    }).catch(() => {});
    res.statusCode = 401;
    return send({ error: "Sign in again." });
  }
  if (path.startsWith("review/") && req.method === "GET") {
    const mediaId = path.slice(7);
    check(/^[a-zA-Z0-9_-]{1,64}$/.test(mediaId));
    const photo = await db
      .prepare(
        "SELECT image FROM photos JOIN review_media ON photo=photos.id WHERE id=?",
      )
      .get("/photos/" + mediaId);
    check(photo);
    res.setHeader("Content-Type", "image/jpeg");
    return res.end(photo.image);
  }
  if (path === "data" && req.method === "GET") {
    const rawLimit = urlObj.searchParams.get("limit");
    const rawOffset = urlObj.searchParams.get("offset");
    const totalOrders = (await db.prepare("SELECT count(*) n FROM orders").get()).n;
    const orders =
      rawLimit !== null
        ? await db
            .prepare(
              "SELECT o.*, (SELECT count(*) FROM emails e WHERE e.id=o.id AND sent=0) AS pending FROM orders o ORDER BY o.rowid DESC LIMIT ? OFFSET ?",
            )
            .all(
              Math.max(1, Math.min(500, Number(rawLimit) || 100)),
              Math.max(0, Number(rawOffset) || 0),
            )
        : await db
            .prepare(
              "SELECT o.*, (SELECT count(*) FROM emails e WHERE e.id=o.id AND sent=0) AS pending FROM orders o ORDER BY o.rowid DESC",
            )
            .all();
    return send({
      totalOrders,
      management: await dashboard(),
      security: { mfa, events: await history() },
      settings: await settings(),
      products: await products(),
      orders: orders.map((r) => ({
        ...adminDetails(r.details),
        mailPending: r.pending,
        id: r.id,
        status: r.status,
      })),
    });
  }
  const data = await body(
    req,
    ["settings", "product"].includes(path)
      ? 16500000
      : path === "manage"
        ? 200000
        : 16384,
  );
  check(await signed(current));
  if (path === "push") return send(await push("owner", data));
  if (path === "logout") await disconnect("owner", data.device);
  if (path === "manage") return send(await manage(data, () => signed(current)));
  if (path === "password")
    return send(await authenticate(req, res, current, data, true));
  if (path === "sample-visibility") {
    requireValue(
      !online && typeof data.visible === "boolean",
      "Sample controls are for preview only.",
    );
    await transaction(async () => {
      for (const p of (await products()).filter((p) => p.sample)) {
        await db.prepare("UPDATE inventory SET data=? WHERE id=?").run(
          JSON.stringify({
            ...p,
            active: data.visible,
            version: p.version + 1,
          }),
          p.id,
        );
      }
    });
  } else if (path === "retry-mail") {
    requireValue(
      typeof data.id === "string" && data.id.trim(),
      "Choose an order to retry email.",
    );
    const updated = await db
      .prepare("UPDATE emails SET attempts=0 WHERE id=? AND sent=0")
      .run(data.id.trim());
    requireValue(updated.changes > 0, "No pending emails found for this order.");
  }
  else if (path === "logout") await logout(req, res, current);
  else if (path === "spotlight") await saveSpotlight(data);
  else if (path === "settings") await saveSettings(data);
  else if (path === "product") await saveProduct(data, false);
  else if (path === "operations" && data.task === "cancel-pending")
    await cancelPending({
      id: data.id,
      ownerOverride: true,
      force: data.force === true,
    });
  else if (path === "operations") await operations(data);
  else if (path === "order") await updateOrder(data);
  else throw Error();
  if (path !== "logout")
    await record(
      {
        "sample-visibility": "Updated sample visibility",
        "retry-mail": "Retried email",
        settings: "Published store settings",
        spotlight: "Updated home slider",
        product: "Saved product",
        operations:
          data.task === "refund"
            ? "Requested refund"
            : data.task === "cancel-pending"
              ? data.force === true
                ? "Force-cancelled pending order"
                : "Cancelled pending order"
              : "Requested shipment",
        order: "Order marked " + data.next,
      }[path],
      ["order", "operations", "product", "retry-mail"].includes(path)
        ? data.id
        : null,
      {
        actor: "owner",
        ip: clientIp(req),
        ...(path === "product"
          ? { meta: { price: data.price, active: data.active } }
          : path === "order"
            ? { meta: { from: data.status, to: data.next } }
            : {}),
      },
    );
  return send({ ok: true });
}

function adminDetails(raw) {
  const { url, requestId, policies, ...details } = JSON.parse(raw);
  return details;
}
