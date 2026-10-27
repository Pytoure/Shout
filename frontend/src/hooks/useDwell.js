import { useEffect, useRef } from "react";
import { trackShoutView } from "../lib/viewTracker";

/**
 * Temps pendant lequel un élément est réellement lisible à l'écran (≥ 60 % visible, onglet ouvert).
 * Envoyé quand il sort de l'écran, quand on quitte la page, ou au démontage.
 */
export default function useDwell(ref, shoutId, { enabled = true, opened = false } = {}) {
  const acc = useRef({ ms: 0, since: null });

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || !shoutId) return undefined;
    const a = acc.current;
    const start = () => a.since == null && (a.since = performance.now());
    const stop = () => {
      if (a.since != null) a.ms += performance.now() - a.since;
      a.since = null;
    };
    const report = () => {
      stop();
      if (a.ms > 0 || opened) trackShoutView({ shoutId, dwellMs: a.ms, opened });
      a.ms = 0;
    };
    let visible = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.6;
        if (visible && document.visibilityState === "visible") start();
        else report();
      },
      { threshold: [0, 0.6] }
    );
    io.observe(el);
    const onVis = () => (document.visibilityState === "visible" ? visible && start() : report());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      report();
    };
  }, [ref, shoutId, enabled, opened]);
}
