// Source unique de vérité pour les émotions, catégories et réactions.

export const EMOTIONS = [
  { key: "amour", label: "Amour", emoji: "❤️", color: "#ff3d77", tint: "from-pink-500/15 to-rose-500/5", score: 2 },
  { key: "joie", label: "Joie", emoji: "😄", color: "#f5b301", tint: "from-amber-400/20 to-yellow-300/5", score: 2 },
  { key: "humour", label: "Humour", emoji: "🤣", color: "#22c55e", tint: "from-lime-400/20 to-emerald-300/5", score: 2 },
  { key: "surprise", label: "Surprise", emoji: "😲", color: "#14b8a6", tint: "from-teal-400/20 to-cyan-300/5", score: 1 },
  { key: "nostalgie", label: "Nostalgie", emoji: "🥀", color: "#c084fc", tint: "from-fuchsia-400/15 to-purple-300/5", score: -1 },
  { key: "stress", label: "Stress", emoji: "😰", color: "#f97316", tint: "from-orange-400/20 to-amber-300/5", score: -1 },
  { key: "jalousie", label: "Jalousie", emoji: "😒", color: "#84cc16", tint: "from-lime-500/15 to-green-300/5", score: -1 },
  { key: "tristesse", label: "Tristesse", emoji: "😢", color: "#3b82f6", tint: "from-blue-500/15 to-sky-300/5", score: -2 },
  { key: "coeur_brise", label: "Cœur brisé", emoji: "💔", color: "#ef4444", tint: "from-red-500/15 to-rose-300/5", score: -2 },
  { key: "solitude", label: "Solitude", emoji: "🌌", color: "#64748b", tint: "from-slate-500/15 to-slate-300/5", score: -2 },
  { key: "colere", label: "Colère", emoji: "😡", color: "#dc2626", tint: "from-red-600/15 to-orange-400/5", score: -2 },
  { key: "peur", label: "Peur", emoji: "😱", color: "#6366f1", tint: "from-indigo-500/15 to-violet-300/5", score: -2 },
  { key: "degout", label: "Dégoût", emoji: "🤢", color: "#16a34a", tint: "from-green-600/15 to-emerald-300/5", score: -2 },
  { key: "depression", label: "Dépression", emoji: "🖤", color: "#475569", tint: "from-slate-700/20 to-slate-500/5", score: -3 },
  { key: "autre", label: "Autre", emoji: "✨", color: "#8b98a5", tint: "from-slate-400/10 to-slate-200/5", score: 0 },
];

export const EMOTION_MAP = Object.fromEntries(EMOTIONS.map((e) => [e.key, e]));
export const getEmotion = (key) => EMOTION_MAP[key] || EMOTION_MAP.autre;

export const CATEGORIES = [
  { key: "confession", label: "Confession", emoji: "🙏" },
  { key: "quotidien", label: "Quotidien", emoji: "🌍" },
  { key: "amitié", label: "Amitié", emoji: "🤝" },
  { key: "campus life", label: "Campus", emoji: "🏫" },
  { key: "humour", label: "Humour", emoji: "🤣" },
];
export const getCategory = (key) => CATEGORIES.find((c) => c.key === key);

export const REACTIONS = [
  { key: "like", label: "J'aime", emoji: "❤️", color: "text-rose-500" },
  { key: "empathie", label: "Empathie", emoji: "🤗", color: "text-amber-500" },
  { key: "compassion", label: "Compassion", emoji: "🥺", color: "text-sky-500" },
  { key: "soutien", label: "Soutien", emoji: "💪", color: "text-violet-500" },
];
export const REACTION_MAP = Object.fromEntries(REACTIONS.map((r) => [r.key, r]));

export const GENDERS = [
  { key: "homme", label: "Homme" },
  { key: "femme", label: "Femme" },
  { key: "autre", label: "Autre" },
];

export const SHOUT_MAX_CHARS = 2000;
