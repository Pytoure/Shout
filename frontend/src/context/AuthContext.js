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

 const normalizeUser = (u) => ({
  ...u,
  id: u._id, // garantit que `user.id` existe
});

useEffect(() => {
  const initAuth = async () => {
    if (token) {
      try {
        const data = await getProfile(token);
        if (data) setUser(normalizeUser(data));
      } catch (err) {
        console.warn("Impossible de récupérer le profil :", err.message);
      }
    }
    setLoading(false);
  };
  initAuth();
}, [token]);

const login = (userData, tokenData) => {
  const normalized = normalizeUser(userData);
  setUser(normalized);
  setToken(tokenData);
  localStorage.setItem("user", JSON.stringify(normalized));
  localStorage.setItem("token", tokenData);
};


  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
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
