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
    const stockKeys = Object.keys(localStorage).filter((k) =>
      k.startsWith("stock-"),
    );
    if (stockKeys.length > 100) {
      for (const old of stockKeys.slice(0, stockKeys.length - 100))
        localStorage.removeItem(old);
    }
    localStorage.setItem(tag, "1");
  } catch {}
}
