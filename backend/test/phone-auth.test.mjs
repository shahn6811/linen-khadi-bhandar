import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db } from "../src/db.mjs";
import { signCustomerByPhone, memberData } from "../src/services/members.mjs";

function mockRes() {
  return {
    headers: {},
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
  };
}

test("phone OTP normalizes +91, writes demo OTP, rejects rapid resend, verifies once, persists profile, and cleans up on deleteAccount", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lkb-phone-otp-"));
  const prev = process.env.LKB_TEST_MAILBOX;
  process.env.LKB_TEST_MAILBOX = dir;
  try {
    const { phoneAccess } = await import(
      "../src/services/recovery.mjs?phone=" + Date.now()
    );
    await assert.rejects(
      () => phoneAccess({ action: "phoneOtpStart", phone: "12345" }),
      /10-digit Indian mobile number/,
    );
    const started = await phoneAccess({
      action: "phoneOtpStart",
      phone: "+91 98765-43210",
    });
    assert.equal(started.ok, true);
    assert.equal(started.preview, true);

    await assert.rejects(
      () => phoneAccess({ action: "phoneOtpStart", phone: "9876543210" }),
      /Wait 30 seconds/,
    );

    const file = readdirSync(dir).find((f) => f.endsWith(".txt"));
    assert.ok(file);
    const code = readFileSync(join(dir, file), "utf8").match(/\b\d{6}\b/)[0];

    const phone = await phoneAccess({
      action: "phoneOtpFinish",
      phone: "9876543210",
      code,
    });
    assert.equal(phone, "9876543210");

    // Replay rejected
    await assert.rejects(
      () =>
        phoneAccess({
          action: "phoneOtpFinish",
          phone: "9876543210",
          code,
        }),
      /Incorrect or expired code/,
    );

    // Sign-in creates customer & verified_phones, idempotent on second sign-in
    const req = { headers: {} };
    const u1 = await signCustomerByPhone(req, mockRes(), phone);
    const u2 = await signCustomerByPhone(req, mockRes(), phone);
    assert.equal(u1.id, u2.id);

    // Save & read display name
    await assert.rejects(
      () => memberData(u1, { action: "profile", accountId: u1.id, name: " " }),
      /Check the form fields/,
    );
    const data = await memberData(u1, {
      action: "profile",
      accountId: u1.id,
      name: "Amina Begum",
    });
    assert.equal(data.user.name, "Amina Begum");
    assert.equal(data.user.phone, "9876543210");

    // deleteAccount removes verified_phones and profiles
    const del = await memberData(u1, { action: "deleteAccount", confirm: true });
    assert.equal(del.deleted, true);
    assert.equal(
      await db.prepare("SELECT 1 FROM verified_phones WHERE member=?").get(u1.id),
      undefined,
    );
    assert.equal(
      await db.prepare("SELECT 1 FROM profiles WHERE member=?").get(u1.id),
      undefined,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
    if (prev === undefined) delete process.env.LKB_TEST_MAILBOX;
    else process.env.LKB_TEST_MAILBOX = prev;
  }
});
