/* eslint-disable no-restricted-globals */
// Service Worker pour Shout PWA

const CACHE_NAME = "shout-pwa-cache-v3"; // Incrémentez à chaque update
const ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/manifest.json",
  "/Shout.ico",
  "/Shout192.png",
  "/static/js/main.chunk.js",
  "/static/js/bundle.js",
  "/static/js/0.chunk.js",
  "/static/css/main.chunk.css",
];

// --- Installation et mise en cache initiale ---
self.addEventListener("install", (event) => {
  console.log("[SW] Installation...");
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Mise en cache des assets statiques...");
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// --- Activation et nettoyage des anciens caches ---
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

// --- Interception des requêtes GET ---
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  // Ignorer les requêtes API et websocket
  if (event.request.url.includes("/api") || event.request.url.includes("socket.io")) return;

  const isHtmlRequest = event.request.headers.get("accept")?.includes("text/html");

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        console.log(`[SW] ⚡ Cache hit: ${event.request.url}`);
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          // Optionnel: on peut ajouter les nouveaux assets au cache
          return networkResponse;
        })
        .catch(() => {
          if (isHtmlRequest) {
            // fallback uniquement pour les routes React
            return caches.match("/index.html");
          }
          // Sinon, ne rien retourner pour JS/CSS non trouvés
        });
    })
  );
});
