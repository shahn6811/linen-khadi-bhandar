import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.SHOP_DB = ":memory:";
process.env.SHOP_MODE = "demo";
const { db, revision } = await import("../src/db.mjs");
const { settings, saveSettings } = await import("../src/services/settings.mjs");
const { saveProduct, storefrontProducts } =
  await import("../src/services/catalog.mjs");
const { order } = await import("../src/services/orders.mjs");
const product = async (id, rank) => {
  const image = "/photos/" + randomUUID();
  await db.prepare("INSERT INTO photos VALUES(?,?)").run(image, new Uint8Array());
  await db.prepare("INSERT INTO inventory VALUES(?,?)").run(
    id,
    JSON.stringify({
      id,
      fabric: true,
      active: true,
      version: 1,
      color: "Blue",
      weight: 320,
      price: 500,
      name: "Weave",
      image,
      rank,
      options: ["3", "4.5"],
    }),
  );
  await db.prepare("INSERT INTO stock VALUES(?,?,?)").run(id, "roll", 12);
};
test("empty install, admin preferences, stale edits, validation and rollback", async () => {
  assert.deepEqual(await storefrontProducts(), []);
  const old = await settings();
  const before = await revision();
  await saveSettings({ ...old, brand: "Test Store", shipping: 60, pins: ["232326"] });
  assert.ok((await revision()) > before);
  assert.equal((await settings()).brand, "Test Store");
  await assert.rejects(saveSettings(old), /changed/);
  await assert.rejects(saveSettings({ ...(await settings()), pins: ["wrong"] }), /PIN/);
  assert.equal((await settings()).shipping, 60);
  await assert.rejects(
      saveSettings({
        ...(await settings()),
        banners: [{ ...old.banners[0], image: "bad" }, old.banners[1]],
      }),
    /format/,
  );
  assert.equal((await settings()).banners[0].image, "");
});
test("custom lengths, ranking, stale prices and shipping, stock, visibility and checkout pause", async () => {
  await product("QA01", 5);
  await product("QA02", 20);
  const original = (await storefrontProducts())[0];
  assert.equal(original.id, "QA01");
  const payload = {
    name: "Buyer",
    address: "Test road",
    phone: "9000000000",
    pin: "232326",
    shipping: 60,
    result: "success",
    items: [{ id: original.id, price: 500, qty: 1, option: "4.5" }],
  };
  await assert.rejects(order({ ...payload, shipping: 0 }), /delivery/);
  await assert.rejects(order({ ...payload, pin: "232327" }), /PIN/);
  await assert.rejects(order({ ...payload, items: [{ ...payload.items[0], option: "1.5" }] }));
  assert.equal((await order(payload)).total, 2310);
  await assert.rejects(saveProduct({ ...original, original: original.stock }), /stock changed/);
  const current = (await storefrontProducts())[0];
  assert.equal(current.stock.roll, 7.5);
  await assert.rejects(saveProduct({ ...current, original: current.stock, options: ["2.25"] }), /length/);
  await saveProduct({ ...current, original: current.stock, price: 550, rank: 25 });
  assert.equal((await storefrontProducts())[1].id, current.id);
  await assert.rejects(order(payload), /price/);
  const fresh = (await storefrontProducts())[1];
  await saveProduct({ ...fresh, active: false, original: fresh.stock });
  assert.equal((await storefrontProducts()).length, 1);
  await saveSettings({ ...(await settings()), paused: true });
  await assert.rejects(order(payload), /paused/);
});

test("home slider preserves pin order across store edits and rejects conflicting or invalid updates", async () => {
  const { saveSpotlight, customerSettings } =
    await import("../src/services/settings.mjs");
  for (let i = 0; i < 7; i++) await product("PIN" + i, i);
  const form = await settings(),
    before = await revision();
  for (const ids of [
    ["PIN0", "PIN0"],
    ["BAD"],
    null,
    Array.from({ length: 7 }, (_, i) => "PIN" + i),
  ]) {
    await assert.rejects(saveSpotlight({ version: 0, ids }), /products/);
  }
  assert.equal(await revision(), before);
  const ids = ["PIN3", "PIN6", "PIN0", "PIN1", "PIN4", "PIN2"];
  await saveSpotlight({ version: 0, ids });
  assert.ok((await revision()) > before);
  assert.equal((await settings()).version, form.version);
  await assert.rejects(saveSpotlight({ version: 0, ids: [] }), /changed/);
  await saveSettings({ ...form, brand: "Updated" });
  assert.deepEqual((await settings()).spotlight, { ids, version: 1 });
  const item = (await storefrontProducts()).find((p) => p.id === "PIN3");
  await saveProduct({ ...item, original: item.stock, active: false });
  const visible = await customerSettings(await storefrontProducts());
  assert.deepEqual(visible.featured, ids.slice(1));
  assert.ok(!("spotlight" in visible));
  await saveSpotlight({ version: 1, ids: [] });
  assert.deepEqual((await customerSettings(await storefrontProducts())).featured, []);
});
