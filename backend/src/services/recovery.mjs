import {
  randomInt,
  randomUUID,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import {
  mkdirSync,
  writeFileSync,
  unlinkSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { database, validateLocation } from "../paths.mjs";
import { mode } from "../config.mjs";
import { db, transaction } from "../db.mjs";
import { requireValue as need } from "../validation.mjs";
import { hash, validPassword } from "./access.mjs";
import { endCustomerSessions } from "./members.mjs";

const demo = mode === "demo";
const outbox =
  demo &&
  (process.env.LKB_TEST_MAILBOX ||
    (database !== ":memory:" && join(dirname(database), "preview-mail")));
if (outbox) validateLocation(outbox);
const oneTimeKey = randomBytes(32);
const ttl = 10 * 60000,
  windowMs = 60 * 60000;
const throttles = new Map(),
  pending = new Map();
function digest(id, value) {
  return createHmac("sha256", oneTimeKey)
    .update(id + "|" + value)
    .digest();
}
export async function verifiedEmail(id) {
  return (await db.prepare("SELECT email FROM verified_emails WHERE member=?").get(id))
    ?.email;
}
function discard(key) {
  const c = pending.get(key);
  if (c?.file) {
    try {
      unlinkSync(c.file);
    } catch {}
  }
  pending.delete(key);
}
function purge() {
  for (const [k, c] of pending) if (c.until <= Date.now()) discard(k);
  for (const [k, c] of throttles)
    if (c.until <= Date.now()) throttles.delete(k);
}
export function cleanMailbox() {
  purge();
  if (!outbox) return;
  mkdirSync(outbox, { recursive: true, mode: 0o700 });
  for (const f of readdirSync(outbox)) {
    if (!/^lkb-[a-f0-9-]{36}\.txt$/.test(f)) continue;
    const file = join(outbox, f);
    try {
      if (statSync(file).mtimeMs + ttl < Date.now()) unlinkSync(file);
    } catch {}
  }
}
function allow(key, max, delay) {
  const now = Date.now(),
    v = throttles.get(key) || { until: now + windowMs, count: 0, last: 0 };
  if (v.count >= max || now - v.last < delay || throttles.size >= 5000)
    return false;
  v.last = now;
  v.count++;
  throttles.set(key, v);
  return true;
}
async function deliver(challenge, code, hi) {
  const verify = challenge.purpose === "verify";
  const subject =
    challenge.purpose === "signin"
      ? hi
        ? "लॉगिन कोड"
        : "Your sign-in code"
      : hi
        ? verify
          ? "ईमेल की पुष्टि"
          : "पासवर्ड बदलें"
        : verify
          ? "Verify your email"
          : "Reset your password";
  const text = hi
    ? "आपका कोड " +
      code +
      " है। यह 10 मिनट तक मान्य है। इसे किसी से साझा न करें। अगर आपने अनुरोध नहीं किया है तो इस संदेश को अनदेखा करें।"
    : "Your code is " +
      code +
      ". It expires in 10 minutes. Do not share this code. If you did not request it, ignore this message.";
  if (demo) {
    need(outbox, "Mailbox unavailable.");
    cleanMailbox();
    challenge.file = join(outbox, "lkb-" + challenge.id + ".txt");
    writeFileSync(
      challenge.file,
      ["Private demo • No email sent", challenge.email, subject, text].join(
        "\n",
      ),
      { mode: 0o600, flag: "wx" },
    );
    return;
  }
  const { RESEND_API_KEY, MAIL_FROM, TEST_EMAIL } = process.env;
  need(
    RESEND_API_KEY &&
      MAIL_FROM &&
      (mode !== "test" || challenge.email === TEST_EMAIL?.trim().toLowerCase()),
    "Mailbox unavailable.",
  );
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": challenge.id,
    },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [challenge.email],
      subject: "Linen Khadi Bhandar · " + subject,
      text,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok || !(await r.json()).id) throw Error("Delivery failed");
}
const invalid = "Incorrect or expired code. Request another code.";
function verifyCode(key, email, code) {
  const entry = pending.get(key);
  need(entry && entry.until > Date.now() && entry.ready, invalid);
  if (
    typeof code !== "string" ||
    entry.email !== email ||
    !timingSafeEqual(entry.digest, digest(entry.id, code))
  ) {
    if (++entry.failures >= 5) discard(key);
    need(false, invalid);
  }
  discard(key);
  return entry;
}
const findByName = async (name) =>
  await db
    .prepare("SELECT * FROM members WHERE role='customer' AND username=?")
    .get(name);
