import axios from "axios";
import { toast } from "react-toastify";

// --- CONFIGURATION DE BASE ---
const API_URL = process.env.REACT_APP_API_URL
  ? process.env.REACT_APP_API_URL.replace(/\/$/, "")
  : "https://shout-backend.onrender.com/api";

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 10 * 60 * 1000,
  headers: { "Content-Type": "application/json" },
  withCredentials: false,
});

// --- GESTION DES ERREURS --- 
const handleError = (error, context = "") => {
  if (!error.response) {
    toast.error(`Erreur réseau (${context})`);
    console.error(`[${context}] Erreur réseau :`, error);
    throw new Error("Erreur réseau : impossible de joindre le serveur");
  }
  toast.error(`Erreur API (${context})`);
  console.error(`[${context}] Erreur API :`, error.response.data);
  throw new Error(error.response.data?.message || `Erreur dans ${context}`);
};

// --- AUTH ---
export const registerUser = async (data) => {
  if (!data) throw new Error("Données manquantes pour l'inscription");
  try { const res = await axiosInstance.post("/auth/register", data); return res.data; }
  catch (err) { handleError(err, "registerUser"); }
};

export const loginUser = async (data) => {
  if (!data) throw new Error("Données manquantes pour la connexion");
  try { const res = await axiosInstance.post("/auth/login", data); return res.data; }
  catch (err) { handleError(err, "loginUser"); }
};

export const getProfile = async (token) => {
  if (!token) throw new Error("Token manquant");
  try { const res = await axiosInstance.get("/users/profile", { headers: { Authorization: `Bearer ${token}` }}); return res.data; }
  catch (err) { handleError(err, "getProfile"); }
};

export const updateProfile = async (token, updates) => {
  if (!token) throw new Error("Token manquant");
  if (!updates) throw new Error("Mises à jour manquantes");
  try { const res = await axiosInstance.put("/users/profile", updates, { headers: { Authorization: `Bearer ${token}` }}); return res.data; }
  catch (err) { handleError(err, "updateProfile"); }
};

