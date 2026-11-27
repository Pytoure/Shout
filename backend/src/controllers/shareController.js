// Liens de partage enrichis : /s/:kind/:id
// - Les robots d'aperçu (WhatsApp, Instagram, Messenger, X, Telegram…) n'exécutent pas le JavaScript
//   de l'app : on leur sert une page avec les balises Open Graph et une vraie image générée.
// - Une personne qui clique est redirigée immédiatement vers le contenu dans l'app.
const Post = require("../models/Post");
const Shout = require("../models/Shout");
const User = require("../models/User");
const Circle = require("../models/Circle");
const og = require("../services/ogImage");
const { isMinor } = require("../services/policy");
const { allowedOrigins } = require("../config/env");
const { htmlToText } = require("../services/html");
const { asyncHandler, isValidId } = require("../utils/http");

const KINDS = ["p", "s", "u", "c"];
const EMOTION_UI = {
  amour: ["Amour", "#ff3d77"], joie: ["Joie", "#f5b301"], humour: ["Humour", "#22c55e"], surprise: ["Surprise", "#14b8a6"],
  nostalgie: ["Nostalgie", "#c084fc"], stress: ["Stress", "#f97316"], jalousie: ["Jalousie", "#84cc16"], tristesse: ["Tristesse", "#3b82f6"],
  coeur_brise: ["Cœur brisé", "#ef4444"], solitude: ["Solitude", "#64748b"], colere: ["Colère", "#dc2626"], peur: ["Peur", "#6366f1"],
  degout: ["Dégoût", "#16a34a"], depression: ["Au plus bas", "#475569"], autre: ["Autre", "#8b98a5"],
  calme: ["Apaisé·e", "#0ea5e9"], neutre: ["Ni bien ni mal", "#94a3b8"], mitige: ["Partagé·e", "#a78bfa"],
  flou: ["Dans le flou", "#9ca3af"], fatigue: ["Fatigué·e", "#a8a29e"],
};
const emotionUi = (k) => EMOTION_UI[k] || EMOTION_UI.autre;
const BOTS = /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|pinterest|instagram|snapchat|skypeuripreview|applebot|googlebot|bingbot|redditbot|embedly|iframely|vkshare|mastodon|signal|bluesky|cardyb/i;

