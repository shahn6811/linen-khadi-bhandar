const cacheName = "lkb-offline-v2";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.add("/offline.html"))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (
    r.mode === "navigate" &&
    r.method === "GET" &&
    new URL(r.url).origin === location.origin
  )
    e.respondWith(fetch(r).catch(() => caches.match("/offline.html")));
});
self.addEventListener("push", (e) => {
  let payload = {};
  try {
    payload = e.data ? e.data.json() : {};
  } catch {
    payload = {};
  }
  const { event, lang } = payload,
    owner = ["order", "cod", "low"].includes(event),
    hi = lang === "hi";
  const title =
    event === "status"
      ? hi
        ? "ऑर्डर की नई जानकारी"
        : "Order update"
      : event === "low"
        ? hi
          ? "कम स्टॉक की सूचना"
          : "Low stock alert"
        : event === "cod"
          ? hi
            ? "डिलीवरी पर भुगतान"
            : "Cash on delivery order"
          : owner
            ? hi
              ? "नया ऑर्डर"
              : "New paid order"
            : hi
              ? "फिर उपलब्ध"
              : "Back in stock";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: owner
        ? hi
          ? "डैशबोर्ड खोलें"
          : "Open your dashboard"
        : hi
          ? "अपना खाता देखें"
          : "Open your account",
      icon: owner ? "/manager192.png" : "/shop192.png",
      tag: event,
      data: { owner },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.openWindow(e.notification.data?.owner ? "/admin/" : "/shop/"),
  );
});
