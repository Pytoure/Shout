import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion"; // Pour l'aspect haut de gamme
import { registerUser } from "../services/api";

const RegisterForm = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: "",
    emailOrPhone: "",
    birthDate: "",
    gender: "homme",
    password: "",
  });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await registerUser(formData);
      navigate("/login", {
        state: { message: "Bienvenue dans l'aventure ! Connectez-vous." },
      });
    } catch (err) {
      setError(err.response?.data?.message || "Une ombre au tableau... Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#F0F7FF] overflow-hidden px-6 py-12">
      
      {/* Éléments de design organiques en arrière-plan */}
      <div className="absolute top-[-10%] left-[-5%] w-[60%] h-[60%] bg-blue-100 rounded-full mix-blend-multiply filter blur-[120px] opacity-40"></div>
      <div className="absolute bottom-[5%] right-[-5%] w-[40%] h-[40%] bg-sky-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-30 animate-pulse"></div>

      <div className="relative z-10 w-full max-w-6xl flex flex-col lg:flex-row items-center gap-12 lg:gap-24">
        
        {/* Branding & Message de bienvenue */}
        <motion.div 
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
          className="hidden lg:block flex-1"
        >
          <span className="text-blue-600 font-bold tracking-[0.2em] uppercase text-sm mb-4 block">Nouveau départ</span>
          <h1 className="text-8xl font-black text-[#081C44] tracking-tighter leading-tight mb-6">
            Libérez votre <span className="text-blue-500 italic">voix.</span>
          </h1>
          <p className="text-xl text-slate-500 font-light max-w-md">
            Rejoignez un espace où l'anonymat protège votre sincérité. Simple, pur et bienveillant.
          </p>
        </motion.div>

        {/* Card de formulaire Style "Premium Glass" */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[500px] bg-white/80 backdrop-blur-3xl border border-white/60 rounded-[40px] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.08)] p-8 md:p-12"
        >
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-[#081C44]">Créer un compte</h2>
            <p className="text-slate-500 mt-2">C'est le moment de briller.</p>
          </div>

          {error && (
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="p-4 bg-red-50 text-red-500 rounded-2xl mb-6 text-sm font-medium border border-red-100">
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="group">
              <input
                type="text"
                name="username"
                placeholder="Nom d'utilisateur"
                value={formData.username}
                onChange={handleChange}
                required
                className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all placeholder:text-slate-400"
              />
            </div>

            <input
              type="text"
              name="emailOrPhone"
              placeholder="Email ou téléphone"
              value={formData.emailOrPhone}
              onChange={handleChange}
              required
              className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all placeholder:text-slate-400"
            />

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="text-[10px] uppercase tracking-widest text-slate-400 ml-4 mb-1 block">Naissance</label>
                <input
                  type="date"
                  name="birthDate"
                  value={formData.birthDate}
                  onChange={handleChange}
                  required
                  className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all text-slate-600"
                />
              </div>
              <div className="flex-1">
                <label className="text-[10px] uppercase tracking-widest text-slate-400 ml-4 mb-1 block">Genre</label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all text-slate-600 appearance-none"
                >
                  <option value="homme">Homme</option>
                  <option value="femme">Femme</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
            </div>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Mot de passe confidentiel"
                value={formData.password}
                onChange={handleChange}
                required
                className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all placeholder:text-slate-400"
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-5 top-4 text-slate-400 hover:text-blue-500 transition-colors"
              >
                {showPassword ? "Masquer" : "Afficher"}
              </button>
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full mt-4 bg-[#081C44] text-white py-5 rounded-[20px] font-bold text-lg hover:bg-[#0c2a66] hover:shadow-2xl hover:shadow-blue-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-70"
            >
              {loading ? (
                <span className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
              ) : "Commencer l'expérience"}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-slate-500 text-sm">
              Déjà membre ?{" "}
              <button 
                onClick={() => navigate("/login")}
                className="text-blue-600 font-bold hover:underline underline-offset-4"
              >
                Se connecter
              </button>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default RegisterForm;