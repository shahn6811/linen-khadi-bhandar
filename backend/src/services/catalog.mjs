import { db, transaction } from "../db.mjs";
import { requireValue } from "../validation.mjs";
import { mode } from "../config.mjs";
import { addPhoto, photoFromDataURL, removePhoto } from "./media.mjs";
export function products() {
  const rows = db
    .prepare("SELECT data FROM inventory ORDER BY rowid DESC")
    .all();
  const quantities = new Map();
  for (const { sku, variant, qty } of db.prepare("SELECT * FROM stock").all()) {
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
export function storefrontProducts() {
  return products()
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
export function saveProduct(
  {
    id,
    name,
    price,
    fabric,
    color,
    weight,
    active,
    stock,
    version,
    original,
    photo,
    hindi,
    description = "",
    care = "",
    measurements = "",
    gallery,
    kind = "",
    rank = 0,
    options,
  },
  draft = false,
) {
  const write = () => {
    if (hindi !== undefined)
      requireValue(
        hindi &&
          [
            "name",
            "description",
            "care",
            "measurements",
            "color",
            "kind",
          ].every(
            (k) =>
              typeof (hindi[k] ?? "") === "string" &&
              (hindi[k] ?? "").length <= (k === "name" ? 90 : 1200),
          ),
        "Check Hindi details.",
      );
    const old = products().find((p) => p.id === id);
    requireValue(
      /^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(id) && typeof id === "string",
      "Use a 2–32 character SKU.",
    );
    requireValue(
      old
        ? old.version === version &&
            old.fabric === fabric &&
            Object.keys(old.stock).every((k) => original?.[k] === old.stock[k])
        : !version,
      "SKU already exists or stock changed. Refresh before editing.",
    );
    requireValue(
      typeof name === "string" &&
        name.trim() &&
        name.length <= 90 &&
        typeof color === "string" &&
        color.length <= 50 &&
        typeof active === "boolean" &&
        typeof fabric === "boolean",
      "Check product details.",
    );
    requireValue(
      Number.isInteger(price) &&
        price > 0 &&
        price <= 10000000 &&
        Number.isInteger(weight) &&
        weight >= 0 &&
        weight < 100000,
      "Enter a valid price and weight.",
    );
    requireValue(
      [description, care, measurements].every(
        (t) => typeof t === "string" && t.length <= 1200,
      ),
      "Keep each description under 1,200 characters.",
    );
    requireValue(
      typeof kind === "string" &&
        kind.length <= 40 &&
        Number.isInteger(rank) &&
        rank >= 0 &&
        rank <= 99999,
      "Check type and display order.",
    );
    options ??=
      old?.options || (fabric ? ["1.5", "2", "2.5"] : Object.keys(stock));
    requireValue(
      Array.isArray(options) &&
        options.length > 0 &&
        options.length <= 20 &&
        new Set(options).size === options.length &&
        options.every(
          (o) =>
            typeof o === "string" &&
            (fabric
              ? String(Number(o)) === o &&
                Number(o) > 0 &&
                Number(o) <= 100 &&
                Number.isInteger(Number(o) * 2)
              : /^[A-Z0-9][A-Z0-9 -]{0,11}$/.test(o)),
        ),
      "Use distinct sizes or half-metre cut lengths.",
    );
    const keys = fabric
      ? ["roll"]
      : [...new Set([...Object.keys(old?.stock || {}), ...options])];
    for (const k of keys) {
      const n = stock[k];
      requireValue(
        typeof n === "number" &&
          Number.isInteger(n * (fabric ? 2 : 1)) &&
          n >= 0 &&
          n <= 100000,
        "Check stock quantities.",
      );
      db.prepare("INSERT OR REPLACE INTO stock VALUES(?,?,?)").run(id, k, n);
    }
    let image = old?.image;
    if (photo) {
      image = addPhoto(Buffer.from(photo, "base64"));
      removePhoto(old?.image);
    }
    const previous = old?.gallery || [];
    const images = gallery ?? previous;
    requireValue(
      Array.isArray(images) && images.length <= 3,
      "Choose up to three extra photos.",
    );
    const extra = images.map((data) => {
      if (previous.includes(data)) return data;
      return photoFromDataURL(data);
    });
    for (const path of previous) if (!extra.includes(path)) removePhoto(path);
    if (mode === "live" && active)
      requireValue(
        !old?.sample && image?.startsWith("/photos/") && weight && color.trim(),
        "Provide photo, colour and weight.",
      );
    requireValue(image || (draft && !active), "Choose a product photo.");
    db.prepare(
      "INSERT INTO inventory VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
    ).run(
      id,
      JSON.stringify({
        id,
        name: name.trim(),
        hindi: hindi ?? old?.hindi,
        kind: kind.trim(),
        rank,
        options,
        sample: old?.sample === true,
        color: color.trim(),
        weight,
        price,
        fabric,
        active,
        image,
        description,
        care,
        measurements,
        gallery: extra,
        version: (version || 0) + 1,
      }),
    );
  };
  return draft ? write() : transaction(write);
}
