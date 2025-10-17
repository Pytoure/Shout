// src/serviceWorkerRegistration.js

const SW_FILE = "service-worker.js";

/**
 * Enregistre le Service Worker (PWA)
 * ✅ N'est exécuté qu'une seule fois au chargement
 * ✅ Ne désenregistre plus automatiquement l'ancien SW
 * ⚡ Évite les coupures de connexion socket
 */
export async function register() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      const swUrl = `${process.env.PUBLIC_URL}/${SW_FILE}`;
      try {
        const registration = await navigator.serviceWorker.register(swUrl);
        console.log("✅ Service Worker enregistré :", registration);
      } catch (error) {
        console.error("❌ Erreur lors de l'enregistrement du Service Worker :", error);
      }
    });
  }
}

/**
 * Désenregistre tous les Service Workers + vide les caches liés à la PWA
 * 🧹 À utiliser uniquement en cas de besoin (ex : mise à jour forcée)
 */
export async function unregister() {
  if ("serviceWorker" in navigator) {
    try {
      // Désenregistrement des anciens Service Workers
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (let registration of registrations) {
        console.log("🧹 Désenregistrement du Service Worker :", registration);
        await registration.unregister();
      }

      // Suppression des caches liés à la PWA
      if (window.caches) {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName.startsWith("shout-pwa-cache")) {
              console.log(`🧹 Suppression du cache : ${cacheName}`);
              return caches.delete(cacheName);
            }
            return Promise.resolve();
          })
        );
      }

      console.log("✅ Tous les Service Workers et caches ont été nettoyés");
    } catch (error) {
      console.error("❌ Erreur lors du nettoyage du Service Worker :", error);
    }
  }
}
