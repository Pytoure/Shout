import React, { createContext, useContext, useState, useEffect } from "react";
import { getProfile } from "../services/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem("user");
    return storedUser ? JSON.parse(storedUser) : null;
  });

  const [token, setToken] = useState(() => localStorage.getItem("token") || null);
  const [loading, setLoading] = useState(true);

  // --- ✅ Vérifie le token et recharge le profil au démarrage ---
  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const data = await getProfile(token);

          if (data) {
            setUser(data);
          } else {
            console.warn("⚠ Aucun profil renvoyé par l'API, token probablement expiré.");
            setUser(null);
          }
        } catch (err) {
          console.warn("⚠ Impossible de récupérer le profil :", err.message);
          // On ne fait PAS logout ici pour éviter la redirection forcée
          setUser(null);
        }
      }
      setLoading(false);
    };
    initAuth();
  }, [token]);

  // --- ✅ Connexion réussie ---
  const login = (userData, tokenData) => {
    setUser(userData);
    setToken(tokenData);
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("token", tokenData);
  };

  // --- ✅ Déconnexion manuelle ---
  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  // --- ✅ Chargement pendant la vérification du token ---
  if (loading) return <div className="text-center mt-10">Chargement...</div>;

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// --- ✅ Hook personnalisé pour utiliser l'auth ---
export const useAuth = () => useContext(AuthContext);