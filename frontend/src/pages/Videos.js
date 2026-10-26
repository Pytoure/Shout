import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Clapperboard, Heart, Pause, Play, Plus, Share, Volume2, VolumeX } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import { shareLink } from "../components/shout/ShoutCard";
import Avatar from "../components/ui/Avatar";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import useInfiniteList from "../hooks/useInfiniteList";
import { postsApi } from "../lib/api";
import { sendOrQueue } from "../lib/outbox";
import { notifyQueued } from "../lib/offlineToast";
import { REACTIONS, getEmotion } from "../lib/constants";
import { compactNumber, timeAgo } from "../lib/format";
import { vibrate } from "../lib/sound";
import { t } from "../i18n";
import { imageUrl, videoPoster, videoUrl } from "../lib/media";
import { useNetwork } from "../lib/network";

function applyPostReaction(post, type) {
  const prev = post.myReaction;
  const next = prev === type ? null : type;
  const counts = { ...post.reactionCounts };
  if (prev) counts[prev] = Math.max(0, (counts[prev] || 1) - 1);
  if (next) counts[next] = (counts[next] || 0) + 1;
  return { ...post, myReaction: next, reactionCounts: counts };
}

function Reel({ post, active, muted, onToggleMute, onReact, onFollow, isMe }) {
  const videoRef = useRef(null);
  const lastTap = useRef(0);
  const tapTimer = useRef(null);
  const [paused, setPaused] = useState(false);
  const [flash, setFlash] = useState(null);
  const [hearts, setHearts] = useState([]);
  const [progress, setProgress] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const isVideo = post.mediaType === "video";
  const { slow } = useNetwork();

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active && !paused) v.play().catch(() => {});
    else v.pause();
  }, [active, paused]);

  useEffect(() => {
    if (!active) {
      setPaused(false);
      if (videoRef.current) videoRef.current.currentTime = 0;
    }
  }, [active]);

  const onTap = (e) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    if (now - lastTap.current < 280) {
      // Double tap : « J'aime » avec cœur animé (comme Instagram).
      clearTimeout(tapTimer.current);
      const id = now;
      setHearts((h) => [...h, { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
      setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1000);
      if (post.myReaction !== "like") onReact(post, "like");
      vibrate(12);
    } else if (isVideo) {
      tapTimer.current = setTimeout(() => {
        setPaused((p) => !p);
        setFlash(paused ? "play" : "pause");
        setTimeout(() => setFlash(null), 500);
      }, 280);
    }
    lastTap.current = now;
  };

  const author = post.user || {};
  const totalReactions = Object.values(post.reactionCounts || {}).reduce((a, b) => a + b, 0);

  return (
    <section className="relative flex h-full w-full snap-start snap-always items-center justify-center bg-black">
      <div className="relative h-full w-full overflow-hidden sm:aspect-[9/16] sm:h-[calc(100%-32px)] sm:w-auto sm:rounded-2xl" onClick={onTap}>
        {isVideo ? (
          <video
            ref={videoRef}
            src={videoUrl(post.mediaUrl)}
            poster={videoPoster(post.mediaUrl)}
            className="h-full w-full object-cover"
            loop
            muted={muted}
            playsInline
            preload={active ? (slow ? "metadata" : "auto") : slow ? "none" : "metadata"}
            onTimeUpdate={(e) => e.currentTarget.duration && setProgress(e.currentTarget.currentTime / e.currentTarget.duration)}
          />
        ) : (
          <img src={imageUrl(post.mediaUrl, 720)} alt={post.caption || t("Publication")} className="h-full w-full object-contain" loading="lazy" decoding="async" />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent" />

        <AnimatePresence>
          {flash && (
            <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.3 }} className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-black/40 text-white">
                {flash === "pause" ? <Pause size={36} fill="currentColor" /> : <Play size={36} fill="currentColor" className="ml-1" />}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        {hearts.map((h) => (
          <Heart key={h.id} size={96} className="pointer-events-none absolute -ml-12 -mt-12 animate-heart-burst text-rose-500 drop-shadow-xl" fill="currentColor" style={{ left: h.x, top: h.y }} />
        ))}

        {/* Infos auteur + légende */}
        <div className="absolute bottom-0 left-0 right-16 p-4 pb-20 text-white sm:pb-6" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2.5">
            <Link to={`/u/${author._id}`}><Avatar user={author} size="sm" className="ring-1 ring-white/60" /></Link>
            <Link to={`/u/${author._id}`} className="text-[15px] font-semibold drop-shadow">{author.username}</Link>
            <span className="text-[13px] text-white/70">· {timeAgo(post.createdAt)}</span>
            {!isMe && author._id && (
              <button onClick={() => onFollow(author._id)} className={`ml-1 rounded-lg border px-3 py-1 text-[13px] font-semibold ${author.isFollowed ? "border-white/30 text-white/80" : "border-white"}`}>
                {author.isFollowed ? t("Abonné") : t("Suivre")}
              </button>
            )}
          </div>
          {post.caption && (
            <p onClick={() => setExpanded((x) => !x)} className={`mt-2 cursor-pointer text-[14px] leading-snug drop-shadow ${expanded ? "" : "line-clamp-2"}`}>
              {post.caption}
            </p>
          )}
          {(post.tags?.length > 0 || post.emotions?.length > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[13px] font-semibold">
              {post.tags?.map((tag) => <span key={tag}>#{tag}</span>)}
              {post.emotions?.map((e) => {
                const emo = getEmotion(e);
                return <span key={e} className="rounded-full bg-white/15 px-2 backdrop-blur">{emo.emoji} {emo.label}</span>;
              })}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="absolute bottom-20 right-2 flex flex-col items-center gap-4 text-white sm:bottom-6" onClick={(e) => e.stopPropagation()}>
          {REACTIONS.map((r) => {
            const mine = post.myReaction === r.key;
            return (
              <button key={r.key} onClick={() => onReact(post, r.key)} className="flex flex-col items-center gap-0.5" aria-label={r.label} aria-pressed={mine}>
                <span className={`flex h-11 w-11 items-center justify-center rounded-full text-[24px] transition active:scale-75 ${mine ? "scale-110 bg-white/25" : "bg-black/20"} backdrop-blur-sm`}>
                  {r.key === "like" ? <Heart size={26} className={mine ? "text-rose-500" : ""} fill={mine ? "currentColor" : "none"} /> : <span className={mine ? "" : "grayscale-[30%]"}>{r.emoji}</span>}
                </span>
                <span className="text-[12px] font-semibold drop-shadow">{compactNumber(post.reactionCounts?.[r.key] || 0)}</span>
              </button>
            );
          })}
          <button onClick={() => shareLink(`/post/${post._id}`)} className="flex flex-col items-center gap-0.5" aria-label={t("Partager")}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/20 backdrop-blur-sm"><Share size={22} /></span>
            <span className="text-[12px] font-semibold">{t("Partager")}</span>
          </button>
          {isVideo && (
            <button onClick={onToggleMute} className="flex h-11 w-11 items-center justify-center rounded-full bg-black/20 backdrop-blur-sm" aria-label={muted ? t("Activer le son") : t("Couper le son")}>
              {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
            </button>
          )}
        </div>

        {isVideo && (
          <div className="absolute inset-x-0 bottom-[60px] h-0.5 bg-white/20 sm:bottom-0">
            <div className="h-full bg-white" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
        <span className="sr-only">{t("{n} réactions", { n: totalReactions })}</span>
      </div>
    </section>
  );
}

export default function Videos() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const [activeId, setActiveId] = useState(null);
  const [muted, setMuted] = useState(() => sessionStorage.getItem("reels:muted") !== "0");

  const fetchPage = useCallback((before) => postsApi.feed({ before, limit: 8 }), []);
  const feed = useInfiniteList(fetchPage, [], { cacheKey: "reels" });
  const { items, setItems, loadMore } = feed;

  // Détermine la publication visible pour la lecture automatique.
  useEffect(() => {
    const root = containerRef.current;
    if (!root || !items.length) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveId(e.target.dataset.id)),
      { root, threshold: 0.6 }
    );
    root.querySelectorAll("[data-id]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  // Précharge la suite à l'approche de la fin.
  useEffect(() => {
    const idx = items.findIndex((p) => p._id === activeId);
    if (idx >= items.length - 3) loadMore();
  }, [activeId, items, loadMore]);

  const toggleMute = () =>
    setMuted((m) => {
      sessionStorage.setItem("reels:muted", m ? "0" : "1");
      return !m;
    });

  const react = async (post, type) => {
    setItems((list) => list.map((p) => (p._id === post._id ? applyPostReaction(p, type) : p)));
    try {
      const { queued, data: res } = await sendOrQueue({ method: "post", url: "/posts/react", data: { postId: post._id, type } });
      if (queued) return notifyQueued();
      setItems((list) => list.map((p) => (p._id === post._id ? { ...p, ...res } : p)));
    } catch (err) {
      setItems((list) => list.map((p) => (p._id === post._id ? post : p)));
      toast.error(err.message);
    }
  };

  const follow = async (authorId) => {
    const setFollowed = (value) =>
      setItems((list) => list.map((p) => (p.user?._id === authorId ? { ...p, user: { ...p.user, isFollowed: value } } : p)));
    const was = items.find((p) => p.user?._id === authorId)?.user?.isFollowed;
    setFollowed(!was);
    try {
      const { queued, data: res } = await sendOrQueue({ method: "post", url: `/users/follow/${authorId}` });
      if (queued) return notifyQueued();
      setFollowed(res.following);
    } catch (err) {
      setFollowed(was);
      toast.error(err.message);
    }
  };

  return (
    <AppShell immersive>
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-3 pt-safe text-white sm:hidden">
        <h1 className="font-display text-xl font-bold drop-shadow">{t("Vidéos")}</h1>
        <button className="flex h-10 w-10 items-center justify-center rounded-full" onClick={() => navigate("/upload")} aria-label={t("Publier")}>
          <Camera size={24} />
        </button>
      </div>

      {feed.loading ? (
        <div className="flex h-full items-center justify-center text-white"><Spinner size={32} /></div>
      ) : !items.length ? (
        <div className="flex h-full flex-col items-center justify-center px-8 text-center text-white">
          <Clapperboard size={56} strokeWidth={1.2} />
          <h2 className="mt-5 font-display text-2xl font-bold">{feed.error ? t("Impossible de charger les vidéos") : t("Rien à voir pour l'instant")}</h2>
          <p className="mt-2 text-white/70">{feed.error ? feed.error.message : t("Partage la première photo ou vidéo de la communauté.")}</p>
          {feed.error ? (
            <button className="btn btn-md mt-6 bg-white text-black" onClick={feed.refresh}>{t("Réessayer")}</button>
          ) : (
            <button className="btn btn-spark btn-md mt-6" onClick={() => navigate("/upload")}><Plus size={18} /> {t("Publier")}</button>
          )}
        </div>
      ) : (
        <div ref={containerRef} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain">
          {items.map((post) => (
            <div key={post._id} data-id={post._id} className="h-full">
              <Reel
                post={post}
                active={activeId === post._id}
                muted={muted}
                onToggleMute={toggleMute}
                onReact={react}
                onFollow={follow}
                isMe={post.user?._id === user?._id}
              />
            </div>
          ))}
          {feed.loadingMore && <div className="flex h-24 items-center justify-center text-white"><Spinner /></div>}
        </div>
      )}
    </AppShell>
  );
}
