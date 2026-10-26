import axios from "axios";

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
  return config;
});

http.interceptors.response.use(
  (res) => res.data,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? "Le serveur met du temps à répondre, réessaie"
        : !error.response
        ? "Connexion impossible. Vérifie ta connexion internet."
        : "Une erreur est survenue");

    // Session expirée : on prévient l'AuthContext (sauf pendant la connexion).
    if (status === 401 && !error.config?.url?.startsWith("/auth/")) {
      window.dispatchEvent(new Event("shout:unauthorized"));
    }
    const err = new Error(message);
    err.status = status;
    return Promise.reject(err);
  }
);

const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};

// ---------------- AUTH ----------------
export const authApi = {
  register: (data) => http.post("/auth/register", data),
  login: (data) => http.post("/auth/login", data),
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
};

// ---------------- SHOUTS ----------------
export const shoutsApi = {
  feed: (params) => http.get(`/shouts${qs(params)}`),
  byUser: (userId, params) => http.get(`/shouts/user/${userId}${qs(params)}`),
  get: (id) => http.get(`/shouts/${id}`),
  create: (formData) => http.post("/shouts", formData, { timeout: 120000 }),
  react: (id, type) => http.post(`/shouts/react/${id}`, { reactionType: type }),
  remove: (id) => http.delete(`/shouts/${id}`),
};

// ---------------- POSTS (photos / vidéos) ----------------
export const postsApi = {
  feed: (params) => http.get(`/posts${qs(params)}`),
  byUser: (userId) => http.get(`/posts/user/${userId}`),
  get: (id) => http.get(`/posts/${id}`),
  create: (formData, onUploadProgress) =>
    http.post("/posts", formData, { timeout: 10 * 60 * 1000, onUploadProgress }),
  react: (postId, type) => http.post("/posts/react", { postId, type }),
  remove: (id) => http.delete(`/posts/${id}`),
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
