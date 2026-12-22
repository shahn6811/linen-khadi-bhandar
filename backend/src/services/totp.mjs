import { createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync, statSync, realpathSync } from "node:fs";
import { validateLocation } from "../paths.mjs";

// RFC 6238, using a 160-bit key and the standard authenticator profile.
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function encodeKey(bytes) {
  const bits = [...bytes].map((n) => n.toString(2).padStart(8, "0")).join("");
  return bits
    .match(/.{5}/g)
    .map((part) => alphabet[parseInt(part, 2)])
    .join("");
}
export function readKey(file) {
  if (!file) return null;
  validateLocation(file);
  validateLocation(realpathSync(file));
  const stat = statSync(file);
  if (
    !stat.isFile() ||
    stat.size > 256 ||
    (process.platform !== "win32" && stat.mode & 0o077)
  )
    throw Error("Use a private owner-only authenticator file.");
  const seed = readFileSync(file, "utf8").trim();
  if (!/^[A-Z2-7]{32}$/.test(seed))
    throw Error("Check authenticator configuration.");
  const bits = Array.from(seed, (c) =>
    alphabet.indexOf(c).toString(2).padStart(5, "0"),
  ).join("");
  return Buffer.from(bits.match(/.{8}/g).map((part) => parseInt(part, 2)));
}
export function codeAt(key, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", key).update(counter).digest();
  const value = digest.readUInt32BE(digest[19] & 15) & 0x7fffffff;
  return (value % 1000000).toString().padStart(6, "0");
}
export function verifiedStep(key, code, previous = -1, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30000);
  for (const step of [current, current - 1, current + 1]) {
    if (
      step > previous &&
      timingSafeEqual(Buffer.from(codeAt(key, step)), Buffer.from(code))
    )
      return step;
  }
  return null;
}
