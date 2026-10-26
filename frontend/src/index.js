import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// PWA : service worker uniquement en production (le cache gênerait le rechargement à chaud en dev).
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/service-worker.js").catch((err) => console.warn("Service worker :", err));
    } else {
      navigator.serviceWorker.getRegistrations().then((regs) =>
        regs.filter((r) => r.active?.scriptURL.endsWith("/service-worker.js")).forEach((r) => r.unregister())
      );
    }
  });
}
