// Messagerie directe : fonctions pures (testées).
const VOICE_PREVIEW = "🎤 Message vocal";

/** Aperçu court d'un message (boîte de réception, push, citation). */
function messagePreview({ text, audio } = {}, max = 140) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean) return clean.slice(0, max);
  return audio ? VOICE_PREVIEW : "";
}

module.exports = { VOICE_PREVIEW, messagePreview };
