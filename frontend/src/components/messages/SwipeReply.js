// Glisser un message de gauche à droite (écran tactile) pour y répondre, comme dans les messageries.
import React, { useRef, useState } from "react";
import { CornerUpLeft } from "lucide-react";
import { vibrate } from "../../lib/sound";

const THRESHOLD = 56; // px à parcourir pour déclencher la réponse
const MAX = 80;

export default function SwipeReply({ onReply, disabled, children, className = "" }) {
  const start = useRef(null);
  const armed = useRef(false);
  const [dx, setDx] = useState(0);

  const reset = () => {
    start.current = null;
    armed.current = false;
    setDx(0);
  };

  const onPointerDown = (e) => {
    if (disabled || e.pointerType !== "touch") return;
    start.current = { x: e.clientX, y: e.clientY, locked: null };
  };

  const onPointerMove = (e) => {
    const s = start.current;
    if (!s) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    // On attend de connaître l'intention : défilement vertical ou glissement horizontal.
    if (s.locked === null) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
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
      style={{ touchAction: "pan-y" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={reset}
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
