// Envoi direct navigateur → Cloudinary, par morceaux : le fichier ne transite pas par notre serveur.
import { postsApi } from "./api";
import { t } from "../i18n";

const CHUNK_SIZE = 6 * 1024 * 1024; // Cloudinary exige ≥ 5 Mo par morceau (sauf le dernier)

export const MEDIA_LIMITS = {
  image: 10 * 1024 * 1024, // limites de l'offre gratuite Cloudinary
  video: 100 * 1024 * 1024,
};

const translateError = (message = "") => {
  if (/file size too large/i.test(message)) return t("Fichier trop volumineux pour être publié");
  if (/invalid (image|video) file|unsupported/i.test(message)) return t("Format de fichier non pris en charge");
  return t("L'envoi du média a échoué, réessaie");
};

function sendChunk(url, form, headers, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded);
    xhr.onload = () => {
      let body = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* réponse vide */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body);
      else reject(new Error(translateError(body.error?.message)));
    };
    xhr.onerror = () => reject(new Error(t("Connexion interrompue pendant l'envoi. Vérifie ta connexion et réessaie.")));
    xhr.send(form);
  });
}

/**
 * Envoie un fichier et renvoie { url, type }.
 * @param {File} file
 * @param {(loadedBytes: number) => void} onProgress - octets envoyés pour ce fichier
 */
export async function uploadMedia(file, onProgress = () => {}) {
  const type = file.type.startsWith("video") ? "video" : "image";
  const sig = await postsApi.uploadSignature();
  const url = `https://api.cloudinary.com/v1_1/${sig.cloudName}/${type}/upload`;
  const uploadId = `shout-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  let result = null;
  for (let start = 0; start < file.size; start += CHUNK_SIZE) {
    const end = Math.min(start + CHUNK_SIZE, file.size);
    const form = new FormData();
    form.append("file", file.slice(start, end), file.name);
    form.append("api_key", sig.apiKey);
    form.append("timestamp", sig.timestamp);
    form.append("signature", sig.signature);
    form.append("folder", sig.folder);

    const headers = file.size > CHUNK_SIZE
      ? { "X-Unique-Upload-Id": uploadId, "Content-Range": `bytes ${start}-${end - 1}/${file.size}` }
      : {};
    result = await sendChunk(url, form, headers, (loaded) => onProgress(start + loaded));
  }

  if (!result?.secure_url) throw new Error(t("L'envoi du média a échoué, réessaie"));
  onProgress(file.size);
  // Dimensions conservées : la grille « Explorer » réserve la bonne hauteur avant chargement.
  return { url: result.secure_url, type, width: result.width, height: result.height, duration: result.duration };
}
