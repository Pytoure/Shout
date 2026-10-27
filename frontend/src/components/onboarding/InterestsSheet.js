// Démarrage : quelques choix en deux touches pour que le fil soit pertinent dès la première minute.
import React, { useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { usersApi } from "../../lib/api";
import { EMOTIONS } from "../../lib/constants";
import { t } from "../../i18n";
import Sheet from "../ui/Sheet";

export const TOPICS = [
  ["humour", "😂", "Humour"], ["musique", "🎧", "Musique"], ["danse", "💃", "Danse"], ["sport", "🏀", "Sport"], ["foot", "⚽", "Foot"],
  ["mode", "👟", "Mode"], ["beaute", "💄", "Beauté"], ["gaming", "🎮", "Gaming"], ["etudes", "📚", "Études"], ["amour", "💘", "Amour"],
  ["amitie", "🤝", "Amitié"], ["voyage", "✈️", "Voyage"], ["food", "🍔", "Food"], ["art", "🎨", "Art"], ["motivation", "🔥", "Motivation"],
  ["cinema", "🎬", "Ciné & séries"], ["tech", "💻", "Tech"], ["nature", "🌅", "Nature"],
];
const DISMISS_KEY = "interests:dismissed";

export const shouldAskInterests = (user) => {
  if (!user || user.interests?.set) return false;
  try {
    return !localStorage.getItem(DISMISS_KEY);
  } catch {
    return false;
  }
};

const Chip = ({ active, onClick, children, color }) => (
  <button
    onClick={onClick}
    aria-pressed={active}
    className={`chip !py-1.5 text-[14px] transition active:scale-95 ${active && !color ? "chip-active" : ""}`}
    style={active && color ? { backgroundColor: color, borderColor: color, color: "#fff" } : undefined}
  >
    {children}
  </button>
);

export default function InterestsSheet({ open, onClose }) {
  const { updateUser } = useAuth();
  const [topics, setTopics] = useState([]);
  const [emotions, setEmotions] = useState([]);
  const [saving, setSaving] = useState(false);
  const toggle = (set, max) => (key) => set((list) => (list.includes(key) ? list.filter((k) => k !== key) : list.length < max ? [...list, key] : list));

  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* stockage indisponible */
    }
    onClose();
  };
  const save = async () => {
    setSaving(true);
    try {
      const res = await usersApi.setInterests({ topics, emotions });
      updateUser({ interests: { ...res.interests, set: true } });
      toast(t("Ton fil est prêt ✨"));
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={close}>
      <div className="max-h-[85vh] overflow-y-auto px-5 pb-5 pt-2">
        <h2 className="font-display text-[22px] font-bold">{t("Qu'est-ce qui te parle ?")}</h2>
        <p className="mt-1 text-[14px] text-muted">{t("Choisis quelques thèmes : ton fil s'adapte tout de suite, puis apprend de ce que tu regardes.")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {TOPICS.map(([key, emoji, label]) => (
            <Chip key={key} active={topics.includes(key)} onClick={() => toggle(setTopics, 10)(key)}>{emoji} {t(label)}</Chip>
          ))}
        </div>
        <h3 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-muted">{t("Les émotions que tu veux lire")}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {EMOTIONS.map((e) => (
            <Chip key={e.key} color={e.color} active={emotions.includes(e.key)} onClick={() => toggle(setEmotions, 6)(e.key)}>{e.emoji} {e.label}</Chip>
          ))}
        </div>
        <button className="btn btn-accent btn-lg mt-6 w-full" disabled={saving || (!topics.length && !emotions.length)} onClick={save}>
          {t("C'est parti")}
        </button>
        <button className="mt-2 w-full py-2 text-[14px] font-semibold text-muted" onClick={close}>{t("Plus tard")}</button>
      </div>
    </Sheet>
  );
}
