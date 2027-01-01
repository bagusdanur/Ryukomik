// Minimal Service Worker untuk ryukomik.com (portal)
// Menjaga Web Push subscriber lama tetap menerima notifikasi dan langsung membuka v1.ryukomik.com.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Info Ryukomik";
  const targetUrl =
    typeof data.url === "string" && data.url.startsWith("http")
      ? data.url
      : "https://v1.ryukomik.com" + (typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/");

  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Buka v1.ryukomik.com sekarang.",
      icon: "/assets/icon-192.png",
      badge: "/assets/icon-192.png",
      image: data.image,
      data: { url: targetUrl },
      vibrate: [100, 50, 100],
      tag: data.tag || "ryukomik-notice",
      renotify: true,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "https://v1.ryukomik.com/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url === url && "focus" in client) return client.focus();
      }
      return clients.openWindow(url);
    })
  );
});
