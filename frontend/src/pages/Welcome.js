import React from "react";
import { useNavigate } from "react-router-dom";

const Welcome = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-100 to-indigo-50 px-4">
      {/* Logo / Titre animé */}
      <h1 className="text-6xl md:text-7xl font-extrabold text-blue-600 mb-6 animate-bounce">
        Shout
      </h1>

      {/* Sous-titre */}
      <p className="text-center text-lg md:text-xl text-gray-700 mb-10 max-w-xl animate-fadeIn">
        Exprime-toi librement, reste anonyme et connecte-toi autrement.
      </p>

      {/* Illustration */}
      <div className="mb-10">
        <img
          src="https://cdn-icons-png.flaticon.com/512/2910/2910760.png"
          alt="Chat Illustration"
          className="w-40 md:w-56 animate-pulse"
        />
      </div>

      {/* Boutons */}
      <div className="flex flex-col sm:flex-row gap-4">
        <button
          onClick={() => navigate("/login")}
          className="px-10 py-3 bg-blue-600 text-white rounded-xl shadow-lg hover:bg-blue-700 transform hover:scale-105 transition"
        >
          Connexion
        </button>

        <button
          onClick={() => navigate("/register")}
          className="px-10 py-3 border border-blue-600 text-blue-600 rounded-xl shadow-lg hover:bg-blue-100 transform hover:scale-105 transition"
        >
          S'inscrire
        </button>
      </div>

      {/* Footer minimal */}
      <p className="text-gray-500 text-sm mt-10">
        &copy; {new Date().getFullYear()} Shout. Tous droits réservés.
      </p>
    </div>
  );
};

export default Welcome;