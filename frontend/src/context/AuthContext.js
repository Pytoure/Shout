import React, { createContext, useContext, useState, useEffect } from "react";
import { getProfile } from "../services/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem("user");
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem("token") || null);
  const [loading, setLoading] = useState(true);

  // 🔁 Vérifie le token et recharge le profil au démarrage
  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const data = await getProfile(token);
          console.log("[DEBUG] getProfile response :", data); // <-- LOG ajouté
          if (data) {
            setUser(data);
          } else {
            console.warn("⚠️ Token expiré ou profil introuvable");
          }
        } catch (err) {
          console.warn("⚠️ Impossible de récupérer le profil :", err.message);
        }
      }
      setLoading(false);
    };
    initAuth();
  }, [token]);

  const login = (userData, tokenData) => {
    setUser(userData);
    setToken(tokenData);
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("token", tokenData);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  if (loading) return <div className="text-center mt-10">Chargement...</div>;

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
