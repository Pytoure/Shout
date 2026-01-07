import React from "react";
import Navbar from "./Navbar";
import BottomNav from "./BottomNav";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "react-router-dom";

const Layout = ({ children }) => {
  const location = useLocation();
  
  // Vérifier si on est sur la Landing pour adapter le comportement
  const isLanding = location.pathname === "/" || location.pathname === "/landing";

  return (
    // min-h-[100dvh] est crucial pour le mobile
    <div className="relative min-h-[100dvh] flex flex-col bg-[#F8FAFC] selection:bg-blue-100 selection:text-blue-900 overflow-x-hidden">
      
      {/* 1. Background Fixe Organique (Z-index 0) */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[70%] h-[60%] bg-blue-100/30 rounded-full filter blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-5%] right-[-5%] w-[60%] h-[50%] bg-sky-100/30 rounded-full filter blur-[100px]"></div>
      </div>

      {/* 2. Navbar (Desktop) - On la cache ou on l'adapte si besoin */}
      <Navbar />

      {/* 3. Conteneur Principal */}
      <main className="relative z-10 flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            /* LOGIQUE DE MARGE :
               - Si c'est la Landing : Pas de marges, pas de max-width (Plein écran total)
               - Sinon : Marges standards pour les pages classiques (Profil, Création, etc.)
            */
            className={`flex-1 w-full mx-auto ${
              isLanding 
                ? "h-[100dvh]" 
                : "max-w-7xl px-4 sm:px-6 lg:px-8 mt-20 lg:mt-28 pb-32 lg:pb-12"
            }`}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* 4. Navigation Basse (Mobile) */}
      <div className="fixed bottom-0 left-0 right-0 z-[100] lg:hidden">
        <BottomNav />
      </div>

    </div>
  );
};

export default Layout;