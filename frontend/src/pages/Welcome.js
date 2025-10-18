import React from "react";
import { useNavigate } from "react-router-dom";

const Welcome = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#A0D8FF] to-[#E3F2FD] px-4">
      {/* Logo / Titre animé */}
      <div className="flex flex-col items-center">
        <img
          src="/Shout512.png"
          alt="Logo Shout"
          className="w-24 md:w-32 mb-4 animate-[pulse_2s_infinite]"
        />
        <h1 className="text-6xl md:text-7xl font-extrabold text-[#0D2D6B] mb-4 drop-shadow-lg animate-bounce">
          Shout
        </h1>
      </div>

      {/* Sous-titre */}
      <p className="text-center text-lg md:text-xl text-gray-700 mb-10 max-w-xl animate-fadeIn">
        Exprime-toi librement, reste anonyme et connecte-toi autrement.
      </p>

      {/* Illustration */}
      <div className="mb-10">
        <img
          src="https://cdn-icons-png.flaticon.com/512/2910/2910760.png"
          alt="Chat Illustration"
          className="w-40 md:w-56 animate-[pulse_3s_infinite]"
        />
      </div>

      {/* Boutons */}
      <div className="flex flex-col sm:flex-row gap-4">
        <button
          onClick={() => navigate("/login")}
          className="px-10 py-3 bg-[#0D2D6B] text-white rounded-2xl shadow-lg hover:bg-[#133C91] transform hover:scale-105 transition duration-200"
        >
          Connexion
        </button>

        <button
          onClick={() => navigate("/register")}
          className="px-10 py-3 border-2 border-[#0D2D6B] text-[#0D2D6B] rounded-2xl shadow-lg hover:bg-[#D9EDFF] transform hover:scale-105 transition duration-200"
        >
          S'inscrire
        </button>
      </div>

      {/* Footer minimal */}
      <p className="text-gray-600 text-sm mt-10">
        &copy; {new Date().getFullYear()} <span className="text-[#0D2D6B] font-semibold">Shout</span>. Tous droits réservés.
      </p>
    </div>
  );
};

export default Welcome;
