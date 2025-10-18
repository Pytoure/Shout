// src/pages/LoginForm.js
import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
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
      setError(err.response?.data?.message || "Adresse ou mot de passe incorrect.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row items-center justify-center bg-[#f0f2f5] px-6">
      {/* Section gauche (branding) */}
      <div className="flex flex-col items-start mb-10 md:mb-0 md:mr-16">
        <h1 className="text-[3rem] font-extrabold text-[#1877f2]">Shout</h1>
        <p className="text-gray-700 text-xl max-w-sm leading-snug">
          Exprime-toi librement, reste anonyme et connecte-toi autrement.
        </p>
      </div>

      {/* Section droite (formulaire) */}
      <div className="w-full max-w-sm bg-white rounded-xl shadow-md p-6 space-y-5">
        {location.state?.message && (
          <p className="text-green-600 text-center font-medium">
            {location.state.message}
          </p>
        )}
        {error && (
          <p className="text-red-500 text-center font-medium">{error}</p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            name="emailOrPhone"
            placeholder="Email ou numéro de téléphone"
            value={formData.emailOrPhone}
            onChange={handleChange}
            required
            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
          />
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Mot de passe"
            value={formData.password}
            onChange={handleChange}
            required
            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
          />

          <div className="flex items-center justify-between text-sm text-gray-600">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={() => setShowPassword(!showPassword)}
                className="accent-[#1877f2]"
              />
              <span>Afficher le mot de passe</span>
            </label>
            <span
              className="text-[#1877f2] hover:underline cursor-pointer"
              onClick={() => alert("Fonction à venir")}
            >
              Mot de passe oublié ?
            </span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1877f2] text-white py-3 rounded-md font-semibold text-lg hover:bg-[#166fe5] transition-all duration-200"
          >
            {loading ? "Connexion..." : "Se connecter"}
          </button>
        </form>

        <div className="border-t border-gray-300 my-4"></div>

        <button
          onClick={() => navigate("/register")}
          className="w-full bg-[#42b72a] text-white py-3 rounded-md font-semibold hover:bg-[#36a420] transition-all duration-200"
        >
          Créer un nouveau compte
        </button>
      </div>

      {/* Footer bas */}
      <p className="absolute bottom-4 text-gray-500 text-sm">
        &copy; {new Date().getFullYear()} Shout. Tous droits réservés.
      </p>
    </div>
  );
};

export default LoginForm;
