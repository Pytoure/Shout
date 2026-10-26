import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, BellRing, CheckCheck, Heart, MessageCircle, Settings, SmilePlus, Sparkles, UserPlus, X } from "lucide-react";
import { notificationText } from "../lib/notificationText";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { useNotifications } from "../context/NotificationContext";
import { timeAgo } from "../lib/format";
import { enablePush, isPushConfigured } from "../lib/push";
import { t } from "../i18n";

const TYPE_STYLE = {
  reaction: { icon: Heart, bg: "bg-rose-500" },
  follow: { icon: UserPlus, bg: "bg-accent" },
  message: { icon: MessageCircle, bg: "bg-emerald-500" },
  pair_request: { icon: MessageCircle, bg: "bg-emerald-500" },
  pair_accepted: { icon: MessageCircle, bg: "bg-emerald-500" },
  comment: { icon: MessageCircle, bg: "bg-accent" },
  checkin: { icon: SmilePlus, bg: "bg-pink-500" },
  system: { icon: Sparkles, bg: "bg-amber-500" },
};

function NotificationRow({ notif, onOpen, onRemove }) {
  const style = TYPE_STYLE[notif.type] || TYPE_STYLE.system;
  const Icon = style.icon;
  const sender = notif.senderId;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(notif)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(notif)}
      className={`group relative flex cursor-pointer items-start gap-3 px-4 py-3.5 transition hover:bg-surface-2/60 ${notif.isRead ? "" : "bg-accent/[0.04]"}`}
    >
      <div className="relative shrink-0">
        {sender ? <Avatar user={sender} size="lg" className="!h-12 !w-12" /> : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2"><Bell size={22} /></span>}
        <span className={`absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full text-white ring-2 ring-bg ${style.bg}`}>
          <Icon size={11} fill={notif.type === "reaction" ? "currentColor" : "none"} strokeWidth={2.5} />
        </span>
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[15px] leading-snug">
          {notificationText(notif)} <span className="whitespace-nowrap text-muted">· {timeAgo(notif.createdAt)}</span>
        </p>
      </div>
      {!notif.isRead && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" aria-label={t("Non lue")} />}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onRemove(notif._id);
        }}
        className="icon-btn h-8 w-8 shrink-0 text-subtle opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        aria-label={t("Supprimer la notification")}
      >
        <X size={16} />
      </button>
    </div>
  );
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { list, unreadCount, loading, refresh, markRead, markAllRead, remove } = useNotifications();
  const [pushAsk, setPushAsk] = useState(
    () => isPushConfigured() && typeof Notification !== "undefined" && Notification.permission === "default"
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const open = (n) => {
    markRead(n._id);
    if (n.link) navigate(n.link);
  };

  const fresh = list.filter((n) => !n.isRead);
  const older = list.filter((n) => n.isRead);

  return (
    <AppShell>
      <PageHeader
        title={t("Notifications")}
        back={false}
        right={
          <>
            {unreadCount > 0 && (
              <button className="btn btn-ghost btn-sm text-accent" onClick={markAllRead}>
                <CheckCheck size={17} /> {t("Tout lire")}
              </button>
            )}
            <Link to="/settings#notifications" className="icon-btn" aria-label={t("Réglages des notifications")}>
              <Settings size={20} />
            </Link>
          </>
        }
      />

      {pushAsk && (
        <div className="m-4 flex items-center gap-3 rounded-2xl border border-line p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent"><BellRing size={20} /></span>
          <div className="flex-1 text-[14px]">
            <p className="font-semibold">{t("Ne rate rien")}</p>
            <p className="text-muted">{t("Reçois une alerte quand on répond à tes shouts. Jamais la nuit, jamais pour rien.")}</p>
          </div>
          <button className="btn btn-primary btn-sm" onClick={async () => { await enablePush(); setPushAsk(false); }}>{t("Activer")}</button>
        </div>
      )}

      {loading && !list.length ? (
        Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-4/5" /><Skeleton className="h-3.5 w-1/3" /></div>
          </div>
        ))
      ) : !list.length ? (
        <EmptyState icon={Bell} title={t("Rien de neuf pour l'instant")} description={t("Quand quelqu'un réagit à tes shouts ou te suit, tu le verras ici.")} />
      ) : (
        <>
          {fresh.length > 0 && (
            <>
              <h2 className="px-4 pb-1 pt-4 font-display text-[17px] font-bold">{t("Nouvelles")}</h2>
              {fresh.map((n) => <NotificationRow key={n._id} notif={n} onOpen={open} onRemove={remove} />)}
            </>
          )}
          {older.length > 0 && (
            <>
              <h2 className="px-4 pb-1 pt-5 font-display text-[17px] font-bold">{t("Plus tôt")}</h2>
              {older.map((n) => <NotificationRow key={n._id} notif={n} onOpen={open} onRemove={remove} />)}
            </>
          )}
        </>
      )}
    </AppShell>
  );
}
