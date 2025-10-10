// serviceWorkerRegistration.js

const SW_FILE = "service-worker.js";

// --- Enregistrer le Service Worker ---
export async function register() {
  if ("serviceWorker" in navigator) {
    // Désenregistrement des anciens SW et suppression des caches
    await unregister();

    window.addEventListener("load", async () => {
      const swUrl = `${process.env.PUBLIC_URL}/${SW_FILE}`;
      try {
        const registration = await navigator.serviceWorker.register(swUrl);
        console.log("✅ Service Worker enregistré:", registration);
      } catch (error) {
        console.error("❌ Erreur enregistrement Service Worker:", error);
      }
    });
  }
}

// --- Désenregistrer tous les Service Workers et vider les caches ---
export async function unregister() {
  if ("serviceWorker" in navigator) {
    // Désenregistrement des SW existants
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (let registration of registrations) {
      console.log("🧹 Désenregistrement Service Worker existant:", registration);
      await registration.unregister();
    }

    // Suppression des caches liés à la PWA
    if (caches) {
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
  }
}
