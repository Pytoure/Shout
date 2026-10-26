// Cache local « stale-while-revalidate » : l'écran affiche immédiatement la dernière
// version connue (même hors ligne), puis se met à jour en arrière-plan.
// Les données sont rangées par compte et effacées à la déconnexion.
const PREFIX = "shout:cache:";
const MAX_BYTES = 400 * 1024; // par entrée, pour ne pas saturer le stockage
const memory = new Map();

const ns = () => {
  try {
    return JSON.parse(localStorage.getItem("user"))?._id || "anon";
  } catch {
    return "anon";
  }
};
const fullKey = (key) => `${PREFIX}${ns()}:${key}`;

export function readCache(key) {
  const k = fullKey(key);
  if (memory.has(k)) return memory.get(k);
  try {
    const raw = localStorage.getItem(k);
    if (!raw) return null;
    const value = JSON.parse(raw);
    memory.set(k, value);
    return value;
  } catch {
    return null;
  }
}

export function writeCache(key, data) {
  const k = fullKey(key);
  const value = { data, at: Date.now() };
  memory.set(k, value);
  try {
    const raw = JSON.stringify(value);
    if (raw.length <= MAX_BYTES) localStorage.setItem(k, raw);
  } catch {
    // Stockage plein : on libère les anciennes entrées.
    clearCache();
  }
}

export function clearCache() {
  memory.clear();
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignoré */
  }
}
