import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";

const Navbar = () => {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);

  // Détecter le scroll pour rendre la navbar plus dense au défilement
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { name: "Accueil", path: "/", color: "hover:text-blue-500" },
    { name: "Me confier", path: "/MeConfier", color: "hover:text-pink-500" },
    { name: "Créer", path: "/CreateShout", color: "hover:text-green-500" },
    { name: "Studio", path: "/Upload", color: "hover:text-amber-500" },
  ];

  return (
    <nav className={`
      fixed top-0 left-0 w-full z-[100] transition-all duration-500 px-6 py-4
      ${scrolled ? "lg:py-3" : "lg:py-6"}
    `}>
      <div className={`
        mx-auto max-w-7xl flex items-center justify-between transition-all duration-500
        ${scrolled 
          ? "bg-white/70 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.05)] border border-white/40 px-8 py-3 rounded-[24px]" 
          : "bg-transparent px-4 py-2 rounded-none"}
      `}>
        
        {/* Logo Stylisé */}
        <Link to="/" className="flex items-center group">
          <span className="text-3xl font-black text-[#081C44] tracking-tighter transition-transform group-hover:scale-105">
            Shout<span className="text-blue-500">.</span>
          </span>
        </Link>

        {/* Liens Desktop - Cachés sur mobile (car on utilise le BottomNav) */}
        <div className="hidden lg:flex items-center space-x-8">
          {navLinks.map((link) => {
            const active = location.pathname === link.path;
            return (
              <Link
                key={link.name}
                to={link.path}
                className={`relative text-sm font-bold tracking-tight transition-all duration-300 ${
                  active ? "text-[#081C44]" : "text-slate-500 " + link.color
                }`}
              >
                {link.name}
                {active && (
                  <motion.div 
                    layoutId="navUnderline"
                    className="absolute -bottom-1 left-0 w-full h-[2px] bg-blue-500 rounded-full"
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* Bouton Profil / CTA */}
        <div className="flex items-center gap-4">
          <Link 
            to="/profile"
            className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-tr from-slate-100 to-slate-200 border border-white shadow-inner overflow-hidden hover:scale-110 transition-transform"
          >
            <div className="w-full h-full bg-[#081C44]/5 flex items-center justify-center text-slate-400">
               {/* Icône de profil simple */}
               <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
               </svg>
            </div>
          </Link>
          
          {/* Menu Mobile Burger (très discret) */}
          <button className="lg:hidden p-2 text-[#081C44]">
             <div className="w-6 h-[2px] bg-current mb-1.5 rounded-full"></div>
             <div className="w-4 h-[2px] bg-current rounded-full ml-auto"></div>
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;