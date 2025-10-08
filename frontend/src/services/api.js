import axios from "axios";
import { toast } from "react-toastify";

// -------------------- CONFIGURATION AXIOS --------------------
// On récupère l'URL du backend depuis l'env, sinon on met l'IP par défaut
const API_URL = process.env.REACT_APP_API_URL
  ? process.env.REACT_APP_API_URL.replace(/\/$/, "") // Supprime le slash final si présent
  : "https://shout-backend.onrender.com"; // ⚠️ Mets ici ton IP locale + port

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
  withCredentials: false, // Mettre false si tu n'utilises pas de cookies
});

// -------------------- UTILITAIRES --------------------
const handleError = (error, context = "") => {
  if (!error.response) {
    console.error(`[${context}] Erreur réseau :`, error);
    toast.error(`Erreur réseau (${context})`);
    throw new Error("Erreur réseau : impossible de joindre le serveur");
  }
  console.error(`[${context}] Erreur API :`, error.response.data);
  toast.error(`Erreur API (${context})`);
  throw new Error(error.response.data?.message || `Erreur inconnue dans ${context}`);
};

// -------------------- UTILISATEUR --------------------
export const registerUser = async (data) => {
  console.log("[DEBUG] Tentative d'inscription avec :", data);
  try {
    const response = await axiosInstance.post("/auth/register", data);
    console.log("[DEBUG] Inscription réussie :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "registerUser");
  }
};

export const loginUser = async (data) => {
  console.log("[DEBUG] Tentative de login avec :", data);
  try {
    const response = await axiosInstance.post("/auth/login", data);
    console.log("[DEBUG] Login réussi :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "loginUser");
  }
};

export const getProfile = async (token) => {
  console.log("[DEBUG] Récupération profil avec token :", token);
  try {
    const response = await axiosInstance.get("/users/profile", {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Profil récupéré :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "getProfile");
  }
};

export const updateProfile = async (token, updates) => {
  console.log("[DEBUG] Mise à jour profil :", updates);
  try {
    const response = await axiosInstance.put("/users/profile", updates, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Profil mis à jour :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "updateProfile");
  }
};

// -------------------- SHOUTS --------------------
export const createShout = async (token, data) => {
  console.log("[DEBUG] Création shout :", data);
  try {
    const response = await axiosInstance.post("/shouts", data, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Shout créé :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "createShout");
  }
};

export const getShouts = async (token) => {
  console.log("[DEBUG] Récupération shouts");
  try {
    const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    const response = await axiosInstance.get("/shouts", config);
    console.log("[DEBUG] Shouts récupérés :", response.data);
    return response.data?.data || response.data;
  } catch (error) {
    handleError(error, "getShouts");
  }
};

export const getUserShouts = async (token, userId) => {
  if (!userId) throw new Error("ID utilisateur manquant");
  console.log("[DEBUG] Récupération shouts utilisateur :", userId);
  try {
    const response = await axiosInstance.get(`/shouts/user/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Shouts utilisateur récupérés :", response.data);
    return response.data?.data || response.data;
  } catch (error) {
    handleError(error, "getUserShouts");
  }
};

// -------------------- RÉACTIONS --------------------
export const addReaction = async (token, shoutId, reactionType) => {
  if (!shoutId || !reactionType) throw new Error("Données incomplètes pour la réaction");
  console.log("[DEBUG] Ajout réaction :", shoutId, reactionType);
  try {
    const response = await axiosInstance.post(
      `/shouts/${shoutId}/reaction`,
      { reactionType },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Réaction ajoutée :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "addReaction");
  }
};

// -------------------- POSTS --------------------
export const createPost = async (token, file, { caption = "", hashtags = [], emotions = [] }) => {
  if (!file) throw new Error("Fichier manquant");
  console.log("[DEBUG] Création post avec fichier :", file.name);
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("caption", caption.trim());
    formData.append("hashtags", JSON.stringify(hashtags.map(h => h.trim()).filter(Boolean)));
    formData.append("emotions", JSON.stringify(emotions.map(e => e.trim()).filter(Boolean)));

    const response = await axiosInstance.post("/posts", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
        Authorization: `Bearer ${token}`,
      },
    });
    console.log("[DEBUG] Post créé :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "createPost");
  }
};

export const getPosts = async (token) => {
  console.log("[DEBUG] Récupération posts");
  try {
    const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    const response = await axiosInstance.get("/posts", config);
    console.log("[DEBUG] Posts récupérés :", response.data);
    return response.data?.data || response.data;
  } catch (error) {
    handleError(error, "getPosts");
  }
};

export const getUserPosts = async (token, userId) => {
  if (!userId) throw new Error("ID du user manquant");
  console.log("[DEBUG] Récupération posts utilisateur :", userId);
  try {
    const response = await axiosInstance.get(`/posts/user/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Posts utilisateur récupérés :", response.data);
    return response.data?.data || response.data;
  } catch (error) {
    handleError(error, "getUserPosts");
  }
};

// -------------------- CHAT CONFIDENTIEL --------------------
export const fetchMessages = async (token, pairId) => {
  if (!pairId) throw new Error("ID du pair manquant");
  console.log("[DEBUG] Fetch messages pair :", pairId);
  try {
    const response = await axiosInstance.get(`/confide/${pairId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Messages récupérés :", response.data);
    return response.data || [];
  } catch (error) {
    handleError(error, "fetchMessages");
  }
};

export const sendMessageToPeer = async (token, { receiverId, text }) => {
  if (!receiverId || !text) throw new Error("Message ou destinataire manquant");
  console.log("[DEBUG] Envoi message à :", receiverId, text);
  try {
    const response = await axiosInstance.post(
      `/confide/send`,
      { receiverId, text },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Message envoyé :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "sendMessageToPeer");
  }
};

// -------------------- ANONYMAT --------------------
export const requestAnonymityAPI = async (token, messageId) => {
  if (!messageId) throw new Error("ID du message manquant");
  console.log("[DEBUG] Demande anonymat pour :", messageId);
  try {
    const response = await axiosInstance.post(
      `/confide/anonymity/request`,
      { messageId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Anonymat demandé :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "requestAnonymityAPI");
  }
};

export const revealAnonymityAPI = async (token, messageId) => {
  if (!messageId) throw new Error("ID du message manquant");
  console.log("[DEBUG] Révélation anonymat pour :", messageId);
  try {
    const response = await axiosInstance.post(
      `/confide/anonymity/reveal`,
      { messageId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Anonymat révélé :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "revealAnonymityAPI");
  }
};

// -------------------- CONNECT / RESPOND / PENDING --------------------
export const connectToPeer = async (token, data) => {
  console.log("[DEBUG] Connexion au pair avec :", data);
  try {
    const response = await axiosInstance.post("/confide/connect", data, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Pair connecté :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "connectToPeer");
  }
};

export const respondToRequest = async (token, { senderId, accept }) => {
  if (!senderId) throw new Error("ID de l'expéditeur manquant");
  console.log("[DEBUG] Réponse à la demande :", senderId, accept);
  try {
    const response = await axiosInstance.post(
      "/confide/respond",
      { senderId, accept },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Réponse envoyée :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "respondToRequest");
  }
};

export const getPendingRequests = async (token) => {
  console.log("[DEBUG] Récupération demandes en attente");
  try {
    const response = await axiosInstance.get("/confide/pending", {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[DEBUG] Demandes récupérées :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "getPendingRequests");
  }
};

// ✅ POLLING MISE À JOUR
export const checkPendingRequest = async (token) => {
  try {
    const response = await getPendingRequests(token);
    const request = Array.isArray(response.requests) ? response.requests[0] : null;
    return {
      pending: !!request,
      accepted: request?.accepted || false,
      pair: request?.pair || null,
    };
  } catch (error) {
    console.warn("[DEBUG] Pas de demande en attente :", error);
    return { pending: false, accepted: false, pair: null };
  }
};

export default axiosInstance;
