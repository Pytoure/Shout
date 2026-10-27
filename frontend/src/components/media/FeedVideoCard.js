// Vidéo glissée dans le fil de shouts, comme Instagram ou Facebook le font avec les Reels :
// même habillage qu'un shout, lecture automatique en muet quand elle est visible.
import React, { memo, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clapperboard, Heart, MessageCircle, Volume2, VolumeX } from "lucide-react";
import { compactNumber, timeAgo } from "../../lib/format";
import { mediaRatio } from "../../lib/feedMix";
import { imageUrl, videoPoster, videoUrl } from "../../lib/media";
import { useNetwork } from "../../lib/network";
import { t } from "../../i18n";
import Avatar from "../ui/Avatar";

function FeedVideoCard({ post, onLike }) {
  const navigate = useNavigate();
  const ref = useRef(null);
  const videoRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [muted, setMuted] = useState(true);
  const { slow } = useNetwork();
  const isVideo = post.mediaType === "video";
  const ratio = Math.min(1.25, mediaRatio(post));
  const liked = post.myReaction === "like";

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([en]) => setVisible(en.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (visible && !slow) v.play().catch(() => {});
    else v.pause();
  }, [visible, slow]);

  const open = () => navigate(`/videos?v=${post._id}`);

  return (
    <article ref={ref} className="border-b border-line px-4 py-3">
      <div className="flex items-center gap-2.5">
        <Link to={`/u/${post.user?._id}`}><Avatar user={post.user} size="md" /></Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px]">
            <Link to={`/u/${post.user?._id}`} className="font-bold hover:underline">{post.user?.username}</Link>
            <span className="text-muted"> · {timeAgo(post.createdAt)}</span>
          </p>
          <p className="flex items-center gap-1 text-[12px] font-semibold text-muted"><Clapperboard size={12} /> {isVideo ? t("Vidéo") : t("Photo")}</p>
        </div>
      </div>
      {post.caption && <p className="mt-2 line-clamp-3 text-[15px] leading-snug">{post.caption}</p>}

      <div className="relative mt-2.5 overflow-hidden rounded-2xl bg-black" style={{ paddingTop: `${ratio * 100}%` }} onClick={open} role="button" aria-label={t("Regarder")}>
        {isVideo ? (
          <video
            ref={videoRef}
            src={visible || !slow ? videoUrl(post.mediaUrl, 720) : undefined}
            poster={videoPoster(post.mediaUrl, 720)}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <img src={imageUrl(post.mediaUrl, 720)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {isVideo && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur"
            aria-label={muted ? t("Activer le son") : t("Couper le son")}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        )}
        <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/50 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur">{t("Voir plus de vidéos")} →</span>
      </div>

      <div className="mt-2 flex items-center gap-5 text-[14px] text-muted">
        <button onClick={() => onLike(post)} className="flex items-center gap-1.5" aria-pressed={liked} aria-label={liked ? t("Je n'aime plus") : t("J'aime")}>
          <Heart size={19} className={liked ? "text-rose-500" : ""} fill={liked ? "currentColor" : "none"} /> {compactNumber(post.reactionCounts?.like || 0)}
        </button>
        <button onClick={open} className="flex items-center gap-1.5" aria-label={t("Commentaires")}>
          <MessageCircle size={19} /> {compactNumber(post.commentsCount || 0)}
        </button>
      </div>
    </article>
  );
}

export default memo(FeedVideoCard);