const findById = async (id) =>
  await db
    .prepare("SELECT * FROM members WHERE role='customer' AND id=?")
    .get(id);
export async function recovery(uid, input) {
  purge();
  const { action, code, password } = input;
  const verify = action === "verifyStart" || action === "verifyFinish";
  need(
    verify || action === "resetStart" || action === "resetFinish",
    "Invalid action.",
  );
  if (verify) need(uid, "Sign in again.");
  const email = String(input.email || "")
    .trim()
    .toLowerCase();
  need(
    email.length <= 180 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    "Enter a valid email address.",
  );
  const name = String(input.username || "")
    .trim()
    .toLowerCase();
  const user = await (verify ? findById(uid) : findByName(name));
  const purpose = verify ? "verify" : "reset",
    key = purpose + ":" + user?.id;
  const result = { ok: true, preview: demo };
  if (action.endsWith("Start")) {
    const limited =
      !allow("all", 120, 0) ||
      !allow(purpose + ":" + (verify ? uid : name), 6, 30000) ||
      !allow(purpose + ":" + email, 6, 30000);
    if (verify) {
      need(!limited, "Wait 30 seconds before requesting another code.");
      validPassword(password);
      need(
        timingSafeEqual(user.digest, await hash(password, user.salt)) &&
          (await findById(uid))?.salt === user.salt,
        "Check username and password.",
      );
      need(
        !(await db
          .prepare("SELECT 1 FROM verified_emails WHERE email=? AND member<>?")
          .get(email, uid)),
        "Choose a different email address.",
      );
    } else if (limited || !user || (await verifiedEmail(user.id)) !== email)
      return result;
    discard(key);
    const pin = String(randomInt(10000000, 100000000)),
      id = randomUUID();
    const entry = {
      id,
      email,
      purpose,
      digest: digest(id, pin),
      failures: 0,
      until: Date.now() + ttl,
      salt: user.salt,
    };
    pending.set(key, entry);
    const send = deliver(entry, pin, input.lang === "hi")
      .then(() => {
        entry.ready = true;
      })
      .catch(() => {
        if (pending.get(key) === entry) discard(key);
        if (verify) need(false, "Mailbox unavailable.");
      });
    if (verify || demo) await send;
    return result;
  }
  need(user, invalid);
  const challenge = verifyCode(key, email, code);
  need(challenge.salt === user.salt, invalid);
  if (verify) {
    need(
      !(await db
        .prepare("SELECT 1 FROM verified_emails WHERE email=? AND member<>?")
        .get(email, uid)),
      "Choose a different email address.",
    );
    await db.prepare(
      "INSERT INTO verified_emails(member,email,at) VALUES(?,?,?) ON CONFLICT(member) DO UPDATE SET email=excluded.email,at=excluded.at",
    ).run(uid, email, new Date().toISOString());
    discard("reset:" + uid);
  } else {
    validPassword(password);
    const salt = "v2:" + randomUUID(),
      next = await hash(password, salt);
    await transaction(async () => {
      need(
        (await verifiedEmail(user.id)) === email &&
          (await db
            .prepare("UPDATE members SET salt=?,digest=? WHERE id=? AND salt=?")
            .run(salt, next, user.id, challenge.salt)).changes,
        invalid,
      );
      await db.prepare("DELETE FROM subscriptions WHERE audience=?").run(user.id);
    });
    discard("verify:" + user.id);
    discard("reset:" + user.id);
    await endCustomerSessions(user.id);
  }
  return result;
}

export async function emailAccess(input) {
  purge();
  const email = String(input.email || "")
    .trim()
    .toLowerCase(),
    key = "signin:" + email;
  need(
    email.length <= 180 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    "Enter a valid email address.",
  );
  if (input.action === "otpStart") {
    need(
      allow("all", 120, 0) && allow(key, 6, 30000),
      "Wait 30 seconds before requesting another code.",
    );
    discard(key);
    const id = randomUUID(),
      pin = String(randomInt(100000, 1000000));
    const entry = {
      id,
      email,
      purpose: "signin",
      digest: digest(id, pin),
      failures: 0,
      until: Date.now() + ttl,
    };
    pending.set(key, entry);
    try {
      await deliver(entry, pin, input.lang === "hi");
      entry.ready = true;
    } catch {
      if (pending.get(key) === entry) discard(key);
      need(false, "Mailbox unavailable.");
    }
    return { ok: true, preview: demo };
  }
  need(input.action === "otpFinish", invalid);
  verifyCode(key, email, input.code);
  return email;
}
