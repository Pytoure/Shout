const multer = require("multer");

// Stockage en mémoire pour Cloudinary
const storage = multer.memoryStorage();

const MAX_FILE_SIZE_MB = 200;

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_MB * 1024 * 1024, // 200 Mo max
  },
  fileFilter: (req, file, cb) => {
   const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/mov",
  "video/avi",
  "audio/mpeg",  // MP3
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Type de fichier non autorisé"), false);
    }
  },
});

module.exports = upload;
