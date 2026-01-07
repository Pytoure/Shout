import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

const Welcome = () => {
  const navigate = useNavigate();

  return (
    // Utilisation de h-screen dynamique pour mobile (évite le bug de la barre d'adresse)
    <div className="relative min-h-[100dvh] w-full flex items-center justify-center overflow-hidden bg-[#F0F7FF] py-12 lg:py-0">
      
      {/* Background : On réduit la taille des blobs sur mobile pour ne pas saturer l'écran */}
      <div className="absolute top-[-5%] left-[-10%] w-[70%] lg:w-[50%] h-[40%] bg-blue-200 rounded-full mix-blend-multiply filter blur-[80px] lg:blur-[120px] opacity-40 animate-blob"></div>
      <div className="absolute bottom-[-5%] right-[-10%] w-[70%] lg:w-[50%] h-[40%] bg-sky-100 rounded-full mix-blend-multiply filter blur-[80px] lg:blur-[120px] opacity-40 animate-blob animation-delay-2000"></div>

      <main className="relative z-10 w-full max-w-7xl px-6 flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-12 lg:gap-8">
        
        {/* Section Texte : Ajustement des tailles pour Mobile */}
        <div className="flex-1 text-center lg:text-left order-2 lg:order-1">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <span className="inline-block px-4 py-1.5 mb-4 lg:mb-6 text-[10px] lg:text-sm font-bold tracking-[0.2em] text-blue-600 uppercase bg-blue-50/50 backdrop-blur-sm rounded-full border border-blue-100">
              L'expression sans entraves
            </span>
            
            {/* Taille adaptative : text-6xl sur mobile, 9xl sur desktop */}
            <h1 className="text-6xl md:text-8xl lg:text-9xl font-black text-[#081C44] tracking-tighter leading-[0.9] mb-6">
              Shout<span className="text-blue-500">.</span>
            </h1>
            
            <p className="text-lg md:text-xl lg:text-2xl text-slate-600 font-light max-w-md md:max-w-xl mx-auto lg:mx-0 leading-relaxed mb-8 lg:mb-12">
              Un sanctuaire numérique pour votre esprit. Partagez sans peur, et retrouvez la sérénité du lien véritable.
            </p>
          </motion.div>

          {/* Boutons : Full width sur petit mobile pour une meilleure ergonomie (Thumb-friendly) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 justify-center lg:justify-start">
            <button
              onClick={() => navigate("/register")}
              className="group relative px-10 py-5 bg-[#081C44] text-white rounded-2xl lg:rounded-full font-bold transition-all hover:shadow-2xl active:scale-95 text-lg"
            >
              <span className="relative z-10">Commencer l'aventure</span>
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl lg:rounded-full" />
            </button>

            <button
              onClick={() => navigate("/login")}
              className="px-10 py-5 bg-white/60 backdrop-blur-lg border border-white text-[#081C44] rounded-2xl lg:rounded-full font-bold hover:bg-white/80 transition-all active:scale-95 text-lg shadow-sm"
            >
              Se reconnecter
            </button>
          </div>
        </div>

        {/* Section Visuelle : Mise en avant sur mobile */}
        <motion.div 
          className="flex-1 relative w-full max-w-[320px] md:max-w-[450px] lg:max-w-[500px] aspect-square order-1 lg:order-2"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1 }}
        >
          {/* L'effet de vitre arrière est réduit sur mobile pour plus de clarté */}
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-400/20 to-transparent rounded-[40px] lg:rounded-[60px] transform rotate-3 lg:rotate-6 border border-white/20 backdrop-blur-2xl"></div>
          
          <img
            src="/shout.vision.png" 
            alt="Shout Vision"
            className="relative z-10 w-full h-full object-cover rounded-[35px] lg:rounded-[48px] shadow-2xl transform -rotate-3 hover:rotate-0 transition-transform duration-1000"
          />

          {/* Badge : On le rend plus petit sur mobile */}
          <motion.div 
            className="absolute -bottom-4 -right-4 lg:-bottom-6 lg:-left-6 z-20 bg-white/90 backdrop-blur-md p-4 lg:p-6 rounded-2xl lg:rounded-3xl shadow-xl flex items-center gap-3 lg:gap-4"
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
             <div className="w-10 h-10 lg:w-12 lg:h-12 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-5 h-5 lg:w-6 lg:h-6"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
             </div>
             <div className="text-left">
               <p className="text-xs lg:text-sm font-bold text-slate-800 uppercase tracking-tighter">100% Anonyme</p>
               <p className="hidden md:block text-[10px] lg:text-xs text-slate-500">Liberté totale garantie.</p>
             </div>
          </motion.div>
        </motion.div>
      </main>

      {/* Footer : Discret mais présent */}
      <footer className="absolute bottom-6 w-full text-center px-6 opacity-40">
        <p className="text-[10px] lg:text-xs font-semibold tracking-[0.3em] uppercase text-slate-500 italic">
          Shout — Human First Social Media
        </p>
      </footer>
    </div>
  );
};

export default Welcome;