// Envoi direct navigateur → Cloudinary, par morceaux : le fichier ne transite pas par notre serveur.
// Pensé pour les réseaux mobiles instables : photos allégées avant l'envoi, chaque morceau est
// renvoyé automatiquement en cas de coupure.
import { postsApi } from "./api";
import { t } from "../i18n";

const CHUNK_SIZE = 6 * 1024 * 1024; // Cloudinary exige ≥ 5 Mo par morceau (sauf le dernier)
const MAX_ATTEMPTS = 6; // par morceau
// Filet de sécurité très large : la progression d'envoi du navigateur n'est pas fiable (il met
// tout le fichier en mémoire tampon et annonce 100 % alors que les données partent encore
// lentement), donc on ne coupe jamais un envoi parce qu'il « semble » bloqué.
const CHUNK_TIMEOUT_MS = 10 * 60 * 1000;
const SIGNATURE_TTL = 50 * 60 * 1000; // une signature Cloudinary expire au bout d'une heure

export const MEDIA_LIMITS = {
  image: 10 * 1024 * 1024, // limites de l'offre gratuite Cloudinary (après compression)
  video: 100 * 1024 * 1024,
};
// Une photo d'origine plus lourde est acceptée : elle est allégée avant l'envoi.
export const SOURCE_IMAGE_LIMIT = 40 * 1024 * 1024;

const MAX_EDGE = 2160; // largement suffisant pour un écran de téléphone, 5 à 10× plus léger
const JPEG_QUALITY = 0.86;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const translateError = (message = "") => {
  if (/file size too large/i.test(message)) return t("Fichier trop volumineux pour être publié");
  if (/invalid (image|video) file|unsupported/i.test(message)) return t("Format de fichier non pris en charge");
  return t("L'envoi du média a échoué, réessaie");
};

/** Attend le retour du réseau (au plus `max` ms). */
const waitOnline = (max = 60000) =>
  navigator.onLine === false
    ? new Promise((resolve) => {
        const done = () => {
          window.removeEventListener("online", done);
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(done, max);
        window.addEventListener("online", done);
      })
    : Promise.resolve();

/**
 * Réduit une photo à MAX_EDGE px et la réencode en JPEG. Renvoie le fichier d'origine si ce n'est
 * pas utile (petite photo, GIF animé) ou impossible (format non décodable comme le HEIC sur Android).
 */
export async function compressImage(file) {
  if (!file.type.startsWith("image/") || /gif|svg/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
      bitmap.close?.();
      return file;
    }
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // les PNG transparents ne deviennent pas noirs
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

/** Un morceau, une tentative. Rejette avec { retryable } pour que l'appelant décide. */
function sendChunk(url, form, headers, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const startedAt = Date.now();
    let sent = false;
    // `immediate` : échec sans un octet envoyé, en moins de 3 s. Typique d'un envoi refusé par le
    // navigateur (en-têtes d'envoi par morceaux) plutôt que d'un réseau instable.
    const fail = (message, retryable) =>
      reject(Object.assign(new Error(message), { retryable, status: xhr.status, immediate: !sent && Date.now() - startedAt < 3000 }));
    xhr.open("POST", url);
    xhr.timeout = CHUNK_TIMEOUT_MS;
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => {
      if (e.loaded > 0) sent = true;
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      let body = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* réponse vide */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body);
      // Surcharge ou erreur passagère de Cloudinary : on réessaie ; erreur sur le fichier : inutile.
      const retryable = xhr.status >= 500 || xhr.status === 420 || xhr.status === 429 || xhr.status === 0;
      fail(translateError(body.error?.message), retryable);
    };
    const network = () => fail(t("Connexion interrompue pendant l'envoi. Vérifie ta connexion et réessaie."), true);
    xhr.onerror = network;
    xhr.onabort = network;
    xhr.ontimeout = network;
    xhr.send(form);
  });
}

const SINGLE_MAX = 100 * 1024 * 1024; // envoi en une seule requête accepté par Cloudinary

/**
 * Lit un morceau du fichier en mémoire avant l'envoi. Sur Android, une vidéo de la galerie peut être
 * illisible (stockée dans le cloud, déplacée…) : l'envoi échouait alors aussitôt, sans explication.
 */
