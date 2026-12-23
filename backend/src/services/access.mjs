import { randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { owner, db, transaction } from "../db.mjs";
import { origin, mode } from "../config.mjs";
import { requireValue } from "../validation.mjs";
import { readKey, verifiedStep } from "./totp.mjs";

const derive = promisify(scrypt);
const key = readKey(process.env.ADMIN_TOTP_FILE);
export const mfa = !!key;
const sessions = new Map();
const maxAge = mode === "live" ? 14400 : 28800;
let attempts = [],
  authenticating = false;
export async function record(event, reference = null) {
  await db.prepare("INSERT INTO audit(at,event,reference) VALUES(?,?,?)").run(
    new Date().toISOString(),
    event,
    reference,
  );
  await db.exec("DELETE FROM audit WHERE id <= (SELECT max(id)-2000 FROM audit)");
}
export async function history() {
  return await db
    .prepare("SELECT at,event,reference FROM audit ORDER BY id DESC LIMIT 20")
    .all();
}
export function signed(token) {
  return sessions.get(token) > Date.now();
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
  sessions.delete(current);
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
  // Upgrade earlier scrypt hashes on the next successful sign-in.
  return derive(
    password,
    salt,
    64,
    salt.startsWith("v2:")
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
    change ? user && signed(current) : setup === !user,
    "Reload this page to sign in.",
  );
  requireValue(
    user || (!origin && !req.phoneOrigin && mode === "demo"),
    "Create the owner locally.",
  );
  attempts = attempts.filter((t) => t > Date.now() - 60000);
  requireValue(
    !authenticating && attempts.length < 6,
    "Please wait before trying again.",
  );
  validPassword(password);
  if (change) {
    validPassword(newPassword);
    requireValue(newPassword !== password, "Choose a different password.");
  }
  authenticating = true;
  attempts.push(Date.now());
  try {
    const accepted =
      !user || timingSafeEqual(user.hash, await hash(password, user.salt));
    const last = Number(
      (await db.prepare("SELECT value FROM runtime WHERE key='lastOtp'").get())
        ?.value ?? -1,
    );
    const step = key ? verifiedStep(key, code, last) : null;
    if (!accepted || (key && step === null)) {
      await record("Sign-in check failed");
      requireValue(
        false,
        mfa
          ? "Check your password and use a fresh authenticator code."
          : "Incorrect password.",
      );
    }
    const upgrade = change || !user || !user.salt.startsWith("v2:");
    const salt = "v2:" + randomUUID();
    const nextHash = upgrade
      ? await hash(change ? newPassword : password, salt)
      : null;
    if (change) requireValue(signed(current), "Sign in again.");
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
      );
    });
    attempts = [];
    if (change) {
      sessions.clear();
      await db.prepare("DELETE FROM subscriptions WHERE audience='owner'").run();
    }
    for (const [id, until] of sessions)
      if (until <= Date.now()) sessions.delete(id);
    sessions.delete(current);
    while (sessions.size >= 5) sessions.delete(sessions.keys().next().value);
    const token = randomUUID();
    sessions.set(token, Date.now() + maxAge * 1000);
    cookie(req, res, token);
    return { signed: true, mfa };
  } finally {
    authenticating = false;
  }
}
