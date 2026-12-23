import { randomUUID } from "node:crypto";
import { db } from "../db.mjs";
import { requireValue } from "../validation.mjs";

// The browser exports a single baseline JPEG. Read the frame dimensions before storing it
// and omit application metadata, including EXIF, and comments from new uploads.
function normalize(bytes) {
  const invalid = () =>
    requireValue(false, "Choose a valid JPG, PNG or WebP photo.");
  let offset = 2,
    frame = false;
  const keep = [bytes.subarray(0, 2)];
  while (offset + 4 < bytes.length) {
    const marker = bytes.readUInt16BE(offset),
      length = bytes.readUInt16BE(offset + 2);
    if (
      (marker & 0xff00) !== 0xff00 ||
      length < 2 ||
      offset + 2 + length > bytes.length
    )
      invalid();
    if (marker === 0xffc0) {
      if (frame || length < 11) invalid();
      const height = bytes.readUInt16BE(offset + 5),
        width = bytes.readUInt16BE(offset + 7);
      if (!height || !width || height > 1600 || width > 1600) invalid();
      frame = true;
    }
    if (marker === 0xffda) {
      if (!frame || length < 8 || offset + length + 4 >= bytes.length)
        invalid();
      // Canvas emits one scan. Only byte stuffing and restart markers may precede its end.
      for (let i = offset + length + 2; i < bytes.length - 2; i++) {
        if (bytes[i] === 255) {
          const next = bytes[++i];
          if (next !== 0 && (next < 208 || next > 215)) invalid();
        }
      }
      return Buffer.concat([...keep, bytes.subarray(offset)]);
    }
    if (
      marker === 0xffc0 ||
      marker === 0xffc4 ||
      marker === 0xffdb ||
      marker === 0xffdd
    )
      keep.push(bytes.subarray(offset, offset + 2 + length));
    else if (marker !== 0xfffe && (marker < 0xffe0 || marker > 0xffef))
      invalid();
    offset += 2 + length;
  }
  invalid();
}
export async function addPhoto(bytes) {
  requireValue(
    Buffer.isBuffer(bytes) &&
      bytes.length >= 32 &&
      bytes.length <= 3000000 &&
      bytes.readUIntBE(0, 3) === 0xffd8ff &&
      bytes.readUInt16BE(bytes.length - 2) === 0xffd9,
    "Choose a JPEG up to 3 MB.",
  );
  const id = "/photos/" + randomUUID();
  await db.prepare("INSERT INTO photos VALUES(?,?)").run(id, normalize(bytes));
  return id;
}
export async function photoFromDataURL(data) {
  requireValue(
    typeof data === "string" && data.startsWith("data:image/jpeg;base64,"),
    "Check photo format.",
  );
  return addPhoto(Buffer.from(data.slice(23), "base64"));
}
export const photoExists = async (id) =>
  !!(await db.prepare("SELECT 1 FROM photos WHERE id=?").get(id));
export async function removePhoto(id) {
  if (id) await db.prepare("DELETE FROM photos WHERE id=?").run(id);
}
