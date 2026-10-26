const cloudinary = require("cloudinary").v2;
const streamifier = require("streamifier");

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

/**
 * Envoie un buffer vers Cloudinary.
 * @param {Buffer} buffer
 * @param {object} options - options Cloudinary (folder, resource_type…)
 */
const uploadBuffer = (buffer, options = {}) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) =>
      error ? reject(error) : resolve(result)
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });

/**
 * Signature pour un envoi direct navigateur → Cloudinary (le fichier ne transite pas par le serveur).
 * @param {object} params - paramètres d'upload à signer (folder…)
 */
const signUpload = (params = {}) => {
  const timestamp = Math.round(Date.now() / 1000);
  const toSign = { ...params, timestamp };
  return {
    ...toSign,
    signature: cloudinary.utils.api_sign_request(toSign, process.env.CLOUD_API_SECRET),
    apiKey: process.env.CLOUD_API_KEY,
    cloudName: process.env.CLOUD_NAME,
  };
};

// Vérifie qu'une URL désigne bien un média de notre compte Cloudinary.
const isOwnCloudinaryUrl = (url = "") =>
  typeof url === "string" && url.startsWith(`https://res.cloudinary.com/${process.env.CLOUD_NAME}/`);

module.exports = cloudinary;
module.exports.uploadBuffer = uploadBuffer;
module.exports.signUpload = signUpload;
module.exports.isOwnCloudinaryUrl = isOwnCloudinaryUrl;
