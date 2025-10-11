import axios from "axios";
import { toast } from "react-toastify";

// --- Configuration de base ---
const API_URL = process.env.REACT_APP_API_URL
  ? process.env.REACT_APP_API_URL.replace(/\/$/, "")
  : "https://shout-backend.onrender.com";

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
  withCredentials: false,
});

// --- Gestion d'erreurs ---
const handleError = (error, context = "") => {
  if (!error.response) {
    console.error(`[${context}] Erreur réseau :`, error);
    toast.error(`Erreur réseau (${context})`);
    throw new Error("Erreur réseau : impossible de joindre le serveur");
  }
  console.error(`[${context}] Erreur API :`, error.response.data);
  toast.error(`Erreur API (${context})`);
  throw new Error(error.response.data?.message || `Erreur dans ${context}`);
};

// --- AUTH ---
export const registerUser = async (data) => {
  try {
    const response = await axiosInstance.post("/auth/register", data);
    return response.data;
  } catch (error) {
    handleError(error, "registerUser");
  }
};

export const loginUser = async (data) => {
  try {
    const response = await axiosInstance.post("/auth/login", data);
    return response.data;
  } catch (error) {
    handleError(error, "loginUser");
  }
};

export const getProfile = async (token) => {
  try {
    const response = await axiosInstance.get("/users/profile", {
      headers: { Authorization: `Bearer ${token}` },
    });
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

// -------------------- FOLLOW / UNFOLLOW --------------------
export const followUser = async (token, userId) => {
  if (!userId) throw new Error("ID utilisateur manquant");
  try {
    const response = await axiosInstance.post(
      `/users/${userId}/follow`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Utilisateur suivi :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "followUser");
  }
};

export const unfollowUser = async (token, userId) => {
  if (!userId) throw new Error("ID utilisateur manquant");
  try {
    const response = await axiosInstance.post(
      `/users/${userId}/unfollow`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("[DEBUG] Utilisateur non suivi :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "unfollowUser");
  }
};

// -------------------- POSTS --------------------
export const createPost = async (
  token,
  file,
  { caption = "", tags = [], emotions = [], onUploadProgress } = {}
) => {
  if (!file) throw new Error("Fichier manquant");
  if (!token) throw new Error("Token manquant");

  console.log("[DEBUG] Upload du post :", file.name);
  console.log("[DEBUG] Tags :", tags);
  console.log("[DEBUG] Emotions :", emotions);

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("caption", caption.trim());

    if (tags.length > 0) formData.append("tags", JSON.stringify(tags));
    if (emotions.length > 0) formData.append("emotions", JSON.stringify(emotions));

    const response = await axiosInstance.post("/posts", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
        Authorization: `Bearer ${token}`,
      },
      onUploadProgress,
    });

    if (!response?.data?._id) {
      throw new Error("Erreur serveur : post non créé");
    }

    console.log("[DEBUG] Post créé :", response.data);
    return response.data;
  } catch (error) {
    handleError(error, "createPost");
    throw error;
  }
};

// -------------------- RÉCUPÉRATION --------------------
export const getPosts = async (token) => {
  try {
    const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    const response = await axiosInstance.get("/posts", config);
    return Array.isArray(response.data)
      ? response.data
      : response.data?.data || [];
  } catch (error) {
    handleError(error, "getPosts");
    throw error;
  }
};

export const getUserPosts = async (token, userId) => {
  if (!userId) throw new Error("ID utilisateur manquant");
  if (!token) throw new Error("Token manquant");

  try {
    const response = await axiosInstance.get(`/posts/user/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return Array.isArray(response.data)
      ? response.data
      : response.data?.data || [];
  } catch (error) {
    handleError(error, "getUserPosts");
    throw error;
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
