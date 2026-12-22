export { Permission } from "./Push.jsx";
export async function notify(tag, title, body) {
  if (
    window.Notification?.permission !== "granted" ||
    !("serviceWorker" in navigator)
  )
    return;
  try {
    if (
      localStorage[tag.startsWith("order-") ? "lkbOrders" : "lkbStock"] ===
        "true" ||
      localStorage.getItem(tag)
    )
      return;
    const worker = await navigator.serviceWorker.ready;
    await worker.showNotification(title, { body, tag });
    localStorage.setItem(tag, "1");
  } catch {}
}
