// Messagerie directe : fonctions pures (testées).
const VOICE_PREVIEW = "🎤 Message vocal";
const MEDIA_PREVIEW = { image: "📷 Photo", video: "🎥 Vidéo" };

/** Aperçu court d'un message (boîte de réception, push, citation). */
function messagePreview({ text, audio, media } = {}, max = 140) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean) return clean.slice(0, max);
  if (media?.type) return MEDIA_PREVIEW[media.type] || MEDIA_PREVIEW.image;
  return audio ? VOICE_PREVIEW : "";
}

const dim = (v, max) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.min(Math.round(Number(v)), max) : null);

/**
 * Normalise une photo/vidéo jointe à un message : null (aucune), { error } ou le média.
 * Seuls les fichiers de notre compte Cloudinary sont acceptés.
 */
function parseMedia(raw, cloudName = process.env.CLOUD_NAME) {
  if (!raw) return null;
  const url = raw.url;
  const type = raw.type === "video" ? "video" : raw.type === "image" ? "image" : null;
  const prefix = cloudName ? `https://res.cloudinary.com/${cloudName}/${type}/upload/` : null;
  if (!type || typeof url !== "string" || url.length > 500 || !prefix || !url.startsWith(prefix)) {
    return { error: "Médias invalides" };
  }
  return {
    url,
    type,
    width: dim(raw.width, 20000),
    height: dim(raw.height, 20000),
    duration: type === "video" ? dim(raw.duration, 3600) : null,
  };
}

module.exports = { VOICE_PREVIEW, MEDIA_PREVIEW, messagePreview, parseMedia };
