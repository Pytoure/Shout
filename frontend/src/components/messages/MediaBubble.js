// Photo ou vidéo dans une bulle de conversation, avec ouverture en plein écran.
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Play, X } from "lucide-react";
import { t } from "../../i18n";
import { imageUrl, videoPoster, videoUrl } from "../../lib/media";

// Taille réservée avant chargement : la conversation ne « saute » pas quand l'image arrive.
const ratioOf = (m) => {
  const r = m.width && m.height ? m.width / m.height : m.type === "video" ? 9 / 16 : 1;
  return Math.min(Math.max(r, 0.56), 1.8);
};

function Lightbox({ media, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="absolute right-3 top-3 z-10 flex gap-2 pt-safe">
        {!media.local && (
          <a
            href={media.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label={t("Ouvrir l'original")}
          >
            <Download size={20} />
          </a>
        )}
        <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label={t("Fermer")}>
          <X size={22} />
        </button>
      </div>
      {media.type === "video" ? (
        <video
          src={media.local ? media.url : videoUrl(media.url, 1080)}
          controls
          autoPlay
          playsInline
          className="max-h-full max-w-full"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <img src={media.local ? media.url : imageUrl(media.url, 1600)} alt="" className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
      )}
    </div>,
    document.body
  );
}

/**
 * @param media { url, type, width, height, duration, local? } — `local` : aperçu avant la fin de l'envoi
 * @param progress 0..1 pendant l'envoi
 */
export default function MediaBubble({ media, progress = null, className = "" }) {
  const [open, setOpen] = useState(false);
  const uploading = progress !== null;
  const src = media.local ? media.url : media.type === "video" ? videoPoster(media.url, 480) : imageUrl(media.url, 480);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (!uploading) setOpen(true);
        }}
        className={`relative block w-[240px] max-w-full overflow-hidden bg-surface-3 sm:w-[280px] ${className}`}
        style={{ aspectRatio: ratioOf(media) }}
        aria-label={media.type === "video" ? t("Lire la vidéo") : t("Voir la photo")}
      >
        {media.type === "video" && media.local ? (
          <video src={media.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        ) : (
          <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        {media.type === "video" && !uploading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
              <Play size={22} fill="currentColor" className="ml-0.5" />
            </span>
          </span>
        )}
        {uploading && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-[13px] font-semibold text-white">
            <span className="h-1.5 w-2/3 overflow-hidden rounded-full bg-white/30">
              <span className="block h-full rounded-full bg-white transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
            {Math.round(progress * 100)} %
          </span>
        )}
      </button>
      {open && <Lightbox media={media} onClose={() => setOpen(false)} />}
    </>
  );
}
