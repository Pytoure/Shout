// Source unique de vérité pour les émotions, catégories et réactions.
import { t } from "../i18n";

export const EMOTIONS = [
  { key: "amour", label: t("Amour"), emoji: "❤️", color: "#ff3d77", tint: "from-pink-500/15 to-rose-500/5", score: 2 },
  { key: "joie", label: t("Joie"), emoji: "😄", color: "#f5b301", tint: "from-amber-400/20 to-yellow-300/5", score: 2 },
  { key: "humour", label: t("Humour"), emoji: "🤣", color: "#22c55e", tint: "from-lime-400/20 to-emerald-300/5", score: 2 },
  { key: "surprise", label: t("Surprise"), emoji: "😲", color: "#14b8a6", tint: "from-teal-400/20 to-cyan-300/5", score: 1 },
  { key: "nostalgie", label: t("Nostalgie"), emoji: "🥀", color: "#c084fc", tint: "from-fuchsia-400/15 to-purple-300/5", score: -1 },
  { key: "stress", label: t("Stress"), emoji: "😰", color: "#f97316", tint: "from-orange-400/20 to-amber-300/5", score: -1 },
  { key: "jalousie", label: t("Jalousie"), emoji: "😒", color: "#84cc16", tint: "from-lime-500/15 to-green-300/5", score: -1 },
  { key: "tristesse", label: t("Tristesse"), emoji: "😢", color: "#3b82f6", tint: "from-blue-500/15 to-sky-300/5", score: -2 },
  { key: "coeur_brise", label: t("Cœur brisé"), emoji: "💔", color: "#ef4444", tint: "from-red-500/15 to-rose-300/5", score: -2 },
  { key: "solitude", label: t("Solitude"), emoji: "🌌", color: "#64748b", tint: "from-slate-500/15 to-slate-300/5", score: -2 },
  { key: "colere", label: t("Colère"), emoji: "😡", color: "#dc2626", tint: "from-red-600/15 to-orange-400/5", score: -2 },
  { key: "peur", label: t("Peur"), emoji: "😱", color: "#6366f1", tint: "from-indigo-500/15 to-violet-300/5", score: -2 },
  { key: "degout", label: t("Dégoût"), emoji: "🤢", color: "#16a34a", tint: "from-green-600/15 to-emerald-300/5", score: -2 },
  { key: "depression", label: t("Au plus bas"), emoji: "🖤", color: "#475569", tint: "from-slate-700/20 to-slate-500/5", score: -3 },
  { key: "autre", label: t("Autre"), emoji: "✨", color: "#8b98a5", tint: "from-slate-400/10 to-slate-200/5", score: 0 },
  // Vibes nuancées : quand on ne se sent ni bien ni mal, ou un peu des deux.
  { key: "calme", label: t("Apaisé·e"), emoji: "😌", color: "#0ea5e9", tint: "from-sky-400/15 to-cyan-200/5", score: 1 },
  { key: "neutre", label: t("Ni bien ni mal"), emoji: "😐", color: "#94a3b8", tint: "from-slate-400/15 to-slate-200/5", score: 0 },
  { key: "mitige", label: t("Partagé·e"), emoji: "🌗", color: "#a78bfa", tint: "from-violet-400/15 to-indigo-200/5", score: 0 },
  { key: "flou", label: t("Dans le flou"), emoji: "🌫️", color: "#9ca3af", tint: "from-gray-400/15 to-gray-200/5", score: 0 },
  { key: "fatigue", label: t("Fatigué·e"), emoji: "😮‍💨", color: "#a8a29e", tint: "from-stone-400/15 to-stone-200/5", score: -1 },
];

/**
 * Vibes regroupées pour les sélecteurs : ce qui va, ce qui est entre les deux, ce qui pèse.
 * « Autre » ferme le groupe du milieu.
 */
export const EMOTION_GROUPS = [
  { key: "up", label: t("Ça va"), keys: ["joie", "amour", "humour", "calme", "surprise"] },
  { key: "middle", label: t("Entre les deux"), keys: ["neutre", "mitige", "flou", "fatigue", "nostalgie", "autre"] },
  { key: "down", label: t("Pas facile"), keys: ["stress", "tristesse", "solitude", "coeur_brise", "colere", "peur", "jalousie", "degout", "depression"] },
];

export const EMOTION_MAP = Object.fromEntries(EMOTIONS.map((e) => [e.key, e]));
export const getEmotion = (key) => EMOTION_MAP[key] || EMOTION_MAP.autre;

export const CATEGORIES = [
  { key: "confession", label: t("Confession"), emoji: "🙏" },
  { key: "quotidien", label: t("Quotidien"), emoji: "🌍" },
  { key: "amitié", label: t("Amitié"), emoji: "🤝" },
  { key: "campus life", label: t("Campus"), emoji: "🏫" },
  { key: "humour", label: t("Humour"), emoji: "🤣" },
];
export const getCategory = (key) => CATEGORIES.find((c) => c.key === key);

export const REACTIONS = [
  { key: "like", label: t("J'aime"), emoji: "❤️", color: "text-rose-500" },
  { key: "empathie", label: t("Empathie"), emoji: "🤗", color: "text-amber-500" },
  { key: "compassion", label: t("Compassion"), emoji: "🥺", color: "text-sky-500" },
  { key: "soutien", label: t("Soutien"), emoji: "💪", color: "text-violet-500" },
];
export const REACTION_MAP = Object.fromEntries(REACTIONS.map((r) => [r.key, r]));

export const GENDERS = [
  { key: "homme", label: t("Homme") },
  { key: "femme", label: t("Femme") },
  { key: "autre", label: t("Autre") },
];

export const SHOUT_MAX_CHARS = 2000;
