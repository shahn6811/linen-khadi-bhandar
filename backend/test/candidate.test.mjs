import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { initialize } from "../src/schema.mjs";
import { readiness } from "../src/readiness.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
test("clean store carries costs and receipt settings, excludes preview data and checks cut length", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "lkb-clean-"));
  const from = join(dir, "from.sqlite"),
    to = join(dir, "candidate.sqlite");
  const src = new DatabaseSync(from);
  let dest;
  t.after(() => {
    if (src.isOpen) src.close();
    dest?.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await initialize(src);
  src.prepare("INSERT INTO runtime VALUES('policy',?)").run(
    JSON.stringify({
      seller: "Fixture",
      tax: 5,
      limit: 500,
      pins: ["232326"],
    }),
  );
  src.prepare("INSERT INTO runtime VALUES('preview','private')").run();
  for (const id of ["real", "sample"]) {
    const image = "/photos/" + id;
    src
      .prepare("INSERT INTO photos VALUES(?,?)")
      .run(image, Buffer.from("fixture"));
    src.prepare("INSERT INTO inventory VALUES(?,?)").run(
      id,
      JSON.stringify({
        id,
        image,
        sample: id === "sample",
        active: true,
        fabric: true,
        options: ["2.5"],
        price: 500,
        weight: 200,
        color: "Blue",
      }),
    );
    src.prepare("INSERT INTO stock VALUES(?,'roll',2)").run(id);
    src.prepare("INSERT INTO costs VALUES(?,200)").run(id);
  }
  assert.deepEqual((await readiness(src)).issues, [{ id: "real", reasons: ["Stock"] }]);
  src.exec("UPDATE stock SET qty=2.5");
  src.close();
  execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL("../scripts/prepare-store.mjs", import.meta.url)),
      to,
    ],
    { env: { ...process.env, SHOP_DB: from } },
  );
  dest = new DatabaseSync(to, { readOnly: true });
  assert.equal((await readiness(dest)).ready, 1);
  for (const table of ["inventory", "photos", "costs", "stock"])
    assert.equal(dest.prepare("SELECT count(*) n FROM " + table).get().n, 1);
  assert.equal(
    dest.prepare("SELECT amount FROM costs WHERE sku='real'").get().amount,
    200,
  );
  assert.deepEqual(
    JSON.parse(
      dest.prepare("SELECT value FROM runtime WHERE key='policy'").get().value,
    ),
    { seller: "Fixture", tax: 5, limit: 0, pins: [] },
  );
  assert.equal(
    dest.prepare("SELECT value FROM runtime WHERE key='preview'").get(),
    undefined,
  );
  assert.equal(
    JSON.parse(dest.prepare("SELECT data FROM settings").get().data).paused,
    true,
  );
});
