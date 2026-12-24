import { startAutomation } from "./services/automation.mjs";
import { metrics } from "./services/operations.mjs";
import { startMaintenance } from "./services/maintenance.mjs";
import { discovery, metadata } from "./services/discovery.mjs";
import { gzipSync } from "node:zlib";
const assets = new Map();
import { drain } from "./services/push.mjs";
import { cleanMailbox } from "./services/recovery.mjs";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { db, client, owner } from "./db.mjs";
import { frontend, permit } from "./paths.mjs";
import { origin, mode, port, online } from "./config.mjs";
import { check } from "./validation.mjs";
import { assertEnvironment } from "./launch.mjs";
import { dispatch, sync, refund } from "./services/orders.mjs";
import { admin } from "./routes/admin.mjs";
import { storefront } from "./routes/storefront.mjs";

const [action, id, key, value] = process.argv.slice(2);
if (online && action)
  throw Error("Use the authenticated dashboard for gateway mode.");
if (mode === "live") await assertEnvironment(db, mode);
if (action === "orders")
  console.dir(
    (await db.prepare("SELECT * FROM orders").all()).map((r) => ({
      ...r,
      details: JSON.parse(r.details),
    })),
    { depth: null },
  );
else if (action === "refund") await refund(id);
else if (action === "stock") {
  if (id) {
    check(
      Number.isSafeInteger(+value * (key === "roll" ? 2 : 1)) && +value >= 0,
    );
    check(
      (
        await db
          .prepare("UPDATE stock SET qty=? WHERE sku=? AND variant=?")
          .run(+value, id, key)
      ).changes,
    );
  }
  console.table(await db.prepare("SELECT * FROM stock").all());
} else {
  const files = new Map(
    [
      "shop.webmanifest",
      "manager.webmanifest",
      "sw.js",
      "shop192.png",
      "shop512.png",
      "manager192.png",
      "manager512.png",
      "offline.html",
      "mobile.css",
      "index.html",
      "app.js",
      "scanner.js",
      "style.css",
      "admin.css",
      "admin.js",
      "fonts.css",
      "mark.svg",
      "dm-sans.woff2",
      "display.woff2",
      "display-italic.woff2",
      "lora.woff2",
      "italic.woff2",
    ].map((name) => ["/" + name, name]),
  );
  files.set("/", "index.html");
  files.set("/shop/", "index.html");
  files.set("/admin/", "admin.html");
  await startAutomation();
  files.set("/admin", "admin.html");
  const timers = [];
  if (online) {
    await db.exec(
      "UPDATE messages SET delivery='review' WHERE delivery='sending'",
    );
    await db
      .prepare("UPDATE orders SET status='packed' WHERE status='submitting'")
      .run();
    const tick = () =>
      Promise.all([dispatch(), sync()]).catch(() =>
        console.error("Reconciliation failed"),
      );
    tick();
    timers.push(setInterval(tick, 30000).unref());
  }

  const server = createServer(
    { requestTimeout: 60000, headersTimeout: 15000, keepAliveTimeout: 5000 },
    async (req, res) => {
      metrics.requests++;
      const requestId = randomUUID();
      const started = Date.now();
      res.setHeader("x-request-id", requestId);
      res.once("finish", () => {
        const durationMs = Date.now() - started;
        if (res.statusCode >= 500 || durationMs >= 2000) {
          if (res.statusCode >= 500) {
            metrics.failures++;
            metrics.latest = new Date().toISOString();
          }
          console.error(
            JSON.stringify({
              level: res.statusCode >= 500 ? "error" : "warn",
              requestId,
              method: req.method,
              path: req.url.split("?")[0],
              status: res.statusCode,
              durationMs,
            }),
          );
        }
      });
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
      );
      res.setHeader(
        "Permissions-Policy",
        "camera=(self), microphone=(self), geolocation=(), payment=()",
      );
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      if (
        mode !== "live" ||
        req.url.startsWith("/api/") ||
        req.url.startsWith("/admin")
      )
        res.setHeader("X-Robots-Tag", "noindex, nofollow");
      const send = (data) => {
        const json = JSON.stringify(data);
        if (
          json.length >= 1024 &&
          /\bgzip\b/.test(req.headers["accept-encoding"] || "")
        ) {
          res.setHeader("Content-Encoding", "gzip");
          res.setHeader("Vary", "Accept-Encoding");
          return res.end(gzipSync(json));
        }
        return res.end(json);
      };
      try {
        if (!["GET", "HEAD", "POST"].includes(req.method)) {
          res.statusCode = 405;
          return res.end();
        }
        if (
          req.method === "POST" &&
          !req.url.startsWith("/api/admin/") &&
          ![
            "/api/member",
            "/api/coupon",
            "/api/orders",
            "/api/orders/cancel-pending",
            "/webhooks/razorpay",
          ].includes(req.url)
        ) {
          res.statusCode = 405;
          return res.end();
        }
        const local = ["127.0.0.1:" + port, "localhost:" + port].includes(
          req.headers.host,
        );
        if (
          !origin &&
          !online &&
          (!local || req.headers["tailscale-user-login"])
        ) {
          const conf = JSON.parse(readFileSync(permit, "utf8"));
          check(
            (await owner()) &&
              conf.until > Date.now() &&
              conf.login &&
              conf.login === req.headers["tailscale-user-login"] &&
              conf.host === req.headers.host,
          );
          req.phoneOrigin = "https://" + conf.host;
        } else {
          check(origin ? req.headers.host === new URL(origin).host : local);
        }

        if (await discovery(req, res)) return;
        if (req.url.startsWith("/api/admin/"))
          return await admin(req, res, send);
        if (req.url === "/ready" && req.method === "GET") {
          const ok = (await db.prepare("SELECT 1 AS ok").get())?.ok === 1;
          res.statusCode = ok ? 200 : 503;
          return send({ ok });
        }
        if (
          req.url === "/health" ||
          ["/api/", "/webhooks/", "/photos/"].some((prefix) =>
            req.url.startsWith(prefix),
          )
        )
          return await storefront(req, res, send);
        if (process.env.API_ONLY === "1") {
          res.statusCode = 404;
          return res.end();
        }
        const pathname = req.url.split("?")[0];
        const chunkMatch = /^\/([A-Za-z][A-Za-z0-9]{0,24}-[A-Z0-9]{6,16}\.js)$/.exec(pathname);
        const f =
          files.get(pathname) ||
          (chunkMatch && existsSync(join(frontend, chunkMatch[1]))
            ? chunkMatch[1]
            : null);
        if (
          mode !== "live" ||
          f === "admin.html" ||
          req.url.startsWith("/api/")
        )
          res.setHeader("X-Robots-Tag", "noindex, nofollow");
        if (!f) {
          res.writeHead(404);
          return res.end();
        }
        const wantsGzip = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
        const compress = /\.(css|js)$/.test(f) && wantsGzip;
        const key = f + (compress ? ".gz" : "");
        if (!assets.has(key)) {
          const input = readFileSync(join(frontend, f));
          assets.set(key, compress ? gzipSync(input) : input);
        }
        let bytes =
          f === "index.html"
            ? await metadata(assets.get(key), req.url, res)
            : assets.get(key);
        const gzipHtml =
          f === "index.html" && wantsGzip && bytes.length >= 1024;
        if (gzipHtml) bytes = gzipSync(bytes);
        if (/\.(woff2|svg|png|webmanifest)$/.test(f))
          res.setHeader("Cache-Control", "public, max-age=86400");
        else if (chunkMatch)
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        else if (/\.(css|js)$/.test(f))
          res.setHeader("Cache-Control", "public, max-age=300");
        if (compress || gzipHtml) res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader(
          "Content-Type",
          {
            html: "text/html; charset=utf-8",
            js: "text/javascript",
            css: "text/css",
            woff2: "font/woff2",
            svg: "image/svg+xml",
            png: "image/png",
            webmanifest: "application/manifest+json",
          }[f.split(".").pop()],
        );
        res.end(bytes);
      } catch (e) {
        const operational =
          e.code?.startsWith("ERR_SQLITE") ||
          e.code?.startsWith("SQLITE_") ||
          (e.code === "ENOENT" &&
            !req.url.startsWith("/api/") &&
            !req.url.startsWith("/photos/"));
        if (operational)
          console.error(
            JSON.stringify({
              level: "error",
              requestId,
              code: e.code,
              path: req.url.split("?")[0],
            }),
          );
        res.statusCode = operational ? 503 : 400;
        send({
          error: e.message?.startsWith("Admin: ")
            ? e.message.slice(7)
            : e.public || /^(Check |Test payment|Stock changed)/.test(e.message)
              ? e.message
              : "Unable to process request.",
        });
      }
    },
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      for (const id of timers) clearInterval(id);
      const timer = setTimeout(() => process.exit(0), 10000);
      timer.unref();
      server.close(() => {
        Promise.resolve(client.close?.()).finally(() => {
          clearTimeout(timer);
          process.exitCode = 0;
        });
      });
    });
  timers.push(
    setInterval(
      () => drain().catch(() => console.error("Push queue unavailable")),
      5000,
    ).unref(),
  );
  timers.push(
    setInterval(async () => {
      try {
        await cleanMailbox();
      } catch {
        console.error("Mailbox unavailable");
      }
    }, 60000).unref(),
  );
  server.on("listening", startMaintenance);
  server.listen(port, "0.0.0.0", () =>
    console.log(
      "Shop listening at http://127.0.0.1:" + (process.env.PORT || 4174),
    ),
  );
}