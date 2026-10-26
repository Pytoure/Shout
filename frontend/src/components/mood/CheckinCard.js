import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { t, tp } from "../../i18n";
import { moodApi, shoutsApi } from "../../lib/api";
import { sendOrQueue } from "../../lib/outbox";
import { EMOTIONS, getEmotion } from "../../lib/constants";

const QUICK = ["joie", "amour", "humour", "stress", "tristesse", "solitude", "colere", "nostalgie"];
const dismissKey = () => `checkin:dismissed:${new Date().toDateString()}`;

/** Check-in d'humeur en un geste, en haut du fil (privé, une fois par jour). */
export default function CheckinCard() {
  const [state, setState] = useState("loading"); // loading | ask | done | hidden
  const [emotion, setEmotion] = useState(null);
  const [resonance, setResonance] = useState(0);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(dismissKey())) return setState("hidden");
    moodApi
      .list(1)
      .then((res) => setState(res.today ? "hidden" : "ask"))
      .catch(() => setState("hidden"));
  }, []);

  const pick = async (key) => {
    setEmotion(key);
    setState("done");
    try {
      const { queued } = await sendOrQueue({ method: "post", url: "/mood", data: { emotion: key } });
      if (queued) return;
      const r = await shoutsApi.resonance(key);
      setResonance(r.count || 0);
    } catch {
      /* le check-in reste affiché, sans compteur */
    }
  };

  const dismiss = () => {
    localStorage.setItem(dismissKey(), "1");
    setState("hidden");
  };

  if (state === "loading" || state === "hidden") return null;
  const e = emotion && getEmotion(emotion);
  const heavy = e && e.score <= -2;
  const list = showAll ? EMOTIONS.map((x) => x.key) : QUICK;

  return (
    <AnimatePresence mode="wait">
      <motion.section
        key={state}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative border-b border-line bg-gradient-to-br from-pink-500/[0.06] via-orange-400/[0.05] to-amber-300/[0.06] px-4 py-4"
      >
        <button className="icon-btn absolute right-2 top-2 h-8 w-8 text-subtle" onClick={dismiss} aria-label={t("Fermer")}>
          <X size={16} />
        </button>

        {state === "ask" ? (
          <>
            <p className="font-display text-[17px] font-bold">{t("Comment tu te sens aujourd'hui ?")}</p>
            <p className="text-[13px] text-muted">{t("Juste pour toi : ton check-in reste privé et nourrit ton GEM.")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {list.map((key) => {
                const x = getEmotion(key);
                return (
                  <button key={key} onClick={() => pick(key)} className="chip bg-surface !py-1.5" aria-label={x.label}>
                    <span aria-hidden="true">{x.emoji}</span> {x.label}
                  </button>
                );
              })}
              {!showAll && (
                <button onClick={() => setShowAll(true)} className="chip !py-1.5 text-muted">{t("Plus…")}</button>
              )}
            </div>
          </>
        ) : (
          <div className="pr-8">
            <p className="font-display text-[17px] font-bold">
              {e.emoji} {t("Merci d'avoir pris ce moment pour toi.")}
            </p>
            <p className="mt-1 text-[14px] text-muted">
              {resonance > 0
                ? tp(resonance, "Tu n'es pas seul·e : {n} personne a ressenti la même chose ces dernières 24 h.", "Tu n'es pas seul·e : {n} personnes ont ressenti la même chose ces dernières 24 h.")
                : t("Ton humeur est enregistrée dans ton GEM.")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to="/createshout" state={{ emotion }} className="btn btn-primary btn-sm">{t("En parler dans un shout")}</Link>
              {heavy ? (
                <Link to="/meconfier" className="btn btn-outline btn-sm">{t("Parler à quelqu'un")}</Link>
              ) : (
                <Link to="/gem" className="btn btn-outline btn-sm">{t("Voir mon GEM")}</Link>
              )}
            </div>
          </div>
        )}
      </motion.section>
    </AnimatePresence>
  );
}
