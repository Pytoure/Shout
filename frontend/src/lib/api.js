import axios from "axios";
import { lang, t } from "../i18n";

// Accepte « https://hote » comme « https://hote/api » : toutes les routes du backend sont sous /api.
const RAW_API_URL = (process.env.REACT_APP_API_URL || "https://shout-backend.onrender.com").replace(/\/+$/, "");
export const API_URL = RAW_API_URL.endsWith("/api") ? RAW_API_URL : `${RAW_API_URL}/api`;
export const SOCKET_URL = (process.env.REACT_APP_BACKEND_URL || API_URL.replace(/\/api$/, "")).replace(/\/$/, "");

const TOKEN_KEY = "token";
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const http = axios.create({ baseURL: API_URL, timeout: 30000 });

http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers["X-Shout-Lang"] = lang;
  return config;
});

const RETRYABLE_STATUS = [502, 503, 504];
const MAX_RETRIES = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

http.interceptors.response.use(
  (res) => res.data,
  async (error) => {
    const config = error.config || {};
    const status = error.response?.status;

    // Lectures : nouvelles tentatives avec attente croissante (réseau instable, serveur qui se réveille).
    const retryable = !error.response || RETRYABLE_STATUS.includes(status);
    if (config.method === "get" && retryable && !config.noRetry && (config.__retries || 0) < MAX_RETRIES && navigator.onLine !== false) {
      config.__retries = (config.__retries || 0) + 1;
      await sleep(800 * 2 ** (config.__retries - 1));
      return http(config);
    }

    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? t("Le serveur met du temps à répondre, réessaie")
        : !error.response
        ? t("Connexion impossible. Vérifie ta connexion internet.")
        : t("Une erreur est survenue"));

    // Session expirée : on prévient l'AuthContext (sauf pendant la connexion).
    if (status === 401 && !config.url?.startsWith("/auth/")) {
      window.dispatchEvent(new Event("shout:unauthorized"));
    }
    // Compte suspendu ou désactivé par la modération : déconnexion avec explication.
    if (status === 403 && error.response?.data?.code === "account_blocked" && !config.url?.startsWith("/auth/")) {
      window.dispatchEvent(new CustomEvent("shout:unauthorized", { detail: { message } }));
    }
    const err = new Error(message);
    err.status = status;
    // Aucune réponse : hors ligne ou réseau coupé (la requête peut être mise en file d'attente).
    err.offline = !error.response;
    return Promise.reject(err);
  }
);

const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};

