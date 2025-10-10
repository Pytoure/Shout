// src/context/AuthContext.js
import React, { createContext, useContext, useState, useEffect } from "react";
import { getProfile } from "../services/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem("token") || null);
  const [loading, setLoading] = useState(true);

  // 🔁 Vérifie et restaure la session au démarrage
  useEffect(() => {
    const restoreSession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await getProfile(token);
        if (data) {
          setUser(data);
        } else {
          console.warn("⚠️ Token invalide ou expiré");
          logout();
        }
      } catch (err) {
        console.warn("⚠️ Erreur profil :", err.message);
        logout();
      } finally {
        setLoading(false);
      }
    };
    restoreSession();
  }, []); // ✅ pas de dépendance sur [token] pour éviter les recharges inutiles

  // ✅ Login (sauvegarde complète)
  const login = (userData, tokenData) => {
    setUser(userData);
    setToken(tokenData);
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("token", tokenData);
  };

  // ✅ Logout (suppression complète)
  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  if (loading) {
    return <div className="text-center mt-10">Chargement...</div>;
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
