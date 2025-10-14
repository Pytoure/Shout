const multer = require("multer");

// Stockage en mémoire (utile pour Cloudinary ou autre service cloud)
const storage = multer.memoryStorage();

const MAX_FILE_SIZE_MB = 200;

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/mov",
  "video/avi",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
  "audio/x-wav",
  "audio/flac",
  "audio/x-m4a",
  "audio/m4a",
];

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_MB * 1024 * 1024, // 200 Mo max
  },
  fileFilter: (req, file, cb) => {
    // Vérifie le type MIME
    if (allowedTypes.includes(file.mimetype) || file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error(`Type de fichier non autorisé: ${file.mimetype}`), false);
    }
  },
});

module.exports = upload;
