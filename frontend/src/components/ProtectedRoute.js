// src/components/ProtectedRoute.js
import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children }) => {
  const { user } = useAuth(); // ✅ on utilise le hook fourni

  // Si l'utilisateur n'est pas connecté, on le redirige vers /login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Si l'utilisateur est connecté, on l'autorise à accéder à la page
  return children;
};

export default ProtectedRoute;