import React, { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Bell, Feather, Mic } from "lucide-react";
import AppShell from "../components/layout/AppShell";
import InfiniteSentinel from "../components/InfiniteSentinel";
import ShoutCard from "../components/shout/ShoutCard";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import { LogoMark } from "../components/ui/Logo";
import { ShoutSkeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { useSocketEvent } from "../context/SocketContext";
import useInfiniteList from "../hooks/useInfiniteList";
import useShoutActions from "../hooks/useShoutActions";
import { shoutsApi } from "../lib/api";
import { EMOTIONS } from "../lib/constants";

const TABS = [
  { key: "all", label: "Pour toi" },
  { key: "following", label: "Abonnements" },
];

function Tabs({ value, onChange }) {
  return (
    <div className="flex" role="tablist">
      {TABS.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className="relative flex h-[53px] flex-1 items-center justify-center text-[15px] transition hover:bg-surface-2/60"
        >
          <span className={value === t.key ? "font-bold text-ink" : "font-medium text-muted"}>{t.label}</span>
          {value === t.key && (
            <motion.span layoutId="feed-tab" className="absolute bottom-0 h-1 w-14 rounded-full bg-accent" />
          )}
        </button>
      ))}
    </div>
  );
}

function FilterChips({ value, onChange }) {
  const chips = [{ key: "all", label: "Tout" }, { key: "audio", label: "Vocaux", emoji: "🎙️" }, ...EMOTIONS];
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
        Qu'est-ce que tu ressens ?
      </Link>
      <Link to="/createshout" state={{ voice: true }} className="icon-btn text-accent" aria-label="Shout vocal">
        <Mic size={20} />
      </Link>
      <Link to="/createshout" className="btn btn-primary btn-sm hidden sm:inline-flex">Shouter</Link>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [tab, setTab] = useState("all");
  const [filter, setFilter] = useState("all");
  const [pending, setPending] = useState([]);

  const fetchPage = useCallback(
    (before) =>
      shoutsApi.feed({
        before,
        following: tab === "following" ? 1 : undefined,
        emotion: filter !== "all" && filter !== "audio" ? filter : undefined,
        audio: filter === "audio" ? 1 : undefined,
      }),
    [tab, filter]
  );

  const feed = useInfiniteList(fetchPage, [tab, filter]);
  const { react, remove } = useShoutActions(feed.setItems, user?._id);

  // Nouveaux shouts en direct : on les met en attente derrière une pastille (comme X).
  useSocketEvent("newShout", (shout) => {
    const authorId = shout.user?._id || shout.user?.id;
    if (filter === "audio" && !shout.audio) return;
    if (filter !== "all" && filter !== "audio" && shout.emotion !== filter) return;
    if (authorId === user?._id) {
      feed.setItems((list) => (list.some((s) => s._id === shout._id) ? list : [shout, ...list]));
      return;
    }
    if (tab === "following") return;
    setPending((p) => (p.some((s) => s._id === shout._id) ? p : [shout, ...p]));
  });

  const showPending = () => {
    feed.setItems((list) => {
      const ids = new Set(list.map((s) => s._id));
      return [...pending.filter((s) => !ids.has(s._id)), ...list];
    });
    setPending([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeTab = (t) => {
    setTab(t);
    setPending([]);
  };
  const changeFilter = (f) => {
    setFilter(f);
    setPending([]);
  };

  return (
    <AppShell>
      <header className="glass sticky top-0 z-40 border-b border-line pt-safe">
        <div className="flex h-[53px] items-center justify-between px-4 sm:hidden">
          <LogoMark size={30} />
          <Link to="/notifications" className="icon-btn relative -mr-2" aria-label="Notifications">
            <Bell size={24} />
            {unreadCount > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-bg" />}
          </Link>
        </div>
        <h1 className="hidden px-4 pt-3 font-display text-xl font-bold sm:block">Accueil</h1>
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
            {pending.length > 1 ? `${pending.length} nouveaux shouts` : "Nouveau shout"}
          </motion.button>
        )}
      </AnimatePresence>

      <ComposerPrompt user={user} />
      <div className="border-b border-line">
        <FilterChips value={filter} onChange={changeFilter} />
      </div>

      {feed.loading ? (
        Array.from({ length: 5 }, (_, i) => <ShoutSkeleton key={i} />)
      ) : feed.items.length === 0 && !feed.error ? (
        tab === "following" ? (
          <EmptyState
            emoji="👋"
            title="Ton fil d'abonnements est vide"
            description="Suis des personnes depuis le fil « Pour toi » pour retrouver leurs shouts ici."
            action={<button className="btn btn-primary btn-md" onClick={() => changeTab("all")}>Découvrir des shouts</button>}
          />
        ) : (
          <EmptyState
            icon={Feather}
            title="Aucun shout pour l'instant"
            description={filter === "all" ? "Sois la première personne à partager ce que tu ressens." : "Personne n'a encore partagé cette émotion. Lance-toi !"}
            action={<Link to="/createshout" className="btn btn-spark btn-md">Écrire un shout</Link>}
          />
        )
      ) : (
        feed.items.map((shout) => (
          <ShoutCard key={shout._id} shout={shout} currentUserId={user?._id} onReact={react} onDelete={remove} />
        ))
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
    </AppShell>
  );
}
