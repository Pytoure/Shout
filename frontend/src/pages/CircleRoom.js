import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUp, Drama, Flag, LifeBuoy, Link2, LogOut, Lock, MicOff, Shield, Trash2, Users, UserX, Volume2, X } from "lucide-react";
import { toast } from "react-toastify";
import ReportSheet from "../components/safety/ReportSheet";
import AudioPlayer from "../components/shout/AudioPlayer";
import Avatar from "../components/ui/Avatar";
import Confirm from "../components/ui/Confirm";
import Sheet, { SheetAction } from "../components/ui/Sheet";
import Spinner from "../components/ui/Spinner";
import { MicButton, RecordingBar, useVoiceNote } from "../components/voice/VoiceNote";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { circlesApi } from "../lib/api";
import { readCache, writeCache } from "../lib/cache";
import { getEmotion } from "../lib/constants";
import { relativeDay } from "../lib/format";
import { notifyQueued } from "../lib/offlineToast";
import { sendOrQueue } from "../lib/outbox";
import { t, tp, locale } from "../i18n";

const clock = (d) => new Date(d).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const ALIAS_COLORS = ["bg-rose-500", "bg-orange-500", "bg-amber-500", "bg-emerald-500", "bg-teal-500", "bg-sky-500", "bg-indigo-500", "bg-fuchsia-500"];

/** Pastille d'un membre anonyme : son numéro sur une couleur stable. */
function AliasBadge({ alias, size = "h-7 w-7 text-[12px]" }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${size} ${ALIAS_COLORS[(alias || 0) % ALIAS_COLORS.length]}`} aria-hidden>
      {alias ?? "?"}
    </span>
  );
}

const authorKey = (a) => (a.user ? a.user._id : `#${a.alias}`);
const authorLabel = (a) => (a.user ? a.user.username : t("Membre {n}", { n: a.alias }));

function upsert(list, msg) {
  if (list.some((m) => m._id === msg._id)) return list;
  const pending = list.findIndex((m) => m.pending && m.mine && msg.mine && m.text === msg.text && !m.audio);
  if (pending !== -1) return list.map((m, i) => (i === pending ? msg : m));
  return [...list, msg];
}

function JoinScreen({ circle, onJoin, joining }) {
  const e = getEmotion(circle.emotion);
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <span className={`flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br text-4xl ${e.tint}`}>{e.emoji}</span>
      <h1 className="mt-4 font-display text-2xl font-extrabold">{circle.title}</h1>
      {circle.description && <p className="mt-2 text-[15px] text-muted">{circle.description}</p>}
      <p className="mt-3 flex items-center gap-3 text-[13px] text-muted">
        <span className="flex items-center gap-1"><Users size={14} /> {circle.membersCount}/{circle.maxMembers}</span>
        {circle.online > 0 && <span className="font-semibold text-success">● {tp(circle.online, "{n} en ligne", "{n} en ligne")}</span>}
        {circle.anonymous && <span className="flex items-center gap-1"><Drama size={14} /> {t("Anonyme")}</span>}
      </p>
      <ul className="mt-6 w-full space-y-2 rounded-2xl bg-surface-2 p-4 text-left text-[14px]">
        <li>💛 {t("Bienveillance d'abord : on écoute avant de conseiller.")}</li>
        <li>🤫 {t("Ce qui se dit ici reste ici.")}</li>
        <li>🚩 {t("Un message te met mal à l'aise ? Signale-le, l'équipe est là.")}</li>
      </ul>
      {circle.banned ? (
        <p className="mt-6 text-[14px] font-semibold text-danger">{t("Tu ne peux plus rejoindre ce cercle")}</p>
      ) : circle.status !== "active" ? (
        <p className="mt-6 flex items-center gap-2 text-[14px] font-semibold text-muted"><Lock size={15} /> {t("Ce cercle est fermé")}</p>
      ) : circle.membersCount >= circle.maxMembers ? (
        <p className="mt-6 text-[14px] font-semibold text-muted">{t("Ce cercle est complet")}</p>
      ) : (
        <button className="btn btn-lg btn-primary mt-6 w-full" onClick={onJoin} disabled={joining}>
          {joining ? <Spinner size={18} /> : t("Rejoindre le cercle")}
        </button>
      )}
    </div>
  );
}