// ---------------- AUTH ----------------
export const authApi = {
  register: (data) => http.post("/auth/register", { ...data, language: lang, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  login: (data) => http.post("/auth/login", data),
  google: (data) => http.post("/auth/google", { ...data, language: lang, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  logout: (fcmToken) => http.post("/auth/logout", { fcmToken }),
};

// ---------------- UTILISATEURS ----------------
export const usersApi = {
  me: () => http.get("/users/profile"),
  get: (id) => http.get(`/users/${id}`),
  search: (q) => http.get(`/users/search${qs({ q })}`),
  update: (formData) => http.put("/users/profile", formData),
  toggleFollow: (id) => http.post(`/users/follow/${id}`),
  registerFcmToken: (token) => http.post("/users/fcm-token", { token }),
  testPush: () => http.post("/users/push-test"),
  updateSettings: (settings) => http.put("/users/settings", settings),
  setInterests: (data) => http.put("/users/interests", data),
  toggleBlock: (id) => http.post(`/users/block/${id}`),
  blocked: () => http.get("/users/blocked"),
};

// ---------------- SHOUTS ----------------
export const shoutsApi = {
  feed: (params) => http.get(`/shouts${qs(params)}`),
  byUser: (userId, params) => http.get(`/shouts/user/${userId}${qs(params)}`),
  get: (id) => http.get(`/shouts/${id}`),
  create: (formData) => http.post("/shouts", formData, { timeout: 120000 }),
  react: (id, type) => http.post(`/shouts/react/${id}`, { reactionType: type }),
  remove: (id) => http.delete(`/shouts/${id}`),
  toggleComments: (id) => http.post(`/shouts/${id}/comments-toggle`),
  resonance: (emotion) => http.get(`/shouts/resonance${qs({ emotion })}`),
};

// ---------------- MESSAGES VOCAUX ----------------
export const voiceApi = {
  upload: (file, seconds) => {
    const form = new FormData();
    form.append("audio", file);
    form.append("duration", String(seconds || 0));
    return http.post("/voice", form, { timeout: 60000 });
  },
};

// ---------------- CERCLES ----------------
export const circlesApi = {
  list: (params) => http.get(`/circles${qs(params)}`),
  create: (data) => http.post("/circles", data),
  get: (id) => http.get(`/circles/${id}`),
  update: (id, data) => http.patch(`/circles/${id}`, data),
  close: (id) => http.delete(`/circles/${id}`),
  join: (id) => http.post(`/circles/${id}/join`),
  leave: (id) => http.post(`/circles/${id}/leave`),
  messages: (id, params) => http.get(`/circles/${id}/messages${qs(params)}`),
  send: (id, data) => http.post(`/circles/${id}/messages`, data),
  removeMessage: (id, messageId) => http.delete(`/circles/${id}/messages/${messageId}`),
  moderate: (id, alias, action) => http.post(`/circles/${id}/members/${alias}/${action}`),
};

// ---------------- ÉCHOS (commentaires) ----------------
export const commentsApi = {
  list: (shoutId, params) => http.get(`/shouts/${shoutId}/comments${qs(params)}`),
  create: (shoutId, data) => http.post(`/shouts/${shoutId}/comments`, data),
  remove: (commentId) => http.delete(`/comments/${commentId}`),
};

// ---------------- SÉCURITÉ ----------------
export const reportsApi = {
  create: (data) => http.post("/reports", data),
};

// ---------------- CONSOLE D'ADMINISTRATION ----------------
export const adminApi = {
  overview: (days) => http.get(`/admin/overview${qs({ days })}`),
  realtime: () => http.get("/admin/realtime", { noRetry: true }),
  reports: (params) => http.get(`/admin/reports${qs(params)}`),
  resolveReport: (id, action, note) => http.post(`/admin/reports/${id}/resolve`, { action, note }),
  users: (params) => http.get(`/admin/users${qs(params)}`),
  user: (id) => http.get(`/admin/users/${id}`),
  suspend: (id, days, reason) => http.post(`/admin/users/${id}/suspend`, { days, reason }),
  restore: (id, reason) => http.post(`/admin/users/${id}/restore`, { reason }),
  hideAllContent: (id, reason) => http.post(`/admin/users/${id}/hide-content`, { reason }),
  setRole: (id, role) => http.post(`/admin/users/${id}/role`, { role }),
  content: (params) => http.get(`/admin/content${qs(params)}`),
  moderate: (type, id, action, reason) => http.post(`/admin/content/${type}/${id}/${action}`, { reason }),
  audit: (params) => http.get(`/admin/audit${qs(params)}`),
  system: () => http.get("/admin/system"),
  announcements: () => http.get("/admin/announcements"),
  announce: (data) => http.post("/admin/announcements", data),
};

// ---------------- HUMEUR (check-in privé) ----------------
export const moodApi = {
  checkin: (data) => http.post("/mood", data),
  list: (days) => http.get(`/mood${qs({ days })}`),
};

// ---------------- MESSAGERIE DIRECTE ----------------
export const conversationsApi = {
  list: (box) => http.get(`/conversations${qs({ box })}`),
  unread: () => http.get("/conversations/unread"),
  start: (userId) => http.post("/conversations", { userId }),
  get: (id) => http.get(`/conversations/${id}`),
  messages: (id, params) => http.get(`/conversations/${id}/messages${qs(params)}`),
  send: (id, text) => http.post(`/conversations/${id}/messages`, { text }),
  accept: (id) => http.post(`/conversations/${id}/accept`),
  remove: (id) => http.delete(`/conversations/${id}`),
  markRead: (id) => http.post(`/conversations/${id}/read`),
};

// ---------------- POSTS (photos / vidéos) ----------------
// ---------------- SIGNAUX DU FIL ----------------
export const feedApi = {
  notInterested: (kind, id) => http.post("/feed/not-interested", { kind, id }),
};

export const postsApi = {
  feed: (params) => http.get(`/posts${qs(params)}`),
  byUser: (userId) => http.get(`/posts/user/${userId}`),
  get: (id) => http.get(`/posts/${id}`),
  uploadSignature: () => http.post("/posts/upload-signature"),
  create: (data) => http.post("/posts", data),
  react: (postId, type) => http.post("/posts/react", { postId, type }),
  remove: (id) => http.delete(`/posts/${id}`),
  comments: (id, params) => http.get(`/posts/${id}/comments${qs(params)}`),
  comment: (id, content) => http.post(`/posts/${id}/comments`, { content }),
  removeComment: (commentId) => http.delete(`/posts/comments/${commentId}`),
};

// ---------------- CONFIDENCES ----------------
export const confideApi = {
  room: (roomId) => http.get(`/confide/rooms/${encodeURIComponent(roomId)}`),
};

// ---------------- NOTIFICATIONS ----------------
export const notificationsApi = {
  list: (params) => http.get(`/notifications${qs(params)}`),
  markRead: (id) => http.patch(`/notifications/${id}/read`),
  markAllRead: () => http.patch("/notifications/read-all"),
  remove: (id) => http.delete(`/notifications/${id}`),
};

export default http;
