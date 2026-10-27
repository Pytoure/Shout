// Textes des notifications push dans la langue du destinataire.
// (Dans l'app, le texte est construit côté client à partir de `type` + `data`.)
const TEMPLATES = {
  fr: {
    reaction: (d, n) => (n > 1 ? `${d.actorName} et ${n - 1} autre${n > 2 ? "s" : ""} ont réagi à ton shout` : `${d.actorName} a réagi à ton shout`),
    comment: (d, n) =>
      d.target === "post"
        ? n > 1 ? `${d.actorName} et ${n - 1} autre${n > 2 ? "s" : ""} ont commenté ta publication` : `${d.actorName} a commenté ta publication : « ${d.preview} »`
        : n > 1 ? `${d.actorName} et ${n - 1} autre${n > 2 ? "s" : ""} ont répondu à ton shout` : `${d.actorName} a répondu à ton shout : « ${d.preview} »`,
    reply: (d, n) => (n > 1 ? `${d.actorName} et ${n - 1} autre${n > 2 ? "s" : ""} ont répondu à ton écho` : `${d.actorName} a répondu à ton écho : « ${d.preview} »`),
    follow: (d, n) => (n > 1 ? `${d.actorName} et ${n - 1} autre${n > 2 ? "s" : ""} ont commencé à te suivre` : `${d.actorName} a commencé à te suivre`),
    message: (d) => `${d.actorName} t'a envoyé un message`,
    checkin: () => "Comment tu te sens aujourd'hui ? Prends une minute pour toi 💛",
    milestone: (d) => `${d.target === "post" ? "Ta publication" : "Ton shout"} a touché ${Number(d.count).toLocaleString("fr-FR")} personnes 🚀`,
    someone: "Quelqu'un",
  },
  en: {
    reaction: (d, n) => (n > 1 ? `${d.actorName} and ${n - 1} other${n > 2 ? "s" : ""} reacted to your shout` : `${d.actorName} reacted to your shout`),
    comment: (d, n) =>
      d.target === "post"
        ? n > 1 ? `${d.actorName} and ${n - 1} other${n > 2 ? "s" : ""} commented on your post` : `${d.actorName} commented on your post: “${d.preview}”`
        : n > 1 ? `${d.actorName} and ${n - 1} other${n > 2 ? "s" : ""} replied to your shout` : `${d.actorName} replied to your shout: “${d.preview}”`,
    reply: (d, n) => (n > 1 ? `${d.actorName} and ${n - 1} other${n > 2 ? "s" : ""} replied to your echo` : `${d.actorName} replied to your echo: “${d.preview}”`),
    follow: (d, n) => (n > 1 ? `${d.actorName} and ${n - 1} other${n > 2 ? "s" : ""} started following you` : `${d.actorName} started following you`),
    message: (d) => `${d.actorName} sent you a message`,
    checkin: () => "How are you feeling today? Take a minute for yourself 💛",
    milestone: (d) => `Your ${d.target === "post" ? "post" : "shout"} reached ${Number(d.count).toLocaleString("en-US")} people 🚀`,
    someone: "Someone",
  },
};

function notificationText(lang, type, data = {}, count = 1) {
  const t = TEMPLATES[lang] || TEMPLATES.fr;
  const d = { ...data, actorName: data.anonymous ? t.someone : data.actorName || t.someone };
  return t[type] ? t[type](d, count) : data.text || "Shout";
}

module.exports = { notificationText };
