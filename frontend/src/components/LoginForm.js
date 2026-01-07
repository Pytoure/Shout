import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion"; // Pour l'élégance
import { useAuth } from "../context/AuthContext";
import { loginUser } from "../services/api";

const LoginForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [formData, setFormData] = useState({ emailOrPhone: "", password: "" });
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
      const data = await loginUser(formData);
      localStorage.setItem("userId", data.user.id);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("token", data.token);
      login(data.user, data.token);
      navigate("/Videos");
    } catch (err) {
      setError(err.response?.data?.message || "Identifiants incorrects.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#F0F7FF] overflow-hidden px-6">
      
      {/* Background Ambiancé (Rappel de la Welcome Page) */}
      <div className="absolute top-[-20%] right-[-10%] w-[70%] h-[70%] bg-blue-100 rounded-full mix-blend-multiply filter blur-[120px] opacity-60 animate-pulse"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-sky-100 rounded-full mix-blend-multiply filter blur-[100px] opacity-60"></div>

      <div className="relative z-10 w-full max-w-5xl flex flex-col lg:flex-row items-center gap-16">
        
        {/* Côté Branding - Invisible sur petit mobile pour focus sur le form */}
        <motion.div 
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          className="hidden lg:flex flex-col flex-1 text-left"
        >
          <h1 className="text-8xl font-black text-[#081C44] tracking-tighter mb-4">Shout.</h1>
          <p className="text-2xl text-slate-600 font-light leading-relaxed">
            Heureux de vous revoir.<br/> 
            <span className="font-medium text-blue-500">Libérez vos pensées.</span>
          </p>
        </motion.div>

        {/* Le Formulaire de "Verre" */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[440px] bg-white/70 backdrop-blur-2xl border border-white/50 rounded-[40px] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)] p-10"
        >
          <h2 className="text-3xl font-bold text-[#081C44] mb-2">Connexion</h2>
          <p className="text-slate-500 mb-8 text-sm">Entrez vos identifiants pour accéder au flux.</p>

          <AnimatePresence>
            {(error || location.state?.message) && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className={`p-4 rounded-2xl mb-6 text-sm font-medium ${error ? "bg-red-50 text-red-600" : "bg-green-50 text-green-600"}`}
              >
                {error || location.state.message}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <input
                type="text"
                name="emailOrPhone"
                placeholder="Email ou téléphone"
                value={formData.emailOrPhone}
                onChange={handleChange}
                required
                className="w-full px-6 py-4 bg-white/50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div className="relative space-y-1">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Mot de passe"
                value={formData.password}
                onChange={handleChange}
                required
                className="w-full px-6 py-4 bg-white/50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all placeholder:text-slate-400"
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-4 text-slate-400 hover:text-blue-500 transition-colors"
              >
                {showPassword ? "Cacher" : "Voir"}
              </button>
            </div>

            <div className="flex items-center justify-end">
              <button 
                type="button"
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                onClick={() => alert("Fonction à venir")}
              >
                Mot de passe oublié ?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#081C44] text-white py-4 rounded-2xl font-bold text-lg hover:shadow-xl hover:bg-[#0c2a66] active:scale-95 transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-blue-900/10"
            >
              {loading ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : "Se connecter"}
            </button>
          </form>

          <div className="relative my-10">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200"></div></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-transparent px-2 text-slate-400">Nouveau sur Shout ?</span></div>
          </div>

          <button
            onClick={() => navigate("/register")}
            className="w-full py-4 border-2 border-slate-200 text-[#081C44] rounded-2xl font-bold hover:bg-slate-50 transition-all active:scale-95"
          >
            Créer un compte libre
          </button>
        </motion.div>
      </div>

      <p className="absolute bottom-8 text-slate-400 text-xs font-medium tracking-widest uppercase">
        &copy; {new Date().getFullYear()} Shout — Privacy First Social Media
      </p>
    </div>
  );
};

export default LoginForm;