export default function CircleRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [circle, setCircle] = useState(() => readCache(`circle:${id}`)?.data || null);
  const [error, setError] = useState(null);
  const [messages, setMessages] = useState(() => readCache(`circle-msgs:${id}`)?.data || null);
  const [cursor, setCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [online, setOnline] = useState(0);
  const [typing, setTyping] = useState({});
  const [input, setInput] = useState("");
  const [joining, setJoining] = useState(false);
  const [activeMsg, setActiveMsg] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [report, setReport] = useState(null);
  const [support, setSupport] = useState(false);
  const voice = useVoiceNote();
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const stick = useRef(true);
  const typingTimer = useRef(null);

  const me = circle?.me;
  const isMine = useCallback((a) => (a.user ? a.user._id === user?._id : me && a.alias === me.alias), [user?._id, me]);
  const mark = useCallback((m) => ({ ...m, mine: isMine(m.author) }), [isMine]);

  const loadCircle = useCallback(() => {
    return circlesApi
      .get(id)
      .then((c) => {
        setCircle(c);
        setOnline(c.online);
        writeCache(`circle:${id}`, c);
        return c;
      })
      .catch((err) => {
        if (!err.offline) setError(err.message);
        return null;
      });
  }, [id]);

  useEffect(() => {
    loadCircle();
  }, [loadCircle]);

  // Discussion + salle temps réel, une fois membre.
  const isMember = Boolean(me);
  useEffect(() => {
    if (!isMember) return undefined;
    circlesApi
      .messages(id)
      .then((res) => {
        setMessages(res.items);
        setCursor(res.nextCursor);
        writeCache(`circle-msgs:${id}`, res.items.slice(-40));
      })
      .catch((err) => !err.offline && toast.error(err.message));
    if (!socket) return undefined;
    const watch = () => socket.emit("circle:watch", id, () => {});
    watch();
    socket.on("connect", watch);
    return () => {
      socket.off("connect", watch);
      socket.emit("circle:unwatch", id);
    };
  }, [id, isMember, socket]);

  const ours = (payload) => payload.circleId === id || payload.circle === id;
  useSocketEvent("circle:message", (m) => {
    if (!ours(m)) return;
    setMessages((list) => upsert(list || [], mark(m)));
    setTyping((ty) => {
      const next = { ...ty };
      Object.keys(next).forEach((k) => next[k].label === authorLabel(m.author) && delete next[k]);
      return next;
    });
  });
  useSocketEvent("circle:messageRemoved", (p) => ours(p) && setMessages((list) => list && list.filter((m) => m._id !== p.messageId)));
  useSocketEvent("circle:presence", (p) => ours(p) && setOnline(p.online));
  useSocketEvent("circle:members", (p) => ours(p) && setCircle((c) => c && { ...c, membersCount: p.membersCount }));
  useSocketEvent("circle:updated", (p) => ours(p) && setCircle((c) => c && { ...c, title: p.title, description: p.description }));
  useSocketEvent("circle:closed", (p) => ours(p) && setCircle((c) => c && { ...c, status: "archived" }));
  useSocketEvent("circle:muted", (p) => ours(p) && loadCircle());
  useSocketEvent("circle:removed", (p) => {
    if (!ours(p)) return;
    toast.info(t("L'hôte t'a retiré de ce cercle"));
    navigate("/cercles", { replace: true });
  });
  useSocketEvent("circle:typing", (p) => {
    if (!ours(p)) return;
    const label = p.alias ? t("Membre {n}", { n: p.alias }) : p.name;
    setTyping((ty) => {
      const next = { ...ty };
      if (p.isTyping) next[p.key] = { label, at: Date.now() };
      else delete next[p.key];
      return next;
    });
  });
  // Indicateur de saisie : expire seul si l'autre perd la connexion.
  useEffect(() => {
    const iv = setInterval(() => setTyping((ty) => Object.fromEntries(Object.entries(ty).filter(([, v]) => Date.now() - v.at < 6000))), 3000);
    return () => clearInterval(iv);
  }, []);

  const sendTyping = (isTyping) => socket?.emit("circle:typing", { circleId: id, isTyping, alias: circle?.anonymous ? me?.alias : undefined });

  // Défilement : reste en bas tant qu'on y est.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const loadOlder = async () => {
    if (!cursor || loadingOlder) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    const prevHeight = el?.scrollHeight || 0;
    try {
      const res = await circlesApi.messages(id, { before: cursor });
      setMessages((list) => [...res.items, ...(list || [])]);
      setCursor(res.nextCursor);
      requestAnimationFrame(() => el && (el.scrollTop = el.scrollHeight - prevHeight));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingOlder(false);
    }
  };

  const join = async () => {
    setJoining(true);
    try {
      await circlesApi.join(id);
      await loadCircle();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setJoining(false);
    }
  };

  const author = () => (circle.anonymous ? { alias: me.alias, user: null, host: me.role === "host" } : { alias: null, user: { _id: user._id, username: user.username, avatar: user.avatar }, host: me.role === "host" });

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    sendTyping(false);
    stick.current = true;
    const tmp = { _id: `tmp-${Date.now()}`, text, createdAt: new Date().toISOString(), author: author(), mine: true, pending: true };
    setMessages((list) => [...(list || []), tmp]);
    try {
      const { queued, data } = await sendOrQueue({ method: "post", url: `/circles/${id}/messages`, data: { text } });
      if (queued) {
        setMessages((list) => list.map((m) => (m._id === tmp._id ? { ...m, queued: true } : m)));
        return notifyQueued();
      }
      // Le temps réel a peut-être déjà remplacé le brouillon : upsert évite tout doublon.
      setMessages((list) => upsert(list.filter((m) => m._id !== tmp._id), mark(data)));
      if (data.support) setSupport(true);
    } catch (err) {
      setMessages((list) => list.filter((m) => m._id !== tmp._id));
      setInput(text);
      toast.error(err.message);
    }
  };

  const sendVoice = async () => {
    const note = await voice.send();
    if (!note) return;
    stick.current = true;
    try {
      const data = await circlesApi.send(id, note);
      setMessages((list) => upsert(list || [], mark(data)));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const removeMessage = async (m) => {
    setActiveMsg(null);
    setMessages((list) => list.filter((x) => x._id !== m._id));
    try {
      await circlesApi.removeMessage(id, m._id);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const moderate = async (member, action) => {
    try {
      const res = await circlesApi.moderate(id, member.alias, action);
      toast.success(res.message);
      loadCircle();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const leave = async () => {
    setConfirm(null);
    try {
      await circlesApi.leave(id);
      navigate("/cercles", { replace: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const close = async () => {
    setConfirm(null);
    try {
      await circlesApi.close(id);
      setCircle((c) => ({ ...c, status: "archived" }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const share = async () => {
    setMenuOpen(false);
    const url = `${window.location.origin}/cercles/${id}`;
    try {
      if (navigator.share) await navigator.share({ title: circle.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("Lien copié"));
      }
    } catch {
      /* partage annulé */
    }
  };

  if (error && !circle) {
    return (
      <div className="flex h-screen-d flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="font-display text-xl font-bold">{error}</p>
        <Link to="/cercles" className="btn btn-primary btn-md">{t("Retour aux cercles")}</Link>
      </div>
    );
  }

  const e = circle ? getEmotion(circle.emotion) : null;
  const typingLabels = Object.values(typing).map((v) => v.label);
  const closed = circle && circle.status !== "active";

  return (
    <div className="flex h-screen-d flex-col bg-bg">
      <header className="glass z-20 border-b border-line pt-safe">
        <div className="mx-auto flex h-[60px] max-w-3xl items-center gap-2 px-2">
          <button className="icon-btn" onClick={() => navigate("/cercles")} aria-label={t("Retour")}><ArrowLeft size={22} /></button>
          {circle && (
            <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => me && setMembersOpen(true)}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xl ${e.tint}`}>{e.emoji}</span>
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-bold leading-tight">{circle.title}</span>
                <span className="block truncate text-[13px] text-muted">
                  {typingLabels.length ? (
                    <span className="text-accent">
                      {typingLabels.length === 1 ? t("{name} écrit…", { name: typingLabels[0] }) : t("{n} personnes écrivent…", { n: typingLabels.length })}
                    </span>
                  ) : (
                    <>
                      {tp(circle.membersCount, "{n} membre", "{n} membres")}
                      {online > 0 && <span className="text-success"> · {tp(online, "{n} en ligne", "{n} en ligne")}</span>}
                    </>
                  )}
                </span>
              </span>
            </button>
          )}
          {!circle && <div className="flex-1" />}
          {me && (
            <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label={t("Options")}>
              <span className="text-xl leading-none">⋯</span>
            </button>
          )}
        </div>
      </header>

      {!circle ? (
        <div className="flex flex-1 items-center justify-center text-muted"><Spinner /></div>
      ) : !me ? (
        <JoinScreen circle={circle} onJoin={join} joining={joining} />
      ) : (
        <>
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto"
            onScroll={(ev) => {
              const el = ev.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
              if (el.scrollTop < 60) loadOlder();
            }}
          >
            <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-0.5 px-3 py-4">
              {loadingOlder && <div className="flex justify-center py-2 text-muted"><Spinner size={16} /></div>}
              {messages && !cursor && (
                <div className="mx-auto mb-6 max-w-sm text-center">
                  <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br text-3xl ${e.tint}`}>{e.emoji}</span>
                  <p className="mt-2 font-display text-lg font-bold">{circle.title}</p>
                  {circle.description && <p className="mt-1 text-[14px] text-muted">{circle.description}</p>}
                  <p className="mt-2 text-[12px] text-subtle">
                    {circle.anonymous ? t("Cercle anonyme · tu apparais comme « Membre {n} »", { n: me.alias }) : t("Bienveillance d'abord : on écoute avant de conseiller.")}
                  </p>
                </div>
              )}
              {!messages && <div className="flex justify-center py-8 text-muted"><Spinner /></div>}
              {messages?.map((m, i) => {
                const prev = messages[i - 1];
                const next = messages[i + 1];
                const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
                const first = newDay || authorKey(prev.author) !== authorKey(m.author);
                const last = !next || authorKey(next.author) !== authorKey(m.author) || !sameDay(next.createdAt, m.createdAt);
                const mine = m.mine ?? isMine(m.author);
                const radius = ["rounded-3xl", !first && (mine ? "rounded-tr-md" : "rounded-tl-md"), !last && (mine ? "rounded-br-md" : "rounded-bl-md")].filter(Boolean).join(" ");
                const canDelete = mine || circle.canManage;
                return (
                  <React.Fragment key={m._id}>
                    {newDay && <p className="my-3 text-center text-[12px] font-medium text-subtle">{relativeDay(m.createdAt)}</p>}
                    <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${first ? "mt-2" : ""}`}>
                      {!mine && (
                        <div className="w-7 shrink-0">
                          {last && (m.author.user ? <Avatar user={m.author.user} size="xs" className="!h-7 !w-7" /> : <AliasBadge alias={m.author.alias} />)}
                        </div>
                      )}
                      <div className={`flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                        {!mine && first && (
                          <span className="mb-0.5 flex items-center gap-1 px-2 text-[12px] font-semibold text-muted">
                            {authorLabel(m.author)}
                            {m.author.host && <span className="rounded bg-accent/10 px-1 text-[10px] font-bold text-accent">{t("Hôte")}</span>}
                          </span>
                        )}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => !m.pending && setActiveMsg(activeMsg === m._id ? null : m._id)}
                          title={clock(m.createdAt)}
                          className={`whitespace-pre-wrap break-words text-[15px] leading-snug ${m.audio ? "p-1" : "px-4 py-2.5"} ${radius} ${mine ? "bg-accent text-white" : "bg-surface-2 text-ink"} ${m.pending ? "opacity-70" : ""}`}
                        >
                          {m.audio ? <AudioPlayer src={m.audio} duration={m.audioDuration} accent={mine ? "#1e40af" : undefined} className="!border-0 !bg-transparent min-w-[220px]" /> : m.text}
                        </div>
                        {activeMsg === m._id && (
                          <div className="mt-1 flex gap-1">
                            {canDelete && (
                              <button className="btn btn-sm btn-ghost gap-1 !px-2 text-danger" onClick={() => removeMessage(m)}><Trash2 size={13} /> {t("Supprimer")}</button>
                            )}
                            {!mine && (
                              <button className="btn btn-sm btn-ghost gap-1 !px-2" onClick={() => { setActiveMsg(null); setReport({ type: "circle_message", id: m._id }); }}><Flag size={13} /> {t("Signaler")}</button>
                            )}
                          </div>
                        )}
                        {last && activeMsg !== m._id && (
                          <span className="mt-1 px-1 text-[11px] text-subtle">{m.queued ? t("En attente de réseau") : m.pending ? t("Envoi…") : clock(m.createdAt)}</span>
                        )}
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {support && (
            <div className="mx-auto mb-1 flex w-full max-w-3xl items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] shadow-card">
              <LifeBuoy size={18} className="mt-0.5 shrink-0 text-danger" />
              <p className="flex-1">
                {t("Ce que tu traverses compte. Si tu es en danger, parle à quelqu'un maintenant.")}{" "}
                <Link to="/aide" className="font-semibold text-accent">{t("Trouver de l'aide")}</Link>
              </p>
              <button onClick={() => setSupport(false)} className="text-subtle" aria-label={t("Fermer")}><X size={16} /></button>
            </div>
          )}

          <div className="border-t border-line bg-bg pb-safe">
            {closed ? (
              <p className="flex items-center justify-center gap-2 px-4 py-4 text-[14px] text-muted"><Lock size={15} /> {t("Ce cercle est fermé. La discussion reste lisible.")}</p>
            ) : me.muted ? (
              <p className="flex items-center justify-center gap-2 px-4 py-4 text-[14px] text-muted"><MicOff size={15} /> {t("L'hôte t'a rendu muet pour le moment")}</p>
            ) : (
              <form className="mx-auto flex max-w-3xl items-end gap-2 px-3 py-2.5" onSubmit={(ev) => { ev.preventDefault(); send(); }}>
                {voice.recording || voice.uploading ? (
                  <RecordingBar voice={voice} onSend={sendVoice} />
                ) : (
                  <>
                    <textarea
                      ref={inputRef}
                      rows={1}
                      value={input}
                      onChange={(ev) => {
                        setInput(ev.target.value.slice(0, 1000));
                        sendTyping(true);
                        clearTimeout(typingTimer.current);
                        typingTimer.current = setTimeout(() => sendTyping(false), 2000);
                      }}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing) {
                          ev.preventDefault();
                          send();
                        }
                      }}
                      placeholder={circle.anonymous ? t("Écris en tant que Membre {n}…", { n: me.alias }) : t("Écris au cercle…")}
                      aria-label={t("Message")}
                      className="max-h-[140px] flex-1 resize-none rounded-3xl border border-line bg-surface-2/60 px-4 py-2.5 text-[15px] leading-snug placeholder:text-subtle focus:border-accent focus:outline-none"
                    />
                    {input.trim() ? (
                      <button type="submit" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90" aria-label={t("Envoyer")}>
                        <ArrowUp size={20} strokeWidth={2.6} />
                      </button>
                    ) : (
                      <MicButton onClick={voice.start} />
                    )}
                  </>
                )}
              </form>
            )}
          </div>
        </>
      )}

      {/* Menu du cercle */}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <div className="py-2">
          <SheetAction icon={Users} label={t("Membres")} onClick={() => { setMenuOpen(false); setMembersOpen(true); }} />
          <SheetAction icon={Link2} label={t("Inviter quelqu'un")} onClick={share} />
          <SheetAction icon={Flag} label={t("Signaler le cercle")} danger onClick={() => { setMenuOpen(false); setReport({ type: "circle", id }); }} />
          {circle?.canManage && !closed && <SheetAction icon={Lock} label={t("Fermer le cercle")} danger onClick={() => { setMenuOpen(false); setConfirm("close"); }} />}
          <SheetAction icon={LogOut} label={t("Quitter le cercle")} danger onClick={() => { setMenuOpen(false); setConfirm("leave"); }} />
        </div>
      </Sheet>

      {/* Membres et outils de l'hôte */}
      <Sheet open={membersOpen} onClose={() => setMembersOpen(false)} title={tp(circle?.membersCount || 0, "{n} membre", "{n} membres")}>
        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto pb-4">
          {circle?.members?.map((m) => (
            <li key={m.alias} className="flex items-center gap-3 px-5 py-3">
              {m.user && !circle.anonymous ? <Avatar user={m.user} size="sm" /> : <AliasBadge alias={m.alias} size="h-8 w-8 text-[13px]" />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {circle.anonymous ? t("Membre {n}", { n: m.alias }) : m.user?.username}
                  {m.isMe && <span className="ml-1 text-[12px] font-normal text-muted">({t("toi")})</span>}
                </p>
                <p className="flex items-center gap-2 text-[12px] text-muted">
                  {m.role === "host" && <span className="flex items-center gap-1 font-semibold text-accent"><Shield size={12} /> {t("Hôte")}</span>}
                  {m.muted && <span className="flex items-center gap-1"><MicOff size={12} /> {t("Muet")}</span>}
                  {circle.anonymous && circle.canManage && m.user && <span>{m.user.username}</span>}
                </p>
              </div>
              {circle.canManage && !m.isMe && m.role !== "host" && (
                <div className="flex gap-1">
                  <button className="icon-btn h-9 w-9" onClick={() => moderate(m, m.muted ? "unmute" : "mute")} aria-label={m.muted ? t("Rendre la parole") : t("Rendre muet 1 h")} title={m.muted ? t("Rendre la parole") : t("Rendre muet 1 h")}>
                    {m.muted ? <Volume2 size={17} /> : <MicOff size={17} />}
                  </button>
                  <button className="icon-btn h-9 w-9 text-danger" onClick={() => setConfirm({ remove: m })} aria-label={t("Retirer du cercle")} title={t("Retirer du cercle")}>
                    <UserX size={17} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Sheet>

      <Confirm
        open={confirm === "leave"}
        onClose={() => setConfirm(null)}
        onConfirm={leave}
        title={t("Quitter le cercle ?")}
        description={me?.role === "host" ? t("Le membre le plus ancien deviendra l'hôte.") : t("Tu pourras le rejoindre à nouveau tant qu'il est ouvert.")}
        confirmLabel={t("Quitter")}
        danger
      />
      <Confirm
        open={confirm === "close"}
        onClose={() => setConfirm(null)}
        onConfirm={close}
        title={t("Fermer le cercle ?")}
        description={t("Plus personne ne pourra y écrire. La discussion restera lisible par ses membres.")}
        confirmLabel={t("Fermer")}
        danger
      />
      <Confirm
        open={Boolean(confirm?.remove)}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          moderate(confirm.remove, "remove");
          setConfirm(null);
        }}
        title={t("Retirer ce membre ?")}
        description={t("Cette personne quittera le cercle et ne pourra plus le rejoindre.")}
        confirmLabel={t("Retirer")}
        danger
      />
      <ReportSheet open={Boolean(report)} onClose={() => setReport(null)} target={report} onDone={() => report?.type === "circle_message" && setMessages((list) => list.filter((m) => m._id !== report.id))} />
    </div>
  );
}
