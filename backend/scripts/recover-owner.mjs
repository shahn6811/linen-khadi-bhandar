import { randomUUID } from "node:crypto";
import { mode, port } from "../src/config.mjs";
import { db, transaction, owner } from "../src/db.mjs";
import { record, hash, validPassword } from "../src/services/access.mjs";
import { createServer } from "node:net";
import { once } from "node:events";
if (mode !== "demo" || !owner() || process.stdin.isTTY)
  throw Error(
    "Use the private Windows recovery script with the server stopped.",
  );
const guard = createServer();
guard.listen(port, "127.0.0.1");
try {
  await once(guard, "listening");
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const password = raw.replace(/\r?\n$/, "");
  validPassword(password);
  const salt = "v2:" + randomUUID(),
    digest = await hash(password, salt);
  transaction(() => {
    db.prepare("UPDATE owner SET salt=?,hash=? WHERE id=1").run(salt, digest);
    db.exec("DELETE FROM subscriptions WHERE audience='owner'");
    record("Owner recovered locally");
  });
  console.log("Private owner password updated. Restart the store.");
} finally {
  guard.close();
}
