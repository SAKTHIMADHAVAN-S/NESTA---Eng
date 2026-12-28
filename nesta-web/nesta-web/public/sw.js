const CACHE = "nesta-v3";
const CORE = ["/", "/offline.html", "/manifest.json", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(CORE);
  const html = await (await cache.match("/")).text();
  await cache.addAll([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]));
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (url.pathname.startsWith("/assets/")) { const hit = await cache.match(request, { ignoreVary: true }); if (hit) return hit; }
    try {
      const res = await fetch(request);
      if (res.ok) cache.put(request.mode === "navigate" ? "/" : request, res.clone());
      return res;
    } catch {
      const hit = await cache.match(request.mode === "navigate" ? "/" : request, { ignoreVary: true });
      return hit || (request.mode === "navigate" ? cache.match("/offline.html") : Response.error());
    }
  })());
});

self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch { /* empty push */ }
  e.waitUntil(self.registration.showNotification(d.title || "NESTA", { body: d.body || "Time to practise speaking.", icon: "/icon-192.png", badge: "/icon-192.png" }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then(w => (w[0] ? w[0].focus() : clients.openWindow("/"))));
});
