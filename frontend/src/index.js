// src/index.js
import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import * as serviceWorkerRegistration from "./serviceWorkerRegistration";

// Création du root React
const root = ReactDOM.createRoot(document.getElementById("root"));

root.render(
//  <React.StrictMode>
    <App />
//  </React.StrictMode>
);

// 🔹 Fonction pour nettoyer les anciens SW et caches
const clearOldServiceWorkers = async () => {
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const reg of registrations) {
      await reg.unregister();
    }
    // Supprimer également les caches
    const cacheNames = await caches.keys();
    for (const cache of cacheNames) {
      await caches.delete(cache);
    }
  }
};

// 🔹 Enregistrement du SW après le chargement de la page
window.addEventListener("load", async () => {
  // Nettoyage des anciens SW et caches pour éviter écran blanc
  await clearOldServiceWorkers();

  // ✅ Activer le SW uniquement en production
  if (process.env.NODE_ENV === "production") {
    serviceWorkerRegistration.register({
      onUpdate: (registration) => {
        console.log("Nouveau contenu disponible, rechargez la page !");
        // Tu peux forcer la mise à jour avec registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      },
      onSuccess: () => {
        console.log("Service Worker enregistré avec succès !");
      },
    });
  }
});
