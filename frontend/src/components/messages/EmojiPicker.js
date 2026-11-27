// Sélecteur d'emojis intégré (aucune dépendance) : catégories, recherche simple et récents.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Search, X } from "lucide-react";
import { t } from "../../i18n";

const list = (s) => s.split(" ").filter(Boolean);

// Emojis séparés par des espaces (certains sont composés de plusieurs caractères).
export const EMOJI_CATEGORIES = [
  {
    key: "smileys",
    icon: "😀",
    label: "Émotions",
    words: "sourire rire joie content heureux amour triste pleurer colère peur surpris fatigué malade",
    emojis: "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 💩 🤡 👻 👽 🤖",
  },
  {
    key: "hearts",
    icon: "❤️",
    label: "Cœurs",
    words: "coeur cœur amour love",
    emojis: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 🩷 🩵 🩶 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 💌 💋 🫶 🥀 🌹",
  },
  {
    key: "gestures",
    icon: "👋",
    label: "Gestes",
    words: "main geste pouce ok bravo applaudir prière force salut",
    emojis: "👋 🤚 🖐️ ✋ 🖖 🫱 🫲 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💪 🫂 👀 👁️ 👄 🧠 🫀",
  },
  {
    key: "people",
    icon: "🧑",
    label: "Personnes",
    words: "personne bébé enfant famille couple",
    emojis: "👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 🧑‍🎓 🧑‍💻 🧑‍🎤 🧑‍🍳 🧑‍⚕️ 👮 💂 🥷 👸 🤴 🦸 🧙 🧚 🧛 🧜 💃 🕺 👯 🧘 🏃 🚶 👫 👬 👭 💏 💑 👪",
  },
  {
    key: "nature",
    icon: "🌿",
    label: "Nature",
    words: "animal chat chien fleur arbre soleil lune étoile pluie feu",
    emojis: "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🦋 🐝 🐞 🐢 🐍 🐙 🐬 🐳 🦄 🌸 🌺 🌻 🌼 🌷 🌱 🌿 🍀 🍁 🍂 🌴 🌵 🌍 🌙 ⭐ 🌟 ✨ ⚡ 🔥 🌈 ☀️ 🌤️ ☁️ 🌧️ ⛈️ ❄️ ☃️ 🌊 💧",
  },
  {
    key: "food",
    icon: "🍔",
    label: "Nourriture",
    words: "manger boire café thé gâteau pizza fruit",
    emojis: "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥑 🍅 🌶️ 🌽 🥕 🥐 🍞 🧀 🥚 🍳 🥞 🥓 🍗 🍖 🌭 🍔 🍟 🍕 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍚 🍦 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 ☕ 🍵 🧋 🥤 🍺 🍷 🥂 🍾",
  },
  {
    key: "activities",
    icon: "⚽",
    label: "Activités",
    words: "sport jeu musique fête cadeau ballon",
    emojis: "⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 ⛳ 🏆 🥇 🥈 🥉 🏅 🎖️ 🎮 🕹️ 🎲 🧩 🎯 🎳 🎨 🎬 🎤 🎧 🎼 🎹 🥁 🎷 🎺 🎸 🎻 🎉 🎊 🎈 🎁 🎀 🪅 🎆 🎇",
  },
  {
    key: "objects",
    icon: "💡",
    label: "Objets",
    words: "objet téléphone argent livre maison voyage voiture avion",
    emojis: "📱 💻 ⌚ 📷 🎥 📺 📻 ⏰ 💡 🔦 🕯️ 💸 💵 💰 💳 💎 🔑 🗝️ 🔒 🛒 🎒 👓 🕶️ 👑 💍 👟 👗 👕 📚 📖 ✏️ 📝 📌 📎 ✂️ 🗓️ 📦 ✉️ 🏠 🏡 🏫 🏥 ⛪ 🕌 🚗 🚕 🚌 🚲 🛵 ✈️ 🚀 🛸 ⛵ 🗽 🗼 🏝️ ⛰️",
  },
  {
    key: "symbols",
    icon: "✅",
    label: "Symboles",
    words: "symbole ok non oui attention question cent",
    emojis: "✅ ☑️ ✔️ ❌ ❎ ➕ ➖ ✖️ ➗ ❓ ❔ ❗ ❕ ‼️ ⁉️ 💯 🔞 🚫 ⛔ ⚠️ ♻️ 🔄 🔝 🆗 🆕 🆒 🆘 💤 💢 💥 💫 💦 💨 🕳️ 💬 💭 🗯️ 🔔 🔕 🎵 🎶 ♾️ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 ⬆️ ⬇️ ⬅️ ➡️",
  },
].map((c) => ({ ...c, list: list(c.emojis) }));

