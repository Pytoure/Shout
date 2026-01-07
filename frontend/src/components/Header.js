import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { RiQuillPenLine, RiHome4Line } from "react-icons/ri";
import { BsChatHeart } from "react-icons/bs";
import { CgProfile } from "react-icons/cg";
import { motion } from "framer-motion";

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Fonction pour vérifier si l'onglet est actif (style premium)
  const isActive = (path) => location.pathname === path;

  const NavItem = ({ icon: Icon, label, path, colorClass }) => (
    <button
      onClick={() => navigate(path)}
      className="relative flex flex-col lg:flex-row items-center gap-1 lg:gap-3 group px-4 py-2 transition-all"
    >
      <div className={`relative p-2 rounded-2xl transition-all duration-300 ${
        isActive(path) 
        ? `${colorClass} bg-opacity-10 scale-110` 
        : 'text-slate-400 group-hover:text-slate-600'
      }`}>
        <Icon size={24} />
        {isActive(path) && (
          <motion.div 
            layoutId="activeNav"
            className={`absolute inset-0 ${colorClass} bg-opacity-10 rounded-2xl -z-10`}
          />
        )}
      </div>
      <span className={`text-[10px] lg:text-sm font-bold tracking-tight transition-colors ${
        isActive(path) ? 'text-[#081C44]' : 'text-slate-400 group-hover:text-slate-600'
      }`}>
        {label}
      </span>
    </button>
  );

  return (
    <>
      {/* HEADER DESKTOP (Visible uniquement sur large écran) */}
      <header className="hidden lg:flex fixed top-0 left-0 right-0 h-20 items-center justify-between px-12 bg-white/70 backdrop-blur-xl border-b border-white/20 z-[100]">
        <h1 
          onClick={() => navigate("/")}
          className="text-3xl font-black text-[#081C44] cursor-pointer tracking-tighter"
        >
          Shout<span className="text-blue-500">.</span>
        </h1>

        <nav className="flex items-center space-x-2">
          <NavItem icon={RiHome4Line} label="Flux" path="/Videos" colorClass="text-blue-500" />
          <NavItem icon={BsChatHeart} label="Me confier" path="/MeConfier" colorClass="text-pink-500" />
          <NavItem icon={RiQuillPenLine} label="Créer" path="/CreateShout" colorClass="text-green-500" />
          <div className="h-6 w-[1px] bg-slate-200 mx-4" />
          <NavItem icon={CgProfile} label="Profil" path="/profile" colorClass="text-indigo-500" />
        </nav>
      </header>

      {/* MOBILE NAVIGATION (Tab Bar - Le standard Premium) */}
      {/* On cache le header classique en haut et on met la navigation en bas */}
      <nav className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-[400px] h-20 bg-[#081C44]/90 backdrop-blur-2xl rounded-[32px] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.3)] flex items-center justify-around px-4 z-[100]">
        <button onClick={() => navigate("/Videos")} className={`p-3 rounded-2xl ${isActive('/Videos') ? 'text-white bg-white/10' : 'text-slate-400'}`}>
          <RiHome4Line size={26} />
        </button>
        <button onClick={() => navigate("/MeConfier")} className={`p-3 rounded-2xl ${isActive('/MeConfier') ? 'text-pink-400 bg-pink-400/10' : 'text-slate-400'}`}>
          <BsChatHeart size={26} />
        </button>
        
        {/* Bouton central "Action" plus imposant */}
        <button 
          onClick={() => navigate("/CreateShout")} 
          className="relative -top-8 w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center shadow-xl shadow-blue-500/40 text-white border-4 border-[#F0F7FF]"
        >
          <RiQuillPenLine size={28} />
        </button>

        <button onClick={() => navigate("/profile")} className={`p-3 rounded-2xl ${isActive('/profile') ? 'text-indigo-400 bg-indigo-400/10' : 'text-slate-400'}`}>
          <CgProfile size={26} />
        </button>
        <button onClick={() => alert("Menu")} className="p-3 text-slate-400">
          <div className="w-6 h-[2px] bg-current mb-1" />
          <div className="w-4 h-[2px] bg-current" />
        </button>
      </nav>

      {/* HEADER MOBILE (Uniquement Logo pour le haut de page) */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 flex items-center justify-center bg-[#F0F7FF]/80 backdrop-blur-md z-[50]">
        <h1 className="text-2xl font-black text-[#081C44] tracking-tighter">Shout<span className="text-blue-500">.</span></h1>
      </header>
    </>
  );
};

export default Header;