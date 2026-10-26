import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, EyeOff, Flag, MessageCircleOff, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useSocket, useSocketEvent } from "../../context/SocketContext";
import { t, tp } from "../../i18n";
import { commentsApi } from "../../lib/api";
import { sendOrQueue } from "../../lib/outbox";
import { notifyQueued } from "../../lib/offlineToast";
import { timeAgo } from "../../lib/format";
import ReportSheet from "../safety/ReportSheet";
import Avatar from "../ui/Avatar";
import Spinner from "../ui/Spinner";

const STARTERS = [
  "Je ressens la même chose.",
  "Courage, tu n'es pas seul·e 💛",
  "Je suis là si tu veux en parler.",
  "Merci de l'avoir partagé.",
];
const MAX = 500;

// Ajoute un écho sans doublon ; remplace la version « en attente » envoyée hors ligne.
function upsertEcho(list, echo) {
  if (list.some((c) => c._id === echo._id)) return list;
  const pending = list.findIndex((c) => c.pending && c.isMine && c.content === echo.content);
  if (pending !== -1 && echo.isMine) return list.map((c, i) => (i === pending ? echo : c));
  return [...list, echo];
}

function Echo({ echo, onDelete, onReport }) {
  const anonymous = !echo.user;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      className={`group flex gap-3 px-4 py-3 ${echo.pending ? "opacity-60" : ""}`}
    >
      {anonymous ? (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-base">🎭</span>
      ) : (
        <Link to={`/u/${echo.user._id}`} className="shrink-0"><Avatar user={echo.user} size="sm" className="!h-9 !w-9" /></Link>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[14px]">
          {anonymous ? (
            <span className="font-semibold text-muted">{t("Anonyme")}</span>
          ) : (
            <Link to={`/u/${echo.user._id}`} className="font-semibold hover:underline">{echo.user.username}</Link>
          )}
          {echo.isMine && echo.anonymous && <span className="ml-1.5 text-[12px] text-subtle">({t("toi, en anonyme")})</span>}
          <span className="text-muted"> · {echo.queued ? t("En attente de réseau") : timeAgo(echo.createdAt)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-snug">{echo.content}</p>
      </div>
      <div className="flex shrink-0 items-start gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
        {echo.canDelete && (
          <button className="icon-btn h-8 w-8 text-subtle" onClick={() => onDelete(echo)} aria-label={t("Supprimer")}><Trash2 size={15} /></button>
        )}
        {!echo.isMine && onReport && (
          <button className="icon-btn h-8 w-8 text-subtle" onClick={() => onReport(echo)} aria-label={t("Signaler")}><Flag size={15} /></button>
        )}
      </div>
    </motion.li>
  );
}

/** Échos (réponses) d'un shout, en temps réel. */
export default function Echoes({ shout, onCountChange }) {
  const { user, isAuthenticated } = useAuth();
  const { socket } = useSocket();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [disabled, setDisabled] = useState(Boolean(shout.commentsDisabled));
  const [text, setText] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const inputRef = useRef(null);
  const isOwner = user?._id === (shout.user?._id || shout.user?.id);

  useEffect(() => {
    let alive = true;
    commentsApi
      .list(shout._id, { limit: 100 })
      .then((res) => {
        if (!alive) return;
        setItems(res.items);
        setDisabled(res.commentsDisabled);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [shout._id]);

  // Suivre les échos de ce shout en direct.
  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit("watchShout", shout._id);
    join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      socket.emit("unwatchShout", shout._id);
    };
  }, [socket, shout._id]);

  useSocketEvent("commentAdded", (incoming) => {
    if (incoming.shout !== shout._id) return;
    const mine = incoming.authorId === user?._id;
    const echo = mine ? { ...incoming, user: incoming.anonymous ? null : user, isMine: true, canDelete: true } : incoming;
    setItems((list) => upsertEcho(list, echo));
  });
  useSocketEvent("commentRemoved", ({ commentId }) => setItems((list) => list.filter((c) => c._id !== commentId)));

  useEffect(() => onCountChange?.(items.length), [items.length, onCountChange]);

  // Arrivée depuis « Répondre » dans le fil : focus sur la saisie.
  useEffect(() => {
    if (window.location.hash === "#echos" && !disabled && isAuthenticated) {
      setTimeout(() => {
        document.getElementById("echos")?.scrollIntoView({ behavior: "smooth", block: "start" });
        inputRef.current?.focus({ preventScroll: true });
      }, 300);
    }
  }, [disabled, isAuthenticated]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const send = useCallback(async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    const tmp = { _id: `tmp-${Date.now()}`, content, anonymous, user: anonymous ? null : user, isMine: true, canDelete: false, pending: true, createdAt: new Date().toISOString() };
    try {
      const { queued, data: echo } = await sendOrQueue({ method: "post", url: `/shouts/${shout._id}/comments`, data: { content, anonymous } });
      setText("");
      if (queued) {
        setItems((list) => [...list, { ...tmp, queued: true }]);
        notifyQueued();
      } else {
        setItems((list) => upsertEcho(list, echo));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }, [text, sending, shout._id, anonymous, user]);

  const remove = async (echo) => {
    setItems((list) => list.filter((c) => c._id !== echo._id));
    try {
      await commentsApi.remove(echo._id);
    } catch (err) {
      setItems((list) => [...list, echo].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
      toast.error(err.message);
    }
  };

  return (
    <section id="echos" className="scroll-mt-16">
      <h2 className="px-4 pb-1 pt-4 font-display text-[17px] font-bold">
        {items.length ? tp(items.length, "{n} écho", "{n} échos") : t("Échos")}
      </h2>

      {isAuthenticated && !disabled && (
        <div className="border-b border-line px-4 pb-3 pt-2">
          {!text && (
            <div className="no-scrollbar -mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
              {STARTERS.map((s) => (
                <button key={s} className="chip !py-1 text-[13px]" onClick={() => { setText(t(s) + " "); inputRef.current?.focus(); }}>
                  {t(s)}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            {anonymous ? (
              <span className="mb-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-3">🎭</span>
            ) : (
              <Avatar user={user} size="sm" className="mb-1 !h-9 !w-9" />
            )}
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
              }}
              placeholder={isOwner ? t("Ajoute un mot…") : t("Offre un écho bienveillant…")}
              aria-label={t("Ton écho")}
              className="flex-1 resize-none rounded-2xl border border-line bg-surface-2/60 px-4 py-2.5 text-[15px] placeholder:text-subtle focus:border-accent focus:outline-none"
            />
            <button
              onClick={send}
              disabled={!text.trim() || sending}
              className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90 disabled:bg-surface-3 disabled:text-subtle"
              aria-label={t("Envoyer")}
            >
              {sending ? <Spinner size={16} /> : <ArrowUp size={19} strokeWidth={2.6} />}
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between pl-11">
            <button
              onClick={() => setAnonymous((a) => !a)}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold transition ${anonymous ? "bg-ink text-bg" : "text-muted hover:bg-surface-2"}`}
              aria-pressed={anonymous}
            >
              <EyeOff size={13} /> {anonymous ? t("Réponse anonyme") : t("Répondre en anonyme")}
            </button>
            {text.length > MAX - 80 && <span className="text-[12px] text-muted">{MAX - text.length}</span>}
          </div>
        </div>
      )}

      {disabled && (
        <p className="flex items-center gap-2 border-b border-line px-4 py-3 text-[14px] text-muted">
          <MessageCircleOff size={16} /> {t("L'auteur a désactivé les échos sur ce shout.")}
        </p>
      )}
      {!isAuthenticated && (
        <p className="border-b border-line px-4 py-3 text-[14px] text-muted">
          <Link to="/login" className="font-semibold text-accent">{t("Connecte-toi")}</Link> {t("pour offrir un écho.")}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-8 text-muted"><Spinner /></div>
      ) : items.length === 0 ? (
        !disabled && (
          <p className="px-8 py-10 text-center text-[15px] text-muted">
            {isOwner ? t("Personne n'a encore répondu. Les échos arrivent souvent dans l'heure 💛") : t("Sois la première personne à offrir un écho. Quelques mots suffisent.")}
          </p>
        )
      ) : (
        <ul className="pb-24 sm:pb-6">
          <AnimatePresence initial={false}>
            {items.map((echo) => (
              <Echo key={echo._id} echo={echo} onDelete={remove} onReport={isAuthenticated ? (e) => setReportTarget(e) : null} />
            ))}
          </AnimatePresence>
        </ul>
      )}

      <ReportSheet
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        target={reportTarget ? { type: "comment", id: reportTarget._id } : null}
        onDone={() => setItems((list) => list.filter((c) => c._id !== reportTarget?._id))}
      />
    </section>
  );
}
