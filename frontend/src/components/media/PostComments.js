import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { ArrowUp, Flag, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useSocket, useSocketEvent } from "../../context/SocketContext";
import { postsApi } from "../../lib/api";
import { timeAgo } from "../../lib/format";
import { t, tp } from "../../i18n";
import ReportSheet from "../safety/ReportSheet";
import Avatar from "../ui/Avatar";
import Spinner from "../ui/Spinner";

const QUICK = ["😍", "🔥", "😂", "🥹", "👏", "💛"];

/** Commentaires d'une photo ou vidéo, en temps réel (le plus récent en haut, comme RedNote). */
export default function PostComments({ post, onCount, autoFocus = false, className = "" }) {
  const { user, isAuthenticated } = useAuth();
  const { socket } = useSocket();
  const [items, setItems] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const inputRef = useRef(null);

  // Commentaires arrivés en direct pendant le chargement : fusionnés à l'arrivée de la liste.
  const pendingRef = useRef([]);
  useEffect(() => {
    let alive = true;
    setItems(null);
    pendingRef.current = [];
    postsApi
      .comments(post._id, { limit: 30 })
      .then((res) => {
        if (!alive) return;
        const ids = new Set(res.items.map((c) => c._id));
        setItems([...pendingRef.current.filter((c) => !ids.has(c._id)), ...res.items]);
        pendingRef.current = [];
        setCursor(res.nextCursor);
      })
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [post._id]);

  // Salle temps réel de la publication
  useEffect(() => {
    if (!socket) return undefined;
    const join = () => socket.emit("watchPost", post._id);
    join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      socket.emit("unwatchPost", post._id);
    };
  }, [socket, post._id]);

  // Le compteur vient toujours du serveur (nombre exact de commentaires visibles) : jamais de calcul local.
  const countRef = useRef(onCount);
  countRef.current = onCount;
  const report = (n) => Number.isFinite(n) && countRef.current?.(n);
  const add = useCallback((c) => {
    setItems((list) => {
      if (!list) {
        if (!pendingRef.current.some((x) => x._id === c._id)) pendingRef.current.unshift(c);
        return list;
      }
      return list.some((x) => x._id === c._id) ? list : [c, ...list];
    });
  }, []);
  const drop = useCallback((id) => {
    pendingRef.current = pendingRef.current.filter((x) => x._id !== id);
    setItems((list) => list && list.filter((x) => x._id !== id));
  }, []);
  useSocketEvent("postComment:new", (c) => {
    if (String(c.post) !== post._id) return;
    add(c.authorId === user?._id ? { ...c, user: { _id: user._id, username: user.username, avatar: user.avatar }, isMine: true, canDelete: true } : c);
    report(c.commentsCount);
  });
  useSocketEvent("postComment:removed", ({ postId, commentId }) => postId === post._id && drop(commentId));

  useEffect(() => {
    if (autoFocus && isAuthenticated) setTimeout(() => inputRef.current?.focus(), 350);
  }, [autoFocus, isAuthenticated]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  const send = async (value = text) => {
    const content = value.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const created = await postsApi.comment(post._id, content);
      add(created);
      report(created.commentsCount);
      setText("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const remove = async (c) => {
    drop(c._id);
    try {
      const res = await postsApi.removeComment(c._id);
      report(res.commentsCount);
    } catch (err) {
      // échec : le commentaire revient à sa place
      setItems((list) => (list ? [...list, c].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) : list));
      toast.error(err.message);
    }
  };

  const loadMore = async () => {
    if (!cursor) return;
    const res = await postsApi.comments(post._id, { before: cursor, limit: 30 }).catch(() => null);
    if (!res) return;
    setItems((list) => [...list, ...res.items.filter((c) => !list.some((x) => x._id === c._id))]);
    setCursor(res.nextCursor);
  };

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onScroll={(e) => {
        const el = e.currentTarget;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) loadMore();
      }}>
        {!items ? (
          <div className="flex justify-center py-10 text-muted"><Spinner /></div>
        ) : !items.length ? (
          <div className="px-8 py-12 text-center">
            <p className="text-3xl">💬</p>
            <p className="mt-2 font-semibold">{t("Aucun commentaire pour l'instant")}</p>
            <p className="mt-1 text-[14px] text-muted">{t("Sois la première personne à réagir.")}</p>
          </div>
        ) : (
          <ul className="py-2">
            <AnimatePresence initial={false}>
              {items.map((c) => (
                <motion.li key={c._id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="group flex gap-3 px-4 py-2.5">
                  <Link to={c.user ? `/u/${c.user._id}` : "#"} className="shrink-0"><Avatar user={c.user} size="sm" className="!h-9 !w-9" /></Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-muted">
                      <Link to={c.user ? `/u/${c.user._id}` : "#"} className="font-semibold text-ink/80 hover:underline">{c.user?.username || t("Anonyme")}</Link>
                      {String(c.user?._id) === String(post.user?._id) && <span className="ml-1.5 rounded bg-accent/10 px-1.5 py-0.5 text-[11px] font-bold text-accent">{t("Auteur")}</span>}
                      <span> · {timeAgo(c.createdAt)}</span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-snug">{c.content}</p>
                  </div>
                  <div className="flex shrink-0 items-start gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                    {c.canDelete && <button className="icon-btn h-8 w-8 text-subtle" onClick={() => remove(c)} aria-label={t("Supprimer")}><Trash2 size={15} /></button>}
                    {!c.isMine && isAuthenticated && <button className="icon-btn h-8 w-8 text-subtle" onClick={() => setReportTarget(c)} aria-label={t("Signaler")}><Flag size={15} /></button>}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>

      {isAuthenticated ? (
        <div className="border-t border-line bg-bg px-3 pb-safe pt-2">
          {!text && (
            <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto px-1">
              {QUICK.map((e) => (
                <button key={e} onClick={() => send(e)} className="emoji shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xl transition active:scale-90" aria-label={t("Envoyer {e}", { e })}>{e}</button>
              ))}
            </div>
          )}
          <form className="flex items-end gap-2 pb-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <Avatar user={user} size="sm" className="mb-0.5 !h-9 !w-9" />
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={500}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={t("Ajoute un commentaire…")}
              aria-label={t("Ton commentaire")}
              className="max-h-[120px] flex-1 resize-none rounded-3xl border border-line bg-surface-2/60 px-4 py-2.5 text-[15px] placeholder:text-subtle focus:border-accent focus:outline-none"
            />
            <button type="submit" disabled={!text.trim() || sending} className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90 disabled:bg-surface-3 disabled:text-subtle" aria-label={t("Envoyer")}>
              {sending ? <Spinner size={16} /> : <ArrowUp size={19} strokeWidth={2.6} />}
            </button>
          </form>
        </div>
      ) : (
        <p className="border-t border-line px-4 py-3 text-center text-[14px] text-muted">
          <Link to="/login" className="font-semibold text-accent">{t("Connecte-toi")}</Link> {t("pour commenter.")}
        </p>
      )}

      <ReportSheet
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        target={reportTarget ? { type: "post_comment", id: reportTarget._id } : null}
        onDone={() => reportTarget && drop(reportTarget._id)}
      />
    </div>
  );
}

/** Feuille de commentaires (lecteur plein écran) : 72 % de la hauteur comme RedNote ; seule la poignée ferme la feuille. */
export function CommentsSheet({ open, onClose, post, onCount, focus }) {
  const drag = useDragControls();
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && post && (
        <div className="fixed inset-0 z-[220] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={t("Commentaires")}>
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="relative flex h-[72vh] w-full flex-col overflow-hidden rounded-t-3xl bg-bg shadow-pop sm:mb-6 sm:h-[640px] sm:max-w-md sm:rounded-3xl"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 330 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 600) && onClose()}
          >
            <div className="shrink-0 cursor-grab touch-none pb-1 pt-2.5" onPointerDown={(e) => drag.start(e)}>
              <div className="mx-auto h-1 w-10 rounded-full bg-surface-3" />
              <div className="flex items-center justify-between px-5 pt-2">
                <h2 className="font-display text-[17px] font-bold">{tp(post.commentsCount || 0, "{n} commentaire", "{n} commentaires")}</h2>
                <button className="icon-btn -mr-2" onClick={onClose} aria-label={t("Fermer")}><X size={20} /></button>
              </div>
            </div>
            <PostComments post={post} onCount={onCount} autoFocus={focus} className="flex-1" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
