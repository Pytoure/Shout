// Rangée de petites vidéos glissée dans le fil de shouts (comme les « Reels suggérés » d'Instagram) :
// discrète, défilement horizontal, un toucher ouvre le lecteur.
import React, { memo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, Clapperboard, Heart, Play } from "lucide-react";
import { compactNumber, formatDuration } from "../../lib/format";
import { imageUrl, videoPoster } from "../../lib/media";
import { t } from "../../i18n";
import Avatar from "../ui/Avatar";

function RailTile({ post }) {
  const navigate = useNavigate();
  const isVideo = post.mediaType === "video";
  const cover = isVideo ? videoPoster(post.mediaUrl, 300) : imageUrl(post.mediaUrl, 300);
  return (
    <button
      onClick={() => navigate(`/videos?v=${post._id}`)}
      className="relative w-[118px] shrink-0 snap-start overflow-hidden rounded-xl bg-surface-2 text-left transition active:scale-[0.97] sm:w-[132px]"
      style={{ aspectRatio: "9 / 16" }}
      aria-label={post.caption || t("Regarder")}
    >
      {cover ? (
        <img src={cover} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <video src={`${post.mediaUrl}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <span className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70" />
      {isVideo && (
        <span className="absolute left-1.5 top-1.5 flex items-center gap-0.5 rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
          <Play size={9} fill="currentColor" /> {post.duration ? formatDuration(post.duration) : ""}
        </span>
      )}
      <span className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 text-white">
        <Avatar user={post.user} size="xs" className="!h-[18px] !w-[18px] ring-1 ring-white/70" />
        <span className="min-w-0 flex-1 truncate text-[11px] font-semibold drop-shadow">{post.user?.username}</span>
        <span className="flex items-center gap-0.5 text-[10px] font-semibold"><Heart size={10} fill="currentColor" /> {compactNumber(post.reactionCounts?.like || 0)}</span>
      </span>
    </button>
  );
}

function VideoRail({ posts }) {
  if (!posts?.length) return null;
  return (
    <section className="border-b border-line py-3" aria-label={t("Vidéos pour toi")}>
      <div className="mb-2 flex items-center justify-between px-4">
        <h3 className="flex items-center gap-1.5 text-[15px] font-bold"><Clapperboard size={16} /> {t("Vidéos pour toi")}</h3>
        <Link to="/videos" className="flex items-center text-[13px] font-semibold text-accent">{t("Tout voir")} <ChevronRight size={15} /></Link>
      </div>
      <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4 pb-1">
        {posts.map((p) => <RailTile key={p._id} post={p} />)}
      </div>
    </section>
  );
}

export default memo(VideoRail);
