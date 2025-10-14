import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();

  // Ne bloque plus l'affichage avec un écran complet
  // L'overlay du loader est géré dans AuthProvider

  if (!user) return <Navigate to="/login" replace />;

  return children;
};

export default ProtectedRoute;