const frontend = () => allowedOrigins.find((o) => !o.includes("localhost")) || allowedOrigins[0];
const appPath = { p: (id) => `/videos?v=${id}`, s: (id) => `/shout/${id}`, u: (id) => `/u/${id}`, c: (id) => `/cercles/${id}` };
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (s = "", n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Ce qu'on montre d'un contenu (titre, description, données de l'image). null = indisponible. */
async function describe(kind, id) {
  if (!isValidId(id)) return null;
  if (kind === "p") {
    const p = await Post.findById(id).populate("userId", "username").lean();
    if (!p || p.hidden) return null;
    const author = p.userId?.username || "Shout";
    const isVideo = p.mediaType === "video";
    return {
      version: new Date(p.updatedAt || p.createdAt).getTime(),
      title: `${isVideo ? "Vidéo" : "Photo"} de ${author} sur Shout`,
      description: clip(p.caption || (isVideo ? "Regarde cette vidéo sur Shout." : "Découvre cette photo sur Shout."), 200),
      type: isVideo ? "video.other" : "article",
      image: () => og.postCard({ mediaUrl: p.mediaUrl, mediaType: p.mediaType, caption: p.caption, author }),
    };
  }
  if (kind === "s") {
    const s = await Shout.findById(id).populate("user", "username").lean();
    if (!s || s.hidden) return null;
    if (s.anonymous) s.user = null; // jamais l'auteur d'un shout anonyme dans un aperçu public
    const [label, color] = emotionUi(s.emotion);
    const text = htmlToText(s.content || "") || (s.audio ? "Un shout vocal" : "");
    return {
      version: new Date(s.updatedAt || s.createdAt).getTime(),
      title: `${label} · un shout de ${s.user?.username || "quelqu'un"}`,
      description: clip(text ? `« ${text} » — Offre-lui un écho sur Shout.` : "Offre un écho sur Shout.", 200),
      type: "article",
      image: () => og.shoutCard({ content: text, emotionLabel: label, color, author: s.user?.username }),
    };
  }
  if (kind === "u") {
    const u = await User.findById(id).select("username bio avatar followers birthDate status updatedAt").lean();
    if (!u || u.status === "banned") return null;
    const shouts = await Shout.countDocuments({ user: u._id, hidden: { $ne: true }, anonymous: { $ne: true } });
    const followers = (u.followers || []).length;
    return {
      version: new Date(u.updatedAt).getTime(),
      title: `${u.username} (@${u.username}) sur Shout`,
      description: clip(u.bio || `${followers} abonné${followers > 1 ? "s" : ""} · ${shouts} shout${shouts > 1 ? "s" : ""}. Suis ${u.username} sur Shout.`, 200),
      type: "profile",
      // Protection des mineurs : jamais leur photo dans un aperçu public.
      image: () => og.profileCard({ username: u.username, bio: u.bio, avatar: isMinor(u.birthDate) ? null : u.avatar, followers, shouts }),
    };
  }
  if (kind === "c") {
    const c = await Circle.findById(id).select("title description emotion members audience status hidden updatedAt").lean();
    // Les cercles de mineurs ne sont jamais décrits publiquement.
    if (!c || c.hidden || c.audience === "minor") return null;
    const [label, color] = emotionUi(c.emotion);
    const members = (c.members || []).length;
    return {
      version: new Date(c.updatedAt).getTime(),
      title: `Cercle « ${c.title} » sur Shout`,
      description: clip(c.description || `${members} membre${members > 1 ? "s" : ""} parlent de ce qu'ils vivent. Rejoins la conversation.`, 200),
      type: "article",
      image: () => og.circleCard({ title: c.title, description: c.description, emotionLabel: label, color, members }),
    };
  }
  return null;
}

const BRAND = {
  version: 1,
  title: "Shout — Libère ta voix",
  description: "Dis les vrais trucs. Des gens te répondent. Anonyme si tu veux.",
  type: "website",
  image: () => og.brandCard(),
};

// Petit cache mémoire des images (évite de régénérer à chaque robot)
const cache = new Map();
const MAX = 150;
function remember(key, buf) {
  cache.set(key, buf);
  if (cache.size > MAX) cache.delete(cache.keys().next().value);
}

exports.sharePage = asyncHandler(async (req, res) => {
  const { kind, id } = req.params;
  const target = `${frontend()}${KINDS.includes(kind) && isValidId(id) ? appPath[kind](id) : "/"}`;
  const info = (KINDS.includes(kind) && (await describe(kind, id).catch(() => null))) || BRAND;
  const origin = `${req.protocol}://${req.get("host")}`;
  const self = `${origin}/s/${kind}/${id}`;
  const image = `${origin}/og/${KINDS.includes(kind) ? kind : "x"}/${id}.jpg?v=${info.version}`;
  const bot = BOTS.test(req.get("user-agent") || "");

  res.set("Cache-Control", "public, max-age=300");
  res.type("html").send(`<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(info.title)}</title>
<meta name="description" content="${esc(info.description)}">
<meta property="og:site_name" content="Shout">
<meta property="og:type" content="${info.type}">
<meta property="og:title" content="${esc(info.title)}">
<meta property="og:description" content="${esc(info.description)}">
<meta property="og:url" content="${esc(self)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:secure_url" content="${esc(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${og.W}">
<meta property="og:image:height" content="${og.H}">
<meta property="og:image:alt" content="${esc(info.title)}">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(info.title)}">
<meta name="twitter:description" content="${esc(info.description)}">
<meta name="twitter:image" content="${esc(image)}">
<meta name="theme-color" content="#ff3d77">
<link rel="canonical" href="${esc(target)}">
${bot ? "" : `<meta http-equiv="refresh" content="0;url=${esc(target)}">`}
</head><body style="font-family:system-ui,sans-serif;background:#0a0a0f;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center">
<a href="${esc(target)}" style="color:#fff;font-weight:700">Ouvrir dans Shout →</a>
</body></html>`);
});

exports.ogImage = asyncHandler(async (req, res) => {
  const { kind } = req.params;
  const id = String(req.params.id || "").replace(/\.jpg$/, "");
  const info = (KINDS.includes(kind) && (await describe(kind, id).catch(() => null))) || BRAND;
  const key = `${kind}:${id}:${info.version}`;
  let buf = cache.get(key);
  if (!buf) {
    buf = await info.image().catch(() => og.brandCard());
    remember(key, buf);
  }
  res.set({ "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" });
  res.send(buf);
});
