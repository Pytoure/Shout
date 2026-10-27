// Tuiles de la grille « Explorer » (style RedNote) : publications et shouts en notes texte.
import React, { memo } from "react";
import { Heart, MessageCircle, Play } from "lucide-react";
import { getEmotion } from "../../lib/constants";
import { compactNumber, formatDuration } from "../../lib/format";
import { mediaRatio } from "../../lib/feedMix";
import { imageUrl, videoPoster } from "../../lib/media";
import { htmlToText } from "../../lib/sanitize";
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
          {isVideo && (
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

/** Un shout dans la grille, comme une « note texte » RedNote : on le lit d'un coup d'œil. */
export const ShoutTile = memo(function ShoutTile({ shout, onOpen }) {
  const e = getEmotion(shout.emotion);
  const text = htmlToText(shout.content || "") || (shout.audio ? "🎙️ " + t("Shout vocal") : "");
  return (
    <article className="overflow-hidden rounded-2xl bg-surface shadow-card">
      <button onClick={() => onOpen(shout)} className="block w-full text-left">
        <div className="relative flex min-h-[190px] flex-col justify-between p-4" style={{ background: `linear-gradient(160deg, ${e.color}2e 0%, ${e.color}12 100%)` }}>
          <span className="text-[26px]" aria-hidden>{e.emoji}</span>
          <p className="mt-3 line-clamp-6 font-display text-[18px] font-extrabold leading-[1.18] tracking-tight">{text}</p>
          <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ backgroundColor: `${e.color}26`, color: e.color }}>{e.label}</span>
        </div>
      </button>
      <div className="flex items-center gap-2 px-3 pb-3 pt-2">
        <Avatar user={shout.user} size="xs" className="!h-5 !w-5" />
        <span className="min-w-0 flex-1 truncate text-[12px] text-muted">{shout.user?.username || t("Anonyme")}</span>
        <span className="flex items-center gap-1 text-[12px] text-muted"><MessageCircle size={14} /> {compactNumber(shout.commentsCount || 0)}</span>
      </div>
    </article>
  );
});

/** Hauteur relative estimée d'une tuile (pour équilibrer les colonnes). */
export function tileHeight({ kind, item }) {
  if (kind === "shout") return 1.15 + Math.min(0.5, (htmlToText(item.content || "").length / 400));
  return mediaRatio(item) + (item.caption ? 0.32 : 0.16);
}
