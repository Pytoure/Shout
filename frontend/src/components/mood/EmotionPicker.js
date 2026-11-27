// Sélecteur de vibe regroupé : « Ça va », « Entre les deux », « Pas facile ».
// Les états nuancés (ni bien ni mal, partagé·e, dans le flou…) ont leur propre place.
import React from "react";
import { EMOTION_GROUPS, EMOTION_MAP } from "../../lib/constants";

/**
 * @param variant "tiles" (grandes cases) ou "chips" (pastilles compactes)
 * @param isActive (key) => bool — permet la sélection multiple
 * @param onSelect (key) => void
 */
export default function EmotionPicker({ variant = "tiles", isActive, onSelect, className = "" }) {
  return (
    <div className={`space-y-4 ${className}`}>
      {EMOTION_GROUPS.map((group) => (
        <section key={group.key} aria-label={group.label}>
          <h3 className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-subtle">{group.label}</h3>
          <div className={variant === "tiles" ? "grid grid-cols-3 gap-2 sm:grid-cols-5" : "flex flex-wrap gap-1.5"}>
            {group.keys.map((key) => {
              const e = EMOTION_MAP[key];
              const active = isActive(key);
              return variant === "tiles" ? (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelect(key)}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-3 transition active:scale-95 ${active ? "shadow-card" : "border-line hover:bg-surface-2"}`}
                  style={active ? { borderColor: e.color, backgroundColor: `${e.color}14` } : undefined}
                >
                  <span className="text-[28px]" aria-hidden="true">{e.emoji}</span>
                  <span className="text-center text-[12px] font-semibold leading-tight" style={active ? { color: e.color } : undefined}>{e.label}</span>
                </button>
              ) : (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelect(key)}
                  aria-pressed={active}
                  className="chip !px-3 !py-1 text-[13px]"
                  style={active ? { backgroundColor: e.color, borderColor: e.color, color: "#fff" } : undefined}
                >
                  <span aria-hidden="true">{e.emoji}</span> {e.label}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
