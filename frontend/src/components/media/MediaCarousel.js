// Carrousel de médias d'une publication (façon Instagram) : glisser horizontalement, points
// indicateurs, compteur « 2/4 », flèches au survol sur ordinateur.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { imageUrl, videoPoster, videoUrl } from "../../lib/media";
import { t } from "../../i18n";

/** Médias d'une publication (les anciennes n'en ont qu'un, décrit par mediaUrl/mediaType). */
export const mediaOf = (post) =>
  post?.media?.length ? post.media : post ? [{ url: post.mediaUrl, type: post.mediaType, width: post.width, height: post.height, duration: post.duration }] : [];

/** Petit pictogramme « plusieurs médias » pour les vignettes. */
export function MultiBadge({ className = "" }) {
  return <Layers size={16} className={`text-white drop-shadow ${className}`} aria-label={t("Plusieurs médias")} />;
}

/** Points indicateurs (au plus 7 visibles, comme Instagram). */
export function Dots({ count, index, light = false, className = "" }) {
  if (count < 2) return null;
  const start = Math.max(0, Math.min(index - 3, count - 7));
  return (
    <div className={`flex items-center justify-center gap-1 ${className}`} aria-hidden="true">
      {Array.from({ length: Math.min(count, 7) }, (_, k) => {
        const i = start + k;
        const edge = count > 7 && ((k === 0 && start > 0) || (k === 6 && start + 7 < count));
        return (
          <span
            key={i}
            className={`rounded-full transition-all ${edge ? "h-1 w-1" : "h-1.5 w-1.5"} ${i === index ? (light ? "bg-white" : "bg-accent") : light ? "bg-white/45" : "bg-ink/20"}`}
          />
        );
      })}
    </div>
  );
}

/** Suit l'élément visible d'un défilement horizontal. */
export function useCarouselIndex(count) {
  const ref = useRef(null);
  const [index, setIndex] = useState(0);
  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    setIndex(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / el.clientWidth))));
  }, [count]);
  const go = useCallback((i) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }, []);
  return { ref, index, onScroll, go };
}

export default function MediaCarousel({ post }) {
  const items = mediaOf(post);
  const { ref, index, onScroll, go } = useCarouselIndex(items.length);
  const videos = useRef([]);

  // Seule la vidéo affichée joue.
  useEffect(() => {
    videos.current.forEach((v, i) => v && i !== index && v.pause());
  }, [index]);

  // Format fixé par la couverture, comme Instagram : entre 1,91:1 (paysage) et 4:5 (portrait).
  // Une publication d'un seul média garde son format (dans la limite de 80 % de l'écran).
  const multi = items.length > 1;
  const cover = items[0] || {};
  const ratio = cover.width && cover.height ? Math.min(1.25, Math.max(1 / 1.91, cover.height / cover.width)) : 1;
  const fit = multi ? "h-full w-full object-cover" : "max-h-[80vh] w-full object-contain";

  return (
    <div className="group relative bg-black" style={multi ? { aspectRatio: `1 / ${ratio}` } : undefined}>
      <div ref={ref} onScroll={onScroll} className={`no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain ${multi ? "absolute inset-0" : ""}`}>
        {items.map((m, i) => (
          <div key={`${m.url}:${i}`} className={`flex w-full shrink-0 snap-center snap-always items-center justify-center ${multi ? "h-full" : "max-h-[80vh]"}`}>
            {m.type === "video" ? (
              <video ref={(el) => (videos.current[i] = el)} src={videoUrl(m.url, 1080)} poster={videoPoster(m.url)} controls playsInline preload={i <= index + 1 ? "metadata" : "none"} className={fit} />
            ) : (
              <img src={imageUrl(m.url, 1080)} alt={post.caption || t("Publication")} className={fit} loading={i <= index + 1 ? "eager" : "lazy"} decoding="async" draggable={false} />
            )}
          </div>
        ))}
      </div>
      {items.length > 1 && (
        <>
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[12px] font-semibold text-white">
            {index + 1}/{items.length}
          </span>
          {index > 0 && (
            <button onClick={() => go(index - 1)} className="absolute left-2 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow group-hover:flex" aria-label={t("Précédent")}>
              <ChevronLeft size={18} />
            </button>
          )}
          {index < items.length - 1 && (
            <button onClick={() => go(index + 1)} className="absolute right-2 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow group-hover:flex" aria-label={t("Suivant")}>
              <ChevronRight size={18} />
            </button>
          )}
        </>
      )}
      {items.length > 1 && <Dots count={items.length} index={index} light className="pointer-events-none absolute inset-x-0 bottom-3" />}
    </div>
  );
}
