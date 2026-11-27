import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUp, Ban, Copy, CornerUpLeft, EyeOff, Flag, ImagePlus, RotateCcw, Smile, UserRound, X } from "lucide-react";
import { toast } from "react-toastify";
import EmojiPicker from "../components/messages/EmojiPicker";
import MediaBubble from "../components/messages/MediaBubble";
import MessageStatus, { latest, messageStatus } from "../components/messages/MessageStatus";
import SwipeReply from "../components/messages/SwipeReply";
import ReportSheet from "../components/safety/ReportSheet";
import AudioPlayer from "../components/shout/AudioPlayer";
import Avatar from "../components/ui/Avatar";
import Confirm from "../components/ui/Confirm";
import Sheet, { SheetAction } from "../components/ui/Sheet";
import Spinner from "../components/ui/Spinner";
import { MicButton, RecordingBar, useVoiceNote } from "../components/voice/VoiceNote";
import { useAuth } from "../context/AuthContext";
import { useMessages } from "../context/MessagesContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { t } from "../i18n";
import { conversationsApi, usersApi } from "../lib/api";
import { readCache, writeCache } from "../lib/cache";
import { sendOrQueue } from "../lib/outbox";
import { MEDIA_LIMITS, SOURCE_IMAGE_LIMIT, uploadMedia } from "../lib/cloudinaryUpload";
import { clockTime, lastSeenLabel, relativeDay } from "../lib/format";
import { playSound } from "../lib/sound";

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

// Aperçu d'un message cité (barre de réponse et bulle).
const mediaLabel = (type) => (type === "video" ? t("🎥 Vidéo") : t("📷 Photo"));
const quoteText = (m) => {
  if (m.text) return m.text.replace(/\s+/g, " ").slice(0, 200);
  const media = typeof m.media === "string" ? m.media : m.media?.type;
  if (media) return mediaLabel(media);
  return m.audio ? t("🎤 Message vocal") : "";
};

/** Dimensions d'une photo/vidéo locale, pour réserver la bonne place pendant l'envoi. */
const readDims = (url, type) =>
  new Promise((resolve) => {
    const done = (w, h) => resolve(w && h ? { width: w, height: h } : {});
    if (type === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
      v.onerror = () => done();
      v.src = url;
    } else {
      const img = new Image();
      img.onload = () => done(img.naturalWidth, img.naturalHeight);
      img.onerror = () => done();
      img.src = url;
    }
    setTimeout(() => done(), 3000);
  });

/** Ajoute un message reçu en temps réel en remplaçant sa version temporaire (évite les doublons). */
function mergeIncoming(list, message) {
  if (list.some((m) => m._id === message._id)) return list;
  let tmp = message.clientId ? list.findIndex((m) => m.pending && m.clientId === message.clientId) : -1;
  if (tmp === -1) tmp = list.findIndex((m) => m.pending && !m.audio && !m.media && m.sender === message.sender && m.text === message.text);
  if (tmp !== -1) return list.map((m, i) => (i === tmp ? { ...message, clientId: m.clientId } : m));
  return [...list, message];
}

