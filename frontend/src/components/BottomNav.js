import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { AiFillHome, AiOutlinePlus, AiOutlineHome } from "react-icons/ai";
import { FaPlayCircle, FaRegPlayCircle } from "react-icons/fa";
import { RiQuillPenLine, RiQuillPenFill } from "react-icons/ri";
import { CgProfile } from "react-icons/cg";
import { motion } from "framer-motion";

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  const NavItem = ({ icon: Icon, activeIcon: ActiveIcon, label, path, color }) => {
    const active = isActive(path);
    return (
      <button
        onClick={() => navigate(path)}
        className="relative flex flex-col items-center justify-center w-12 h-12 group transition-all"
      >
        <motion.div
          whileTap={{ scale: 0.8 }}
          className={`${active ? color : "text-slate-400"} transition-colors duration-300`}
        >
          {active ? <ActiveIcon size={26} /> : <Icon size={26} />}
        </motion.div>
        
        {/* Indicateur de point actif "Apple Style" */}
        {active && (
          <motion.div 
            layoutId="bubble"
            className="absolute -bottom-1 w-1 h-1 bg-current rounded-full"
          />
        )}
      </button>
    );
  };

  return (
    <div className="fixed bottom-0 left-0 w-full px-6 pb-6 pt-2 z-[100] pointer-events-none">
      <motion.nav 
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        className="
          mx-auto max-w-[440px] pointer-events-auto
          bg-[#081C44]/80 backdrop-blur-2xl 
          border border-white/10 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]
          rounded-[32px] px-2 py-3
          flex justify-between items-center relative
        "
      >
        {/* Groupe Gauche */}
        <div className="flex flex-1 justify-around items-center">
          <NavItem 
            Icon={AiOutlineHome} 
            ActiveIcon={AiFillHome} 
            label="Accueil" 
            path="/landing" 
            color="text-blue-400" 
          />
          <NavItem 
            Icon={FaRegPlayCircle} 
            ActiveIcon={FaPlayCircle} 
            label="Vidéos" 
            path="/videos" 
            color="text-red-400" 
          />
        </div>

        {/* Bouton Central Créer : "The Diamond" */}
        <div className="relative px-2">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => navigate("/Upload")}
            className="
              w-14 h-14 
              bg-gradient-to-tr from-blue-600 to-sky-400
              rounded-[22px] shadow-[0_10px_20px_rgba(56,189,248,0.4)]
              flex items-center justify-center text-white
              border border-white/20 rotate-45
            "
          >
            <AiOutlinePlus size={28} className="-rotate-45" />
          </motion.button>
        </div>

        {/* Groupe Droite */}
        <div className="flex flex-1 justify-around items-center">
          <NavItem 
            Icon={RiQuillPenLine} 
            ActiveIcon={RiQuillPenFill} 
            label="Shouter" 
            path="/CreateShout" 
            color="text-green-400" 
          />
          <NavItem 
            Icon={CgProfile} 
            ActiveIcon={CgProfile} 
            label="Profil" 
            path="/profile" 
            color="text-indigo-400" 
          />
        </div>
      </motion.nav>
    </div>
  );
};

export default BottomNav;