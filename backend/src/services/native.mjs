import { db } from "../db.mjs";
const enabled = () => process.env.LKB_NATIVE_PUSH === "yes";
const messages = {
  order: ["New order received", "नया ऑर्डर आया है"],
  cod: ["New cash on delivery order", "नया कैश ऑन डिलीवरी ऑर्डर"],
  low: ["Stock is running low", "स्टॉक कम है"],
  stock: ["A watched item is back in stock", "आपका पसंदीदा उत्पाद फिर उपलब्ध है"],
  status: ["Your order has an update", "आपके ऑर्डर का अपडेट आया है"],
};
export function nativeEnabled() {
  return enabled();
}
export function validExpo(token) {
  return (
    typeof token === "string" &&
    /^(?:Expo|Exponent)PushToken\[[a-zA-Z0-9_-]{8,200}\]$/.test(token)
  );
}
async function request(path, body) {
  if (!enabled()) throw Error("Push is off");
  const headers = { "Content-Type": "application/json" };
  if (process.env.EXPO_ACCESS_TOKEN)
    headers.Authorization = "Bearer " + process.env.EXPO_ACCESS_TOKEN;
  const response = await fetch("https://exp.host/--/api/v2/push/" + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error("Push service unavailable");
  return (await response.json()).data;
}
function validate(ticket) {
  if (ticket?.status === "ok") return;
  const code = ticket?.details?.error || ticket?.message || "unknown";
  const e = Error("Push delivery failed: " + code);
  if (ticket?.details?.error === "DeviceNotRegistered") e.statusCode = 410;
  throw e;
}
await db.exec(
  "CREATE TABLE IF NOT EXISTS native_receipts(ticket TEXT PRIMARY KEY,sub TEXT REFERENCES subscriptions(id) ON DELETE CASCADE,due INTEGER)",
);
export async function sendNative(token, j, post = request) {
  if (!validExpo(token) || !Object.hasOwn(messages, j.event))
    throw Error("Invalid notification");
  const [ticket] = await post("send", [
    {
      to: token,
      title: j.audience === "owner" ? "Linen Khadi Admin" : "Linen Khadi",
      body: messages[j.event][j.lang === "hi" ? 1 : 0],
      sound: "default",
      channelId: "store",
      ttl: 1800,
      data: { event: j.event },
    },
  ]);
  validate(ticket);
  if (!ticket.id) throw Error("No push ticket");
  await db.prepare(
    "INSERT OR IGNORE INTO native_receipts SELECT ?,id,unixepoch()+900 FROM subscriptions WHERE id=?",
  ).run(ticket.id, j.sub);
}
export async function receipts(post = request) {
  const jobs = await db
    .prepare("SELECT * FROM native_receipts WHERE due<=unixepoch() LIMIT 100")
    .all();
  if (!jobs.length) return;
  await db.prepare("DELETE FROM native_receipts WHERE due<unixepoch()-86400").run();
  const results = await post("getReceipts", { ids: jobs.map((j) => j.ticket) });
  for (const j of jobs) {
    const r = results[j.ticket];
    if (!r) continue;
    if (r.details?.error === "DeviceNotRegistered")
      await db.prepare("DELETE FROM subscriptions WHERE id=?").run(j.sub);
    else if (r.status !== "ok")
      console.error("Native notification receipt failed");
    await db.prepare("DELETE FROM native_receipts WHERE ticket=?").run(j.ticket);
  }
}
