import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, HeartHandshake, Lock, MessagesSquare, ShieldCheck, Timer, UsersRound } from "lucide-react";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { confideRoom } from "../lib/confideRoom";
import { EMOTIONS, getEmotion } from "../lib/constants";
import { formatDuration } from "../lib/format";
import { playSound, vibrate } from "../lib/sound";
import { t } from "../i18n";

const PREFERENCES = [
  { key: "any", label: t("Peu importe") },
  { key: "femme", label: t("Une femme") },
  { key: "homme", label: t("Un homme") },
];

function Searching({ emotion, onCancel }) {
  const [seconds, setSeconds] = useState(0);
  const e = getEmotion(emotion);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center px-6 py-16 text-center">
      <div className="relative flex h-48 w-48 items-center justify-center">
        {[0, 0.8, 1.6].map((d) => (
          <span key={d} className="absolute h-24 w-24 animate-ripple rounded-full" style={{ backgroundColor: e.color, animationDelay: `${d}s` }} />
        ))}
        <span className="relative flex h-24 w-24 items-center justify-center rounded-full text-5xl shadow-pop" style={{ backgroundColor: `${e.color}26` }}>
          {e.emoji}
        </span>
      </div>
      <h2 className="mt-6 font-display text-2xl font-bold">{t("On cherche quelqu'un pour toi…")}</h2>
      <p className="mt-2 max-w-sm text-[15px] text-muted">
        {t("Reste sur cette page, tu seras connecté·e dès qu'une personne compatible sera disponible.")}
      </p>
      <p className="mt-4 font-mono text-sm tabular-nums text-subtle">{formatDuration(seconds)}</p>
      <button className="btn btn-outline btn-md mt-8" onClick={onCancel}>{t("Annuler")}</button>
    </motion.div>
  );
}

export default function MeConfier() {
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const [emotion, setEmotion] = useState("");
  const [preference, setPreference] = useState("any");
  const [searching, setSearching] = useState(false);
  const existing = confideRoom.get();
  const searchingRef = useRef(false);
  searchingRef.current = searching;

  useSocketEvent("pairConfirmed", ({ roomId, emotion: roomEmotion }) => {
    confideRoom.set({ roomId, emotion: roomEmotion || emotion });
    playSound("message", 0.5);
    vibrate([20, 40, 20]);
    navigate("/chatconfie", { replace: true });
  });

  // On quitte la file d'attente en quittant la page.
  useEffect(() => () => {
    if (searchingRef.current) socket?.emit("cancelPair");
  }, [socket]);

  // Après une reconnexion, on se replace dans la file.
  useSocketEvent("connect", () => {
    if (searchingRef.current) socket.emit("requestPair", { emotion, preferredGender: preference });
  });

  const start = () => {
    if (!emotion || !socket) return;
    setSearching(true);
    socket.emit("requestPair", { emotion, preferredGender: preference });
  };

  const cancel = () => {
    socket?.emit("cancelPair");
    setSearching(false);
  };

  return (
    <AppShell>
      <PageHeader title={t("Me confier")} subtitle={t("Anonyme · Éphémère · Bienveillant")} back={false} />

      <AnimatePresence mode="wait">
        {searching ? (
          <Searching key="search" emotion={emotion} onCancel={cancel} />
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 pb-10 pt-6">
            {existing && (
              <button
                onClick={() => navigate("/chatconfie")}
                className="mb-6 flex w-full items-center gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-4 text-left transition hover:bg-accent/10"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white"><MessagesSquare size={20} /></span>
                <span className="flex-1">
                  <span className="block font-semibold">{t("Conversation en cours")}</span>
                  <span className="block text-sm text-muted">{t("Reprendre là où tu t'étais arrêté·e")}</span>
                </span>
              </button>
            )}

            <div className="flex flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-spark text-white shadow-lg shadow-pink-500/25">
                <HeartHandshake size={32} />
              </span>
              <h2 className="mt-4 font-display text-[26px] font-extrabold leading-tight">{t("Comment te sens-tu ?")}</h2>
              <p className="mt-2 max-w-sm text-[15px] text-muted">
                {t("On te met en relation avec quelqu'un qui ressent la même chose, pour en parler librement.")}
              </p>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {EMOTIONS.map((e) => {
                const active = emotion === e.key;
                return (
                  <button
                    key={e.key}
                    onClick={() => setEmotion(e.key)}
                    aria-pressed={active}
                    className={`flex flex-col items-center gap-1 rounded-2xl border p-3 transition active:scale-95 ${active ? "shadow-card" : "border-line hover:bg-surface-2"}`}
                    style={active ? { borderColor: e.color, backgroundColor: `${e.color}14` } : undefined}
                  >
                    <span className="text-[28px]">{e.emoji}</span>
                    <span className="text-[12px] font-semibold" style={active ? { color: e.color } : undefined}>{e.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8">
              <span className="label">{t("Je préfère parler avec")}</span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
                {PREFERENCES.map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setPreference(p.key)}
                    className={`h-10 rounded-lg text-[14px] font-semibold transition ${preference === p.key ? "bg-surface text-ink shadow-sm" : "text-muted"}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn btn-spark btn-lg mt-8 h-14 w-full text-[17px]" disabled={!emotion || !connected} onClick={start}>
              {connected ? t("Trouver quelqu'un") : t("Connexion…")}
            </button>

            <ul className="mt-8 space-y-3 text-[14px] text-muted">
              <li className="flex gap-3"><Lock size={18} className="shrink-0 text-ink" /> {t("Ton identité reste cachée, sauf si tu choisis de la révéler.")}</li>
              <li className="flex gap-3"><Timer size={18} className="shrink-0 text-ink" /> {t("Les messages sont effacés automatiquement après 24 h.")}</li>
              <li className="flex gap-3"><ShieldCheck size={18} className="shrink-0 text-ink" /> {t("Tu peux quitter la conversation à tout moment, et signaler un comportement déplacé.")}</li>
            </ul>

            <button
              onClick={() => navigate("/cercles")}
              className="mt-8 flex w-full items-center gap-3 rounded-2xl border border-line p-4 text-left transition hover:bg-surface-2"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2"><UsersRound size={20} /></span>
              <span className="flex-1">
                <span className="block font-semibold">{t("Plutôt parler à plusieurs ?")}</span>
                <span className="block text-sm text-muted">{t("Rejoins un cercle de personnes qui vivent la même chose.")}</span>
              </span>
              <ChevronRight size={18} className="text-subtle" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
