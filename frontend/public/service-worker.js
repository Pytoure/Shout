/* eslint-disable no-restricted-globals */
// Service Worker pour Shout PWA

const CACHE_NAME = "shout-pwa-cache-v3"; // Incrémente à chaque update majeure
const ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/manifest.json",
  "/Shout.ico",
  "/Shout192.png",
  "/static/js/bundle.js",
  "/static/js/main.chunk.js",
  "/static/js/0.chunk.js",
  "/static/css/main.chunk.css",
];

// -------------------- Installation --------------------
self.addEventListener("install", (event) => {
  console.log("[SW] Installation...");
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Mise en cache des assets statiques...");
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting(); // active immédiatement
});

// -------------------- Activation --------------------
self.addEventListener("activate", (event) => {
  console.log("[SW] Activation...");
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => {
            console.log(`[SW] Suppression de l'ancien cache : ${key}`);
            return caches.delete(key);
          })
      )
    )
  );
  self.clients.claim();
});

// -------------------- Interception des requêtes --------------------
self.addEventListener("fetch", (event) => {
  // Ignore API et websockets
  if (event.request.url.includes("/api") || event.request.url.includes("socket.io")) return;

  if (event.request.method === "GET") {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          console.log(`[SW] ⚡ Cache hit: ${event.request.url}`);
          return cachedResponse;
        }

        return fetch(event.request)
          .then((networkResponse) => networkResponse)
          .catch(() => {
            // fallback seulement pour les pages HTML (React Router)
            if (event.request.headers.get("accept")?.includes("text/html")) {
              return caches.match("/index.html");
            }
          });
      })
    );
  }
});
