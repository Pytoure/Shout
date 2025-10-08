// Gestion du Service Worker pour la PWA

const SW_FILE = "service-worker.js";

// Enregistrer le SW
export function register() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      const swUrl = `${process.env.PUBLIC_URL}/${SW_FILE}`;
      try {
        const registration = await navigator.serviceWorker.register(swUrl);
        console.log("✅ Service Worker enregistré:", registration);

        registration.onupdatefound = () => {
          const installingWorker = registration.installing;
          installingWorker.onstatechange = () => {
            if (installingWorker.state === "installed") {
              if (navigator.serviceWorker.controller) {
                console.log("ℹ️ Nouveau contenu disponible, actualisez la page.");
              } else {
                console.log("ℹ️ Contenu mis en cache pour une utilisation hors-ligne.");
              }
            }
          };
        };
      } catch (error) {
        console.error("❌ Erreur enregistrement Service Worker:", error);
      }
    });
  }
}

// Désenregistrer le SW et vider le cache
export async function unregister() {
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (let registration of registrations) {
      console.log("🧹 Désenregistrement Service Worker existant:", registration);
      await registration.unregister();
    }

    // Supprime les anciens caches
    if (caches) {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName.startsWith("shout-pwa-cache")) {
            console.log(`🧹 Suppression de l'ancien cache : ${cacheName}`);
            return caches.delete(cacheName);
          }
          return Promise.resolve();
        })
      );
    }
  }
}