async function readPart(file, start, end) {
  try {
    const buf = await file.slice(start, end).arrayBuffer();
    return new Blob([buf], { type: file.type || "application/octet-stream" });
  } catch {
    throw Object.assign(
      new Error(t("Impossible de lire ce fichier sur ton appareil. S'il est stocké dans le cloud (Google Photos, iCloud…), télécharge-le d'abord sur ton téléphone, puis réessaie.")),
      { retryable: false }
    );
  }
}

/**
 * Envoie un fichier et renvoie { url, type, width, height, duration }.
 * @param {File} file
 * @param {(loadedBytes: number, totalBytes: number) => void} onProgress - octets envoyés pour ce fichier
 * @param {object} [resume] - objet conservé par l'appelant entre deux essais : un nouvel essai
 *   reprend au morceau où le précédent s'était arrêté au lieu de tout renvoyer.
 */
export async function uploadMedia(file, onProgress = () => {}, resume = {}) {
  const type = file.type.startsWith("video") ? "video" : "image";
  if (type === "image") file = resume.file || (resume.file = await compressImage(file));
  if (file.size > MEDIA_LIMITS[type]) throw new Error(t("Fichier trop volumineux pour être publié"));

  let sig = await postsApi.uploadSignature();
  let signedAt = Date.now();
  const url = `https://api.cloudinary.com/v1_1/${sig.cloudName}/${type}/upload`;
  const uploadId = resume.uploadId || (resume.uploadId = `shout-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  let result = null;
  let immediateFails = 0;
  let start = resume.next || 0;
  while (start < file.size) {
    // Mode « une seule requête » : si l'envoi par morceaux est refusé d'emblée, on envoie tout d'un coup.
    const whole = resume.single || file.size <= CHUNK_SIZE;
    const end = whole ? file.size : Math.min(start + CHUNK_SIZE, file.size);
    const headers = whole ? {} : { "X-Unique-Upload-Id": uploadId, "Content-Range": `bytes ${start}-${end - 1}/${file.size}` };
    // Gros fichier envoyé d'un tenant : pas de copie en mémoire (sa lisibilité a déjà été vérifiée).
    const part = whole && file.size > CHUNK_SIZE ? file : await readPart(file, start, end);
    let restart = false;

    // Le même morceau peut être renvoyé : Cloudinary reprend grâce à X-Unique-Upload-Id.
    for (let attempt = 1; ; attempt++) {
      if (Date.now() - signedAt > SIGNATURE_TTL) {
        sig = await postsApi.uploadSignature();
        signedAt = Date.now();
      }
      const form = new FormData();
      form.append("file", part, file.name);
      form.append("api_key", sig.apiKey);
      form.append("timestamp", sig.timestamp);
      form.append("signature", sig.signature);
      form.append("folder", sig.folder);
      try {
        const offset = start;
        result = await sendChunk(url, form, headers, (loaded) => onProgress(offset + loaded, file.size));
        resume.next = end;
        break;
      } catch (err) {
        console.warn("[envoi]", { morceau: `${start}-${end}`, essai: attempt, statut: err.status, immediat: err.immediate, message: err.message });
        if (err.immediate && !whole) immediateFails += 1;
        // Deux refus immédiats dès le premier morceau : on bascule en envoi d'un seul tenant.
        if (immediateFails >= 2 && start === 0 && file.size <= SINGLE_MAX && !resume.single) {
          resume.single = true;
          resume.next = 0;
          restart = true;
          break;
        }
        if (!err.retryable || attempt >= MAX_ATTEMPTS) throw err;
        onProgress(start, file.size);
        await waitOnline();
        await sleep(Math.min(15000, 1000 * 2 ** (attempt - 1)));
      }
    }
    start = restart ? 0 : end;
  }

  if (!result?.secure_url) throw new Error(t("L'envoi du média a échoué, réessaie"));
  onProgress(file.size, file.size);
  // Dimensions conservées : la grille « Explorer » réserve la bonne hauteur avant chargement.
  return { url: result.secure_url, type, width: result.width, height: result.height, duration: result.duration };
}
