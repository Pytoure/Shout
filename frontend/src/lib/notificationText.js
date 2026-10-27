import { t, tp } from "../i18n";
import { REACTION_MAP } from "./constants";

/** Texte d'une notification dans la langue de l'interface (à partir de son type et de ses données). */
export function notificationText(n) {
  const d = n.data || {};
  const actor = d.anonymous ? t("Quelqu'un") : d.actorName || n.senderId?.username || t("Quelqu'un");
  const others = Math.max(0, (n.count || 1) - 1);
  const target = d.target === "post" ? t("ta publication") : t("ton shout");

  switch (n.type) {
    case "reaction": {
      const emoji = REACTION_MAP[d.reaction]?.emoji || "";
      return others
        ? tp(others, "{actor} et {n} autre personne ont réagi à {target}", "{actor} et {n} autres personnes ont réagi à {target}", { actor, target })
        : `${t("{actor} a réagi à {target}", { actor, target })} ${emoji}`.trim();
    }
    case "comment":
      if (d.target === "post") {
        return others
          ? tp(others, "{actor} et {n} autre personne ont commenté ta publication", "{actor} et {n} autres personnes ont commenté ta publication", { actor })
          : d.preview
          ? t("{actor} a commenté ta publication : « {preview} »", { actor, preview: d.preview })
          : t("{actor} a commenté ta publication", { actor });
      }
      return others
        ? tp(others, "{actor} et {n} autre personne ont répondu à ton shout", "{actor} et {n} autres personnes ont répondu à ton shout", { actor })
        : d.preview
        ? t("{actor} a répondu à ton shout : « {preview} »", { actor, preview: d.preview })
        : t("{actor} a répondu à ton shout", { actor });
    case "reply":
      return others
        ? tp(others, "{actor} et {n} autre personne ont répondu à ton écho", "{actor} et {n} autres personnes ont répondu à ton écho", { actor })
        : d.preview
        ? t("{actor} a répondu à ton écho : « {preview} »", { actor, preview: d.preview })
        : t("{actor} a répondu à ton écho", { actor });
    case "follow":
      return others
        ? tp(others, "{actor} et {n} autre personne ont commencé à te suivre", "{actor} et {n} autres personnes ont commencé à te suivre", { actor })
        : t("{actor} a commencé à te suivre", { actor });
    case "milestone":
      return d.target === "post"
        ? t("Ta publication a touché {n} personnes 🚀", { n: Number(d.count).toLocaleString() })
        : t("Ton shout a touché {n} personnes 🚀", { n: Number(d.count).toLocaleString() });
    case "checkin":
      return t("Comment tu te sens aujourd'hui ? Prends une minute pour toi 💛");
    default:
      return n.content || "";
  }
}
