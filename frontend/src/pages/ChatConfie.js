import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUp, Clock3, Drama, Ellipsis, Flag, LifeBuoy, LogOut, RotateCcw, Send, UserRoundCheck } from "lucide-react";
import { t } from "../i18n";
import { toast } from "react-toastify";
import Avatar from "../components/ui/Avatar";
import Confirm from "../components/ui/Confirm";
import Sheet, { SheetAction } from "../components/ui/Sheet";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { confideApi } from "../lib/api";
import { confideRoom } from "../lib/confideRoom";
import { getEmotion } from "../lib/constants";
import { clockTime, relativeDay } from "../lib/format";
import { playSound } from "../lib/sound";

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

function TypingBubble() {
  return (
    <div className="flex items-end gap-2">
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-3 text-sm">🎭</div>
      <div className="flex gap-1 rounded-3xl rounded-bl-md bg-surface-2 px-4 py-3.5">
        {[0, 0.15, 0.3].map((d) => (
          <span key={d} className="h-2 w-2 animate-typing-dot rounded-full bg-muted" style={{ animationDelay: `${d}s` }} />
        ))}
      </div>
    </div>
  );
}

export default function ChatConfie() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const [room] = useState(() => confideRoom.get());
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ended, setEnded] = useState(false);
  const [peer, setPeer] = useState(null); // identité révélée par l'autre
  const [revealed, setRevealed] = useState(false); // ma propre identité
  const [peerTyping, setPeerTyping] = useState(false);
  const [input, setInput] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // "leave" | "reveal" | "report"
  const [conversationId, setConversationId] = useState(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeout = useRef(null);
  const isTypingSent = useRef(false);
  const emotion = getEmotion(room?.emotion);
  const roomId = room?.roomId;

  const loadHistory = useCallback(async () => {
    if (!roomId) return;
    try {
      const data = await confideApi.room(roomId);
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((prev) => {
        const pending = prev.filter((m) => m.status === "sending" || m.status === "failed");
        return [...data.messages, ...pending];
      });
    } catch (err) {
      if (err.status === 404) setEnded(true);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Reconnexion : le serveur nous replace dans la conversation, on resynchronise l'historique.
  useSocketEvent("connect", loadHistory);

  useSocketEvent("newMessage", (msg) => {
    if (msg.roomId !== roomId) return;
    setPeerTyping(false);
    setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
    if (document.visibilityState !== "visible" || msg.senderId !== user?._id) playSound("message", 0.35);
  });

  useSocketEvent("peerTyping", ({ roomId: r, isTyping }) => r === roomId && setPeerTyping(isTyping));

  useSocketEvent("identityRevealed", ({ roomId: r, user: who }) => {
    if (r !== roomId) return;
    setPeer(who);
    toast(t("{name} a révélé son identité", { name: who.username }));
  });

  // Les deux identités sont révélées : la conversation continue aussi en messages privés.
  useSocketEvent("confideLinked", ({ roomId: r, conversationId: id }) => {
    if (r !== roomId) return;
    setConversationId(id);
    toast(t("Vous vous êtes révélés : retrouvez-vous dans vos messages privés 💬"), { autoClose: 5000 });
  });

  useSocketEvent("peerLeft", ({ roomId: r }) => {
    if (r !== roomId) return;
    setEnded(true);
    setPeerTyping(false);
  });

  // Défilement automatique vers le dernier message.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, peerTyping]);

  // Champ de saisie auto-extensible.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const sendTyping = (isTyping) => {
    if (!socket || isTypingSent.current === isTyping) return;
    isTypingSent.current = isTyping;
    socket.emit("typing", { roomId, isTyping });
  };

  const onInput = (e) => {
    setInput(e.target.value.slice(0, 1000));
    sendTyping(true);
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => sendTyping(false), 2000);
  };

  const deliver = (msg) => {
    socket.timeout(10000).emit("sendMessage", { roomId, text: msg.text, clientId: msg._id }, (err, res) => {
      setMessages((prev) =>
        prev.map((m) => (m._id !== msg._id ? m : !err && res?.ok ? { ...res.message } : { ...m, status: "failed" }))
      );
      if (!err && res && !res.ok && res.error === "Conversation terminée") setEnded(true);
    });
  };

  const send = () => {
    const text = input.trim();
    if (!text || !socket || ended) return;
    const msg = { _id: `tmp-${Date.now()}`, roomId, text, senderId: user._id, createdAt: new Date().toISOString(), status: "sending" };
    setMessages((prev) => [...prev, msg]);
    setInput("");
    clearTimeout(typingTimeout.current);
    sendTyping(false);
    deliver(msg);
    inputRef.current?.focus();
  };

  const retry = (msg) => {
    setMessages((prev) => prev.map((m) => (m._id === msg._id ? { ...m, status: "sending" } : m)));
    deliver(msg);
  };

  const reveal = () => {
    socket?.emit("revealIdentity", { roomId });
    setRevealed(true);
    setConfirm(null);
    toast(t("Ton identité est maintenant visible"));
  };

  const leave = () => {
    socket?.emit("leaveChat", { roomId });
    confideRoom.clear();
    navigate("/meconfier", { replace: true });
  };

  // Signaler : le pair est signalé et bloqué, la conversation se termine.
  const report = (reason) => {
    setConfirm(null);
    socket?.timeout(8000).emit("reportPeer", { roomId, reason }, (err, res) => {
      if (err || !res?.ok) return toast.error(t("Le signalement n'a pas pu être envoyé, réessaie"));
      toast(t("Merci. Cette personne a été signalée et bloquée."));
      confideRoom.clear();
      navigate("/meconfier", { replace: true });
    });
  };

  const newChat = () => {
    confideRoom.clear();
    navigate("/meconfier", { replace: true });
  };

  if (!room) return <Navigate to="/meconfier" replace />;

  return (
    <div className="flex h-screen-d flex-col bg-bg">
      {/* En-tête */}
      <header className="glass z-20 border-b border-line pt-safe">
        <div className="mx-auto flex h-[60px] max-w-3xl items-center gap-2 px-2">
          <button className="icon-btn" onClick={() => navigate("/meconfier")} aria-label={t("Retour")}><ArrowLeft size={22} /></button>
          {peer ? (
            <Avatar user={peer} size="md" />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full text-xl" style={{ backgroundColor: `${emotion.color}26` }}>🎭</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-bold leading-tight">{peer ? peer.username : t("Anonyme")}</p>
            <p className="truncate text-[13px] text-muted">
              {ended ? t("Conversation terminée") : peerTyping ? <span className="text-accent">{t("en train d'écrire…")}</span> : !connected ? t("Reconnexion…") : `${emotion.emoji} ${emotion.label}`}
            </p>
          </div>
          {!ended && (
            <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label={t("Options")}><Ellipsis size={22} /></button>
          )}
        </div>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto" role="log" aria-live="polite">
        <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-0.5 px-3 py-4">
          <div className="mx-auto mb-6 flex max-w-sm flex-col items-center text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full text-4xl" style={{ backgroundColor: `${emotion.color}1f` }}>🎭</span>
            <p className="mt-3 font-display text-lg font-bold">{t("Vous êtes connectés")}</p>
            <p className="mt-1 text-[14px] text-muted">
              {t("Vous ressentez tous les deux : {emotion}. Soyez bienveillants l'un envers l'autre.", { emotion: `${emotion.emoji} ${emotion.label.toLowerCase()}` })}
            </p>
            <p className="mt-3 flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[12px] text-muted">
              <Clock3 size={13} /> {t("Messages effacés après 24 h")}
            </p>
          </div>

          {loading && <div className="flex justify-center py-6 text-muted"><Spinner /></div>}

          {messages.map((m, i) => {
            const mine = m.senderId === user?._id;
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const firstOfGroup = newDay || !prev || prev.senderId !== m.senderId;
            const lastOfGroup = !next || next.senderId !== m.senderId || !sameDay(next.createdAt, m.createdAt);
            // Coins resserrés entre bulles consécutives (comme Messenger).
            const radius = [
              "rounded-3xl",
              !firstOfGroup && (mine ? "rounded-tr-md" : "rounded-tl-md"),
              !lastOfGroup && (mine ? "rounded-br-md" : "rounded-bl-md"),
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <React.Fragment key={m._id}>
                {newDay && <p className="my-3 text-center text-[12px] font-medium text-subtle">{relativeDay(m.createdAt)}</p>}
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.18 }}
                  className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${firstOfGroup ? "mt-2" : ""}`}
                >
                  {!mine && (
                    <div className="w-7 shrink-0">
                      {lastOfGroup && (peer ? <Avatar user={peer} size="xs" className="!h-7 !w-7" /> : <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-3 text-sm">🎭</div>)}
                    </div>
                  )}
                  <div className={`group flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                    <div
                      className={`whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-snug ${radius} ${
                        mine ? "bg-accent text-white" : "bg-surface-2 text-ink"
                      } ${m.status === "sending" ? "opacity-70" : ""} ${m.status === "failed" ? "bg-danger/80" : ""}`}
                      title={clockTime(m.createdAt)}
                    >
                      {m.text}
                    </div>
                    {m.status === "failed" ? (
                      <button onClick={() => retry(m)} className="mt-1 flex items-center gap-1 text-[12px] font-medium text-danger">
                        <RotateCcw size={12} /> {t("Échec de l'envoi · Réessayer")}
                      </button>
                    ) : (
                      lastOfGroup && <span className="mt-1 px-1 text-[11px] text-subtle">{m.status === "sending" ? t("Envoi…") : clockTime(m.createdAt)}</span>
                    )}
                  </div>
                </motion.div>
              </React.Fragment>
            );
          })}

          <AnimatePresence>
            {peerTyping && !ended && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2">
                <TypingBubble />
              </motion.div>
            )}
          </AnimatePresence>

          {revealed && <p className="my-3 text-center text-[12px] text-subtle">{t("Tu as révélé ton identité")}</p>}
          {conversationId && (
            <button
              onClick={() => navigate(`/messages/${conversationId}`)}
              className="mx-auto my-3 flex items-center gap-2 rounded-full bg-accent/10 px-4 py-2 text-[13px] font-semibold text-accent"
            >
              <Send size={14} /> {t("Continuer en messages privés")}
            </button>
          )}

          {ended && (
            <div className="mx-auto my-6 flex max-w-sm flex-col items-center rounded-2xl border border-line p-5 text-center">
              <p className="font-semibold">{t("L'autre personne a quitté la conversation")}</p>
              <p className="mt-1 text-[14px] text-muted">{t("Merci d'avoir partagé ce moment. Prends soin de toi 💛")}</p>
              <button className="btn btn-primary btn-md mt-4" onClick={newChat}>{t("Nouvelle conversation")}</button>
            </div>
          )}
        </div>
      </div>

      {/* Saisie */}
      {!ended && (
        <div className="border-t border-line bg-bg pb-safe">
          <form
            className="mx-auto flex max-w-3xl items-end gap-2 px-3 py-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={onInput}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={t("Écris un message…")}
              aria-label={t("Message")}
              className="max-h-[140px] flex-1 resize-none rounded-3xl border border-line bg-surface-2/60 px-4 py-2.5 text-[15px] leading-snug placeholder:text-subtle focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || !connected}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90 disabled:bg-surface-3 disabled:text-subtle"
              aria-label={t("Envoyer")}
            >
              <ArrowUp size={20} strokeWidth={2.6} />
            </button>
          </form>
        </div>
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <div className="py-2">
          {!revealed && (
            <SheetAction icon={UserRoundCheck} label={t("Révéler mon identité")} description={t("Ton pseudo et ta photo seront visibles. Si vous vous révélez tous les deux, vous pourrez continuer en messages privés.")} onClick={() => { setMenuOpen(false); setConfirm("reveal"); }} />
          )}
          {revealed && <SheetAction icon={Drama} label={t("Identité révélée")} description={t("L'autre personne voit ton profil")} onClick={() => setMenuOpen(false)} />}
          <SheetAction icon={LifeBuoy} label={t("Besoin d'aide maintenant ?")} onClick={() => { setMenuOpen(false); navigate("/aide"); }} />
          <SheetAction icon={Flag} label={t("Signaler et bloquer")} description={t("Termine la conversation immédiatement")} danger onClick={() => { setMenuOpen(false); setConfirm("report"); }} />
          <SheetAction icon={LogOut} label={t("Quitter la conversation")} danger onClick={() => { setMenuOpen(false); setConfirm("leave"); }} />
        </div>
      </Sheet>

      <Confirm
        open={confirm === "reveal"}
        onClose={() => setConfirm(null)}
        onConfirm={reveal}
        title={t("Révéler ton identité ?")}
        description={t("L'autre personne verra ton pseudo « {name} » et ta photo de profil. Ce choix est définitif pour cette conversation.", { name: user?.username })}
        confirmLabel={t("Révéler")}
      />
      <Confirm
        open={confirm === "leave"}
        onClose={() => setConfirm(null)}
        onConfirm={leave}
        title={t("Quitter la conversation ?")}
        description={t("La conversation sera terminée pour vous deux. Les messages seront effacés sous 24 h.")}
        confirmLabel={t("Quitter")}
        danger
      />
      <Sheet open={confirm === "report"} onClose={() => setConfirm(null)} title={t("Signaler et bloquer")}>
        <div className="pb-3">
          <p className="px-5 pb-2 text-[14px] text-muted">{t("La conversation se terminera et vous ne serez plus jamais mis en relation.")}</p>
          {[
            { key: "harassment", label: t("Harcèlement ou insultes") },
            { key: "sexual", label: t("Propos sexuels") },
            { key: "minor_safety", label: t("Mise en danger d'un mineur") },
            { key: "self_harm", label: t("Cette personne est en danger") },
            { key: "other", label: t("Autre chose") },
          ].map((r) => (
            <SheetAction key={r.key} icon={Flag} label={r.label} danger onClick={() => report(r.key)} />
          ))}
        </div>
      </Sheet>
    </div>
  );
}
