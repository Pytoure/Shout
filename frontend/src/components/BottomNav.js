import React from "react";
import { useNavigate } from "react-router-dom";
import { AiFillHome, AiOutlinePlus } from "react-icons/ai";
import { FaPlayCircle } from "react-icons/fa";
import { RiQuillPenLine } from "react-icons/ri";
import { CgProfile } from "react-icons/cg";

// Composant réutilisable pour les icônes
const BottomIcon = ({ Icon, label, onClick, color, active = false }) => (
  <button
    onClick={onClick}
    className="flex flex-col items-center justify-center focus:outline-none"
    aria-label={label}
    type="button"
  >
    <Icon className={`text-2xl ${color || (active ? "text-blue-600" : "text-gray-700")}`} />
    <span className="text-[10px] text-gray-600 mt-1 hidden sm:block">{label}</span>
  </button>
);

const BottomNav = () => {
  const navigate = useNavigate();

  return (
    <nav className="fixed bottom-0 left-0 w-full bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-lg z-50">
      <div className="flex justify-between items-center py-3 px-6 relative">
        {/* Gauche */}
        <div className="flex space-x-8">
          <BottomIcon Icon={AiFillHome} label="Accueil" onClick={() => navigate("/landing")} color="text-blue-600" />
          <BottomIcon Icon={FaPlayCircle} label="Vidéos" onClick={() => navigate("/videos")} color="text-red-500" />
        </div>

        {/* Bouton central flottant */}
        <div className="absolute left-1/2 transform -translate-x-1/2 -translate-y-2">
          <button
            onClick={() => navigate("/Upload")}
            className="bg-gradient-to-br from-pink-500 to-yellow-400 p-3 rounded-full shadow-xl hover:scale-105 transition transform"
          >
            <AiOutlinePlus className="text-white text-xl" />
          </button>
        </div>

        {/* Droite */}
        <div className="flex space-x-8">
          <BottomIcon Icon={RiQuillPenLine} label="Shouter" onClick={() => navigate("/CreateShout")} color="text-green-500" />
          <BottomIcon Icon={CgProfile} label="Profil" onClick={() => navigate("/profile")} color="text-indigo-500" />
        </div>
      </div>
    </nav>
  );
};

export default BottomNav;
