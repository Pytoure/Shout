// Images d'aperçu 1200×630 (WhatsApp, Instagram, Messenger, X, Telegram…), générées à la volée
// avec sharp. Le texte utilise la police de la marque (Inter, fournie dans assets/fonts) : le rendu
// ne dépend donc pas des polices installées sur le serveur.
const path = require("path");
const sharp = require("sharp");

const W = 1200;
const H = 630;
const FONTS = path.join(__dirname, "../../assets/fonts");
const FONT = {
  black: { file: path.join(FONTS, "InterDisplay-Black.otf"), name: "Inter Display Black" },
  bold: { file: path.join(FONTS, "Inter-Bold.otf"), name: "Inter Bold" },
  semibold: { file: path.join(FONTS, "Inter-SemiBold.otf"), name: "Inter SemiBold" },
};

// Les emojis n'existent pas dans la police : on les retire plutôt que d'afficher des carrés.
const stripEmoji = (s = "") => s.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu, "").replace(/\s{2,}/g, " ").trim();
const esc = (s = "") => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Bloc de texte rendu par Pango (retour à la ligne automatique dans `width`). */
async function text(str, { font = "bold", size = 40, color = "#ffffff", width = 1000, height, align = "left", spacing = 0 }) {
  const f = FONT[font];
  const markup = `<span foreground="${color}">${esc(str)}</span>`;
  const { data, info } = await sharp({
    text: { text: markup, font: `${f.name} ${size}`, fontfile: f.file, width, height, align, rgba: true, spacing, wrap: "word" },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, width: info.width, height: info.height };
}

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`);

/** Pastille de la marque (carré dégradé + S) et nom « Shout ». */
async function brand(x, y, { dark = false } = {}) {
  const s = 64;
  const mark = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3d77"/><stop offset=".55" stop-color="#ff7a45"/><stop offset="1" stop-color="#ffb800"/></linearGradient></defs><rect width="${s}" height="${s}" rx="19" fill="url(#g)"/></svg>`
  );
  const letter = await text("S", { font: "black", size: 34, width: s, align: "center" });
  const name = await text("Shout", { font: "black", size: 34, color: dark ? "#0a0a0f" : "#ffffff", width: 300 });
  return [
    { input: mark, left: x, top: y },
    { input: letter.input, left: x + Math.round((s - letter.width) / 2), top: y + Math.round((s - letter.height) / 2) },
    { input: name.input, left: x + s + 16, top: y + Math.round((s - name.height) / 2) },
  ];
}

async function pill(label, { bg = "rgba(255,255,255,.18)", color = "#ffffff", size = 26, font = "bold" } = {}) {
  const t = await text(label, { font, size, color, width: 900 });
  const w = t.width + 48, h = t.height + 24;
  const box = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${h / 2}" fill="${bg}"/></svg>`);
  const input = await sharp(box).composite([{ input: t.input, left: 24, top: 12 }]).png().toBuffer();
  return { input, width: w, height: h };
}

async function fetchImage(url, width, height) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return await sharp(buf).resize(width, height, { fit: "cover", position: "attention" }).toBuffer();
  } catch {
    return null;
  }
}

/** URL Cloudinary d'une image (ou de la première image d'une vidéo) recadrée au bon format. */
function cloudinaryCover(url, isVideo) {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  const [head, tail] = url.split("/upload/");
  const t = `${isVideo ? "so_0," : ""}c_fill,g_auto,w_${W},h_${H},f_jpg,q_80`;
  const out = `${head}/upload/${t}/${tail}`;
  return isVideo ? out.replace(/\.(mp4|mov|webm|m4v)(\?.*)?$/i, ".jpg") : out;
}

const gradientBg = (c1, c2, c3 = "#0a0a0f") =>
  svg(`<defs><radialGradient id="r" cx="0.2" cy="0.1" r="1.2"><stop offset="0" stop-color="${c1}"/><stop offset=".55" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#r)"/>`);

const toJpeg = (base, layers) => sharp(base).composite(layers).jpeg({ quality: 84, mozjpeg: true }).toBuffer();

// ------------------------------------------------------------------ Gabarits
async function postCard({ mediaUrl, mediaType, caption, author }) {
  const isVideo = mediaType === "video";
  const cover = await fetchImage(cloudinaryCover(mediaUrl, isVideo), W, H);
  const base = cover || gradientBg("#ff3d77", "#7c3aed");
  const shade = svg(`<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".82"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/>`);
  const layers = [{ input: shade, left: 0, top: 0 }, ...(await brand(48, 40))];
  if (isVideo) {
    const play = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150"><circle cx="75" cy="75" r="72" fill="rgba(0,0,0,.42)" stroke="rgba(255,255,255,.9)" stroke-width="5"/><path d="M62 47 L106 75 L62 103 Z" fill="#fff"/></svg>`);
    layers.push({ input: play, left: (W - 150) / 2, top: (H - 150) / 2 - 30 });
  }
  const cap = stripEmoji(caption || "");
  let y = H - 56;
  if (cap) {
    const c = await text(clip(cap, 110), { font: "bold", size: 40, width: W - 96, spacing: -2 });
    y -= c.height;
    layers.push({ input: c.input, left: 48, top: y });
    y -= 14;
  }
  const by = await text(`@${stripEmoji(author || "shout")}`, { font: "semibold", size: 28, color: "#e5e7eb", width: 800 });
  layers.push({ input: by.input, left: 48, top: y - by.height });
  return toJpeg(base, layers);
}

