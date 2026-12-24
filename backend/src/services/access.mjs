import { randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { owner, db, transaction } from "../db.mjs";
import { origin, mode } from "../config.mjs";
import { requireValue } from "../validation.mjs";
import { readKey, verifiedStep } from "./totp.mjs";

const derive = promisify(scrypt);
const key = readKey(process.env.ADMIN_TOTP_FILE);
export const mfa = !!key;
const maxAge = mode === "live" ? 14400 : 28800;
let authenticating = false;
const reqIp = (req) =>
  String(req?.headers?.["x-forwarded-for"] || "")
    .split(",")[0]
    .trim() ||
  req?.socket?.remoteAddress ||
  "";
function scrubMeta(meta) {
  if (!meta || typeof meta !== "object") return null;
  const out = {};
  for (const [k, v] of Object.entries(meta)) {
    if (/password|token|secret|code|auth|key|cookie/i.test(k)) continue;
    out[k] = typeof v === "string" ? v.slice(0, 120) : v;
  }
  return Object.keys(out).length ? JSON.stringify(out) : null;
}
export async function record(event, reference = null, info = {}) {
  await db
    .prepare("INSERT INTO audit(at,event,reference,actor,ip,meta) VALUES(?,?,?,?,?,?)")
    .run(
      new Date().toISOString(),
      event,
      reference,
      typeof info.actor === "string" ? info.actor.slice(0, 40) : null,
      typeof info.ip === "string" ? info.ip.slice(0, 64) : null,
      scrubMeta(info.meta),
    );
  await db.exec("DELETE FROM audit WHERE id <= (SELECT max(id)-2000 FROM audit)");
}
export async function history(limit = 50) {
  return await db
    .prepare("SELECT at,event,reference FROM audit ORDER BY id DESC LIMIT ?")
    .all(Math.max(1, Math.min(200, Number(limit) || 50)));
}
export async function signed(token) {
  if (!token) return false;
  const row = await db
    .prepare("SELECT expires FROM sessions WHERE token=? AND kind='owner'")
    .get(token);
  return !!row && row.expires > Date.now();
}
function cookie(req, res, token) {
  res.setHeader(
    "Set-Cookie",
    "lkb=" +
      token +
      "; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=" +
      (token ? maxAge : 0) +
      (origin || req.phoneOrigin ? "; Secure" : ""),
  );
}
export async function logout(req, res, current) {
  if (current)
    await db
      .prepare("DELETE FROM sessions WHERE token=? AND kind='owner'")
      .run(current);
  cookie(req, res, "");
  await record("Signed out");
}
export function validPassword(value) {
  requireValue(
    typeof value === "string" && value.length >= 12 && value.length <= 128,
    "Use a password of 12 to 128 characters.",
  );
}
export function hash(password, salt) {
  // v3 keeps scrypt memory safe on small containers while verifying older hashes.
  return derive(
    password,
    salt,
    64,
    salt.startsWith("v3:")
      ? { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
      : salt.startsWith("v2:")
        ? { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }
        : {},
  );
}
export async function authenticate(
  req,
  res,
  current,
  { password, setup, code, newPassword },
  change = false,
) {
  const user = await owner();
  requireValue(
    change ? user && (await signed(current)) : setup === !user,
    "Reload this page to sign in.",
  );
  requireValue(
    user || (!origin && !req.phoneOrigin && mode === "demo"),
    "Create the owner locally.",
  );
  const now = Date.now(),
    ip = reqIp(req),
    rateKey = "admin:login:" + (ip || "local"),
    globalKey = "admin:login:all";
  const rl = await db
    .prepare("SELECT count,until FROM rate_limits WHERE key=?")
    .get(rateKey);
  const grl = await db
    .prepare("SELECT count,until FROM rate_limits WHERE key=?")
    .get(globalKey);
  const count = rl && rl.until > now ? rl.count : 0;
  const gcount = grl && grl.until > now ? grl.count : 0;
  requireValue(
    !authenticating && count < 6 && gcount < 40,
    "Please wait before trying again.",
  );
  validPassword(password);
  if (change) {
    validPassword(newPassword);
    requireValue(newPassword !== password, "Choose a different password.");
  }
  authenticating = true;
  await db
    .prepare("INSERT OR REPLACE INTO rate_limits VALUES(?,?,?,?)")
    .run(rateKey, count + 1, now, rl && rl.until > now ? rl.until : now + 60000);
  await db
    .prepare("INSERT OR REPLACE INTO rate_limits VALUES(?,?,?,?)")
    .run(globalKey, gcount + 1, now, grl && grl.until > now ? grl.until : now + 60000);
  try {
    const accepted =
      !user || timingSafeEqual(user.hash, await hash(password, user.salt));
    const last = Number(
      (await db.prepare("SELECT value FROM runtime WHERE key='lastOtp'").get())
        ?.value ?? -1,
    );
    const step = key ? verifiedStep(key, code, last) : null;
    if (!accepted || (key && step === null)) {
      await record("Sign-in check failed", null, { actor: "anonymous", ip });
      requireValue(
        false,
        mfa
          ? "Check your password and use a fresh authenticator code."
          : "Incorrect password.",
      );
    }
    const upgrade = change || !user || !user.salt.startsWith("v3:");
    const salt = "v3:" + randomUUID();
    const nextHash = upgrade
      ? await hash(change ? newPassword : password, salt)
      : null;
    if (change) requireValue(await signed(current), "Sign in again.");
    await transaction(async () => {
      if (upgrade)
        await db.prepare("INSERT OR REPLACE INTO owner VALUES(1,?,?)").run(
          salt,
          nextHash,
        );
      if (key)
        await db.prepare("INSERT OR REPLACE INTO runtime VALUES('lastOtp',?)").run(
          String(step),
        );
      await record(
        change
          ? "Password changed and devices signed out"
          : user
            ? "Signed in"
            : "Owner created",
        null,
        { actor: "owner", ip },
      );
    });
    await db.prepare("DELETE FROM rate_limits WHERE key=?").run(rateKey);
    if (change) {
      await db.prepare("DELETE FROM sessions WHERE kind='owner'").run();
      await db.prepare("DELETE FROM subscriptions WHERE audience='owner'").run();
    }
    const now = Date.now();
    await db
      .prepare("DELETE FROM sessions WHERE expires<=?")
      .run(now);
    if (current)
      await db
        .prepare("DELETE FROM sessions WHERE token=? AND kind='owner'")
        .run(current);
    const activeSessions = await db
      .prepare(
        "SELECT token FROM sessions WHERE kind='owner' ORDER BY expires ASC",
      )
      .all();
    while (activeSessions.length >= 10) {
      const oldest = activeSessions.shift();
      await db.prepare("DELETE FROM sessions WHERE token=?").run(oldest.token);
    }
    const token = randomUUID();
    await db
      .prepare("INSERT INTO sessions VALUES(?,?,?,?)")
      .run(token, "owner", null, now + maxAge * 1000);
    cookie(req, res, token);
    return { signed: true, mfa };
  } finally {
    authenticating = false;
  }
}