// --- SHOUTS ---
export const createShout = async (token, data) => {
  if (!token || !data) throw new Error("Données ou token manquants pour créer un shout");
  try { const res = await axiosInstance.post("/shouts", data, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" }}); return res.data; }
  catch (err) { handleError(err, "createShout"); }
};

export const getShouts = async (token) => {
  try { const config = token ? { headers: { Authorization: `Bearer ${token}` }} : {}; const res = await axiosInstance.get("/shouts", config); return res.data?.data || res.data; }
  catch (err) { handleError(err, "getShouts"); }
};

export const getUserShouts = async (token, userId) => {
  if (!token) throw new Error("Token manquant");
  if (!userId) throw new Error("ID utilisateur manquant");
  try { const res = await axiosInstance.get(`/shouts/user/${userId}`, { headers: { Authorization: `Bearer ${token}` }}); return res.data?.data || res.data; }
  catch (err) { handleError(err, "getUserShouts"); }
};

// --- POSTS ---
export const createPost = async (token, file, options = {}) => {
  if (!token) throw new Error("Token manquant");
  if (!file) throw new Error("Fichier manquant");
  const { caption = "", tags = [], emotions = [], onUploadProgress } = options;
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("caption", caption.trim());
    if (tags.length) formData.append("tags", JSON.stringify(tags));
    if (emotions.length) formData.append("emotions", JSON.stringify(emotions));
    const res = await axiosInstance.post("/posts", formData, { headers: { "Content-Type": "multipart/form-data", Authorization: `Bearer ${token}` }, onUploadProgress });
    return res.data;
  } catch (err) { handleError(err, "createPost"); }
};

export const getPosts = async (token) => {
  try { const config = token ? { headers: { Authorization: `Bearer ${token}` }} : {}; const res = await axiosInstance.get("/posts", config); return Array.isArray(res.data) ? res.data : res.data?.data || []; }
  catch (err) { handleError(err, "getPosts"); }
};

export const getUserPosts = async (token, userId) => {
  if (!token) throw new Error("Token manquant");
  if (!userId) throw new Error("ID utilisateur manquant");
  try { const res = await axiosInstance.get(`/posts/user/${userId}`, { headers: { Authorization: `Bearer ${token}` }}); return Array.isArray(res.data) ? res.data : res.data?.data || []; }
  catch (err) { handleError(err, "getUserPosts"); }
};

// --- REACTIONS ---
export const reactToPost = async (token, postId, type) => {
  if (!token || !postId || !type) throw new Error("Données manquantes pour la réaction");
  try { const res = await axiosInstance.post("/posts/react", { postId, type }, { headers: { Authorization: `Bearer ${token}` }}); return res.data; }
  catch (err) { handleError(err, "reactToPost"); }
};

// --- FOLLOW ---
export const toggleFollowUser = async (token, userId) => {
  if (!token || !userId) throw new Error("Données manquantes pour follow/unfollow");
  try { const res = await axiosInstance.post(`/posts/follow/${userId}`, {}, { headers: { Authorization: `Bearer ${token}` }}); return res.data; }
  catch (err) { handleError(err, "toggleFollowUser"); }
};

// alias et utilitaires front
export const addReaction = reactToPost;
export const followUser = async (token, userId) => toggleFollowUser(token, userId);
export const unfollowUser = async (token, userId) => toggleFollowUser(token, userId);

// --- CHAT CONFIDENTIEL ---
export const fetchMessages = async (token, pairId) => {
  console.log("[API] fetchMessages", { token, pairId });
  if (!token || !pairId) throw new Error("Données manquantes pour fetch messages");
  try {
    const res = await axiosInstance.get(`/confide/messages/${pairId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("[API] fetchMessages réponse:", res.data);
    return res.data?.messages || res.data || [];
  } catch (err) {
    handleError(err, "fetchMessages");
  }
};

export const sendMessageToPeer = async (token, { receiverId, text }) => {
  console.log("[API] sendMessageToPeer", { receiverId, text });
  if (!token || !receiverId || !text) throw new Error("Données manquantes pour send message");
  try { 
    const res = await axiosInstance.post(
      `/confide/send`, 
      { receiverId, text }, 
      { headers: { Authorization: `Bearer ${token}` }}
    ); 
    console.log("[API] sendMessageToPeer réponse:", res.data);
    return res.data; 
  } catch (err) { handleError(err, "sendMessageToPeer"); }
};

// --- ANONYMAT ---
export const requestAnonymityAPI = async (token, roomId) => {
  console.log("[API] requestAnonymityAPI", { roomId });
  if (!token || !roomId) throw new Error("Données manquantes pour request anonymity");
  try { 
    const res = await axiosInstance.post(
      `/confide/anonymity/request`, 
      { roomId }, 
      { headers: { Authorization: `Bearer ${token}` }}
    ); 
    console.log("[API] requestAnonymityAPI réponse:", res.data);
    return res.data; 
  } catch (err) { handleError(err, "requestAnonymityAPI"); }
};

export const revealAnonymityAPI = async (token, roomId) => {
  console.log("[API] revealAnonymityAPI", { roomId });
  if (!token || !roomId) throw new Error("Données manquantes pour reveal anonymity");
  try { 
    const res = await axiosInstance.post(
      `/confide/anonymity/reveal`, 
      { roomId }, 
      { headers: { Authorization: `Bearer ${token}` }}
    ); 
    console.log("[API] revealAnonymityAPI réponse:", res.data);
    return res.data; 
  } catch (err) { handleError(err, "revealAnonymityAPI"); }
};

// --- CONNECT / RESPOND / PENDING ---
export const connectToPeer = async (token, data) => {
  console.log("[API] connectToPeer", data);
  if (!token || !data) throw new Error("Données manquantes pour connectToPeer");
  try { 
    const res = await axiosInstance.post("/confide/connect", data, { headers: { Authorization: `Bearer ${token}` }}); 
    console.log("[API] connectToPeer réponse:", res.data);
    return res.data; 
  } catch (err) { handleError(err, "connectToPeer"); }
};

export const respondToRequest = async (token, { senderId, accept }) => {
  console.log("[API] respondToRequest", { senderId, accept });
  if (!token || !senderId || accept === undefined) throw new Error("Données manquantes pour respondToRequest");
  try { 
    const res = await axiosInstance.post("/confide/respond", { senderId, accept }, { headers: { Authorization: `Bearer ${token}` }}); 
    console.log("[API] respondToRequest réponse:", res.data);
    return res.data; 
  } catch (err) { handleError(err, "respondToRequest"); }
};

// --- PENDING REQUESTS ---
export const getPendingRequests = async (token) => {
  if (!token) throw new Error("Token manquant pour getPendingRequests");
  try {
    const res = await axiosInstance.get("/confide/pending", {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  } catch (err) {
    handleError(err, "getPendingRequests");
    return { requests: [] };
  }
};
// --- NOTIFICATIONS ---
export const markNotificationRead = async (token, notificationId) => {
  if (!token || !notificationId) throw new Error("Données manquantes pour markNotificationRead");
  try {
    const res = await axiosInstance.put(
      `/notifications/${notificationId}/read`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return res.data;
  } catch (err) {
    handleError(err, "markNotificationRead");
  }
};

export default axiosInstance;
