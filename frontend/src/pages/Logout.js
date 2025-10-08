import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Logout = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Supprime la session ou le token (selon ton système)
    localStorage.removeItem("user"); // exemple si tu stockes l'utilisateur
    localStorage.removeItem("token"); // exemple si tu stockes un token JWT

    // Redirige vers la page d'accueil après logout
    navigate("/", { replace: true });
  }, [navigate]);

  return (
    <div className="flex justify-center items-center h-screen">
      <p className="text-xl font-semibold">Déconnexion en cours...</p>
    </div>
  );
};

export default Logout;