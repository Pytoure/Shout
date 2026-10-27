import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { authApi, tokenStore, usersApi } from "../lib/api";
import { lang, t, timezone } from "../i18n";
import { clearCache } from "../lib/cache";

const AuthContext = createContext(null);
const USER_KEY = "user";

const normalizeUser = (u) => (u ? { ...u, _id: u._id || u.id, id: u._id || u.id } : null);

const readCachedUser = () => {
  try {
    return normalizeUser(JSON.parse(localStorage.getItem(USER_KEY)));
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => tokenStore.get());
  const [user, setUser] = useState(() => (tokenStore.get() ? readCachedUser() : null));
  // On n'affiche l'écran de chargement que si l'on n'a aucun profil en cache.
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get() && !readCachedUser()));

  const persistUser = useCallback((u) => {
    const normalized = normalizeUser(u);
    setUser(normalized);
    if (normalized) localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    else localStorage.removeItem(USER_KEY);
    return normalized;
  }, []);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem("userId");
    sessionStorage.removeItem("confideRoom");
    // Données hors ligne et actions en attente appartiennent au compte qui se déconnecte.
    clearCache();
    localStorage.removeItem("shout:outbox");
    setToken(null);
    setUser(null);
  }, []);

  const login = useCallback(
    ({ user: u, token: t }) => {
      tokenStore.set(t);
      setToken(t);
      persistUser(u);
    },
    [persistUser]
  );

  const logout = useCallback(async () => {
    const fcmToken = localStorage.getItem("fcmToken");
    authApi.logout(fcmToken).catch(() => {});
    import("../lib/push").then((m) => m.disablePush());
    clearSession();
  }, [clearSession]);

  const updateUser = useCallback((patch) => setUser((prev) => {
    const next = normalizeUser({ ...prev, ...patch });
    localStorage.setItem(USER_KEY, JSON.stringify(next));
    return next;
  }), []);

  // Rafraîchit le profil au démarrage / changement de session.
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    usersApi
      .me()
      .then((me) => {
        if (cancelled) return;
        persistUser(me);
        // Le serveur a besoin du fuseau et de la langue pour les rappels et les push.
        const s = me.settings || {};
        if (s.timezone !== timezone || s.language !== lang) {
          usersApi.updateSettings({ timezone, language: lang }).then((r) => persistUser({ ...me, settings: r.settings })).catch(() => {});
        }
      })
      .catch((err) => {
        if (!cancelled && err.status === 401) clearSession();
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, persistUser, clearSession]);

  // Mon nombre d'abonnements suit chaque abonnement / désabonnement, quel que soit l'écran.
  useEffect(() => {
    const onFollow = (e) => typeof e.detail?.followingCount === "number" && updateUser({ followingCount: e.detail.followingCount });
    window.addEventListener("shout:follow", onFollow);
    return () => window.removeEventListener("shout:follow", onFollow);
  }, [updateUser]);

  // Session expirée détectée par l'API.
  useEffect(() => {
    const onUnauthorized = (e) => {
      if (!tokenStore.get()) return;
      clearSession();
      const blocked = e.detail?.message;
      if (blocked) toast.error(blocked, { toastId: "account-blocked", autoClose: 8000 });
      else toast.info(t("Ta session a expiré, reconnecte-toi."), { toastId: "session-expired" });
    };
    window.addEventListener("shout:unauthorized", onUnauthorized);
    return () => window.removeEventListener("shout:unauthorized", onUnauthorized);
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, token, loading, isAuthenticated: Boolean(token && user), login, logout, updateUser }),
    [user, token, loading, login, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
