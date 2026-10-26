// Messages vocaux : seuls les fichiers envoyés par notre serveur sur notre compte Cloudinary sont acceptés.
const MAX_VOICE_SECONDS = 60;

/** L'URL vient-elle de notre dossier « voice » Cloudinary ? (fonction pure, testée) */
function isVoiceUrl(url, cloudName = process.env.CLOUD_NAME) {
  if (typeof url !== "string" || !cloudName || url.length > 500) return false;
  const prefix = `https://res.cloudinary.com/${cloudName}/video/upload/`;
  return url.startsWith(prefix) && /\/voice\/[^/]+$/.test(url);
}

/** Normalise un message vocal reçu du client : { audio, audioDuration } ou null. */
function parseVoice(body = {}, cloudName) {
  if (!body.audio) return null;
  if (!isVoiceUrl(body.audio, cloudName)) return { error: "Message vocal invalide" };
  const duration = Math.min(Math.max(Math.round(Number(body.audioDuration) || 0), 1), MAX_VOICE_SECONDS);
  return { audio: body.audio, audioDuration: duration };
}

module.exports = { MAX_VOICE_SECONDS, isVoiceUrl, parseVoice };
