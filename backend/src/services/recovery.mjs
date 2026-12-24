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
const ttl = 10 * 60000,
  windowMs = 60 * 60000;
async function otpKey() {
  let row = await db
    .prepare("SELECT value FROM runtime WHERE key='otpKey'")
    .get();
  if (!row) {
    await db
      .prepare("INSERT OR IGNORE INTO runtime VALUES('otpKey',?)")
      .run(randomBytes(32).toString("base64"));
    row = await db
      .prepare("SELECT value FROM runtime WHERE key='otpKey'")
      .get();
  }
  return Buffer.from(row.value, "base64");
}
async function digest(id, value) {
  return createHmac("sha256", await otpKey())
    .update(id + "|" + value)
    .digest();
}
export async function verifiedEmail(id) {
  return (await db.prepare("SELECT email FROM verified_emails WHERE member=?").get(id))
    ?.email;
}
async function discard(key) {
  const c = await db
    .prepare("SELECT file FROM otp_challenges WHERE key=?")
    .get(key);
  if (c?.file) {
    try {
      unlinkSync(c.file);
    } catch {}
  }
  await db.prepare("DELETE FROM otp_challenges WHERE key=?").run(key);
}
async function purge() {
  const now = Date.now();
  const expired = await db
    .prepare("SELECT file FROM otp_challenges WHERE until<=? AND file IS NOT NULL")
    .all(now);
  for (const c of expired) {
    try {
      unlinkSync(c.file);
    } catch {}
  }
  await db.prepare("DELETE FROM otp_challenges WHERE until<=?").run(now);
  await db.prepare("DELETE FROM rate_limits WHERE until<=?").run(now);
}
export async function cleanMailbox() {
  await purge();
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
async function allow(key, max, delay) {
  const now = Date.now();
  const v = await db
    .prepare("SELECT count,last,until FROM rate_limits WHERE key=?")
    .get(key);
  if (!v || v.until <= now) {
    await db
      .prepare("INSERT OR REPLACE INTO rate_limits VALUES(?,?,?,?)")
      .run(key, 1, now, now + windowMs);
    return true;
  }
  if (v.count >= max || now - v.last < delay) return false;
  await db
    .prepare("UPDATE rate_limits SET count=count+1,last=? WHERE key=?")
    .run(now, key);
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
    RESEND_API_KEY && MAIL_FROM,
    "Mailbox unavailable.",
  );
  need(
    mode !== "test" || challenge.email === TEST_EMAIL?.trim().toLowerCase(),
    "Test mode only sends codes to TEST_EMAIL.",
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
async function verifyCode(key, email, code) {
  const entry = await db
    .prepare("SELECT * FROM otp_challenges WHERE key=?")
    .get(key);
  need(entry && entry.until > Date.now() && entry.ready, invalid);
  const expected = await digest(entry.id, code);
  if (
    typeof code !== "string" ||
    entry.email !== email ||
    !timingSafeEqual(entry.digest, expected)
  ) {
    if (entry.failures + 1 >= 5) await discard(key);
    else
      await db
        .prepare("UPDATE otp_challenges SET failures=failures+1 WHERE key=?")
        .run(key);
    need(false, invalid);
  }
  await discard(key);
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
  await purge();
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
      !(await allow("all", 120, 0)) ||
      !(await allow(purpose + ":" + (verify ? uid : name), 6, 30000)) ||
      !(await allow(purpose + ":" + email, 6, 30000));
    if (verify) {
      need(!limited, "Wait 30 seconds before requesting another code.");
      const isPasswordless =
        user?.salt?.startsWith("nopw:") ||
        !!(await db
          .prepare("SELECT 1 FROM google_identity WHERE member=?")
          .get(uid)) ||
        (!!(await db
          .prepare("SELECT 1 FROM verified_phones WHERE member=?")
          .get(uid)) &&
          !(await verifiedEmail(uid)));
      if (!isPasswordless) {
        validPassword(password);
        need(
          timingSafeEqual(user.digest, await hash(password, user.salt)) &&
            (await findById(uid))?.salt === user.salt,
          "Check username and password.",
        );
      }
      need(
        !(await db
          .prepare("SELECT 1 FROM verified_emails WHERE email=? AND member<>?")
          .get(email, uid)),
        "Choose a different email address.",
      );
    } else if (limited || !user || (await verifiedEmail(user.id)) !== email)
      return result;
    await discard(key);
    const pin = String(randomInt(10000000, 100000000)),
      id = randomUUID();
    const entry = {
      id,
      email,
      purpose,
      digest: await digest(id, pin),
      failures: 0,
      until: Date.now() + ttl,
      salt: user.salt,
      file: null,
    };
    await db
      .prepare("INSERT OR REPLACE INTO otp_challenges VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(
        key,
        entry.id,
        entry.email,
        entry.purpose,
        entry.digest,
        0,
        entry.until,
        0,
        entry.salt,
        null,
      );
    const send = deliver(entry, pin, input.lang === "hi")
      .then(() =>
        db
          .prepare(
            "UPDATE otp_challenges SET ready=1,file=? WHERE key=? AND id=?",
          )
          .run(entry.file || null, key, entry.id),
      )
      .catch(async (err) => {
        const cur = await db
          .prepare("SELECT id FROM otp_challenges WHERE key=?")
          .get(key);
        if (cur?.id === entry.id) await discard(key);
        if (verify)
          need(
            false,
            err?.message?.includes("TEST_EMAIL")
              ? err.message
              : "Mailbox unavailable.",
          );
      });
    if (verify || demo) await send;
    return result;
  }
  need(user, invalid);
  const challenge = await verifyCode(key, email, code);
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
    await discard("reset:" + uid);
  } else {
    validPassword(password);
    const salt = "v3:" + randomUUID(),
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
    await discard("verify:" + user.id);
    await discard("reset:" + user.id);
    await endCustomerSessions(user.id);
  }
  return result;
}

