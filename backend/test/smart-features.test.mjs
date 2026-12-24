import assert from "node:assert/strict";
import test from "node:test";
import { db } from "../src/db.mjs";
import { saveProduct, products } from "../src/services/catalog.mjs";
import { order, cancelPending } from "../src/services/orders.mjs";
import { change, publicPolicy } from "../src/services/operations.mjs";
import { saveSettings, settings } from "../src/services/settings.mjs";

const photoBuf = Buffer.from([0xff,0xd8,0xff,0xe0,0,16,0x4a,0x46,0x49,0x46,0,1,1,0,0,1,0,1,0,0,0xff,0xd9]);

async function seedImg(id, p) {
  await db.prepare("INSERT OR REPLACE INTO photos VALUES(?,?)").run(`/photos/${id}`, photoBuf);
  await db.prepare("INSERT INTO inventory VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data").run(id, JSON.stringify({ ...p, id, image: `/photos/${id}`, version: 1 }));
}

test("smart catalog fields validate cleanly, support 0.25m custom cuts, free shipping, and gift orders", async () => {
  // Set shipping=60, freeShippingThreshold=1000
  const cur = await settings();
  await saveSettings({ ...cur, shipping: 60, pins: [] });
  await change({
    action: "policy",
    threshold: 3,
    limit: 5000,
    freeShippingThreshold: 1000,
    pins: [],
    days: 4,
    returnDays: 7,
    tax: 5,
    gstin: "",
    seller: "LKB",
  });
  const pub = await publicPolicy();
  assert.equal(pub.freeShippingThreshold, 1000);

  // Seed swatch pack SKU + customCut fabric + standard fabric
  await seedImg("SWATCH1", {
    name: "Linen Swatch Pack",
    price: 99,
    fabric: false,
    color: "Mixed",
    weight: 50,
    active: true,
    options: ["PACK"],
    swatchSku: true,
  });
  await db.prepare("INSERT INTO stock VALUES('SWATCH1','PACK',10)").run();

  await seedImg("FAB_CUSTOM", {
    name: "White Linen Roll",
    price: 400,
    fabric: true,
    color: "White",
    weight: 200,
    active: true,
    options: ["1.5", "2", "2.5"],
    group: "LINEN-ROLL",
    pairWith: ["SWATCH1"],
    occasion: ["summer", "daily"],
    customCut: true,
  });
  await db.prepare("INSERT INTO stock VALUES('FAB_CUSTOM','roll',5)").run();
  const fc = (await products()).find((p) => p.id === "FAB_CUSTOM");
  await saveProduct({ ...fc, original: fc.stock, group: "LINEN-ROLL", pairWith: ["SWATCH1"], occasion: ["summer", "daily"], customCut: true });

  await seedImg("FAB_FIXED", {
    name: "Indigo Linen Roll",
    price: 400,
    fabric: true,
    color: "Indigo",
    weight: 200,
    active: true,
    options: ["1.5", "2"],
    group: "LINEN-ROLL",
    occasion: ["festive"],
    customCut: false,
  });
  await db.prepare("INSERT INTO stock VALUES('FAB_FIXED','roll',5)").run();

  const saved = (await products()).find((p) => p.id === "FAB_CUSTOM");
  assert.equal(saved.group, "LINEN-ROLL");
  assert.deepEqual(saved.pairWith, ["SWATCH1"]);
  assert.deepEqual(saved.occasion, ["summer", "daily"]);
  assert.equal(saved.customCut, true);

  // Invalid occasion & bad customCut option rejected
  await assert.rejects(() =>
    saveProduct({
      id: "BAD_OCC",
      name: "Bad",
      price: 100,
      fabric: false,
      color: "Red",
      weight: 100,
      active: false,
      stock: { M: 1 },
      options: ["M"],
      occasion: ["invalid"],
    }, true),
  );

  // Reject 1.75m on non-customCut fabric
  await assert.rejects(() =>
    order({
      items: [{ id: "FAB_FIXED", option: "1.75", qty: 1, price: 400 }],
      name: "A",
      phone: "9876543210",
      address: "Addr",
      pin: "232326",
      result: "success",
      shipping: 60,
    }),
  );

  // Reject 1.33m even on customCut fabric (not 0.25m step)
  await assert.rejects(() =>
    order({
      items: [{ id: "FAB_CUSTOM", option: "1.33", qty: 1, price: 400 }],
      name: "A",
      phone: "9876543210",
      address: "Addr",
      pin: "232326",
      result: "success",
      shipping: 60,
    }),
  );

  // Order 1.75m (subtotal ₹700 < ₹1000 -> shipping ₹60) with gift mode enabled
  const o1 = await order({
    items: [{ id: "FAB_CUSTOM", option: "1.75", qty: 1, price: 400 }],
    name: "Ravi",
    phone: "9876543210",
    address: "Main Road",
    pin: "232326",
    result: "success",
    shipping: 60,
    gift: "yes",
    message: "Happy Wedding!",
  });
  assert.equal(o1.total, 760);
  const stockAfter = (await db.prepare("SELECT qty FROM stock WHERE sku='FAB_CUSTOM' AND variant='roll'").get()).qty;
  assert.equal(stockAfter, 3.25);

  const row1 = JSON.parse((await db.prepare("SELECT details FROM orders WHERE id=?").get(o1.id)).details);
  assert.equal(row1.gift, true);
  assert.equal(row1.message, "Happy Wedding!");

  // Reject stale shipping=60 when subtotal >= ₹1000 (free shipping threshold)
  await assert.rejects(() =>
    order({
      items: [{ id: "FAB_CUSTOM", option: "2.5", qty: 1, price: 400 }],
      name: "Ravi",
      phone: "9876543210",
      address: "Main Road",
      pin: "232326",
      result: "success",
      shipping: 60,
    }),
  );

  // Order 2.75m (₹1100 >= ₹1000 -> shipping ₹0!)
  const o2 = await order({
    items: [{ id: "FAB_CUSTOM", option: "2.75", qty: 1, price: 400 }],
    name: "Ravi",
    phone: "9876543210",
    address: "Main Road",
    pin: "232326",
    result: "success",
    shipping: 0,
  });
  assert.equal(o2.total, 1100);
  const stockAfter2 = (await db.prepare("SELECT qty FROM stock WHERE sku='FAB_CUSTOM' AND variant='roll'").get()).qty;
  assert.equal(stockAfter2, 0.5);

  // Simulate pending cancel release rounds cleanly (no float drift)
  await db.prepare("UPDATE orders SET status='pending' WHERE id=?").run(o2.id);
  await cancelPending({ id: o2.id, ownerOverride: true });
  const stockRestored = (await db.prepare("SELECT qty FROM stock WHERE sku='FAB_CUSTOM' AND variant='roll'").get()).qty;
  assert.equal(stockRestored, 3.25);

  // Turning off feature flags blocks customCut and giftMode server-side
  const s2 = await settings();
  await saveSettings({
    ...s2,
    features: { ...s2.features, customCut: false, giftMode: false },
  });
  await assert.rejects(
    () =>
      order({
        items: [{ id: "FAB_CUSTOM", option: "1.75", qty: 1, price: 400 }],
        name: "Ravi",
        phone: "9876543210",
        address: "Main Road",
        pin: "232326",
        result: "success",
        shipping: 60,
      }),
    /cut length/,
  );
  await assert.rejects(
    () =>
      order({
        items: [{ id: "FAB_CUSTOM", option: "1.5", qty: 1, price: 400 }],
        name: "Ravi",
        phone: "9876543210",
        address: "Main Road",
        pin: "232326",
        result: "success",
        shipping: 60,
        gift: "yes",
        message: "Gift",
      }),
    /Gift orders/,
  );
});
