import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Bell, Feather, Mic, Send } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import InfiniteSentinel from "../components/InfiniteSentinel";
import CheckinCard from "../components/mood/CheckinCard";
import SupportSheet from "../components/safety/SupportSheet";
import PushPrompt, { shouldAskPush } from "../components/push/PushPrompt";
import InterestsSheet, { shouldAskInterests } from "../components/onboarding/InterestsSheet";
import ShoutCard from "../components/shout/ShoutCard";
import VideoRail from "../components/media/VideoRail";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import { LogoMark } from "../components/ui/Logo";
import { ShoutSkeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useMessages } from "../context/MessagesContext";
import { useNotifications } from "../context/NotificationContext";
import { useSocketEvent } from "../context/SocketContext";
import useInfiniteList from "../hooks/useInfiniteList";
import useShoutActions from "../hooks/useShoutActions";
import { t, tp } from "../i18n";
import { postsApi, shoutsApi } from "../lib/api";
import { interleave } from "../lib/feedMix";
import { EMOTIONS, getEmotion } from "../lib/constants";

const TABS = [
  { key: "all", label: t("Pour toi") },
  { key: "following", label: t("Abonnements") },
];
const AT_TOP_PX = 160;

function Tabs({ value, onChange }) {
  return (
    <div className="flex" role="tablist">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
          className="relative flex h-[53px] flex-1 items-center justify-center text-[15px] transition hover:bg-surface-2/60"
        >
          <span className={value === tab.key ? "font-bold text-ink" : "font-medium text-muted"}>{tab.label}</span>
          {value === tab.key && <motion.span layoutId="feed-tab" className="absolute bottom-0 h-1 w-14 rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  );
}

function FilterChips({ value, onChange }) {
  const chips = [
    { key: "all", label: t("Tout") },
    { key: "unanswered", label: t("Sans écho"), emoji: "🌱" },
    { key: "audio", label: t("Vocaux"), emoji: "🎙️" },
    ...EMOTIONS,
  ];
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
      {chips.map((c) => (
        <button key={c.key} onClick={() => onChange(c.key)} className={`chip ${value === c.key ? "chip-active" : ""}`}>
          {c.emoji && <span aria-hidden="true">{c.emoji}</span>}
          {c.label}
        </button>
      ))}
    </div>
  );
}

function ComposerPrompt({ user }) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-3">
      <Avatar user={user} />
      <Link to="/createshout" className="flex-1 py-2 text-[17px] text-subtle">
        {t("Balance ce que t'as en tête…")}
      </Link>
      <Link to="/createshout" state={{ voice: true }} className="icon-btn text-accent" aria-label={t("Shout vocal")}>
        <Mic size={20} />
      </Link>
      <Link to="/createshout" className="btn btn-primary btn-sm hidden sm:inline-flex">{t("Shouter")}</Link>
    </div>
  );
}

