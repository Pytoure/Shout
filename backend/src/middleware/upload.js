const multer = require("multer");

const MB = 1024 * 1024;

const createUploader = ({ maxSizeMb, accept }) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeMb * MB },
    fileFilter: (req, file, cb) => {
      if (accept.some((prefix) => file.mimetype.startsWith(prefix))) return cb(null, true);
      const err = new Error(`Type de fichier non autorisé : ${file.mimetype}`);
      err.status = 400;
      cb(err, false);
    },
  });

module.exports = {
  mediaUpload: createUploader({ maxSizeMb: 200, accept: ["image/", "video/"] }),
  imageUpload: createUploader({ maxSizeMb: 5, accept: ["image/"] }),
  audioUpload: createUploader({ maxSizeMb: 50, accept: ["audio/", "video/webm"] }),
};
