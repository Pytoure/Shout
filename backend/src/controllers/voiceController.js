const { uploadBuffer } = require("../config/cloudinary");
const { MAX_VOICE_SECONDS } = require("../services/voice");
const { asyncHandler, HttpError } = require("../utils/http");

// Dépôt d'un message vocal (échos, cercles) : renvoie l'URL à joindre au message.
exports.uploadVoice = asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, "Aucun enregistrement reçu");
  const result = await uploadBuffer(req.file.buffer, { resource_type: "video", folder: "voice" });
  const duration = Math.min(Math.round(result.duration || Number(req.body.duration) || 1), MAX_VOICE_SECONDS);
  res.status(201).json({ url: result.secure_url, duration });
});