const RECENT_KEY = "shout:emoji-recent";
const readRecent = () => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY));
    return Array.isArray(v) ? v.slice(0, 24) : [];
  } catch {
    return [];
  }
};

/** Mémorise un emoji choisi en tête des récents (fonction pure exportée pour les tests). */
export const pushRecent = (recent, emoji, max = 24) => [emoji, ...recent.filter((e) => e !== emoji)].slice(0, max);

export default function EmojiPicker({ open, onClose, onPick }) {
  const [recent, setRecent] = useState(readRecent);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState(() => (readRecent().length ? "recent" : "smileys"));
  const ref = useRef(null);

  // Fermeture au clic extérieur ou avec Échap.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.("[data-emoji-toggle]")) onClose();
    };
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) return EMOJI_CATEGORIES.filter((c) => c.words.includes(q) || t(c.label).toLowerCase().includes(q)).flatMap((c) => c.list);
    if (tab === "recent") return recent;
    return EMOJI_CATEGORIES.find((c) => c.key === tab)?.list || [];
  }, [query, tab, recent]);

  if (!open) return null;

  const pick = (emoji) => {
    const next = pushRecent(recent, emoji);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* stockage indisponible : les récents restent en mémoire */
    }
    onPick(emoji);
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={t("Emojis")}
      className="mx-auto w-full max-w-3xl border-t border-line bg-bg md:absolute md:bottom-full md:left-3 md:mb-2 md:w-[360px] md:rounded-2xl md:border md:shadow-card"
    >
      <div className="flex items-center gap-2 px-3 pt-3">
        <div className="flex h-9 flex-1 items-center gap-2 rounded-full bg-surface-2 px-3 text-muted">
          <Search size={15} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Rechercher (joie, cœur, fête…)")}
            aria-label={t("Rechercher un emoji")}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-subtle focus:outline-none"
          />
        </div>
        <button type="button" className="icon-btn !h-8 !w-8 md:hidden" onClick={onClose} aria-label={t("Fermer")}>
          <X size={16} />
        </button>
      </div>
      <div className="mt-2 flex gap-0.5 overflow-x-auto px-2" role="tablist">
        {[{ key: "recent", label: "Récents" }, ...EMOJI_CATEGORIES].map((c) => (
          <button
            key={c.key}
            type="button"
            role="tab"
            aria-selected={!query && tab === c.key}
            aria-label={t(c.label)}
            title={t(c.label)}
            onClick={() => {
              setQuery("");
              setTab(c.key);
            }}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[19px] transition ${!query && tab === c.key ? "bg-accent/15" : "hover:bg-surface-2"}`}
          >
            {c.key === "recent" ? <Clock size={17} className="text-muted" /> : c.icon}
          </button>
        ))}
      </div>
      <div className="grid h-[220px] grid-cols-8 content-start gap-0.5 overflow-y-auto p-2">
        {shown.length === 0 && (
          <p className="col-span-8 py-8 text-center text-[13px] text-subtle">
            {tab === "recent" && !query ? t("Tes emojis récents apparaîtront ici") : t("Aucun emoji trouvé")}
          </p>
        )}
        {shown.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => pick(e)}
            className="flex aspect-square items-center justify-center rounded-xl text-[24px] leading-none transition hover:bg-surface-2 active:scale-90"
            aria-label={e}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
