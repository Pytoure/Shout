import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MessageSquarePlus, Send } from "lucide-react";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useMessages } from "../context/MessagesContext";
import { useSocketEvent } from "../context/SocketContext";
import { t } from "../i18n";
import { conversationsApi } from "../lib/api";
import { readCache, writeCache } from "../lib/cache";
import { timeAgo } from "../lib/format";
import MessageStatus, { messageStatus } from "../components/messages/MessageStatus";

// Aperçu traduit du dernier message (vocal, photo, vidéo ou texte).
const preview = (last) => {
  // Sans texte, le serveur enregistre une étiquette en français : on la traduit ici.
  if (last.media && (!last.text || ["📷 Photo", "🎥 Vidéo"].includes(last.text))) return last.media === "video" ? t("🎥 Vidéo") : t("📷 Photo");
  if (last.audio && (!last.text || last.text === "🎤 Message vocal")) return t("🎤 Message vocal");
  return last.text;
};

function Row({ conv, me }) {
  const mine = conv.lastMessage?.sender === me;
  const unread = conv.unread > 0;
  return (
    <Link to={`/messages/${conv._id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-2/60">
      <div className="relative">
        <Avatar user={conv.other} size="lg" className="!h-14 !w-14" />
        {conv.presence?.online && (
          <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-success ring-2 ring-bg" aria-label={t("en ligne")} />
        )}
        {conv.origin === "confide" && (
          <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-surface text-[11px] ring-2 ring-bg" title={t("Rencontré·e via Tchatche")}>🎭</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[15px] ${unread ? "font-bold" : "font-semibold"}`}>{conv.other?.username || t("Compte supprimé")}</p>
        <p className={`truncate text-[14px] ${unread ? "font-semibold text-ink" : "text-muted"}`}>
          {conv.lastMessage
            ? (
              <>
                {mine && (
                  <span className="mr-1 inline-block align-[-3px]">
                    <MessageStatus status={messageStatus({ createdAt: conv.lastMessage.at }, conv.receipts || {})} />
                  </span>
                )}
                {`${mine ? t("Toi : ") : ""}${preview(conv.lastMessage)}`}
              </>
            )
            : conv.pendingMine
            ? t("Demande envoyée")
            : t("Dis bonjour 👋")}
          {conv.lastMessage && <span className="font-normal text-subtle"> · {timeAgo(conv.lastMessage.at)}</span>}
        </p>
      </div>
      {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" aria-label={t("Non lu")} />}
    </Link>
  );
}

export default function Messages() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { requests, refresh: refreshBadge } = useMessages();
  const [box, setBox] = useState("primary");
  const [items, setItems] = useState(() => readCache("inbox:primary")?.data || null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const load = useCallback(() => {
    conversationsApi
      .list(box)
      .then((list) => {
        setItems(list);
        writeCache(`inbox:${box}`, list.slice(0, 50));
      })
      .catch((err) => setItems((prev) => (err.offline && prev ? prev : [])));
  }, [box]);

  useEffect(() => {
    setItems(readCache(`inbox:${box}`)?.data || null);
    load();
    refreshBadge();
  }, [box, load, refreshBadge]);

  // Mise à jour immédiate de la liste à partir de l'événement, sans attendre un rechargement.
  useSocketEvent("dm:message", ({ conversationId, message }) => {
    if (!itemsRef.current?.some((c) => c._id === conversationId)) return load();
    const mine = message.sender === user?._id;
    setItems((list) => {
      const conv = list?.find((c) => c._id === conversationId);
      if (!conv) return list;
      const updated = {
        ...conv,
        lastMessage: { text: message.text, audio: Boolean(message.audio), media: message.media?.type || null, sender: message.sender, at: message.createdAt },
        unread: mine ? conv.unread : (conv.unread || 0) + 1,
      };
      return [updated, ...list.filter((c) => c._id !== conversationId)];
    });
  });
  useSocketEvent("dm:accepted", load);
  const bump = ({ conversationId, readAt, deliveredAt }) =>
    setItems((list) =>
      list?.map((c) =>
        c._id === conversationId && c.receipts
          ? { ...c, receipts: { ...c.receipts, readAt: readAt || c.receipts.readAt, deliveredAt: deliveredAt || readAt || c.receipts.deliveredAt } }
          : c
      )
    );
  useSocketEvent("dm:read", bump);
  useSocketEvent("dm:delivered", bump);

  return (
    <AppShell>
      <PageHeader
        title={t("Messages")}
        back={false}
        right={
          <button className="icon-btn" onClick={() => navigate("/messages/new")} aria-label={t("Nouveau message")}>
            <MessageSquarePlus size={22} />
          </button>
        }
      >
        <div className="flex" role="tablist">
          {[
            { key: "primary", label: t("Discussions") },
            { key: "requests", label: requests ? `${t("Demandes")} (${requests})` : t("Demandes") },
          ].map((tab) => (
            <button key={tab.key} role="tab" aria-selected={box === tab.key} onClick={() => setBox(tab.key)} className="relative flex h-12 flex-1 items-center justify-center text-[15px] hover:bg-surface-2/60">
              <span className={box === tab.key ? "font-bold" : "font-medium text-muted"}>{tab.label}</span>
              {box === tab.key && <motion.span layoutId="dm-tab" className="absolute bottom-0 h-1 w-14 rounded-full bg-accent" />}
            </button>
          ))}
        </div>
      </PageHeader>

      {box === "requests" && (
        <p className="border-b border-line px-4 py-3 text-[13px] text-muted">
          {t("Les messages de personnes que tu ne suis pas arrivent ici. Elles ne savent pas si tu les as lus tant que tu n'as pas accepté.")}
        </p>
      )}

      {items === null ? (
        Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="h-14 w-14 rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3.5 w-48" /></div>
          </div>
        ))
      ) : items.length === 0 ? (
        box === "requests" ? (
          <EmptyState emoji="📭" title={t("Aucune demande")} description={t("Tout est calme par ici.")} />
        ) : (
          <EmptyState
            icon={Send}
            title={t("Tes messages")}
            description={t("Écris à une personne que tu suis, ou retrouve ici les conversations « Tchatche » où vous vous êtes révélés.")}
            action={<Link to="/messages/new" className="btn btn-primary btn-md">{t("Nouveau message")}</Link>}
          />
        )
      ) : (
        items.map((conv) => <Row key={conv._id} conv={conv} me={user?._id} />)
      )}
    </AppShell>
  );
}
