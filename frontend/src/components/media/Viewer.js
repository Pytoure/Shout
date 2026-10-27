// Lecteur plein écran (style RedNote) : défilement vertical, barre du bas « Dis quelque chose… »,
// commentaires en feuille, et des shouts glissés naturellement entre les vidéos.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronsUp, Heart, MessageCircle, Pause, Play, Share, Volume2, VolumeX } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { getEmotion } from "../../lib/constants";
import { compactNumber, timeAgo } from "../../lib/format";
import { imageUrl, videoPoster, videoUrl } from "../../lib/media";
import { useNetwork } from "../../lib/network";
import { htmlToText } from "../../lib/sanitize";
import { vibrate } from "../../lib/sound";
import { t } from "../../i18n";
import { shareLink } from "../shout/ShoutCard";
import Avatar from "../ui/Avatar";
import { CommentsSheet } from "./PostComments";

const HINT_KEY = "viewer:hint-seen";

function BottomBar({ placeholder, onCompose, children }) {
  return (
    <div className="relative z-10 flex h-[60px] shrink-0 items-center gap-3 bg-black px-3 pb-safe text-white" onClick={(e) => e.stopPropagation()}>
      <button onClick={onCompose} className="flex h-10 min-w-0 flex-1 items-center rounded-full bg-white/10 px-4 text-left text-[14px] text-white/60">
        <span className="truncate">✎ {placeholder}</span>
      </button>
      {children}
    </div>
  );
}
const Stat = ({ icon, count, onClick, label, active }) => (
  <button onClick={onClick} className="flex items-center gap-1.5 text-[15px] font-semibold" aria-label={label} aria-pressed={active}>
    {icon}
    {compactNumber(count)}
  </button>
);