function CaughtUp({ onHelp }) {
  return (
    <div className="flex flex-col items-center px-8 py-12 text-center">
      <span className="text-4xl">💛</span>
      <p className="mt-3 font-display text-lg font-bold">{t("Tu es à jour")}</p>
      <p className="mt-1 max-w-xs text-[15px] text-muted">
        {t("Tu as vu les shouts de ces derniers jours. Prends soin de toi — ou offre un écho à quelqu'un qui l'attend encore.")}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button className="btn btn-primary btn-sm" onClick={onHelp}>🌱 {t("Offrir un écho")}</button>
        <Link to="/createshout" className="btn btn-outline btn-sm">{t("Écrire un shout")}</Link>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const { total: dmCount } = useMessages();
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const [filter, setFilter] = useState("all");
  const [pending, setPending] = useState([]);
  const [supportOpen, setSupportOpen] = useState(false);
  const [pushAsk, setPushAsk] = useState(false);
  const [interestsAsk, setInterestsAsk] = useState(false);
  // Premier passage : choix des centres d'intérêt (une seule fois, après un court instant).
  useEffect(() => {
    if (!shouldAskInterests(user)) return undefined;
    const timer = setTimeout(() => setInterestsAsk(true), 1200);
    return () => clearTimeout(timer);
  }, [user]);
  const echoMode = tab === "all" && filter === "all";

  const fetchPage = useCallback(
    (cursor) =>
      shoutsApi.feed({
        mode: echoMode ? "echo" : undefined,
        cursor: echoMode ? cursor : undefined,
        before: echoMode ? undefined : cursor,
        following: tab === "following" ? 1 : undefined,
        emotion: EMOTIONS.some((e) => e.key === filter) ? filter : undefined,
        audio: filter === "audio" ? 1 : undefined,
        unanswered: filter === "unanswered" ? 1 : undefined,
      }),
    [tab, filter, echoMode]
  );

  const feed = useInfiniteList(fetchPage, [tab, filter], { cacheKey: `feed:${tab}:${filter}` });

  // Vidéos dans le fil « Pour toi » : une rangée de petites vignettes à faire défiler, après le
  // 5e shout puis tous les 20 shouts, avec un nouveau lot à chaque fois. Le fil reste un fil de shouts.
  const [videos, setVideos] = useState([]);
  useEffect(() => {
    if (!echoMode) return;
    postsApi.feed({ mode: "foryou", type: "video", limit: 24 }).then((res) => setVideos(res.items || [])).catch(() => {});
  }, [echoMode]);
  const mixed = useMemo(() => {
    const rails = [];
    for (let i = 0; i + 3 <= videos.length; i += 8) rails.push({ _id: `rail${i}`, posts: videos.slice(i, i + 8) });
    return interleave(feed.items, echoMode ? rails : [], { first: 5, every: 20, kind: "rail", mainKind: "shout" });
  }, [feed.items, videos, echoMode]);
  const { react, remove, hideAuthor, dismiss } = useShoutActions(feed.setItems, user?._id);

  // Retour d'une publication : « tu n'es pas seul·e », et soutien si besoin.
  useEffect(() => {
    const created = location.state?.created;
    if (!created) return;
    navigate(location.pathname, { replace: true, state: null });
    const e = getEmotion(created.emotion);
    // Une seule confirmation, qui dit aussi combien d'autres sont sur la même vibe aujourd'hui.
    toast(
      created.resonanceCount > 0
        ? `${t("Shout publié ✨")} ${e.emoji} ${tp(created.resonanceCount, "{n} autre personne est sur la même vibe aujourd'hui.", "{n} autres personnes sont sur la même vibe aujourd'hui.")}`
        : t("Ton shout est publié ✨"),
      { toastId: "shout-published", autoClose: 4000 }
    );
    if (created.support) setTimeout(() => setSupportOpen(true), 600);
    // Moment idéal pour proposer le push : on vient de partager et on attend des réponses.
    else if (shouldAskPush()) setTimeout(() => setPushAsk(true), 1500);
  }, [location, navigate]);

  // Nouveaux shouts en direct : insérés si on est en haut du fil, sinon derrière une pastille (comme X).
  useSocketEvent("newShout", (shout) => {
    const authorId = shout.user?._id || shout.user?.id;
    if (filter === "audio" && !shout.audio) return;
    if (filter === "unanswered" && authorId === user?._id) return;
    if (EMOTIONS.some((e) => e.key === filter) && shout.emotion !== filter) return;
    if (tab === "following" && authorId !== user?._id) return;

    const insert = () => feed.setItems((list) => (list.some((s) => s._id === shout._id) ? list : [{ ...shout, fresh: true }, ...list]));
    if (authorId === user?._id || window.scrollY < AT_TOP_PX) insert();
    else setPending((p) => (p.some((s) => s._id === shout._id) ? p : [shout, ...p]));
  });

  const showPending = () => {
    feed.setItems((list) => {
      const ids = new Set(list.map((s) => s._id));
      return [...pending.filter((s) => !ids.has(s._id)).map((s) => ({ ...s, fresh: true })), ...list];
    });
    setPending([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeTab = (next) => {
    setTab(next);
    setPending([]);
  };
  const changeFilter = (next) => {
    setFilter(next);
    setPending([]);
    window.scrollTo({ top: 0 });
  };

  return (
    <AppShell>
      <header className="glass sticky top-0 z-40 border-b border-line pt-safe">
        <div className="flex h-[53px] items-center justify-between px-4 sm:hidden">
          <LogoMark size={30} />
          <div className="-mr-2 flex items-center">
            <Link to="/notifications" className="icon-btn relative" aria-label={t("Notifications")}>
              <Bell size={24} />
              {unreadCount > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-bg" />}
            </Link>
            <Link to="/messages" className="icon-btn relative" aria-label={t("Messages")}>
              <Send size={23} />
              {dmCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white ring-2 ring-bg">
                  {dmCount > 9 ? "9+" : dmCount}
                </span>
              )}
            </Link>
          </div>
        </div>
        <h1 className="hidden px-4 pt-3 font-display text-xl font-bold sm:block">{t("Accueil")}</h1>
        <Tabs value={tab} onChange={changeTab} />
      </header>

      <AnimatePresence>
        {pending.length > 0 && (
          <motion.button
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            onClick={showPending}
            className="fixed left-1/2 top-[118px] z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-accent py-1.5 pl-2 pr-4 text-sm font-semibold text-white shadow-pop sm:top-[128px]"
          >
            <ArrowUp size={16} />
            <span className="flex -space-x-2">
              {pending.slice(0, 3).map((s) => (
                <Avatar key={s._id} user={s.user} size="xs" className="ring-2 ring-accent" />
              ))}
            </span>
            {tp(pending.length, "Nouveau shout", "{n} nouveaux shouts")}
          </motion.button>
        )}
      </AnimatePresence>

      {tab === "all" && <CheckinCard />}
      <ComposerPrompt user={user} />
      <div className="border-b border-line">
        <FilterChips value={filter} onChange={changeFilter} />
      </div>
      {filter === "unanswered" && (
        <p className="border-b border-line bg-success/5 px-4 py-3 text-[14px] text-muted">
          🌱 {t("Ces personnes n'ont encore reçu aucune réaction. Un simple écho peut changer leur journée.")}
        </p>
      )}

      {feed.loading ? (
        Array.from({ length: 5 }, (_, i) => <ShoutSkeleton key={i} />)
      ) : feed.items.length === 0 && !feed.error ? (
        tab === "following" ? (
          <EmptyState
            emoji="👋"
            title={t("Ton fil d'abonnements est vide")}
            description={t("Suis des personnes depuis le fil « Pour toi » pour retrouver leurs shouts ici.")}
            action={<button className="btn btn-primary btn-md" onClick={() => changeTab("all")}>{t("Découvrir des shouts")}</button>}
          />
        ) : filter === "unanswered" ? (
          <EmptyState emoji="💛" title={t("Tout le monde a reçu un écho")} description={t("Aucun shout n'attend de réponse pour le moment. Merci de veiller sur les autres.")} />
        ) : (
          <EmptyState
            icon={Feather}
            title={t("Aucun shout pour l'instant")}
            description={filter === "all" ? t("Sois le premier ou la première à shouter.") : t("Personne n'est encore sur cette vibe. Lance-toi !")}
            action={<Link to="/createshout" className="btn btn-spark btn-md">{t("Écrire un shout")}</Link>}
          />
        )
      ) : (
        <AnimatePresence initial={false}>
          {mixed.map(({ kind, item, key }) => (
            <motion.div
              key={key}
              initial={item.fresh ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
            >
              {kind === "rail" ? (
                <VideoRail posts={item.posts} />
              ) : (
                <ShoutCard shout={item} currentUserId={user?._id} onReact={react} onDelete={remove} onBlockAuthor={hideAuthor} onNotInterested={dismiss} />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      )}

      {!feed.loading && (
        <InfiniteSentinel
          onVisible={feed.loadMore}
          loading={feed.loadingMore}
          hasMore={feed.hasMore}
          error={feed.error}
          onRetry={feed.items.length ? feed.loadMore : feed.refresh}
        />
      )}
      {!feed.loading && !feed.hasMore && feed.items.length > 0 && echoMode && <CaughtUp onHelp={() => changeFilter("unanswered")} />}

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} />
      <InterestsSheet open={interestsAsk && !pushAsk && !supportOpen} onClose={() => { setInterestsAsk(false); feed.refresh(); }} />
      <PushPrompt variant="sheet" open={pushAsk} onClose={() => setPushAsk(false)} reason={t("Veux-tu être prévenu·e quand quelqu'un répond à ton shout ?")} />
    </AppShell>
  );
}
