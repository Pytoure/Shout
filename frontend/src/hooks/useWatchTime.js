import { useCallback, useEffect, useRef } from "react";
import { trackView } from "../lib/viewTracker";

/**
 * Mesure le temps réellement regardé d'une publication tant qu'elle est à l'écran.
 * Vidéo : on additionne la lecture effective (pause et avance rapide exclues) et on détecte la fin
 * d'une boucle. Photo : temps passé dessus. Le résultat part à la sortie de l'écran.
 */
export default function useWatchTime(postId, active, { videoRef, isVideo }) {
  const acc = useRef({ ms: 0, last: null, completed: false, since: null });

  const report = useCallback(() => {
    const a = acc.current;
    if (!isVideo && a.since != null) a.ms += performance.now() - a.since;
    const v = videoRef?.current;
    const duration = isVideo && v && Number.isFinite(v.duration) ? v.duration * 1000 : undefined;
    trackView({ postId, watchMs: a.ms, durationMs: duration, completed: a.completed });
    acc.current = { ms: 0, last: null, completed: false, since: null };
  }, [postId, isVideo, videoRef]);

  useEffect(() => {
    if (!active) return undefined;
    acc.current.since = performance.now();
    const onHide = () => {
      if (document.visibilityState !== "hidden") {
        acc.current.since = performance.now();
        return;
      }
      report();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      report();
    };
  }, [active, report]);

  const onTimeUpdate = useCallback((e) => {
    const v = e.currentTarget;
    const a = acc.current;
    if (a.last != null) {
      const d = v.currentTime - a.last;
      if (d > 0 && d < 1.5) a.ms += d * 1000;
      else if (d < 0 && Number.isFinite(v.duration)) {
        // retour au début : une boucle complète vient de se terminer
        a.completed = true;
        a.ms += Math.max(0, Math.min(1.5, v.duration - a.last)) * 1000 + Math.min(1.5, v.currentTime) * 1000;
      }
    }
    a.last = v.currentTime;
  }, []);

  return { onTimeUpdate };
}
