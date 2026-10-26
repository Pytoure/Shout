/* eslint-disable no-restricted-globals */
// Service worker Shout : app shell hors ligne + cache des ressources statiques versionnées.
const CACHE = "shout-v5";
const MEDIA = "shout-media-v1";
const MEDIA_MAX = 150;
const SHELL = ["/", "/index.html", "/manifest.json", "/Shout192.png"];

self.addEventListener("install", (event) => {
  // App shell obligatoire, puis tous les fichiers du build (best effort) : navigation instantanée
  // et hors ligne même vers une page jamais ouverte.
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll(SHELL).then(() =>
          fetch("/asset-manifest.json", { cache: "no-store" })
            .then((r) => r.json())
            .then((m) => {
              const files = Object.values(m.files || {}).filter((f) => /\.(js|css)$/.test(f));
              return Promise.all(files.map((f) => c.add(f).catch(() => {})));
            })
            .catch(() => {})
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== MEDIA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET") return;

  // Images Cloudinary : cache d'abord (elles sont immuables), rafraîchies en arrière-plan.
  if (url.hostname === "res.cloudinary.com" && url.pathname.includes("/image/upload/")) {
    event.respondWith(
      caches.open(MEDIA).then((c) =>
        c.match(request).then((cached) => {
          const network = fetch(request)
            .then((res) => {
              if (res.ok || res.type === "opaque") {
                c.put(request, res.clone()).then(() => trim(c));
              }
              return res;
            })
            .catch(() => cached);
          return cached || network;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navigation : réseau d'abord, app shell en secours (hors ligne).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  // Fichiers versionnés (/static/…) : cache d'abord, ils ne changent jamais.
  if (url.pathname.startsWith("/static/") || /\.(png|ico|mp3|svg|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return res;
          })
      )
    );
  }
});

// Limite la taille du cache média (les plus anciennes entrées partent en premier).
function trim(cache) {
  return cache.keys().then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - MEDIA_MAX)).map((k) => cache.delete(k))));
}
