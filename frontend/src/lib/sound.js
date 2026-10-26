// Petit utilitaire de sons d'interface (ignoré silencieusement si le navigateur bloque l'audio).
const cache = {};

export function playSound(name = "message", volume = 0.5) {
  try {
    if (!cache[name]) cache[name] = new Audio(`/sounds/${name}.mp3`);
    const audio = cache[name];
    audio.volume = volume;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch {
    /* audio indisponible */
  }
}

export function vibrate(pattern = 10) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* non supporté */
  }
}