async function shoutCard({ content, emotionLabel, color = "#ff7a45", author }) {
  const base = gradientBg(color, "#2a1530");
  const layers = [...(await brand(56, 46))];
  const quote = stripEmoji(content || "") || "…";
  const sizes = quote.length > 160 ? 46 : quote.length > 90 ? 56 : 66;
  const q = await text(`« ${clip(quote, 220)} »`, { font: "black", size: sizes, width: W - 112, spacing: -4 });
  layers.push({ input: q.input, left: 56, top: Math.max(140, Math.round((H - q.height) / 2) - 10) });
  const tag = await pill(stripEmoji(emotionLabel || "Shout"), { bg: "rgba(255,255,255,.2)" });
  layers.push({ input: tag.input, left: 56, top: H - 56 - tag.height });
  const by = await text(`${stripEmoji(author || "Anonyme")} · Réponds sur Shout`, { font: "semibold", size: 26, color: "#f3f4f6", width: 760, align: "right" });
  layers.push({ input: by.input, left: W - 56 - by.width, top: H - 56 - Math.round((tag.height + by.height) / 2) });
  return toJpeg(base, layers);
}

async function profileCard({ username, bio, avatar, followers, shouts }) {
  const base = gradientBg("#3b1d5e", "#1d1022");
  const layers = [...(await brand(56, 46))];
  const size = 260;
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`);
  let av = avatar ? await fetchImage(avatar, size, size) : null;
  if (!av) {
    const initial = await text(stripEmoji(username || "?").slice(0, 1).toUpperCase() || "?", { font: "black", size: 120, width: size, align: "center" });
    av = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3d77"/><stop offset="1" stop-color="#ffb800"/></linearGradient></defs><rect width="${size}" height="${size}" fill="url(#g)"/></svg>`))
      .composite([{ input: initial.input, left: Math.round((size - initial.width) / 2), top: Math.round((size - initial.height) / 2) }])
      .png()
      .toBuffer();
  }
  const round = await sharp(av).resize(size, size).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const ring = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size + 16}" height="${size + 16}"><circle cx="${(size + 16) / 2}" cy="${(size + 16) / 2}" r="${(size + 12) / 2}" fill="none" stroke="#ff7a45" stroke-width="6"/></svg>`);
  const top = Math.round((H - size) / 2) + 20;
  layers.push({ input: ring, left: 72 - 8, top: top - 8 }, { input: round, left: 72, top });
  const x = 72 + size + 60;
  const name = await text(stripEmoji(username || "Shout"), { font: "black", size: 72, width: W - x - 56, spacing: -3 });
  let y = top + 10;
  layers.push({ input: name.input, left: x, top: y });
  y += name.height + 14;
  if (bio) {
    const b = await text(clip(stripEmoji(bio), 120), { font: "semibold", size: 30, color: "#d1d5db", width: W - x - 56 });
    layers.push({ input: b.input, left: x, top: y });
    y += b.height + 18;
  }
  const stats = await text(`${followers} abonné${followers > 1 ? "s" : ""} · ${shouts} shout${shouts > 1 ? "s" : ""}`, { font: "bold", size: 28, color: "#ffffff", width: W - x - 56 });
  layers.push({ input: stats.input, left: x, top: y });
  const cta = await pill("Suivre sur Shout", { bg: "#ffffff", color: "#0a0a0f", size: 28 });
  layers.push({ input: cta.input, left: x, top: Math.min(H - 56 - cta.height, y + stats.height + 26) });
  return toJpeg(base, layers);
}

async function circleCard({ title, description, emotionLabel, color = "#7c3aed", members }) {
  const base = gradientBg(color, "#1e1530");
  const layers = [...(await brand(56, 46))];
  const kicker = await pill(`Cercle · ${stripEmoji(emotionLabel || "")}`.replace(/ · $/, ""), { bg: "rgba(255,255,255,.2)" });
  layers.push({ input: kicker.input, left: 56, top: 160 });
  const ti = await text(clip(stripEmoji(title || "Cercle"), 70), { font: "black", size: 76, width: W - 112, spacing: -3 });
  layers.push({ input: ti.input, left: 56, top: 160 + kicker.height + 24 });
  let y = 160 + kicker.height + 24 + ti.height + 16;
  if (description) {
    const d = await text(clip(stripEmoji(description), 110), { font: "semibold", size: 30, color: "#e5e7eb", width: W - 112 });
    layers.push({ input: d.input, left: 56, top: y });
    y += d.height;
  }
  const cta = await pill(`${members} membre${members > 1 ? "s" : ""} · Rejoindre la conversation`, { bg: "#ffffff", color: "#0a0a0f", size: 26 });
  layers.push({ input: cta.input, left: 56, top: H - 56 - cta.height });
  return toJpeg(base, layers);
}

async function brandCard() {
  const base = gradientBg("#ff3d77", "#ff7a45", "#1d1022");
  const layers = [...(await brand(56, 46))];
  const ti = await text("Libère ta voix.", { font: "black", size: 110, width: W - 112, spacing: -4 });
  layers.push({ input: ti.input, left: 56, top: 220 });
  const sub = await text("Dis ce que tu ressens. Des gens te répondent. Anonyme si tu veux.", { font: "semibold", size: 34, color: "#fff7ed", width: W - 112 });
  layers.push({ input: sub.input, left: 56, top: 220 + ti.height + 24 });
  return toJpeg(base, layers);
}

module.exports = { postCard, shoutCard, profileCard, circleCard, brandCard, stripEmoji, cloudinaryCover, W, H };
