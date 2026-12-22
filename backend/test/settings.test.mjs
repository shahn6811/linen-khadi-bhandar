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
const product = (id, rank) => {
  const image = "/photos/" + randomUUID();
  db.prepare("INSERT INTO photos VALUES(?,?)").run(image, new Uint8Array());
  db.prepare("INSERT INTO inventory VALUES(?,?)").run(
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
  db.prepare("INSERT INTO stock VALUES(?,?,?)").run(id, "roll", 12);
};
test("empty install, admin preferences, stale edits, validation and rollback", () => {
  assert.deepEqual(storefrontProducts(), []);
  const old = settings();
  const before = revision();
  saveSettings({ ...old, brand: "Test Store", shipping: 60, pins: ["232326"] });
  assert.ok(revision() > before);
  assert.equal(settings().brand, "Test Store");
  assert.throws(() => saveSettings(old), /changed/);
  assert.throws(() => saveSettings({ ...settings(), pins: ["wrong"] }), /PIN/);
  assert.equal(settings().shipping, 60);
  assert.throws(
    () =>
      saveSettings({
        ...settings(),
        banners: [{ ...old.banners[0], image: "bad" }, old.banners[1]],
      }),
    /format/,
  );
  assert.equal(settings().banners[0].image, "");
});
test("custom lengths, ranking, stale prices and shipping, stock, visibility and checkout pause", () => {
  product("QA01", 5);
  product("QA02", 20);
  const original = storefrontProducts()[0];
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
  assert.throws(() => order({ ...payload, shipping: 0 }), /delivery/);
  assert.throws(() => order({ ...payload, pin: "232327" }), /PIN/);
  assert.throws(() =>
    order({ ...payload, items: [{ ...payload.items[0], option: "1.5" }] }),
  );
  assert.equal(order(payload).total, 2310);
  assert.throws(
    () => saveProduct({ ...original, original: original.stock }),
    /stock changed/,
  );
  const current = storefrontProducts()[0];
  assert.equal(current.stock.roll, 7.5);
  assert.throws(
    () =>
      saveProduct({ ...current, original: current.stock, options: ["2.25"] }),
    /length/,
  );
  saveProduct({ ...current, original: current.stock, price: 550, rank: 25 });
  assert.equal(storefrontProducts()[1].id, current.id);
  assert.throws(() => order(payload), /price/);
  const fresh = storefrontProducts()[1];
  saveProduct({ ...fresh, active: false, original: fresh.stock });
  assert.equal(storefrontProducts().length, 1);
  saveSettings({ ...settings(), paused: true });
  assert.throws(() => order(payload), /paused/);
});

test("home slider preserves pin order across store edits and rejects conflicting or invalid updates", async () => {
  const { saveSpotlight, customerSettings } =
    await import("../src/services/settings.mjs");
  for (let i = 0; i < 7; i++) product("PIN" + i, i);
  const form = settings(),
    before = revision();
  for (const ids of [
    ["PIN0", "PIN0"],
    ["BAD"],
    null,
    Array.from({ length: 7 }, (_, i) => "PIN" + i),
  ]) {
    assert.throws(() => saveSpotlight({ version: 0, ids }), /products/);
  }
  assert.equal(revision(), before);
  const ids = ["PIN3", "PIN6", "PIN0", "PIN1", "PIN4", "PIN2"];
  saveSpotlight({ version: 0, ids });
  assert.ok(revision() > before);
  assert.equal(settings().version, form.version);
  assert.throws(() => saveSpotlight({ version: 0, ids: [] }), /changed/);
  saveSettings({ ...form, brand: "Updated" });
  assert.deepEqual(settings().spotlight, { ids, version: 1 });
  const item = storefrontProducts().find((p) => p.id === "PIN3");
  saveProduct({ ...item, original: item.stock, active: false });
  const visible = customerSettings(storefrontProducts());
  assert.deepEqual(visible.featured, ids.slice(1));
  assert.ok(!("spotlight" in visible));
  saveSpotlight({ version: 1, ids: [] });
  assert.deepEqual(customerSettings(storefrontProducts()).featured, []);
});