export async function emailAccess(input) {
  await purge();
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
      (await allow("all", 120, 0)) && (await allow(key, 6, 30000)),
      "Wait 30 seconds before requesting another code.",
    );
    await discard(key);
    const id = randomUUID(),
      pin = String(randomInt(100000, 1000000));
    const entry = {
      id,
      email,
      purpose: "signin",
      digest: await digest(id, pin),
      failures: 0,
      until: Date.now() + ttl,
      file: null,
    };
    await db
      .prepare("INSERT OR REPLACE INTO otp_challenges VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(
        key,
        entry.id,
        entry.email,
        entry.purpose,
        entry.digest,
        0,
        entry.until,
        0,
        null,
        null,
      );
    try {
      await deliver(entry, pin, input.lang === "hi");
      await db
        .prepare("UPDATE otp_challenges SET ready=1,file=? WHERE key=? AND id=?")
        .run(entry.file || null, key, entry.id);
    } catch (err) {
      const cur = await db
        .prepare("SELECT id FROM otp_challenges WHERE key=?")
        .get(key);
      if (cur?.id === entry.id) await discard(key);
      need(
        false,
        err?.message?.includes("TEST_EMAIL")
          ? err.message
          : "Mailbox unavailable.",
      );
    }
    return { ok: true, preview: demo };
  }
  need(input.action === "otpFinish", invalid);
  await verifyCode(key, email, input.code);
  return email;
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/[\s()-]/g, "");
  const clean = digits.startsWith("+91")
    ? digits.slice(3)
    : digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits;
  need(
    /^[6-9]\d{9}$/.test(clean),
    "Enter a valid 10-digit Indian mobile number.",
  );
  return clean;
}

