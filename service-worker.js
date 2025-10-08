/* eslint-disable no-restricted-globals */
// Service Worker minimal pour PWA

const CACHE_NAME = "shout-pwa-cache-v2"; // Nouvelle version pour forcer le refresh
const ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/manifest.json",
  "/static/js/bundle.js",
  "/static/js/main.chunk.js",
  "/static/js/0.chunk.js",
  "/static/css/main.chunk.css",
  "/Shout.ico",
  "/Shout192.png",
];

// Installation du SW et mise en cache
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

// Activation du SW et nettoyage des anciens caches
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

// Interception des requêtes GET pour les fichiers statiques uniquement
self.addEventListener("fetch", (event) => {
  // Ignore toutes les requêtes vers API ou websocket
  if (event.request.url.includes("/api") || event.request.url.includes("socket.io")) {
    return;
  }

  // Seules les requêtes GET pour les fichiers statiques passent
  if (event.request.method === "GET") {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          console.log(`[SW] ⚡ Réponse depuis le cache : ${event.request.url}`);
          return cachedResponse;
        }
        return fetch(event.request)
          .then((networkResponse) => networkResponse)
          .catch(() => caches.match("/")); // fallback vers index.html
      })
    );
  }
});
