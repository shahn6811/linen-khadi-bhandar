import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import qr from "../../scripts/phone-qr.cjs";
import { validateLocation } from "../src/paths.mjs";
import { encodeKey, verifiedStep } from "../src/services/totp.mjs";
const file = process.argv[2];
if (!file || !process.stdout.isTTY || !process.stdin.isTTY)
  throw Error(
    "Run interactively in a private terminal with a new absolute file path.",
  );
validateLocation(file);
validateLocation(realpathSync(dirname(file)));
if (existsSync(file)) throw Error("Choose a new, unused filename.");
const key = randomBytes(20),
  encoded = encodeKey(key);
const uri =
  "otpauth://totp/Linen%20Khadi%20Bhandar:Owner?secret=" +
  encoded +
  "&issuer=Linen%20Khadi%20Bhandar&digits=6&period=30";
const rl = createInterface({ input: process.stdin, output: process.stdout });
try {
  console.log("Scan in an authenticator app. Keep this QR private.");
  qr.generate(uri, { small: true });
  const code = await rl.question(
    "Enter the six digits to confirm enrollment locally > ",
  );
  if (verifiedStep(key, code.trim()) === null)
    throw Error("Code did not match. Nothing was saved.");
  writeFileSync(file, encoded + "\n", { mode: 0o600, flag: "wx" });
  console.log(
    "Enrollment verified. Set ADMIN_TOTP_FILE to this file and restart the server.",
  );
} finally {
  rl.close();
}
