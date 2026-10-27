import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, CornerDownRight, EyeOff, Flag, MessageCircleOff, Trash2, X } from "lucide-react";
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
import AudioPlayer from "./AudioPlayer";
import { MicButton, RecordingBar, useVoiceNote } from "../voice/VoiceNote";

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
  const pending = list.findIndex((c) => c.pending && c.isMine && c.content === echo.content && !c.audio);
  if (pending !== -1 && echo.isMine) return list.map((c, i) => (i === pending ? echo : c));
  return [...list, echo];
}

const authorName = (echo) => (echo.user ? echo.user.username : t("Anonyme"));

function Echo({ echo, onDelete, onReport, onReply, reply = false, children }) {
  const anonymous = !echo.user;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      className={`group flex gap-3 ${reply ? "py-2 pl-[60px] pr-4" : "px-4 py-3"} ${echo.pending ? "opacity-60" : ""}`}
    >
      {anonymous ? (
        <span className={`flex shrink-0 items-center justify-center rounded-full bg-surface-3 ${reply ? "h-7 w-7 text-sm" : "h-9 w-9 text-base"}`}>🎭</span>
      ) : (
        <Link to={`/u/${echo.user._id}`} className="shrink-0"><Avatar user={echo.user} size={reply ? "xs" : "sm"} className={reply ? "!h-7 !w-7" : "!h-9 !w-9"} /></Link>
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
        {echo.content && <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-snug">{echo.content}</p>}
        {echo.audio && <AudioPlayer src={echo.audio} duration={echo.audioDuration} className="mt-1.5 max-w-[320px]" />}
        {onReply && !echo.pending && (
          <button className="mt-1 text-[13px] font-semibold text-muted hover:text-ink" onClick={() => onReply(echo)}>
            {t("Répondre")}
          </button>
        )}
        {children}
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
  // Sous son propre shout anonyme, l'auteur répond toujours en anonyme.
  const ownAnonymous = Boolean(shout.anonymous && shout.isMine);
  const [anonymousChoice, setAnonymous] = useState(false);
  const anonymous = ownAnonymous || anonymousChoice;
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  // Réponses chargées par écho : { [parentId]: { items, open, loading } }
  const [threads, setThreads] = useState({});
  const [replyTo, setReplyTo] = useState(null);
  const voice = useVoiceNote();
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

  // Réponses déjà comptées (la même réponse arrive par l'API puis par le temps réel).
  const countedReplies = useRef(new Set());
  const addReply = useCallback((parentId, echo) => {
    setThreads((th) => {
      const cur = th[parentId];
      if (cur?.items.some((c) => c._id === echo._id)) return th;
      return { ...th, [parentId]: { ...(cur || { loading: false }), open: true, items: upsertEcho(cur?.items || [], echo) } };
    });
    // Une réponse en attente de réseau sera comptée quand elle sera réellement publiée.
    if (echo.pending || countedReplies.current.has(echo._id)) return;
    countedReplies.current.add(echo._id);
    setItems((list) => list.map((c) => (c._id === parentId ? { ...c, repliesCount: (c.repliesCount || 0) + 1 } : c)));
  }, []);

  useSocketEvent("commentAdded", (incoming) => {
    if (incoming.shout !== shout._id) return;
    const mine = incoming.authorId === user?._id;
    const echo = mine ? { ...incoming, user: incoming.anonymous ? null : user, isMine: true, canDelete: true } : incoming;
    if (echo.parent) addReply(echo.parent, echo);
    else setItems((list) => upsertEcho(list, echo));
  });
  useSocketEvent("commentRemoved", ({ commentId, parent }) => {
    if (parent) {
      setThreads((th) => (th[parent] ? { ...th, [parent]: { ...th[parent], items: th[parent].items.filter((c) => c._id !== commentId) } } : th));
      setItems((list) => list.map((c) => (c._id === parent ? { ...c, repliesCount: Math.max(0, (c.repliesCount || 1) - 1) } : c)));
    } else setItems((list) => list.filter((c) => c._id !== commentId));
  });

  const total = items.reduce((n, c) => n + 1 + (c.repliesCount || 0), 0);
  useEffect(() => onCountChange?.(total), [total, onCountChange]);

  const toggleThread = async (parent) => {
    const cur = threads[parent._id];
    if (cur?.items && cur.loaded) return setThreads((th) => ({ ...th, [parent._id]: { ...cur, open: !cur.open } }));
    setThreads((th) => ({ ...th, [parent._id]: { items: cur?.items || [], open: true, loading: true } }));
    try {
      const res = await commentsApi.list(shout._id, { parent: parent._id, limit: 100 });
      setThreads((th) => ({ ...th, [parent._id]: { items: res.items.reduce(upsertEcho, th[parent._id]?.items || []), open: true, loading: false, loaded: true } }));
    } catch (err) {
      toast.error(err.message);
      setThreads((th) => ({ ...th, [parent._id]: { ...th[parent._id], loading: false } }));
    }
  };

  const startReply = (echo) => {
    const parentId = echo.parent || echo._id;
    setReplyTo({ parentId, name: authorName(echo) });
    if (!text && echo.parent && echo.user) setText(`@${echo.user.username} `);
    inputRef.current?.focus();
  };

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

  const deliver = useCallback((echo) => (echo.parent ? addReply(echo.parent, echo) : setItems((list) => upsertEcho(list, echo))), [addReply]);

  const send = useCallback(async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    const parentId = replyTo?.parentId;
    const tmp = { _id: `tmp-${Date.now()}`, content, anonymous, parent: parentId || null, user: anonymous ? null : user, isMine: true, canDelete: false, pending: true, createdAt: new Date().toISOString() };
    try {
      const { queued, data: echo } = await sendOrQueue({ method: "post", url: `/shouts/${shout._id}/comments`, data: { content, anonymous, parentId } });
      setText("");
      setReplyTo(null);
      if (queued) {
        deliver({ ...tmp, queued: true });
        notifyQueued();
      } else deliver(echo);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }, [text, sending, shout._id, anonymous, user, replyTo, deliver]);

  const sendVoice = useCallback(async () => {
    const note = await voice.send();
    if (!note) return;
    try {
      const echo = await commentsApi.create(shout._id, { ...note, anonymous, parentId: replyTo?.parentId });
      setReplyTo(null);
      deliver(echo);
    } catch (err) {
      toast.error(err.message);
    }
  }, [voice, shout._id, anonymous, replyTo, deliver]);

  const remove = async (echo) => {
    // Le retrait à l'écran arrive par le temps réel ; on l'applique tout de suite pour la fluidité.
    if (echo.parent) {
      setThreads((th) => ({ ...th, [echo.parent]: { ...th[echo.parent], items: th[echo.parent].items.filter((c) => c._id !== echo._id) } }));
      setItems((list) => list.map((c) => (c._id === echo.parent ? { ...c, repliesCount: Math.max(0, (c.repliesCount || 1) - 1) } : c)));
    } else setItems((list) => list.filter((c) => c._id !== echo._id));
    try {
      await commentsApi.remove(echo._id);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <section id="echos" className="scroll-mt-16">
      <h2 className="px-4 pb-1 pt-4 font-display text-[17px] font-bold">
        {total ? tp(total, "{n} écho", "{n} échos") : t("Échos")}
      </h2>

      {isAuthenticated && !disabled && (
        <div className="border-b border-line px-4 pb-3 pt-2">
          {replyTo && (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-1.5 text-[13px] text-muted">
              <CornerDownRight size={14} /> {t("En réponse à {name}", { name: replyTo.name })}
              <button className="ml-auto text-subtle hover:text-ink" onClick={() => setReplyTo(null)} aria-label={t("Annuler la réponse")}><X size={15} /></button>
            </div>
          )}
          {!text && !replyTo && !voice.recording && !voice.uploading && (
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
            {voice.recording || voice.uploading ? (
              <RecordingBar voice={voice} onSend={sendVoice} />
            ) : (
            <>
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
            {text.trim() || sending ? (
              <button
                onClick={send}
                disabled={sending}
                className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90 disabled:bg-surface-3 disabled:text-subtle"
                aria-label={t("Envoyer")}
              >
                {sending ? <Spinner size={16} /> : <ArrowUp size={19} strokeWidth={2.6} />}
              </button>
            ) : (
              <MicButton onClick={voice.start} className="mb-0.5" />
            )}
            </>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between pl-11">
            <button
              onClick={() => !ownAnonymous && setAnonymous((a) => !a)}
              disabled={ownAnonymous}
              title={ownAnonymous ? t("Ton shout est anonyme : tes réponses le sont aussi") : undefined}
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
            {items.map((echo) => {
              const thread = threads[echo._id];
              const canReply = isAuthenticated && !disabled ? startReply : null;
              const report = isAuthenticated ? (e) => setReportTarget(e) : null;
              return (
                <React.Fragment key={echo._id}>
                  <Echo echo={echo} onDelete={remove} onReport={report} onReply={canReply}>
                    {echo.repliesCount > 0 && (
                      <button className="mt-1.5 flex items-center gap-2 text-[13px] font-semibold text-muted hover:text-ink" onClick={() => toggleThread(echo)}>
                        <span className="h-px w-6 bg-line" />
                        {thread?.open ? t("Masquer les réponses") : tp(echo.repliesCount, "Voir {n} réponse", "Voir {n} réponses")}
                        {thread?.loading && <Spinner size={12} />}
                      </button>
                    )}
                  </Echo>
                  {thread?.open &&
                    thread.items.map((r) => <Echo key={r._id} echo={r} reply onDelete={remove} onReport={report} onReply={canReply} />)}
                </React.Fragment>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      <ReportSheet
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        target={reportTarget ? { type: "comment", id: reportTarget._id } : null}
        onDone={() => {
          const id = reportTarget?._id;
          setItems((list) => list.filter((c) => c._id !== id));
          setThreads((th) => Object.fromEntries(Object.entries(th).map(([k, v]) => [k, { ...v, items: v.items.filter((c) => c._id !== id) }])));
        }}
      />
    </section>
  );
}
