import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion"; // Pour des animations fluides "Apple-style"

const Welcome = () => {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-[#F0F7FF]">
      {/* Background Éléments Organiques (Effet de profondeur) */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-200 rounded-full mix-blend-multiply filter blur-[120px] opacity-50 animate-blob"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-sky-100 rounded-full mix-blend-multiply filter blur-[120px] opacity-50 animate-blob animation-delay-2000"></div>

      {/* Conteneur Principal */}
      <main className="relative z-10 w-full max-w-7xl px-6 flex flex-col lg:flex-row items-center justify-between gap-12">
        
        {/* Section Texte & Vision */}
        <div className="flex-1 text-center lg:text-left">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <span className="inline-block px-4 py-1.5 mb-6 text-sm font-medium tracking-wider text-blue-600 uppercase bg-blue-50 rounded-full border border-blue-100">
              L'expression sans entraves
            </span>
            <h1 className="text-7xl md:text-8xl lg:text-9xl font-black text-[#081C44] tracking-tighter leading-none mb-6">
              Shout<span className="text-blue-500">.</span>
            </h1>
            <p className="text-xl md:text-2xl text-slate-600 font-light max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              Un sanctuaire numérique pour votre esprit. Connectez-vous à l'essentiel, partagez sans peur, et retrouvez la sérénité du lien véritable.
            </p>
          </motion.div>

          {/* Boutons Premium */}
          <div className="mt-12 flex flex-col sm:flex-row items-center gap-6 justify-center lg:justify-start">
            <button
              onClick={() => navigate("/register")}
              className="group relative px-12 py-5 bg-[#081C44] text-white rounded-full font-bold overflow-hidden transition-all hover:shadow-[0_20px_40px_rgba(8,28,68,0.2)] active:scale-95"
            >
              <span className="relative z-10">Commencer l'aventure</span>
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>

            <button
              onClick={() => navigate("/login")}
              className="px-12 py-5 bg-white/40 backdrop-blur-md border border-white/60 text-[#081C44] rounded-full font-bold hover:bg-white/60 transition-all active:scale-95"
            >
              Se reconnecter
            </button>
          </div>
        </div>

        {/* Section Visuelle (L'image générée ira ici) */}
        <motion.div 
          className="flex-1 relative w-full max-w-[500px] aspect-square"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-400/20 to-transparent rounded-[60px] transform rotate-6 border border-white/20 backdrop-blur-3xl"></div>
          <img
            src="/shout.vision.png" 
            alt="Shout Vision"
            className="relative z-10 w-full h-full object-cover rounded-[48px] shadow-2xl transform -rotate-3 hover:rotate-0 transition-transform duration-700"
          />
          {/* Badge de bien-être */}
          <div className="absolute -bottom-6 -left-6 z-20 bg-white p-6 rounded-3xl shadow-xl flex items-center gap-4 animate-bounce-slow">
             <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
             </div>
             <div>
               <p className="text-sm font-bold text-slate-800">100% Anonyme</p>
               <p className="text-xs text-slate-500">Votre liberté est notre priorité.</p>
             </div>
          </div>
        </motion.div>
      </main>

      {/* Footer Mobile-Optimized */}
      <footer className="absolute bottom-8 w-full text-center px-6">
        <p className="text-slate-400 text-sm tracking-widest uppercase">
          &copy; {new Date().getFullYear()} — Designed for Human Connection
        </p>
      </footer>
    </div>
  );
};

export default Welcome;