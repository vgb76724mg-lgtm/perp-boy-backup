/* PERP BOY service worker. HTML + /version.json: network-first. Built assets: cache-first. NEVER caches /api/* or /s/* (or video). */
const V = "v1";
const HTML = "pb-html-" + V, ASSETS = "pb-assets-" + V;
const SHELL = ["/play", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(HTML).then((c) => c.addAll(SHELL)).catch(() => undefined)); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== HTML && k !== ASSETS).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("message", (e) => { if (e.data === "skip") self.skipWaiting(); });
const never = (p) => p.startsWith("/api/") || p.startsWith("/s/") || p === "/s" || p.startsWith("/media/") || p.startsWith("/host") || p === "/sw.js";
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || never(url.pathname)) return;
  if (req.mode === "navigate" || url.pathname === "/version.json" || url.pathname === "/manifest.webmanifest") {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok && req.mode === "navigate" && (url.pathname === "/" || url.pathname === "/play" || url.pathname === "/play/")) { const copy = res.clone(); caches.open(HTML).then((c) => c.put(url.pathname === "/" ? "/" : "/play", copy) /* only / and /play (other pages would overwrite the game shell) */); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((m) => m || caches.match("/play"))));
    return;
  }
  if (/\.(js|css|png|webp|jpg|jpeg|gif|svg|mp3|ogg|m4a|wav|ttf|woff2?)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});
