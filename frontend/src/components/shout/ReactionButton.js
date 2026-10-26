import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart } from "lucide-react";
import { REACTIONS, REACTION_MAP } from "../../lib/constants";
import { compactNumber } from "../../lib/format";
import { vibrate } from "../../lib/sound";
import { t } from "../../i18n";

/**
 * Bouton de réaction à la Facebook : un tap = « J'aime » (ou retirer),
 * un appui long / survol = palette des 4 réactions.
 */
export default function ReactionButton({ myReaction, onReact, size = "md" }) {
  const [open, setOpen] = useState(false);
  const pressTimer = useRef(null);
  const hoverTimer = useRef(null);
  const longPressed = useRef(false);
  const current = myReaction ? REACTION_MAP[myReaction] : null;

  useEffect(() => () => {
    clearTimeout(pressTimer.current);
    clearTimeout(hoverTimer.current);
  }, []);

  const choose = (type) => {
    setOpen(false);
    vibrate(8);
    onReact(type);
  };

  const onPointerDown = (e) => {
    if (e.pointerType === "mouse") return;
    longPressed.current = false;
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      vibrate(15);
      setOpen(true);
    }, 380);
  };
  const cancelPress = () => clearTimeout(pressTimer.current);

  const onClick = (e) => {
    e.stopPropagation();
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    choose(current ? current.key : "like");
  };

  return (
    <div
      className="relative"
      onMouseEnter={() => (hoverTimer.current = setTimeout(() => setOpen(true), 450))}
      onMouseLeave={() => {
        clearTimeout(hoverTimer.current);
        hoverTimer.current = setTimeout(() => setOpen(false), 250);
      }}
    >
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30 sm:hidden" onClick={(e) => { e.stopPropagation(); setOpen(false); }} />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ type: "spring", damping: 22, stiffness: 400 }}
              className="absolute bottom-full left-0 z-40 mb-2 flex gap-1 rounded-full border border-line bg-surface p-1.5 shadow-pop"
              onClick={(e) => e.stopPropagation()}
            >
              {REACTIONS.map((r, i) => (
                <motion.button
                  key={r.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: i * 0.035 } }}
                  whileHover={{ scale: 1.35, y: -6 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => choose(r.key)}
                  className={`group relative flex h-11 w-11 items-center justify-center rounded-full text-[26px] ${
                    myReaction === r.key ? "bg-surface-2" : ""
                  }`}
                  aria-label={r.label}
                >
                  {r.emoji}
                  <span className="pointer-events-none absolute -top-7 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-bg opacity-0 transition group-hover:opacity-100">
                    {r.label}
                  </span>
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <button
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerUp={cancelPress}
        onPointerLeave={cancelPress}
        onContextMenu={(e) => e.preventDefault()}
        className={`flex select-none items-center gap-1.5 rounded-full font-semibold transition hover:bg-surface-2 active:scale-95 ${
          size === "lg" ? "px-4 py-2 text-[15px]" : "-ml-2 px-2 py-1.5 text-[13px]"
        } ${current ? current.color : "text-muted"}`}
        aria-label={current ? t("Réaction : {label}", { label: current.label }) : t("J'aime")}
      >
        {current ? (
          <span key={current.key} className="animate-pop-in text-[18px] leading-none">{current.emoji}</span>
        ) : (
          <Heart size={18} />
        )}
        <span>{current ? current.label : t("J'aime")}</span>
      </button>
    </div>
  );
}

/** Résumé des réactions : émojis superposés + total. */
export function ReactionSummary({ counts = {}, className = "" }) {
  const entries = REACTIONS.map((r) => ({ ...r, n: counts[r.key] || 0 })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
  const total = entries.reduce((a, r) => a + r.n, 0);
  if (!total) return null;
  return (
    <span className={`flex items-center gap-1.5 text-[13px] text-muted ${className}`} title={entries.map((e) => `${e.label} : ${e.n}`).join(" · ")}>
      <span className="flex -space-x-1">
        {entries.slice(0, 3).map((r) => (
          <span key={r.key} className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-surface text-[12px] ring-2 ring-surface">
            {r.emoji}
          </span>
        ))}
      </span>
      {compactNumber(total)}
    </span>
  );
}
