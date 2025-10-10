import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  // Affiche un chargement pendant la récupération du profil
  if (loading) return <div className="text-center mt-10">Chargement...</div>;

  // Redirige vers login si pas connecté
  if (!user) return <Navigate to="/login" replace />;

  return children;
};

export default ProtectedRoute;
