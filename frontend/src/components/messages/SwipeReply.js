// Glisser un message de gauche à droite (écran tactile) pour y répondre, comme dans les messageries.
// Un appui long ouvre les actions du message (utile pour les vocaux, dont le lecteur capte le toucher).
import React, { useRef, useState } from "react";
import { CornerUpLeft } from "lucide-react";
import { vibrate } from "../../lib/sound";

const THRESHOLD = 56; // px à parcourir pour déclencher la réponse
const MAX = 80;
const LONG_PRESS_MS = 450;

export default function SwipeReply({ onReply, onLongPress, disabled, children, className = "" }) {
  const start = useRef(null);
  const armed = useRef(false);
  const pressTimer = useRef(null);
  const longPressed = useRef(false);
  const [dx, setDx] = useState(0);

  const cancelPress = () => clearTimeout(pressTimer.current);

  const reset = () => {
    cancelPress();
    start.current = null;
    armed.current = false;
    setDx(0);
  };

  const onPointerDown = (e) => {
    if (disabled || e.pointerType !== "touch") return;
    start.current = { x: e.clientX, y: e.clientY, locked: null };
    longPressed.current = false;
    if (onLongPress) {
      pressTimer.current = setTimeout(() => {
        longPressed.current = true;
        start.current = null; // plus de glissement après un appui long
        vibrate(15);
        onLongPress();
      }, LONG_PRESS_MS);
    }
  };

  const onPointerMove = (e) => {
    const s = start.current;
    if (!s) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    // On attend de connaître l'intention : défilement vertical ou glissement horizontal.
    if (s.locked === null) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      cancelPress();
      s.locked = Math.abs(mx) > Math.abs(my) * 1.3 && mx > 0 ? "x" : "y";
    }
    if (s.locked !== "x") return;
    const next = Math.max(0, Math.min(MAX, mx * 0.75));
    if (next >= THRESHOLD && !armed.current) {
      armed.current = true;
      vibrate(12);
    } else if (next < THRESHOLD) armed.current = false;
    setDx(next);
  };

  const onPointerUp = () => {
    if (armed.current) onReply();
    reset();
  };

  const progress = Math.min(1, dx / THRESHOLD);
  return (
    <div
      className={`relative ${className}`}
      style={{ touchAction: "pan-y", WebkitTouchCallout: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={reset}
      // Le relâchement d'un appui long ne doit pas déclencher le clic (lecture d'un vocal…).
      onClickCapture={(e) => {
        if (longPressed.current) {
          e.stopPropagation();
          e.preventDefault();
          longPressed.current = false;
        }
      }}
      onContextMenu={(e) => {
        if (!onLongPress || disabled) return;
        e.preventDefault(); // clic droit sur ordinateur, appui long natif sur Android
        if (!longPressed.current) onLongPress();
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute left-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-surface-2 text-muted"
        style={{ opacity: progress, transform: `translateY(-50%) scale(${0.6 + progress * 0.4})` }}
      >
        <CornerUpLeft size={16} />
      </span>
      <div style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? "none" : "transform 180ms ease-out" }}>
        {children}
      </div>
    </div>
  );
}
