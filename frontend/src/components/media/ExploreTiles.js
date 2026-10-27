// Tuiles de la grille « Explorer » (style RedNote).
import React, { memo } from "react";
import { Heart, Play } from "lucide-react";
import { compactNumber, formatDuration } from "../../lib/format";
import { mediaRatio } from "../../lib/feedMix";
import { imageUrl, videoPoster } from "../../lib/media";
import { MultiBadge } from "./MediaCarousel";
import { t } from "../../i18n";
import Avatar from "../ui/Avatar";

const likes = (p) => p.reactionCounts?.like || 0;

function LikeButton({ liked, count, onClick, light = false }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex shrink-0 items-center gap-1 text-[12px] font-medium ${light ? "text-white/90" : "text-muted"}`}
      aria-label={liked ? t("Je n'aime plus") : t("J'aime")}
      aria-pressed={liked}
    >
      <Heart size={15} className={`transition active:scale-75 ${liked ? "text-rose-500" : ""}`} fill={liked ? "currentColor" : "none"} />
      {compactNumber(count)}
    </button>
  );
}

export const PostTile = memo(function PostTile({ post, onOpen, onLike }) {
  const ratio = mediaRatio(post);
  const isVideo = post.mediaType === "video";
  const cover = isVideo ? videoPoster(post.mediaUrl, 540) : imageUrl(post.mediaUrl, 540);
  return (
    <article className="overflow-hidden rounded-2xl bg-surface shadow-card">
      <button onClick={() => onOpen(post)} className="block w-full text-left" aria-label={post.caption || t("Ouvrir la publication")}>
        <div className="relative w-full overflow-hidden bg-surface-2" style={{ paddingTop: `${ratio * 100}%` }}>
          {cover ? (
            <img src={cover} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <video src={`${post.mediaUrl}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
          )}
          {post.media?.length > 1 ? (
            <span className="absolute right-2 top-2"><MultiBadge /></span>
          ) : isVideo && (
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/45 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
              <Play size={11} fill="currentColor" /> {post.duration ? formatDuration(post.duration) : ""}
            </span>
          )}
        </div>
        {post.caption && <p className="line-clamp-2 px-3 pt-2.5 text-[14px] font-semibold leading-snug">{post.caption}</p>}
      </button>
      <div className="flex items-center gap-2 px-3 pb-3 pt-2">
        <Avatar user={post.user} size="xs" className="!h-5 !w-5" />
        <span className="min-w-0 flex-1 truncate text-[12px] text-muted">{post.user?.username}</span>
        <LikeButton liked={post.myReaction === "like"} count={likes(post)} onClick={() => onLike(post)} />
      </div>
    </article>
  );
});

/** Hauteur relative estimée d'une tuile (pour équilibrer les colonnes). */
export function tileHeight({ item }) {
  return mediaRatio(item) + (item.caption ? 0.32 : 0.16);
}