export default function Conversation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const { setActiveConversation, refresh: refreshBadge } = useMessages();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState(null);
  const [input, setInput] = useState("");
  const [peerTyping, setPeerTyping] = useState(false);
  const [receipts, setReceipts] = useState({}); // { readAt, deliveredAt } de l'autre personne
  const [presence, setPresence] = useState(null); // { online, lastSeenAt } ou null si masquée
  const presencePeer = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // block | hide
  const [reportOpen, setReportOpen] = useState(false);
  const [replyTo, setReplyTo] = useState(null); // message cité
  const [activeMsg, setActiveMsg] = useState(null); // message dont les actions sont ouvertes
  const [highlight, setHighlight] = useState(null);
  const voice = useVoiceNote();
  const [attachment, setAttachment] = useState(null); // { file, url, type, width, height } avant envoi
  const [emojiOpen, setEmojiOpen] = useState(false);
  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const stickToBottom = useRef(true);
  const typingTimer = useRef(null);
  const typingSent = useRef(false);
  const me = user?._id;

  const markRead = useCallback(() => {
    conversationsApi.markRead(id).then(refreshBadge).catch(() => {});
  }, [id, refreshBadge]);

  useEffect(() => {
    let alive = true;
    setActiveConversation(id);
    // Affichage immédiat de la dernière version connue (utile hors ligne), puis mise à jour.
    const cached = readCache(`conv:${id}`)?.data;
    if (cached) {
      setConv(cached.conv);
      setMessages(cached.messages);
    }
    Promise.all([conversationsApi.get(id), conversationsApi.messages(id)])
      .then(([c, page]) => {
        if (!alive) return;
        setConv(c);
        setReceipts((r) => ({ readAt: latest(r.readAt, c.receipts?.readAt), deliveredAt: latest(r.deliveredAt, c.receipts?.deliveredAt) }));
        if (c.presence !== undefined) setPresence((p) => p || c.presence);
        setMessages((prev) => [...page.items, ...prev.filter((m) => m.pending || m.queued)]);
        setCursor(page.nextCursor);
        writeCache(`conv:${id}`, { conv: c, messages: page.items.slice(-50) });
        if (!c.isRequest) markRead();
      })
      .catch((err) => alive && !(err.offline && cached) && setError(err));
    return () => {
      alive = false;
      setActiveConversation(null);
    };
  }, [id, markRead, setActiveConversation]);

  const loadOlder = async () => {
    if (!cursor || loadingOlder) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    const prevHeight = el?.scrollHeight || 0;
    try {
      const page = await conversationsApi.messages(id, { before: cursor });
      stickToBottom.current = false;
      setMessages((list) => [...page.items, ...list]);
      setCursor(page.nextCursor);
      requestAnimationFrame(() => el && (el.scrollTop = el.scrollHeight - prevHeight));
    } finally {
      setLoadingOlder(false);
    }
  };

  useSocketEvent("dm:message", ({ conversationId, message }) => {
    if (conversationId !== id) return;
    setMessages((list) => mergeIncoming(list, message));
    if (message.sender !== me) {
      setPeerTyping(false);
      stickToBottom.current = true;
      if (document.visibilityState === "visible") markRead();
      else playSound("message", 0.35);
    }
  });
  useSocketEvent("dm:typing", ({ conversationId, isTyping }) => conversationId === id && setPeerTyping(isTyping));
  const bumpReceipts = ({ conversationId, readAt, deliveredAt }) => {
    if (conversationId !== id) return;
    setReceipts((r) => ({ readAt: latest(r.readAt, readAt), deliveredAt: latest(latest(r.deliveredAt, deliveredAt), readAt) }));
  };
  useSocketEvent("dm:read", bumpReceipts);
  useSocketEvent("dm:delivered", bumpReceipts);

  // Présence de l'autre personne : « en ligne » / « vu·e à … », mise à jour en direct.
  const watchPresence = useCallback(() => {
    if (!socket?.connected) return;
    socket.emit("presence:watch", { conversationId: id }, (res) => {
      if (!res?.ok) return;
      presencePeer.current = res.userId;
      setPresence(res.presence);
    });
  }, [socket, id]);
  useEffect(() => {
    watchPresence();
    return () => {
      if (presencePeer.current) socket?.emit("presence:unwatch", { userId: presencePeer.current });
      presencePeer.current = null;
    };
  }, [watchPresence, socket]);
  useSocketEvent("connect", watchPresence);
  useSocketEvent("presence", (p) => {
    if (p.userId !== presencePeer.current) return;
    setPresence(p.hidden ? null : { online: p.online, lastSeenAt: p.lastSeenAt });
  });
  useSocketEvent("dm:accepted", ({ conversationId }) => conversationId === id && setConv((c) => ({ ...c, status: "active", pendingMine: false })));

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
    stickToBottom.current = true;
  }, [messages, peerTyping]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const sendTyping = (isTyping) => {
    if (!socket || typingSent.current === isTyping) return;
    typingSent.current = isTyping;
    socket.emit("dm:typing", { conversationId: id, isTyping });
  };

  const deliver = async (msg) => {
    try {
      const data = { text: msg.text, clientId: msg.clientId };
      if (msg.audio) Object.assign(data, { audio: msg.audio, audioDuration: msg.audioDuration });
      if (msg.media) data.media = msg.media;
      if (msg.replyTo?._id) data.replyTo = msg.replyTo._id;
      const { queued, data: saved } = await sendOrQueue({ method: "post", url: `/conversations/${id}/messages`, data });
      if (queued) {
        // Hors ligne : le message part tout seul au retour du réseau.
        setMessages((list) => list.map((m) => (m._id === msg._id ? { ...m, pending: true, queued: true } : m)));
        return;
      }
      setMessages((list) =>
        // Le temps réel a pu livrer le message avant la réponse HTTP : on évite le doublon.
        list.some((m) => m._id === saved._id)
          ? list.filter((m) => m._id !== msg._id)
          : list.map((m) => (m._id === msg._id ? { ...saved, clientId: msg.clientId } : m))
      );
      if (conv?.isRequest) setConv((c) => ({ ...c, isRequest: false, status: "active" }));
    } catch (err) {
      setMessages((list) => list.map((m) => (m._id === msg._id ? { ...m, pending: false, failed: true } : m)));
      toast.error(err.message);
    }
  };

  const push = (fields) => {
    const clientId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const msg = {
      _id: clientId,
      clientId,
      sender: me,
      text: "",
      createdAt: new Date().toISOString(),
      pending: true,
      replyTo: replyTo
        ? { _id: replyTo._id, sender: replyTo.sender, text: replyTo.text ? quoteText(replyTo) : "", audio: Boolean(replyTo.audio), media: replyTo.media?.type || null }
        : null,
      ...fields,
    };
    stickToBottom.current = true;
    setMessages((list) => [...list, msg]);
    setReplyTo(null);
    if (msg.file) uploadAndDeliver(msg);
    else deliver(msg);
  };

  // Photo/vidéo : envoi direct vers Cloudinary (avec progression), puis message.
  const uploadAndDeliver = async (msg) => {
    const patch = (fields) => setMessages((list) => list.map((m) => (m._id === msg._id ? { ...m, ...fields } : m)));
    let last = -1;
    try {
      patch({ uploading: true, progress: 0, failed: false, pending: true });
      const uploaded = await uploadMedia(msg.file, (sent, total) => {
        const pct = total ? Math.floor((sent / total) * 100) : 0;
        if (pct !== last) {
          last = pct;
          patch({ progress: pct / 100 });
        }
      }, msg.resume || (msg.resume = {}));
      const media = { url: uploaded.url, type: uploaded.type, width: uploaded.width, height: uploaded.height, duration: uploaded.duration };
      URL.revokeObjectURL(msg.media.url);
      const ready = { ...msg, media, file: null, uploading: false, progress: null };
      patch(ready);
      await deliver(ready);
    } catch (err) {
      patch({ uploading: false, pending: false, failed: true });
      toast.error(err.message);
    }
  };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const type = file.type.startsWith("video") ? "video" : file.type.startsWith("image") ? "image" : null;
    if (!type) return toast.error(t("Choisis une photo ou une vidéo"));
    if (file.size > (type === "video" ? MEDIA_LIMITS.video : SOURCE_IMAGE_LIMIT)) return toast.error(t("Fichier trop volumineux pour être publié"));
    if (attachment) URL.revokeObjectURL(attachment.url);
    const url = URL.createObjectURL(file);
    setAttachment({ file, url, type, ...(await readDims(url, type)) });
    inputRef.current?.focus();
  };

  const clearAttachment = () => {
    if (attachment) URL.revokeObjectURL(attachment.url);
    setAttachment(null);
  };

  // Insère l'emoji à la position du curseur.
  const insertEmoji = (emoji) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? input.length;
    const end = el?.selectionEnd ?? input.length;
    const next = (input.slice(0, start) + emoji + input.slice(end)).slice(0, 2000);
    setInput(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.selectionStart = el.selectionEnd = start + emoji.length;
      // Sur ordinateur on garde le focus ; sur mobile, cela ouvrirait le clavier par-dessus le sélecteur.
      if (window.matchMedia?.("(pointer: fine)").matches) el.focus();
    });
  };

  const send = () => {
    const text = input.trim();
    if (!text && !attachment) return;
    setInput("");
    setEmojiOpen(false);
    clearTimeout(typingTimer.current);
    sendTyping(false);
    if (attachment) {
      const { file, url, type, width, height } = attachment;
      setAttachment(null); // l'URL locale sert d'aperçu jusqu'à la fin de l'envoi
      push({ text, file, media: { url, type, width, height, local: true }, uploading: true, progress: 0 });
    } else push({ text });
    inputRef.current?.focus();
  };

  const sendVoice = async () => {
    const note = await voice.send();
    if (note) push(note);
  };

  const startReply = (m) => {
    if (m.pending || m.failed) return;
    setActiveMsg(null);
    const el = scrollRef.current;
    const nearBottom = el && el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setReplyTo(m);
    requestAnimationFrame(() => {
      // La barre de réponse réduit la zone de lecture : on garde le dernier message visible.
      if (nearBottom && el) el.scrollTop = el.scrollHeight;
      inputRef.current?.focus();
    });
  };

  const copyText = (m) => {
    setActiveMsg(null);
    navigator.clipboard?.writeText(m.text).then(() => toast(t("Copié"))).catch(() => {});
  };

  // Cliquer sur une citation ramène au message d'origine et le met en évidence.
  const jumpTo = (msgId) => {
    const el = document.getElementById(`msg-${msgId}`);
    if (!el) return toast.info(t("Ce message est plus ancien que l'historique affiché"));
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlight(msgId);
    setTimeout(() => setHighlight((h) => (h === msgId ? null : h)), 1600);
  };

  const accept = async () => {
    try {
      setConv(await conversationsApi.accept(id));
      markRead();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const hide = async () => {
    setConfirm(null);
    try {
      await conversationsApi.remove(id);
      refreshBadge();
      navigate("/messages", { replace: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const block = async () => {
    setConfirm(null);
    try {
      await usersApi.toggleBlock(conv.other._id);
      await conversationsApi.remove(id).catch(() => {});
      toast(t("{name} est bloqué·e", { name: conv.other.username }));
      refreshBadge();
      navigate("/messages", { replace: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) {
    return (
      <div className="flex h-screen-d flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="font-display text-xl font-bold">{t("Conversation introuvable")}</p>
        <Link to="/messages" className="btn btn-primary btn-md">{t("Retour aux messages")}</Link>
      </div>
    );
  }

  const other = conv?.other;

  return (
    <div className="flex h-screen-d flex-col bg-bg">
      <header className="glass z-20 border-b border-line pt-safe">
        <div className="mx-auto flex h-[60px] max-w-3xl items-center gap-2 px-2">
          <button className="icon-btn" onClick={() => navigate("/messages")} aria-label={t("Retour")}><ArrowLeft size={22} /></button>
          {other && (
            <Link to={`/u/${other._id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="relative shrink-0">
                <Avatar user={other} size="md" />
                {presence?.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-bg" aria-hidden />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-bold leading-tight">{other.username}</span>
                <span className="block truncate text-[13px] text-muted">
                  {peerTyping ? (
                    <span className="text-accent">{t("en train d'écrire…")}</span>
                  ) : presence?.online ? (
                    <span className="font-medium text-success">{t("en ligne")}</span>
                  ) : presence?.lastSeenAt ? (
                    lastSeenLabel(presence.lastSeenAt)
                  ) : conv.origin === "confide" ? (
                    `🎭 ${t("Rencontré·e via Tchatche")}`
                  ) : (
                    t("Voir le profil")
                  )}
                </span>
              </span>
            </Link>
          )}
          {!conv && <div className="flex-1" />}
          <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label={t("Options")} disabled={!conv}>
            <span className="text-xl leading-none">⋯</span>
          </button>
        </div>
      </header>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto"
        onScroll={(e) => e.currentTarget.scrollTop < 60 && loadOlder()}
        role="log"
        aria-live="polite"
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-0.5 px-3 py-4">
          {!conv && <div className="flex justify-center py-8 text-muted"><Spinner /></div>}
          {loadingOlder && <div className="flex justify-center py-2 text-muted"><Spinner size={16} /></div>}
          {conv && !cursor && other && (
            <div className="mx-auto mb-6 flex flex-col items-center text-center">
              <Avatar user={other} size="xl" />
              <p className="mt-2 font-display text-lg font-bold">{other.username}</p>
              <Link to={`/u/${other._id}`} className="btn btn-secondary btn-sm mt-2">{t("Voir le profil")}</Link>
            </div>
          )}

          {messages.map((m, i) => {
            const mine = m.sender === me;
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const first = newDay || prev.sender !== m.sender;
            const last = !next || next.sender !== m.sender || !sameDay(next.createdAt, m.createdAt);
            const radius = [
              "rounded-3xl",
              !first && (mine ? "rounded-tr-md" : "rounded-tl-md"),
              !last && (mine ? "rounded-br-md" : "rounded-bl-md"),
            ].filter(Boolean).join(" ");
            return (
              <React.Fragment key={m.clientId || m._id}>
                {newDay && <p className="my-3 text-center text-[12px] font-medium text-subtle">{relativeDay(m.createdAt)}</p>}
                <SwipeReply onReply={() => startReply(m)} onLongPress={() => setActiveMsg(m._id)} disabled={m.pending || m.failed} className={first ? "mt-2" : ""}>
                <div id={`msg-${m._id}`} className={`group flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                  {!mine && <div className="w-7 shrink-0">{last && <Avatar user={other} size="xs" className="!h-7 !w-7" />}</div>}
                  <div className={`flex min-w-0 max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                    {m.replyTo && (
                      <button
                        type="button"
                        onClick={() => jumpTo(m.replyTo._id)}
                        className={`mb-0.5 max-w-full truncate rounded-2xl border-l-4 px-3 py-1.5 text-left text-[13px] ${mine ? "border-accent/60 bg-accent/10" : "border-subtle/60 bg-surface-2/70"} text-muted`}
                      >
                        <span className="block text-[12px] font-semibold text-ink">
                          {m.replyTo.sender === me ? t("Toi") : other?.username}
                        </span>
                        <span className="block truncate">{quoteText(m.replyTo)}</span>
                      </button>
                    )}
                    <div
                      role="button"
                      tabIndex={0}
                      title={clockTime(m.createdAt)}
                      onClick={() => {
                        // Ne pas gêner une sélection de texte en cours.
                        if (m.pending || window.getSelection?.().toString()) return;
                        setActiveMsg(activeMsg === m._id ? null : m._id);
                      }}
                      onDoubleClick={(e) => { e.preventDefault(); window.getSelection?.().removeAllRanges(); startReply(m); }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") setActiveMsg(activeMsg === m._id ? null : m._id);
                        if (e.key === "r" || e.key === "R") startReply(m);
                      }}
                      className={`whitespace-pre-wrap break-words text-[15px] leading-snug transition-shadow ${m.audio || m.media ? "p-1" : "px-4 py-2.5"} ${radius} ${mine ? "bg-accent text-white" : "bg-surface-2 text-ink"} ${m.pending ? "opacity-70" : ""} ${m.failed ? "!bg-danger/80" : ""} ${highlight === m._id ? "ring-4 ring-accent/40" : ""}`}
                    >
                      {m.media ? (
                        <>
                          <MediaBubble media={m.media} progress={m.uploading ? m.progress || 0 : null} className="rounded-[20px]" />
                          {m.text && <p className="max-w-[240px] px-3 pb-1.5 pt-2 sm:max-w-[280px]">{m.text}</p>}
                        </>
                      ) : m.audio ? (
                        <AudioPlayer src={m.audio} duration={m.audioDuration} accent={mine ? "#1e40af" : undefined} className="!border-0 !bg-transparent min-w-[220px]" />
                      ) : (
                        m.text
                      )}
                    </div>
                    {activeMsg === m._id && (
                      <div className="mt-1 flex gap-1">
                        <button className="btn btn-sm btn-ghost gap-1 !px-2" onClick={() => startReply(m)}><CornerUpLeft size={13} /> {t("Répondre")}</button>
                        {m.text && (
                          <button className="btn btn-sm btn-ghost gap-1 !px-2" onClick={() => copyText(m)}><Copy size={13} /> {t("Copier")}</button>
                        )}
                      </div>
                    )}
                    {m.failed ? (
                      <button onClick={() => { setMessages((l) => l.map((x) => (x._id === m._id ? { ...x, failed: false, pending: true } : x))); m.file ? uploadAndDeliver(m) : deliver(m); }} className="mt-1 flex items-center gap-1 text-[12px] font-medium text-danger">
                        <RotateCcw size={12} /> {t("Échec de l'envoi · Réessayer")}
                      </button>
                    ) : (
                      last && activeMsg !== m._id && (
                        <span className="mt-1 flex items-center gap-1 px-1 text-[11px] text-subtle">
                          {m.queued ? t("En attente de réseau") : m.uploading ? t("Envoi du média…") : m.pending ? t("Envoi…") : clockTime(m.createdAt)}
                          {mine && !m.queued && !m.uploading && <MessageStatus status={messageStatus(m, receipts)} />}
                        </span>
                      )
                    )}
                  </div>
                  {/* Bureau : bouton « Répondre » au survol */}
                  {!m.pending && !m.failed && (
                    <button
                      type="button"
                      onClick={() => startReply(m)}
                      className="mb-1 hidden h-8 w-8 shrink-0 items-center justify-center self-center rounded-full text-muted opacity-0 transition hover:bg-surface-2 focus:opacity-100 group-hover:opacity-100 md:flex"
                      aria-label={t("Répondre")}
                      title={t("Répondre")}
                    >
                      <CornerUpLeft size={16} />
                    </button>
                  )}
                </div>
                </SwipeReply>
              </React.Fragment>
            );
          })}

          {peerTyping && (
            <div className="mt-2 flex items-end gap-2">
              <Avatar user={other} size="xs" className="!h-7 !w-7" />
              <div className="flex gap-1 rounded-3xl rounded-bl-md bg-surface-2 px-4 py-3.5">
                {[0, 0.15, 0.3].map((d) => <span key={d} className="h-2 w-2 animate-typing-dot rounded-full bg-muted" style={{ animationDelay: `${d}s` }} />)}
              </div>
            </div>
          )}
        </div>
      </div>

      {conv?.isRequest ? (
        <div className="border-t border-line bg-bg px-4 py-4 pb-safe text-center">
          <p className="text-[14px] text-muted">{t("{name} souhaite t'envoyer un message. Accepter lui permet de voir que tu as lu ses messages.", { name: other?.username })}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button className="btn btn-outline btn-md text-danger" onClick={() => setConfirm("block")}>{t("Bloquer")}</button>
            <button className="btn btn-outline btn-md" onClick={hide}>{t("Refuser")}</button>
            <button className="btn btn-primary btn-md" onClick={accept}>{t("Accepter")}</button>
          </div>
        </div>
      ) : (
        conv && (
          <div className="relative border-t border-line bg-bg pb-safe">
            {conv.pendingMine && (
              <p className="px-4 pt-2 text-center text-[12px] text-subtle">{t("Demande envoyée · tu pourras écrire librement une fois acceptée")}</p>
            )}
            {replyTo && (
              <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-2.5">
                <CornerUpLeft size={16} className="shrink-0 text-accent" />
                <div className="min-w-0 flex-1 border-l-4 border-accent/60 pl-3">
                  <p className="text-[12px] font-semibold text-accent">
                    {replyTo.sender === me ? t("Réponse à toi-même") : t("Réponse à {name}", { name: other?.username })}
                  </p>
                  <p className="truncate text-[13px] text-muted">{quoteText(replyTo)}</p>
                </div>
                <button type="button" className="icon-btn !h-8 !w-8" onClick={() => setReplyTo(null)} aria-label={t("Annuler la réponse")}>
                  <X size={16} />
                </button>
              </div>
            )}
            {attachment && (
              <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-2.5">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-3">
                  {attachment.type === "video" ? (
                    <video src={attachment.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  ) : (
                    <img src={attachment.url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <p className="min-w-0 flex-1 text-[13px] text-muted">
                  <span className="block font-semibold text-ink">{attachment.type === "video" ? t("🎥 Vidéo") : t("📷 Photo")}</span>
                  {t("Ajoute une légende ou envoie directement")}
                </p>
                <button type="button" className="icon-btn !h-8 !w-8" onClick={clearAttachment} aria-label={t("Retirer le média")}>
                  <X size={16} />
                </button>
              </div>
            )}
            <EmojiPicker open={emojiOpen} onClose={() => setEmojiOpen(false)} onPick={insertEmoji} />
            <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={pickFile} />
            <form className="mx-auto flex max-w-3xl items-end gap-1.5 px-3 py-2.5" onSubmit={(e) => { e.preventDefault(); send(); }}>
              {voice.recording || voice.uploading ? (
                <RecordingBar voice={voice} onSend={sendVoice} />
              ) : (
                <>
                  <button
                    type="button"
                    data-emoji-toggle
                    onClick={() => setEmojiOpen((o) => !o)}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-2 active:scale-90 ${emojiOpen ? "text-accent" : "text-muted"}`}
                    aria-label={t("Emojis")}
                    aria-expanded={emojiOpen}
                    title={t("Emojis")}
                  >
                    <Smile size={21} />
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 active:scale-90"
                    aria-label={t("Envoyer une photo ou une vidéo")}
                    title={t("Envoyer une photo ou une vidéo")}
                  >
                    <ImagePlus size={21} />
                  </button>
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value.slice(0, 2000));
                      sendTyping(true);
                      clearTimeout(typingTimer.current);
                      typingTimer.current = setTimeout(() => sendTyping(false), 2000);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && replyTo) {
                        e.preventDefault();
                        setReplyTo(null);
                      }
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    placeholder={attachment ? t("Ajouter une légende…") : t("Écris un message…")}
                    aria-label={t("Message")}
                    className="max-h-[140px] min-w-0 flex-1 resize-none rounded-3xl border border-line bg-surface-2/60 px-4 py-2.5 text-[15px] leading-snug placeholder:text-subtle focus:border-accent focus:outline-none"
                  />
                  {input.trim() || attachment ? (
                    <button type="submit" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90" aria-label={t("Envoyer")}>
                      <ArrowUp size={20} strokeWidth={2.6} />
                    </button>
                  ) : (
                    <MicButton onClick={voice.start} />
                  )}
                </>
              )}
            </form>
          </div>
        )
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <div className="py-2">
          <SheetAction icon={UserRound} label={t("Voir le profil")} onClick={() => { setMenuOpen(false); navigate(`/u/${other?._id}`); }} />
          <SheetAction icon={EyeOff} label={t("Masquer la conversation")} onClick={() => { setMenuOpen(false); setConfirm("hide"); }} />
          <SheetAction icon={Flag} label={t("Signaler")} danger onClick={() => { setMenuOpen(false); setReportOpen(true); }} />
          <SheetAction icon={Ban} label={t("Bloquer {name}", { name: other?.username })} danger onClick={() => { setMenuOpen(false); setConfirm("block"); }} />
        </div>
      </Sheet>
      <Confirm
        open={confirm === "hide"}
        onClose={() => setConfirm(null)}
        onConfirm={hide}
        title={t("Masquer la conversation ?")}
        description={t("Elle réapparaîtra si un nouveau message arrive.")}
        confirmLabel={t("Masquer")}
      />
      <Confirm
        open={confirm === "block"}
        onClose={() => setConfirm(null)}
        onConfirm={block}
        title={t("Bloquer {name} ?", { name: other?.username })}
        description={t("Vous ne verrez plus vos contenus respectifs et ne pourrez plus vous écrire. Cette personne ne sera pas prévenue.")}
        confirmLabel={t("Bloquer")}
        danger
      />
      <ReportSheet open={reportOpen} onClose={() => setReportOpen(false)} target={other ? { type: "user", id: other._id } : null} />
    </div>
  );
}
