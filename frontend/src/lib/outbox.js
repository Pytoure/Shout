// File d'attente hors ligne : les actions faites sans réseau sont conservées
// et envoyées automatiquement dès le retour de la connexion (y compris après un redémarrage).
import http from "./api";

const KEY = "shout:outbox";
const MAX_ITEMS = 100;
const MAX_AGE_MS = 3 * 24 * 3600 * 1000;
let flushing = false;

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
const write = (items) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
  } catch {
    /* stockage indisponible */
  }
  window.dispatchEvent(new CustomEvent("shout:outbox", { detail: items.length }));
};

export const pendingCount = () => read().length;

/**
 * @param {{ method:"post"|"put"|"patch"|"delete", url:string, data?:object, dedupeKey?:string, label?:string }} job
 */
export function enqueue(job) {
  const items = read().filter((j) => !job.dedupeKey || j.dedupeKey !== job.dedupeKey);
  items.push({ ...job, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, at: Date.now() });
  write(items);
}

/** Envoie les actions en attente, dans l'ordre. S'arrête à la première coupure réseau. */
export async function flushOutbox() {
  if (flushing || navigator.onLine === false) return;
  flushing = true;
  let items = read().filter((j) => Date.now() - j.at < MAX_AGE_MS);
  try {
    while (items.length) {
      const job = items[0];
      try {
        const res = await http({ method: job.method, url: job.url, data: job.data, noRetry: true });
        window.dispatchEvent(new CustomEvent("shout:outbox:sent", { detail: { job, res } }));
      } catch (err) {
        if (err.offline) break; // toujours hors ligne : on réessaiera
        // Refus définitif du serveur (ex. contenu supprimé) : on abandonne cette action.
        window.dispatchEvent(new CustomEvent("shout:outbox:failed", { detail: { job, error: err.message } }));
      }
      items = items.slice(1);
      write(items);
    }
  } finally {
    flushing = false;
  }
}

/**
 * Exécute une mutation ; si le réseau est coupé, la met en file d'attente au lieu d'échouer.
 * @returns {Promise<{ queued:boolean, data?:any }>}
 */
export async function sendOrQueue(job) {
  try {
    const data = await http({ method: job.method, url: job.url, data: job.data, noRetry: true });
    return { queued: false, data };
  } catch (err) {
    if (!err.offline) throw err;
    enqueue(job);
    return { queued: true };
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => flushOutbox());
}
