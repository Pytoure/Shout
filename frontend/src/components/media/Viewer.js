// Lecteur plein écran (style RedNote) : défilement vertical, barre du bas « Dis quelque chose… »,
// commentaires en feuille.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronsUp, Ellipsis, Heart, Link2, MessageCircle, Pause, Play, Share, ThumbsDown, Volume2, VolumeX } from "lucide-react";
import { toast } from "react-toastify";
import { feedApi } from "../../lib/api";
import { copyLink } from "../../lib/share";
import Sheet, { SheetAction } from "../ui/Sheet";
import { useAuth } from "../../context/AuthContext";
import useWatchTime from "../../hooks/useWatchTime";
import { getEmotion } from "../../lib/constants";
import { compactNumber, timeAgo } from "../../lib/format";
import { imageUrl, videoPoster, videoUrl } from "../../lib/media";
import { useNetwork } from "../../lib/network";
import { vibrate } from "../../lib/sound";
import { t } from "../../i18n";
import { shareLink } from "../shout/ShoutCard";
import Avatar from "../ui/Avatar";
import { CommentsSheet } from "./PostComments";
import { Dots, mediaOf, useCarouselIndex } from "./MediaCarousel";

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

function PostSlide({ post, active, preload, muted, onLike, onFollow, onComments, onMenu, isMe }) {
  // Carrousel : plusieurs médias dans une même publication, on glisse horizontalement.
  const items = mediaOf(post);
  const rail = useCarouselIndex(items.length);
  const idx = rail.index;
  const current = items[idx] || items[0];
  const videoEls = useRef([]);
  const videoRef = useRef(null);
  videoRef.current = videoEls.current[idx] || null;
  const lastTap = useRef(0);
  const tapTimer = useRef(null);
  const [paused, setPaused] = useState(false);
  const [flash, setFlash] = useState(null);
  const [hearts, setHearts] = useState([]);
  const [progress, setProgress] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { slow } = useNetwork();
  const isVideo = current.type === "video";
  const tallOf = (m) => (m.width && m.height ? m.height / m.width > 1.5 : m.type === "video");
  const author = post.user || {};
  const liked = post.myReaction === "like";
  const watch = useWatchTime(post._id, active, { videoRef, isVideo });

  // Seule la vidéo du média affiché joue, et seulement quand la publication est à l'écran.
  useEffect(() => {
    videoEls.current.forEach((v, i) => {
      if (!v) return;
      if (active && !paused && i === idx) v.play().catch(() => {});
      else v.pause();
    });
  }, [active, paused, idx]);
  useEffect(() => {
    setPaused(false);
    setProgress(0);
  }, [idx]);
  useEffect(() => {
    if (!active) {
      setPaused(false);
      setExpanded(false);
      videoEls.current.forEach((v) => v && (v.currentTime = 0));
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

  const renderMedia = (m, i) =>
    m.type === "video" ? (
      <video
        ref={(el) => (videoEls.current[i] = el)}
        src={videoUrl(m.url)}
        poster={videoPoster(m.url)}
        className={`h-full w-full ${tallOf(m) ? "object-cover" : "object-contain"}`}
        loop
        muted={muted}
        playsInline
        preload={(active || preload) && Math.abs(i - idx) <= 1 ? (slow ? "metadata" : "auto") : "none"}
        onTimeUpdate={(e) => {
          if (i !== idx) return;
          watch.onTimeUpdate(e);
          if (e.currentTarget.duration) setProgress(e.currentTarget.currentTime / e.currentTarget.duration);
        }}
      />
    ) : (
      <img
        src={imageUrl(m.url, 1080)}
        alt={post.caption || t("Publication")}
        className="h-full w-full object-contain"
        loading={Math.abs(i - idx) <= 1 ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
      />
    );

  return (
    <section className="flex h-full w-full snap-start snap-always flex-col bg-black">
      <div className="relative min-h-0 flex-1 overflow-hidden" onClick={onTap}>
        {items.length > 1 ? (
          <div ref={rail.ref} onScroll={rail.onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
            {items.map((m, i) => (
              <div key={`${m.url}:${i}`} className="h-full w-full shrink-0 snap-center snap-always">
                {renderMedia(m, i)}
              </div>
            ))}
          </div>
        ) : (
          renderMedia(items[0], 0)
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
        {items.length > 1 && (
          <span className="pointer-events-none absolute right-3 top-[calc(env(safe-area-inset-top)+64px)] rounded-full bg-black/50 px-2.5 py-0.5 text-[12px] font-semibold text-white backdrop-blur">
            {idx + 1}/{items.length}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-4 text-white" onClick={(e) => e.stopPropagation()}>
          <Dots count={items.length} index={idx} light className="mb-3" />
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
        <button onClick={() => onMenu(post)} aria-label={t("Plus d'options")}><Ellipsis size={22} /></button>
      </BottomBar>
    </section>
  );
}

/**
 * @param {{ slides: {kind:"post"|"shout", item:any, key:string}[], startKey: string, onClose: () => void,
 *           (slides : uniquement des photos et vidéos)
 *           onActive?: (slide) => void, onNearEnd?: () => void, onLike, onFollow, onCommentsCount, onNotInterested }} props
 */
export default function Viewer({ slides, startKey, onClose, onActive, onNearEnd, onLike, onFollow, onCommentsCount, onNotInterested }) {
  const { user } = useAuth();
  const [menu, setMenu] = useState(null); // publication dont le menu est ouvert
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
              <PostSlide
                  post={s.item}
                  active={s.key === activeKey}
                  preload={i > activeIndex && i <= activeIndex + 2 /* 2 d'avance : lecture instantanée */}
                  muted={muted}
                  onLike={onLike}
                  onFollow={onFollow}
                  onComments={openComments}
                  onMenu={setMenu}
                  isMe={s.item.user?._id === user?._id}
                />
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

      <Sheet open={Boolean(menu)} onClose={() => setMenu(null)}>
        <div className="py-2">
          <SheetAction icon={Link2} label={t("Copier le lien")} onClick={async () => { const p = menu; setMenu(null); await copyLink(`/videos?v=${p._id}`); }} />
          {user && menu && menu.user?._id !== user._id && (
            <SheetAction
              icon={ThumbsDown}
              label={t("Pas intéressé")}
              onClick={() => {
                const p = menu;
                setMenu(null);
                // On passe à la suivante, puis la publication disparaît du fil.
                const el = scrollRef.current?.querySelector(`[data-key="post:${CSS.escape(p._id)}"]`);
                el?.nextElementSibling && scrollRef.current.scrollTo({ top: el.nextElementSibling.offsetTop, behavior: "smooth" });
                setTimeout(() => onNotInterested?.(p), 350);
                toast(t("Compris, tu verras moins de contenus comme celui-ci"));
                feedApi.notInterested("post", p._id).catch(() => {});
              }}
            />
          )}
        </div>
      </Sheet>

      <CommentsSheet
        open={Boolean(comments)}
        onClose={() => setComments(null)}
        post={current || comments?.post}
        focus={comments?.focus}
        onCount={(n) => comments && onCommentsCount?.(comments.post._id, n)}
      />
    </motion.div>,
    document.body
  );
}
