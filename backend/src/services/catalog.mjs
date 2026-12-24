import { db, transaction } from "../db.mjs";
import { requireValue } from "../validation.mjs";
import { mode } from "../config.mjs";
import { addPhoto, photoFromDataURL, removePhoto } from "./media.mjs";
export async function products() {
  const rows = await db
    .prepare("SELECT data FROM inventory ORDER BY rowid DESC")
    .all();
  const quantities = new Map();
  for (const { sku, variant, qty } of await db.prepare("SELECT * FROM stock").all()) {
    if (!quantities.has(sku)) quantities.set(sku, {});
    quantities.get(sku)[variant] = qty;
  }
  return rows.map((row) => {
    const p = JSON.parse(row.data),
      stock = quantities.get(p.id) || {};
    const options =
      p.options || (p.fabric ? ["1.5", "2", "2.5"] : Object.keys(stock));
    return {
      ...p,
      stock,
      options,
      kind: p.kind || (p.fabric ? "Fabric" : "Ready-made"),
      rank: p.rank ?? 0,
      sample: !!p.sample,
    };
  });
}
export async function storefrontProducts() {
  return (await products())
    .filter((p) => p.active)
    .sort((a, b) => a.rank - b.rank)
    .map((p) =>
      p.fabric
        ? p
        : {
            ...p,
            stock: Object.fromEntries(
              p.options.map((key) => [key, p.stock[key]]),
            ),
          },
    );
}
export async function saveProduct(
  { id, name, price, fabric, color, weight, active, stock, version, original, photo, hindi, description = "", care = "", measurements = "", fitNote = "", gallery, kind = "", rank = 0, options, group = "", pairWith = [], occasion = [], customCut = false, swatchSku = false },
  draft = false,
) {
  const write = async () => {
    if (hindi !== undefined)
      requireValue(hindi && ["name","description","care","measurements","color","kind","fitNote"].every((k) => typeof (hindi[k] ?? "") === "string" && (hindi[k] ?? "").length <= (k === "name" ? 90 : k === "fitNote" ? 180 : 1200)), "Check Hindi details.");
    const old = (await products()).find((p) => p.id === id);
    requireValue(/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(id) && typeof id === "string", "Use a 2–32 character SKU.");
    requireValue(old ? old.version === version && old.fabric === fabric && Object.keys(old.stock).every((k) => original?.[k] === old.stock[k]) : !version, "SKU already exists or stock changed. Refresh before editing.");
    requireValue(typeof name === "string" && name.trim() && name.length <= 90 && typeof color === "string" && color.length <= 50 && typeof active === "boolean" && typeof fabric === "boolean", "Check product details.");
    requireValue(Number.isInteger(price) && price > 0 && price <= 10000000 && Number.isInteger(weight) && weight >= 0 && weight < 100000, "Enter a valid price and weight.");
    requireValue([description, care, measurements].every((t) => typeof t === "string" && t.length <= 1200), "Keep each description under 1,200 characters.");
    requireValue(typeof fitNote === "string" && fitNote.length <= 180, "Keep the model & fit note under 180 characters.");
    const cleanGroup = typeof group === "string" ? group.trim().toUpperCase() : "";
    requireValue(!cleanGroup || /^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(cleanGroup), "Use letters, numbers, - or _ for colour group.");
    const cleanPairs = Array.isArray(pairWith)
      ? [...new Set(pairWith.map((x) => String(x || "").trim().toUpperCase()).filter((x) => x && x !== id))]
      : [];
    requireValue(cleanPairs.length <= 4 && cleanPairs.every((x) => /^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(x)), "Link up to 4 valid SKUs under Pair it with.");
    const allowedOccasions = new Set(["summer", "festive", "daily", "gift"]);
    const cleanOccasions = Array.isArray(occasion)
      ? [...new Set(occasion.map((x) => String(x || "").trim().toLowerCase()).filter(Boolean))]
      : [];
    requireValue(cleanOccasions.every((x) => allowedOccasions.has(x)), "Check occasion tags.");
    const allowCustomCut = fabric && customCut === true;
    const isSwatchPack = swatchSku === true;
    const stepFactor = allowCustomCut ? 4 : 2;
    requireValue(typeof kind === "string" && kind.length <= 40 && Number.isInteger(rank) && rank >= 0 && rank <= 99999, "Check type and display order.");
    options ??= old?.options || (fabric ? ["1.5", "2", "2.5"] : Object.keys(stock));
    requireValue(Array.isArray(options) && options.length > 0 && options.length <= 20 && new Set(options).size === options.length && options.every((o) => typeof o === "string" && (fabric ? String(Number(o)) === o && Number(o) > 0 && Number(o) <= 100 && Math.abs(Math.round(Number(o) * stepFactor) - Number(o) * stepFactor) < 1e-6 : /^[A-Z0-9][A-Z0-9 -]{0,11}$/.test(o))), "Use distinct sizes or valid cut lengths.");
    const keys = fabric ? ["roll"] : [...new Set([...Object.keys(old?.stock || {}), ...options])];
    for (const k of keys) {
      const n = stock[k];
      requireValue(typeof n === "number" && (fabric ? Math.abs(Math.round(n * stepFactor) - n * stepFactor) < 1e-6 : Number.isInteger(n)) && n >= 0 && n <= 100000, "Check stock quantities.");
      await db.prepare("INSERT OR REPLACE INTO stock VALUES(?,?,?)").run(id, k, fabric ? Math.round(n * 100) / 100 : n);
    }
    let image = old?.image;
    if (photo) {
      image = await addPhoto(Buffer.from(photo, "base64"));
      await removePhoto(old?.image);
    }
    const previous = old?.gallery || [];
    const images = gallery ?? previous;
    requireValue(Array.isArray(images) && images.length <= 3, "Choose up to three extra photos.");
    const extra = [];
    for (const data of images) extra.push(previous.includes(data) ? data : await photoFromDataURL(data));
    for (const path of previous) if (!extra.includes(path)) await removePhoto(path);
    if (mode === "live" && active)
      requireValue(!old?.sample && image?.startsWith("/photos/") && weight && color.trim(), "Provide photo, colour and weight.");
    requireValue(image || (draft && !active), "Choose a product photo.");
    await db.prepare("INSERT INTO inventory VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data").run(id, JSON.stringify({ id, name: name.trim(), hindi: hindi ?? old?.hindi, kind: kind.trim(), rank, options, sample: old?.sample === true, color: color.trim(), weight, price, fabric, active, image, description, care, measurements, fitNote: fitNote.trim(), group: cleanGroup, pairWith: cleanPairs, occasion: cleanOccasions, customCut: allowCustomCut, swatchSku: isSwatchPack, gallery: extra, version: (version || 0) + 1 }));
  };
  return draft ? write() : transaction(write);
}