async function deliverPhone(challenge, code, hi) {
  const phone = challenge.email;
  const text = hi
    ? "आपका लॉगिन कोड " +
      code +
      " है। यह 10 मिनट तक मान्य है। इसे किसी से साझा न करें।"
    : "Your Linen Khadi Bhandar sign-in code is " +
      code +
      ". It expires in 10 minutes. Do not share it.";
  if (demo) {
    need(outbox, "Mailbox unavailable.");
    cleanMailbox();
    challenge.file = join(outbox, "lkb-" + challenge.id + ".txt");
    writeFileSync(
      challenge.file,
      ["Private demo • No SMS sent", "+91" + phone, "Your sign-in code", text].join(
        "\n",
      ),
      { mode: 0o600, flag: "wx" },
    );
    return;
  }
  const {
    MSG91_AUTH_KEY,
    MSG91_OTP_TEMPLATE_ID,
    WA_OTP_TEMPLATE,
    WA_TOKEN,
    WA_PHONE_ID,
    WA_VERSION,
    TEST_PHONE,
  } = process.env;
  if (mode === "test") {
    const allowed = String(TEST_PHONE || "")
      .replace(/\D/g, "")
      .slice(-10);
    need(
      allowed && phone === allowed,
      "Test mode only sends OTP codes to TEST_PHONE.",
    );
  }
  if (MSG91_AUTH_KEY && MSG91_OTP_TEMPLATE_ID) {
    const r = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: {
        authkey: MSG91_AUTH_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template_id: MSG91_OTP_TEMPLATE_ID,
        mobile: "91" + phone,
        otp: code,
        otp_expiry: 10,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok || body.type === "error") throw Error("SMS delivery failed");
    return;
  }
  if (
    WA_OTP_TEMPLATE &&
    WA_TOKEN &&
    WA_PHONE_ID &&
    /^v[0-9]+[.]0$/.test(WA_VERSION || "")
  ) {
    const r = await fetch(
      `https://graph.facebook.com/${WA_VERSION}/${WA_PHONE_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + WA_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: "91" + phone,
          type: "template",
          template: {
            name: WA_OTP_TEMPLATE,
            language: { code: hi ? "hi" : "en_US" },
            components: [
              { type: "body", parameters: [{ type: "text", text: code }] },
              {
                type: "button",
                sub_type: "url",
                index: "0",
                parameters: [{ type: "text", text: code }],
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    const body = await r.json().catch(() => ({}));
    if (!r.ok || !body.messages?.[0]?.id)
      throw Error("WhatsApp OTP delivery failed");
    return;
  }
  need(false, "Phone OTP is not configured yet. Use email code instead.");
}

export async function phoneAccess(input) {
  await purge();
  const phone = normalizePhone(input.phone),
    key = "phone:" + phone;
  if (input.action === "phoneOtpStart") {
    need(
      (await allow("sms_all", 60, 0)) && (await allow(key, 6, 30000)),
      "Wait 30 seconds before requesting another code.",
    );
    await discard(key);
    const id = randomUUID(),
      pin = String(randomInt(100000, 1000000));
    const entry = {
      id,
      email: phone,
      purpose: "phone_signin",
      digest: await digest(id, pin),
      failures: 0,
      until: Date.now() + ttl,
      file: null,
    };
    await db
      .prepare("INSERT OR REPLACE INTO otp_challenges VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(
        key,
        entry.id,
        entry.email,
        entry.purpose,
        entry.digest,
        0,
        entry.until,
        0,
        null,
        null,
      );
    try {
      await deliverPhone(entry, pin, input.lang === "hi");
      await db
        .prepare("UPDATE otp_challenges SET ready=1,file=? WHERE key=? AND id=?")
        .run(entry.file || null, key, entry.id);
    } catch (err) {
      const cur = await db
        .prepare("SELECT id FROM otp_challenges WHERE key=?")
        .get(key);
      if (cur?.id === entry.id) await discard(key);
      need(
        false,
        err?.message?.includes("TEST_PHONE") ||
          err?.message?.includes("not configured")
          ? err.message
          : "SMS service unavailable. Try email code instead.",
      );
    }
    return { ok: true, preview: demo };
  }
  need(input.action === "phoneOtpFinish", invalid);
  await verifyCode(key, phone, input.code);
  return phone;
}
