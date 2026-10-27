// Signaux de visionnage et de lecture, envoyés par lots : ils personnalisent les fils « Pour toi »
// (vidéos façon TikTok, shouts façon X). Envois fréquents pour que le fil s'adapte pendant la session.
// Discret : rien n'est envoyé hors connexion, et les lots partent même quand on ferme l'onglet.
import { API_URL, tokenStore } from "./api";

const FLUSH_MS = 5000;
const queues = { "/posts/views": [], "/shouts/views": [] };
let timer = null;

function flush({ leaving = false } = {}) {
  clearTimeout(timer);
  timer = null;
  const token = tokenStore.get();
  if (!token || navigator.onLine === false) return;
  Object.entries(queues).forEach(([path, queue]) => {
    if (!queue.length) return;
    const events = queue.splice(0, 50);
    fetch(`${API_URL}${path}`, {
      method: "POST",
      keepalive: leaving, // laisse la requête partir pendant la fermeture de la page
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ events }),
    }).catch(() => {});
  });
}

function push(path, event) {
  queues[path].push(event);
  if (queues[path].length >= 12) flush();
  else if (!timer) timer = setTimeout(flush, FLUSH_MS);
}

/** @param {{ postId: string, watchMs: number, durationMs?: number, completed?: boolean }} event */
export function trackView(event) {
  if (!event?.postId || !(event.watchMs >= 300)) return;
  push("/posts/views", { ...event, watchMs: Math.round(event.watchMs), durationMs: event.durationMs ? Math.round(event.durationMs) : undefined });
}

/** Un shout réellement affiché à l'écran. @param {{ shoutId: string, dwellMs: number, opened?: boolean }} event */
export function trackShoutView(event) {
  if (!event?.shoutId || !(event.dwellMs >= 500 || event.opened)) return;
  push("/shouts/views", { shoutId: event.shoutId, dwellMs: Math.round(event.dwellMs), opened: Boolean(event.opened) });
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => flush({ leaving: true }));
  // Laisse d'abord les composants enregistrer leur dernier temps de lecture, puis envoie.
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && setTimeout(() => flush({ leaving: true }), 0));
}
