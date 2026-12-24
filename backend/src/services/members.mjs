import { photoFromDataURL, removePhoto } from "./media.mjs";
import { request, points } from "./operations.mjs";
import { randomUUID, randomBytes, timingSafeEqual } from "node:crypto";
import { db, transaction } from "../db.mjs";
import { origin, mode } from "../config.mjs";
import { requireValue as need } from "../validation.mjs";
import { hash, validPassword, record } from "./access.mjs";
import { encodeKey, verifiedStep } from "./totp.mjs";
import { products } from "./catalog.mjs";
const cookieName = (team) => (team ? "lkb_staff" : "lkb_shop");
function token(req, team) {
  return req.headers.cookie
    ?.split(/; */)
    .find((v) => v.startsWith(cookieName(team) + "="))
    ?.split("=")[1];
}
export async function endCustomerSessions(id) {
  await db
    .prepare("DELETE FROM sessions WHERE kind='customer' AND uid=?")
    .run(id);
}
async function session(req, team) {
  const id = token(req, team);
  if (!id) return null;
  const v = await db
    .prepare("SELECT uid,expires FROM sessions WHERE token=? AND kind=?")
    .get(id, team ? "staff" : "customer");
  if (!v || v.expires < Date.now()) return null;
  return await db
    .prepare("SELECT id,username,role FROM members WHERE id=?")
    .get(v.uid);
}
export const customer = async (req) => (await session(req, false))?.id || null;
function setCookie(req, res, team, value) {
  const seconds = team ? 14400 : 604800;
  res.setHeader(
    "Set-Cookie",
    cookieName(team) +
      "=" +
      value +
      "; Path=/api/; HttpOnly; SameSite=Lax; Max-Age=" +
      (value ? seconds : 0) +
      (origin || req.phoneOrigin ? "; Secure" : ""),
  );
  return Date.now() + seconds * 1000;
}
function text(s, max, optional = false) {
  need(
    typeof s === "string" && s.length <= max && (optional || s.trim()),
    "Check the form fields.",
  );
  return s.trim();
}
function username(s) {
  const u = text(s, 36).toLowerCase();
  need(
    /^[a-z0-9][a-z0-9_.-]{2,35}$/.test(u),
    "Use 3–36 letters, digits, dots, underscores or dashes.",
  );
  return u;
}
export async function credentials(input, role) {
  const name = username(input.username);
  validPassword(input.password);
  const salt = "v3:" + randomUUID(),
    digest = await hash(input.password, salt);
  return { name, salt, digest, role };
}
export async function create({ name, salt, digest, role }) {
  need(["customer", "stock", "dispatch"].includes(role), "Choose a role.");
  const secret = role !== "customer" && mode === "live" ? randomBytes(20) : null;
  const result = await db.prepare(
    "INSERT OR IGNORE INTO members(id,username,salt,digest,role,secret) VALUES(?,?,?,?,?,?)",
  ).run(randomUUID(), name, salt, digest, role, secret);
  need(result.changes, "That username is taken.");
  return secret ? encodeKey(secret) : null;
}
export async function revoke(id) {
  need(
    (await db.prepare("DELETE FROM members WHERE id=? AND role!='customer'").run(id)).changes,
    "Staff account not found.",
  );
  await db.prepare("DELETE FROM sessions WHERE kind='staff' AND uid=?").run(id);
}
export async function signCustomer(req, res, email, subject) {
  const user = await transaction(async () => {
    let u = await db.prepare(
      "SELECT m.id,m.username,m.role FROM members m JOIN verified_emails e ON e.member=m.id WHERE e.email=? AND m.role='customer'",
    ).get(email);
    if (subject) {
      const binding = await db.prepare("SELECT member FROM google_identity WHERE subject=?").get(subject);
      need(!binding || binding.member === u?.id, "Sign in with email instead.");
    }
    if (!u) {
      u = { id: randomUUID(), username: "buyer-" + randomUUID().slice(0, 12), role: "customer" };
      await db.prepare("INSERT INTO members(id,username,salt,digest,role) VALUES(?,?,?,?,?)").run(u.id, u.username, "nopw:" + randomUUID(), randomBytes(64), u.role);
      await db.prepare("INSERT INTO verified_emails VALUES(?,?,?)").run(u.id, email, new Date().toISOString());
    }
    if (subject) {
      await db.prepare("INSERT OR IGNORE INTO google_identity VALUES(?,?)").run(subject, u.id);
      need((await db.prepare("SELECT member FROM google_identity WHERE subject=?").get(subject))?.member === u.id, "Sign in with email instead.");
    }
    return u;
  });
  return await establish(req, res, user, false);
}
export async function signCustomerByPhone(req, res, phone) {
  const user = await transaction(async () => {
    let u = await db
      .prepare(
        "SELECT m.id,m.username,m.role FROM members m JOIN verified_phones p ON p.member=m.id WHERE p.phone=? AND m.role='customer'",
      )
      .get(phone);
    if (!u) {
      u = {
        id: randomUUID(),
        username: "buyer-" + randomUUID().slice(0, 12),
        role: "customer",
      };
      await db
        .prepare(
          "INSERT INTO members(id,username,salt,digest,role) VALUES(?,?,?,?,?)",
        )
        .run(u.id, u.username, "nopw:" + randomUUID(), randomBytes(64), u.role);
      await db
        .prepare("INSERT INTO verified_phones VALUES(?,?,?)")
        .run(u.id, phone, new Date().toISOString());
    }
    return u;
  });
  return await establish(req, res, user, false);
}
async function establish(req, res, u, team) {
  await db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
  const old = token(req, team);
  if (old) await db.prepare("DELETE FROM sessions WHERE token=?").run(old);
  const key = randomUUID();
  await db
    .prepare("INSERT INTO sessions VALUES(?,?,?,?)")
    .run(key, team ? "staff" : "customer", u.id, setCookie(req, res, team, key));
  if (team) await record("Staff signed in", u.username);
  return { id: u.id, username: u.username, role: u.role };
}
let active = 0;
export async function identity(req, res, data, team = false) {
  const { action } = data;
  if (action === "logout") {
    const old = token(req, team);
    if (old) await db.prepare("DELETE FROM sessions WHERE token=?").run(old);
    setCookie(req, res, team, "");
    return null;
  }
  if (action !== "login" && action !== "register")
    return await session(req, team);
  const name = username(data.username);
  validPassword(data.password);
  const now = Date.now(),
    rateKey = "member:" + name;
  await db.prepare("DELETE FROM rate_limits WHERE until<=?").run(now);
  const rl = await db
    .prepare("SELECT count,until FROM rate_limits WHERE key=?")
    .get(rateKey);
  const count = rl && rl.until > now ? rl.count : 0;
  need(active < 2 && count < 6, "Please wait before trying again.");
  await db
    .prepare("INSERT OR REPLACE INTO rate_limits VALUES(?,?,?,?)")
    .run(rateKey, count + 1, now, rl && rl.until > now ? rl.until : now + 60000);
  active++;
  try {
    if (action === "register") {
      need(!team, "Owner creates staff accounts.");
      const ref = data.referral
        ? await db
            .prepare(
              "SELECT id FROM members WHERE role='customer' AND username=?",
            )
            .get(username(data.referral))
        : null;
      if (data.referral) need(ref, "Check referral username.");
      const info = await credentials(data, "customer");
      await transaction(async () => {
        await create(info);
        if (ref)
          await db.prepare(
            "INSERT INTO referrals SELECT id,? FROM members WHERE username=?",
          ).run(ref.id, info.name);
      });
    }
    const read = async () =>
      await db.prepare("SELECT * FROM members WHERE username=?").get(name);
    const u = await read();
    const digest = await hash(data.password, u?.salt || "v3:missing");
    need(
      u &&
        u.id === (await read())?.id &&
        u.salt === (await read())?.salt &&
        timingSafeEqual(digest, u.digest) &&
        team === (u.role !== "customer"),
      "Check username and password.",
    );
    if (team && mode === "live") {
      const step = u.secret && verifiedStep(u.secret, data.code, u.step);
      need(
        step != null &&
          (await db
            .prepare("UPDATE members SET step=? WHERE id=? AND step<?")
            .run(step, u.id, step)).changes,
        "Enter a fresh authenticator code.",
      );
    }
    if (!u.salt.startsWith("v3:") && !u.salt.startsWith("nopw:")) {
      const nextSalt = "v3:" + randomUUID();
      const nextDigest = await hash(data.password, nextSalt);
      await db
        .prepare("UPDATE members SET salt=?,digest=? WHERE id=? AND salt=?")
        .run(nextSalt, nextDigest, u.id, u.salt);
    }
    await db.prepare("DELETE FROM rate_limits WHERE key=?").run(rateKey);
    return await establish(req, res, u, team);
  } finally {
    active--;
  }
}
export async function memberData(user, input) {
  if (!user) {
    need(["session", "logout"].includes(input.action), "Sign in again.");
    return { user: null };
  }
  const { action, id } = input,
    uid = user.id;
  if (action === "deleteAccount") {
    need(user.role === "customer" && input.confirm === true, "Confirm account deletion.");
    await transaction(async () => {
      const emailRow = await db
        .prepare("SELECT email FROM verified_emails WHERE member=?")
        .get(uid);
      const phoneRow = await db
        .prepare("SELECT phone FROM verified_phones WHERE member=?")
        .get(uid);
      const media = await db
        .prepare("SELECT photo FROM review_media WHERE member=?")
        .all(uid);
      for (const m of media) await removePhoto(m.photo);
      for (const key of [
        "verify:" + uid,
        "reset:" + uid,
        ...(emailRow?.email ? ["signin:" + emailRow.email] : []),
        ...(phoneRow?.phone ? ["phone:" + phoneRow.phone] : []),
      ])
        await db.prepare("DELETE FROM otp_challenges WHERE key=?").run(key);
      for (const q of [
        "DELETE FROM sessions WHERE kind='customer' AND uid=?",
        "DELETE FROM subscriptions WHERE audience=?",
        "DELETE FROM carts WHERE member=?",
        "DELETE FROM cart_consent WHERE member=?",
        "DELETE FROM wishlist WHERE member=?",
        "DELETE FROM addresses WHERE member=?",
        "DELETE FROM watches WHERE member=?",
        "DELETE FROM notes WHERE member=?",
        "DELETE FROM reviews WHERE member=?",
        "DELETE FROM review_media WHERE member=?",
        "DELETE FROM referrals WHERE member=?",
        "DELETE FROM google_identity WHERE member=?",
        "DELETE FROM verified_emails WHERE member=?",
        "DELETE FROM verified_phones WHERE member=?",
        "DELETE FROM profiles WHERE member=?",
        "DELETE FROM members WHERE id=? AND role='customer'",
      ])
        await db.prepare(q).run(uid);
    });
    return { user: null, deleted: true };
  }
  if (action === "profile") {
    need(input.accountId === uid, "Check account.");
    const name = text(input.name, 80);
    await db
      .prepare(
        "INSERT INTO profiles(member,name) VALUES(?,?) ON CONFLICT(member) DO UPDATE SET name=excluded.name",
      )
      .run(uid, name);
  }
  if (action === "cartMail") {
    need(
      input.accountId === uid && typeof input.enabled === "boolean",
      "Check account.",
    );
    if (input.enabled) {
      const v = await db
        .prepare("SELECT email FROM verified_emails WHERE member=?")
        .get(uid);
      need(v, "Verify your email first.");
      await db.prepare(
        "INSERT OR IGNORE INTO cart_consent(member,email,lang,since) VALUES(?,?,?,unixepoch())",
      ).run(uid, v.email, input.lang === "hi" ? "hi" : "en");
    } else await db.prepare("DELETE FROM cart_consent WHERE member=?").run(uid);
  }
  if (action === "cart") {
    need(
      uid === input.accountId &&
        Array.isArray(input.items) &&
        input.items.length <= 100,
      "Check bag.",
    );
    const items = input.items.map(({ id, qty, option }) => {
      need(
        typeof id === "string" &&
          typeof option === "string" &&
          Number.isInteger(qty) &&
          qty > 0 &&
          qty < 100,
        "Check bag.",
      );
      return { id, qty, option };
    });
    if (items.length)
      await db.prepare("INSERT OR REPLACE INTO carts VALUES(?,?,unixepoch())").run(
        uid,
        JSON.stringify(items),
      );
    else await db.prepare("DELETE FROM carts WHERE member=?").run(uid);
  }
  if (action === "wishlist") {
    need(
      input.accountId === uid &&
        typeof input.saved === "boolean" &&
        typeof id === "string",
      "Sign in again.",
    );
    if (input.saved) {
      need(
        await db
          .prepare(
            "SELECT 1 FROM inventory WHERE id=? AND json_extract(data,'$.active')=1",
          )
          .get(id),
        "This item is no longer available.",
      );
      await db.prepare("INSERT OR IGNORE INTO wishlist VALUES(?,?)").run(uid, id);
    } else
      await db.prepare("DELETE FROM wishlist WHERE member=? AND sku=?").run(uid, id);
  } else if (action === "request") await request(uid, input);
  else if (action === "address" || action === "editAddress") {
    const value = {};
    for (const key of [
      "name",
      "phone",
      "address",
      "pin",
      "city",
      "state",
      "email",
    ])
      value[key] = text(
        input[key] ?? "",
        150,
        ["city", "state", "email"].includes(key),
      );
    need(
      /^[6-9]\d{9}$/.test(value.phone) && /^[1-9]\d{5}$/.test(value.pin),
      "Check mobile and PIN.",
    );
    if (action === "editAddress") {
      const existing = await db
        .prepare("SELECT data FROM addresses WHERE member=? AND id=?")
        .get(uid, id);
      need(existing, "Address not found.");
      const prev = JSON.parse(existing.data);
      value.isDefault = !!prev.isDefault;
      await db
        .prepare("UPDATE addresses SET data=? WHERE member=? AND id=?")
        .run(JSON.stringify(value), uid, id);
    } else {
      const count = (
        await db.prepare("SELECT count(*) n FROM addresses WHERE member=?").get(uid)
      ).n;
      need(count < 10, "Remove an address first.");
      value.isDefault = count === 0;
      await db.prepare("INSERT INTO addresses VALUES(?,?,?)").run(
        randomUUID(),
        uid,
        JSON.stringify(value),
      );
    }
  } else if (action === "defaultAddress") {
    const rows = await db
      .prepare("SELECT id,data FROM addresses WHERE member=?")
      .all(uid);
    need(rows.some((r) => r.id === id), "Address not found.");
    await transaction(async () => {
      for (const r of rows) {
        const d = JSON.parse(r.data);
        d.isDefault = r.id === id;
        await db
          .prepare("UPDATE addresses SET data=? WHERE member=? AND id=?")
          .run(JSON.stringify(d), uid, r.id);
      }
    });
  } else if (action === "removeAddress")
    await db.prepare("DELETE FROM addresses WHERE member=? AND id=?").run(uid, id);
  else if (action === "watch") {
    const p = (await products()).find((p) => p.id === id && p.active);
    need(p?.options.includes(input.option), "Choose a listed size or length.");
    await db.prepare("INSERT OR IGNORE INTO watches VALUES(?,?,?)").run(
      uid,
      id,
      input.option,
    );
  } else if (action === "unwatch")
    await db.prepare(
      "DELETE FROM watches WHERE member=? AND sku=? AND variant=?",
    ).run(uid, id, input.option);
  else if (action === "review") {
    const { stars, body } = input;
    need(
      Number.isInteger(stars) && stars >= 1 && stars <= 5,
      "Choose a rating.",
    );
    const found = await db
      .prepare(
        "SELECT 1 FROM orders o,json_each(o.details,'$.lines') l WHERE o.status='delivered' AND json_extract(o.details,'$.member')=? AND json_extract(l.value,'$.id')=?",
      )
      .get(uid, id);
    need(found, "Reviews are for delivered purchases.");
    await transaction(async () => {
      const prior = await db
        .prepare("SELECT photo FROM review_media WHERE member=? AND sku=?")
        .get(uid, id);
      if (prior) {
        await removePhoto(prior.photo);
        await db.prepare("DELETE FROM review_media WHERE member=? AND sku=?").run(
          uid,
          id,
        );
      }
      if (input.photo)
        await db.prepare("INSERT INTO review_media VALUES(?,?,?)").run(
          uid,
          id,
          await photoFromDataURL(input.photo),
        );
      await db.prepare("INSERT OR REPLACE INTO reviews VALUES(?,?,?,?,?,?)").run(
        uid,
        id,
        stars,
        text(body, 800),
        "pending",
        new Date().toISOString(),
      );
    });
  }
  return {
    cartMail: !!(await db
      .prepare("SELECT 1 FROM cart_consent WHERE member=?")
      .get(uid)),
    savedCart: JSON.parse(
      (await db
        .prepare(
          "SELECT items FROM carts WHERE member=? AND touched BETWEEN unixepoch()-2592000 AND unixepoch()-1800",
        )
        .get(uid))?.items || "[]",
    ),
    likes: (await db
      .prepare("SELECT sku FROM wishlist WHERE member=?")
      .all(uid))
      .map((v) => v.sku),
    points: await points(uid),
    user: {
      ...user,
      name:
        (await db.prepare("SELECT name FROM profiles WHERE member=?").get(uid))
          ?.name || "",
      email:
        (await db.prepare("SELECT email FROM verified_emails WHERE member=?").get(uid))
          ?.email || "",
      phone:
        (await db.prepare("SELECT phone FROM verified_phones WHERE member=?").get(uid))
          ?.phone || "",
      passwordless: await (async () => {
        const row = await db
          .prepare("SELECT salt FROM members WHERE id=?")
          .get(uid);
        if (row?.salt?.startsWith("nopw:")) return true;
        if (
          await db
            .prepare("SELECT 1 FROM google_identity WHERE member=?")
            .get(uid)
        )
          return true;
        return !!(
          (await db
            .prepare("SELECT 1 FROM verified_phones WHERE member=?")
            .get(uid)) &&
          !(await db
            .prepare("SELECT 1 FROM verified_emails WHERE member=?")
            .get(uid))
        );
      })(),
    },
    addresses: (await db
      .prepare("SELECT * FROM addresses WHERE member=? ORDER BY rowid DESC")
      .all(uid))
      .map((r) => ({ ...JSON.parse(r.data), id: r.id }))
      .sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault)),
    watches: await db
      .prepare("SELECT sku id,variant option FROM watches WHERE member=?")
      .all(uid),
    reviews: await db
      .prepare("SELECT sku,stars,body,status,at FROM reviews WHERE member=?")
      .all(uid),
    orders: await (async () => {
      const orderRows = await db
        .prepare(
          "SELECT * FROM orders WHERE json_extract(details,'$.member')=? ORDER BY rowid DESC",
        )
        .all(uid);
      const casesByOrder = new Map();
      if (orderRows.length) {
        const allCases = await db
          .prepare(
            "SELECT oid,kind,state,note,size,(SELECT state FROM service_jobs WHERE cid=cases.id AND kind='pickup') pickup,(SELECT state FROM service_jobs WHERE cid=cases.id AND kind='refund') payout FROM cases WHERE oid IN (SELECT id FROM orders WHERE json_extract(details,'$.member')=?) ORDER BY rowid DESC",
          )
          .all(uid);
        for (const { oid, ...c } of allCases) {
          if (!casesByOrder.has(oid)) casesByOrder.set(oid, []);
          casesByOrder.get(oid).push(c);
        }
      }
      return orderRows.map((r) => {
        const {
          date,
          total,
          lines,
          mode,
          cod,
          invoice,
          shipping,
          discount,
          brand,
          pickup,
          note,
          gift,
          message,
          deliveredAt,
        } = JSON.parse(r.details);
        return {
          id: r.id,
          mode,
          cod,
          invoice,
          shipping,
          discount,
          brand,
          pickup: !!pickup,
          note: note || "",
          gift: !!gift,
          message: gift ? message || "" : "",
          deliveredAt: deliveredAt || null,
          cases: casesByOrder.get(r.id) || [],
          status: r.status,
          date,
          total,
          lines: lines.map(
            ({ id, name, qty, option, price, units, variant }) => ({
              price,
              units,
              variant,
              id,
              name,
              qty,
              option,
            }),
          ),
        };
      });
    })(),
  };
}
export async function published() {
  const result = new Map();
  const rows = await db
    .prepare(
      "SELECT sku,stars,body,at,photo FROM reviews LEFT JOIN review_media USING(member,sku) WHERE status='approved' ORDER BY at DESC",
    )
    .all();
  for (const r of rows) {
    if (!result.has(r.sku)) result.set(r.sku, []);
    result.get(r.sku).push(r);
  }
  return result;
}