function PostSlide({ post, active, preload, muted, onLike, onFollow, onComments, isMe }) {
  const videoRef = useRef(null);
  const lastTap = useRef(0);
  const tapTimer = useRef(null);
  const [paused, setPaused] = useState(false);
  const [flash, setFlash] = useState(null);
  const [hearts, setHearts] = useState([]);
  const [progress, setProgress] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { slow } = useNetwork();
  const isVideo = post.mediaType === "video";
  const tall = post.width && post.height ? post.height / post.width > 1.5 : isVideo;
  const author = post.user || {};
  const liked = post.myReaction === "like";

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active && !paused) v.play().catch(() => {});
    else v.pause();
  }, [active, paused]);
  useEffect(() => {
    if (!active) {
      setPaused(false);
      setExpanded(false);
      if (videoRef.current) videoRef.current.currentTime = 0;
    }
  }, [active]);

  const onTap = (e) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    if (now - lastTap.current < 280) {
      clearTimeout(tapTimer.current);
      const id = now;
      setHearts((h) => [...h, { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
      setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1000);
      if (!liked) onLike(post);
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

  return (
    <section className="flex h-full w-full snap-start snap-always flex-col bg-black">
      <div className="relative min-h-0 flex-1 overflow-hidden" onClick={onTap}>
        {isVideo ? (
          <video
            ref={videoRef}
            src={videoUrl(post.mediaUrl)}
            poster={videoPoster(post.mediaUrl)}
            className={`h-full w-full ${tall ? "object-cover" : "object-contain"}`}
            loop
            muted={muted}
            playsInline
            preload={active || preload ? (slow ? "metadata" : "auto") : "none"}
            onTimeUpdate={(e) => e.currentTarget.duration && setProgress(e.currentTarget.currentTime / e.currentTarget.duration)}
          />
        ) : (
          <img src={imageUrl(post.mediaUrl, 1080)} alt={post.caption || t("Publication")} className="h-full w-full object-contain" decoding="async" />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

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

        {/* Auteur, légende et hashtags : en bas, comme RedNote */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-4 text-white" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2.5">
            <Link to={`/u/${author._id}`}><Avatar user={author} size="sm" className="ring-1 ring-white/60" /></Link>
            <Link to={`/u/${author._id}`} className="min-w-0 truncate text-[15px] font-semibold drop-shadow">{author.username}</Link>
            {!isMe && author._id && (
              <button
                onClick={() => onFollow(author._id)}
                className={`ml-1 shrink-0 rounded-full px-4 py-1 text-[13px] font-bold transition active:scale-95 ${author.isFollowed ? "bg-white/15 text-white/85" : "bg-accent text-white"}`}
              >
                {author.isFollowed ? t("Abonné") : t("Suivre")}
              </button>
            )}
          </div>
          {post.caption && (
            <p onClick={() => setExpanded((x) => !x)} className={`mt-2.5 cursor-pointer whitespace-pre-wrap text-[14px] leading-snug drop-shadow ${expanded ? "max-h-[40vh] overflow-y-auto" : "line-clamp-2"}`}>
              {post.caption}
            </p>
          )}
          {(post.tags?.length > 0 || post.emotions?.length > 0) && (
            <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-[13px] font-semibold text-sky-200">
              {post.tags?.map((tag) => <span key={tag}>#{tag}</span>)}
              {post.emotions?.map((e) => {
                const emo = getEmotion(e);
                return <span key={e} className="rounded-full bg-white/15 px-2 text-white backdrop-blur">{emo.emoji} {emo.label}</span>;
              })}
            </div>
          )}
          <p className="mt-1.5 text-[12px] text-white/55">{timeAgo(post.createdAt)}</p>
        </div>
        {isVideo && (
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15">
            <div className="h-full bg-white/90" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
      </div>
      <BottomBar placeholder={t("Dis quelque chose…")} onCompose={() => onComments(post, true)}>
        <Stat icon={<Heart size={23} className={liked ? "text-rose-500" : ""} fill={liked ? "currentColor" : "none"} />} count={post.reactionCounts?.like || 0} onClick={() => onLike(post)} label={liked ? t("Je n'aime plus") : t("J'aime")} active={liked} />
        <Stat icon={<MessageCircle size={23} />} count={post.commentsCount || 0} onClick={() => onComments(post, false)} label={t("Commentaires")} />
        <button onClick={() => shareLink(`/videos?v=${post._id}`)} aria-label={t("Partager")}><Share size={22} /></button>
      </BottomBar>
    </section>
  );
}

/** Un shout glissé entre deux vidéos : plein écran, lisible d'un coup d'œil. */
function ShoutSlide({ shout }) {
  const navigate = useNavigate();
  const e = getEmotion(shout.emotion);
  const text = htmlToText(shout.content || "") || (shout.audio ? "🎙️ " + t("Shout vocal") : "");
  const reactions = Object.values(shout.reactionCounts || {}).reduce((a, b) => a + b, 0);
  return (
    <section className="flex h-full w-full snap-start snap-always flex-col bg-black">
      <div
        className="relative flex min-h-0 flex-1 flex-col justify-center px-8 text-white"
        style={{ background: `radial-gradient(120% 70% at 30% 20%, ${e.color}cc 0%, ${e.color}55 45%, #0a0a0f 100%)` }}
        onClick={() => navigate(`/shout/${shout._id}`)}
      >
        <span className="text-[56px]" aria-hidden>{e.emoji}</span>
        <p className="mt-6 line-clamp-[9] font-display text-[30px] font-extrabold leading-[1.15] tracking-tight drop-shadow-sm sm:text-[34px]">{text}</p>
        <div className="mt-8 flex items-center gap-2.5 text-[14px]">
          <Avatar user={shout.user} size="sm" className="ring-1 ring-white/50" />
          <span className="font-semibold">{shout.user?.username || t("Anonyme")}</span>
          <span className="text-white/60">· {timeAgo(shout.createdAt)}</span>
        </div>
        <span className="absolute left-8 top-[calc(env(safe-area-inset-top)+72px)] rounded-full bg-white/15 px-3 py-1 text-[12px] font-bold backdrop-blur">{e.label} · {t("Shout")}</span>
      </div>
      <BottomBar placeholder={t("Offre un écho…")} onCompose={() => navigate(`/shout/${shout._id}#echos`)}>
        <Stat icon={<Heart size={23} />} count={reactions} onClick={() => navigate(`/shout/${shout._id}`)} label={t("Réactions")} />
        <Stat icon={<MessageCircle size={23} />} count={shout.commentsCount || 0} onClick={() => navigate(`/shout/${shout._id}#echos`)} label={t("Échos")} />
        <button onClick={() => shareLink(`/shout/${shout._id}`)} aria-label={t("Partager")}><Share size={22} /></button>
      </BottomBar>
    </section>
  );
}

/**
 * @param {{ slides: {kind:"post"|"shout", item:any, key:string}[], startKey: string, onClose: () => void,
 *           onActive?: (slide) => void, onNearEnd?: () => void, onLike, onFollow, onCommentsDelta }} props
 */
export default function Viewer({ slides, startKey, onClose, onActive, onNearEnd, onLike, onFollow, onCommentsDelta }) {
  const { user } = useAuth();
  const scrollRef = useRef(null);
  const [activeKey, setActiveKey] = useState(startKey);
  const [muted, setMuted] = useState(() => sessionStorage.getItem("reels:muted") !== "0");
  const [comments, setComments] = useState(null); // { post, focus }
  const [hint, setHint] = useState(() => {
    try {
      return !localStorage.getItem(HINT_KEY);
    } catch {
      return false;
    }
  });

  // Ouvre directement sur la publication choisie, sans animation de défilement.
  useLayoutEffect(() => {
    const el = scrollRef.current?.querySelector(`[data-key="${CSS.escape(startKey)}"]`);
    if (el) scrollRef.current.scrollTop = el.offsetTop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return undefined;
    const io = new IntersectionObserver((entries) => entries.forEach((en) => en.isIntersecting && setActiveKey(en.target.dataset.key)), { root, threshold: 0.6 });
    root.querySelectorAll("[data-key]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [slides]);

  const activeIndex = slides.findIndex((s) => s.key === activeKey);
  useEffect(() => {
    if (activeIndex < 0) return;
    onActive?.(slides[activeIndex]);
    if (activeIndex >= slides.length - 3) onNearEnd?.();
    if (activeIndex > 0 && hint) {
      setHint(false);
      try {
        localStorage.setItem(HINT_KEY, "1");
      } catch {
        /* stockage indisponible */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  // Fond figé et touche Échap
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !comments && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose, comments]);

  const toggleMute = () =>
    setMuted((m) => {
      sessionStorage.setItem("reels:muted", m ? "0" : "1");
      return !m;
    });
  const openComments = useCallback((post, focus) => setComments({ post, focus }), []);
  const current = comments && slides.find((s) => s.kind === "post" && s.item._id === comments.post._id)?.item;

  return createPortal(
    <motion.div className="fixed inset-0 z-[150] bg-black" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <div className="mx-auto h-full max-w-[520px]">
        <div ref={scrollRef} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain">
          {slides.map((s, i) => (
            <div key={s.key} data-key={s.key} className="h-full">
              {s.kind === "post" ? (
                <PostSlide
                  post={s.item}
                  active={s.key === activeKey}
                  preload={i === activeIndex + 1}
                  muted={muted}
                  onLike={onLike}
                  onFollow={onFollow}
                  onComments={openComments}
                  isMe={s.item.user?._id === user?._id}
                />
              ) : (
                <ShoutSlide shout={s.item} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Barre du haut */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent px-2 pb-6 pt-[calc(env(safe-area-inset-top)+8px)] text-white">
        <button onClick={onClose} className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full" aria-label={t("Retour")}><ChevronLeft size={30} /></button>
        <button onClick={toggleMute} className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full" aria-label={muted ? t("Activer le son") : t("Couper le son")}>
          {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
        </button>
      </div>

      {/* Indice du premier passage : glisser pour la suite */}
      <AnimatePresence>
        {hint && slides.length > 1 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 1.2 }} className="pointer-events-none absolute inset-x-0 top-[38%] flex flex-col items-center text-white">
            <motion.span animate={{ y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}><ChevronsUp size={34} /></motion.span>
            <span className="mt-1 rounded-full bg-black/50 px-3 py-1 text-[13px] font-semibold backdrop-blur">{t("Glisse vers le haut pour la suite")}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <CommentsSheet
        open={Boolean(comments)}
        onClose={() => setComments(null)}
        post={current || comments?.post}
        focus={comments?.focus}
        onDelta={(d) => comments && onCommentsDelta?.(comments.post._id, d)}
      />
    </motion.div>,
    document.body
  );
}
