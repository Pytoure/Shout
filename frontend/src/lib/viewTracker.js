// Temps de visionnage, envoyé par lots : personnalise le fil « Pour toi » (comme TikTok / RedNote).
// Discret : rien n'est envoyé hors connexion, et les lots partent même quand on ferme l'onglet.
import { API_URL, tokenStore } from "./api";

const queue = [];
let timer = null;

function flush({ leaving = false } = {}) {
  clearTimeout(timer);
  timer = null;
  const token = tokenStore.get();
  if (!queue.length || !token || navigator.onLine === false) return;
  const events = queue.splice(0, 50);
  fetch(`${API_URL}/posts/views`, {
    method: "POST",
    keepalive: leaving, // laisse la requête partir pendant la fermeture de la page
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ events }),
  }).catch(() => {});
}

/** @param {{ postId: string, watchMs: number, durationMs?: number, completed?: boolean }} event */
export function trackView(event) {
  if (!event?.postId || !(event.watchMs >= 300)) return;
  queue.push({ ...event, watchMs: Math.round(event.watchMs), durationMs: event.durationMs ? Math.round(event.durationMs) : undefined });
  if (queue.length >= 20) flush();
  else if (!timer) timer = setTimeout(flush, 10000);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => flush({ leaving: true }));
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush({ leaving: true }));
}
