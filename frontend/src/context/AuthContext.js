import React, { createContext, useContext, useState, useEffect } from "react";
import { getProfile } from "../services/api";
import socket from "../services/socket"; // ton socket.js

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

  // Initialisation du profil
  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const data = await getProfile(token);
          if (data) setUser(data);
        } catch (err) {
          console.warn("Impossible de récupérer le profil :", err.message);
        }
      }
      setLoading(false);
    };
    initAuth();
  }, [token]);

  // ⚡ Connexion Socket.IO dès que l'utilisateur est présent
  useEffect(() => {
    if (user) {
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", user);

      // Optionnel : gérer déconnexion automatique au logout
      return () => {
        // Ne pas déconnecter si tu veux que le socket reste actif
        // socket.disconnect();
      };
    }
  }, [user]);

  const login = (userData, tokenData) => {
    setUser(userData);
    setToken(tokenData);
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("token", tokenData);

    // Connecter le socket immédiatement après login
    if (!socket.connected) socket.connect();
    socket.emit("userConnected", userData);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    // ⚠️ déconnecte le socket uniquement si tu veux fermer la session
    socket.disconnect();
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
      {children}

      {/* Overlay loader transparent */}
      {loading && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-40 z-50 pointer-events-none">
          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
