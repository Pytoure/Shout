import React from "react";
import Navbar from "./Navbar";
import BottomNav from "./BottomNav";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "react-router-dom";

const Layout = ({ children }) => {
  const location = useLocation();

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-[#F0F7FF] selection:bg-blue-100 selection:text-blue-900">
      
      {/* 1. Background Fixe Organique (Assure la continuité visuelle entre les pages) */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[70%] h-[60%] bg-blue-100/40 rounded-full filter blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-5%] right-[-5%] w-[60%] h-[50%] bg-sky-100/40 rounded-full filter blur-[100px]"></div>
      </div>

      {/* 2. Navigation Haute (Desktop Focus) */}
      <Navbar />

      {/* 3. Conteneur Principal avec Transitions de Page */}
      <main className="relative z-10 flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            /* Ajustement des marges :
               lg:mt-24 -> Espace pour la Navbar Desktop
               mt-20 -> Espace pour le logo Mobile
               pb-32 -> Espace généreux pour que le contenu ne soit pas caché par la BottomNav flottante
            */
            className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-20 lg:mt-28 pb-32 lg:pb-12"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* 4. Navigation Basse (Mobile Focus) */}
      <div className="lg:hidden">
        <BottomNav />
      </div>

      {/* 5. Éléments de confort (Optionnel : Scroll to top ou indicateur d'état) */}
    </div>
  );
};

export default Layout;