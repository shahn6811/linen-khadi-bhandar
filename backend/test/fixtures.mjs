export function seed(db) {
  for (const [id, price, fabric] of [
    ["LKB101", 680, true],
    ["LKB102", 520, true],
    ["LKB105", 1450, false],
  ]) {
    db.prepare("INSERT INTO inventory VALUES(?,?)").run(
      id,
      JSON.stringify({
        id,
        name: "Test item",
        price,
        active: true,
        fabric,
        version: 1,
      }),
    );
    for (const key of fabric ? ["roll"] : ["S", "M"])
      db.prepare("INSERT INTO stock VALUES(?,?,?)").run(
        id,
        key,
        fabric ? 15 : 3,
      );
  }
}
