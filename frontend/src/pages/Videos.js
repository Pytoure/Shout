import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Clapperboard, Plus } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import InfiniteSentinel from "../components/InfiniteSentinel";
import { PostTile, tileHeight } from "../components/media/ExploreTiles";
import Viewer from "../components/media/Viewer";
import EmptyState from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import useInfiniteList from "../hooks/useInfiniteList";
import { useSocketEvent } from "../context/SocketContext";
import { postsApi } from "../lib/api";
import { masonry } from "../lib/feedMix";
import { toggleFollow } from "../lib/follow";
import { applyPostReaction } from "../lib/posts";
import { notifyQueued } from "../lib/offlineToast";
import { sendOrQueue } from "../lib/outbox";
import { t } from "../i18n";

const TABS = [
  { key: "foryou", label: "Pour toi" },
  { key: "following", label: "Abonnements" },
];

const useColumns = () => {
  const get = () => (typeof window !== "undefined" && window.innerWidth >= 640 ? 3 : 2);
  const [n, setN] = useState(get);
  useEffect(() => {
    const on = () => setN(get());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return n;
};

export default function Videos() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const openKey = params.get("v");
  const [tab, setTab] = useState(() => sessionStorage.getItem("explore:tab") || "foryou");
  const columns = useColumns();

  // « Pour toi » : classement personnalisé (curseur page:graine) ; « Abonnements » : chronologique.
  const fetchPage = useCallback(
    (cursor) => (tab === "following" ? postsApi.feed({ before: cursor, limit: 16, following: 1 }) : postsApi.feed({ mode: "foryou", cursor, limit: 16 })),
    [tab]
  );
  const feed = useInfiniteList(fetchPage, [tab], { cacheKey: `explore:${tab}` });
  const { items: posts, setItems: setPosts } = feed;

  // Lien direct vers une publication absente de la grille (notification, partage)
  const [extra, setExtra] = useState(null);
  useEffect(() => {
    if (!openKey || !openKey.match(/^[a-f0-9]{24}$/) || posts.some((p) => p._id === openKey)) return;
    postsApi.get(openKey).then(setExtra).catch(() => toast.error(t("Publication introuvable")));
  }, [openKey, posts]);

  const tiles = useMemo(() => {
    const list = extra && !posts.some((p) => p._id === extra._id) ? [extra, ...posts] : posts;
    // Uniquement des photos et vidéos : l'expérience reste continue.
    return list.map((item) => ({ kind: "post", item, key: `post:${item._id}` }));
  }, [posts, extra]);
  const cols = useMemo(() => masonry(tiles, tileHeight, columns), [tiles, columns]);

  const changeTab = (next) => {
    setTab(next);
    sessionStorage.setItem("explore:tab", next);
    window.scrollTo({ top: 0 });
  };

  // ---------- Actions
  const patch = (id, fn) => {
    setPosts((list) => list.map((p) => (p._id === id ? fn(p) : p)));
    setExtra((x) => (x && x._id === id ? fn(x) : x));
  };
  const like = useCallback(async (post) => {
    patch(post._id, (p) => applyPostReaction(p, "like"));
    try {
      const { queued, data } = await sendOrQueue({ method: "post", url: "/posts/react", data: { postId: post._id, type: "like" } });
      if (queued) return notifyQueued();
      patch(post._id, (p) => ({ ...p, ...data }));
    } catch (err) {
      patch(post._id, () => post);
      toast.error(err.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const follow = useCallback(async (authorId) => {
    const set = (value) => setPosts((list) => list.map((p) => (p.user?._id === authorId ? { ...p, user: { ...p.user, isFollowed: value } } : p)));
    const was = posts.find((p) => p.user?._id === authorId)?.user?.isFollowed;
    set(!was);
    try {
      const res = await toggleFollow(authorId);
      if (!res.queued) set(res.following);
    } catch (err) {
      set(was);
      toast.error(err.message);
    }
  }, [posts, setPosts]);
  // Compteur exact envoyé par le serveur (feuille ouverte ou commentaire posté par quelqu'un d'autre)
  const setCommentsCount = useCallback((id, n) => patch(id, (p) => (p.commentsCount === n ? p : { ...p, commentsCount: n })), []); // eslint-disable-line react-hooks/exhaustive-deps
  useSocketEvent("postStats", ({ postId, commentsCount }) => Number.isFinite(commentsCount) && setCommentsCount(postId, commentsCount));

  // ---------- Lecteur : ouvert via ?v=<id> (le bouton « retour » du téléphone le ferme)
  const open = (post) => setParams({ v: post._id });
  const close = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else setParams({}, { replace: true });
    setExtra(null);
  }, [location.key, navigate, setParams]);
  const viewerKey = openKey ? `post:${openKey}` : null;
  const viewerReady = viewerKey && tiles.some((s) => s.key === viewerKey);

  return (
    <AppShell wide>
      <header className="glass sticky top-0 z-40 border-b border-line pt-safe">
        <div className="relative flex h-[56px] items-center justify-center px-3">
          <div className="flex gap-7" role="tablist">
            {TABS.map(({ key, label }) => (
              <button key={key} role="tab" aria-selected={tab === key} onClick={() => changeTab(key)} className="relative py-3 text-[17px] font-semibold">
                <span className={tab === key ? "text-ink" : "text-muted"}>{t(label)}</span>
                {tab === key && <motion.span layoutId="explore-tab" className="absolute inset-x-1 -bottom-[1px] h-[3px] rounded-full bg-accent" />}
              </button>
            ))}
          </div>
          <button className="icon-btn absolute right-2" onClick={() => navigate("/upload")} aria-label={t("Publier")}><Camera size={23} /></button>
        </div>
      </header>

      {feed.loading && !posts.length ? (
        <div className="grid grid-cols-2 gap-2 p-2 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className={`rounded-2xl ${i % 3 === 0 ? "h-72" : "h-56"}`} />)}
        </div>
      ) : !tiles.length ? (
        tab === "following" ? (
          <EmptyState emoji="👀" title={t("Rien de neuf chez tes abonnements")} description={t("Suis des personnes depuis « Pour toi » pour voir leurs photos et vidéos ici.")} action={<button className="btn btn-primary btn-md" onClick={() => changeTab("foryou")}>{t("Découvrir")}</button>} />
        ) : (
          <EmptyState icon={Clapperboard} title={feed.error ? t("Impossible de charger les vidéos") : t("Rien à voir pour l'instant")} description={feed.error ? feed.error.message : t("Partage la première photo ou vidéo de la communauté.")} action={feed.error ? <button className="btn btn-primary btn-md" onClick={feed.refresh}>{t("Réessayer")}</button> : <button className="btn btn-spark btn-md" onClick={() => navigate("/upload")}><Plus size={18} /> {t("Publier")}</button>} />
        )
      ) : (
        <div className="flex gap-2 p-2">
          {cols.map((col, ci) => (
            <div key={ci} className="flex min-w-0 flex-1 flex-col gap-2">
              {col.map((tile) => (
                <motion.div key={tile.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                  <PostTile post={tile.item} onOpen={open} onLike={like} />
                </motion.div>
              ))}
            </div>
          ))}
        </div>
      )}

      {posts.length > 0 && (
        <InfiniteSentinel onVisible={feed.loadMore} loading={feed.loadingMore} hasMore={feed.hasMore} error={feed.error} onRetry={feed.loadMore} />
      )}

      <AnimatePresence>
        {viewerReady && (
          <Viewer
            key="viewer"
            slides={tiles}
            startKey={viewerKey}
            onClose={close}
            onActive={(s) => s.kind === "post" && s.item._id !== openKey && setParams({ v: s.item._id }, { replace: true })}
            onNearEnd={feed.loadMore}
            onLike={like}
            onFollow={follow}
            onCommentsCount={setCommentsCount}
            onNotInterested={(p) => {
              setPosts((list) => list.filter((x) => x._id !== p._id));
              setExtra((x) => (x && x._id === p._id ? null : x));
            }}
          />
        )}
      </AnimatePresence>
    </AppShell>
  );
}
