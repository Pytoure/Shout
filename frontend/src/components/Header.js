import React from "react";
import { useNavigate } from "react-router-dom";
import { RiQuillPenLine } from "react-icons/ri";
import { BsChatHeart } from "react-icons/bs";
import { CgProfile } from "react-icons/cg";

const Header = () => {
  const navigate = useNavigate();

  return (
    <header className="flex justify-between items-center px-4 py-3 bg-white shadow-md fixed top-0 left-0 right-0 z-50">
      <h1 className="text-2xl font-bold text-blue-600">Shout</h1>
      <div className="flex space-x-6">
        <button
          onClick={() => navigate("/MeConfier")}
          className="flex flex-col items-center"
        >
          <BsChatHeart className="text-2xl text-pink-500" />
          <span className="text-xs text-gray-700 mt-1">Me confier</span>
        </button>
        <button
          onClick={() => navigate("/CreateShout")}
          className="flex flex-col items-center"
        >
          <RiQuillPenLine className="text-2xl text-green-500" />
          <span className="text-xs text-gray-700 mt-1">Créer</span>
        </button>
        <button
          onClick={() => navigate("/profile")}
          className="flex flex-col items-center"
        >
          <CgProfile className="text-2xl text-indigo-500" />
          <span className="text-xs text-gray-700 mt-1">Profil</span>
        </button>
      </div>
    </header>
  );
};

export default Header;
