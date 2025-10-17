// src/index.js
import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import * as serviceWorkerRegistration from "./serviceWorkerRegistration"; // ✅ import propre

const root = ReactDOM.createRoot(document.getElementById("root"));

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// ✅ Enregistrement du Service Worker (PWA)
// Attendre que tout soit chargé avant d’activer la PWA
window.addEventListener("load", () => {
  serviceWorkerRegistration.register();
});
