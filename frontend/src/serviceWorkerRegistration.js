const SW_FILE = "service-worker.js";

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
            if (
              installingWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              console.log(
                "⚡ Nouveau contenu disponible, actualisez la page pour mettre à jour."
              );
              // Force reload pour utiliser le nouveau SW
              setTimeout(() => window.location.reload(true), 1000);
            }
          };
        };
      } catch (error) {
        console.error("❌ Erreur enregistrement Service Worker:", error);
      }
    });
  }
}

// -------------------- Désenregistrement --------------------
export async function unregister() {
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (let registration of registrations) {
      console.log("🧹 Désenregistrement SW existant :", registration);
      await registration.unregister();
    }

    if (caches) {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName.startsWith("shout-pwa-cache")) {
            console.log(`🧹 Suppression cache : ${cacheName}`);
            return caches.delete(cacheName);
          }
          return Promise.resolve();
        })
      );
    }
  }
}
