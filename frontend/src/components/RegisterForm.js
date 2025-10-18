// src/pages/RegisterForm.js
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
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
        state: { message: "Compte créé avec succès, connectez-vous !" },
      });
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'inscription.");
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
          Rejoins la communauté, partage librement et reste toi-même.
        </p>
      </div>

      {/* Section droite (formulaire) */}
      <div className="w-full max-w-sm bg-white rounded-xl shadow-md p-6 space-y-5">
        {error && (
          <p className="text-red-500 text-center font-medium">{error}</p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            name="username"
            placeholder="Nom d'utilisateur"
            value={formData.username}
            onChange={handleChange}
            required
            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
          />

          <input
            type="text"
            name="emailOrPhone"
            placeholder="Email ou numéro de téléphone"
            value={formData.emailOrPhone}
            onChange={handleChange}
            required
            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
          />

          <div className="flex gap-3">
            <input
              type="date"
              name="birthDate"
              value={formData.birthDate}
              onChange={handleChange}
              required
              className="w-1/2 p-3 border border-gray-300 rounded-md text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
            />
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-1/2 p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
            >
              <option value="homme">Homme</option>
              <option value="femme">Femme</option>
              <option value="autre">Autre</option>
            </select>
          </div>

          <input
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Mot de passe"
            value={formData.password}
            onChange={handleChange}
            required
            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1877f2]"
          />

          <div className="flex items-center text-sm text-gray-600">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={() => setShowPassword(!showPassword)}
              className="accent-[#1877f2] mr-2"
            />
            <label>Afficher le mot de passe</label>
          </div>

          <button
            disabled={loading}
            type="submit"
            className="w-full bg-[#42b72a] text-white py-3 rounded-md font-semibold text-lg hover:bg-[#36a420] transition-all duration-200"
          >
            {loading ? "Création du compte..." : "Créer un compte"}
          </button>
        </form>

        <div className="border-t border-gray-300 my-4"></div>

        <button
          onClick={() => navigate("/login")}
          className="w-full bg-[#1877f2] text-white py-3 rounded-md font-semibold hover:bg-[#166fe5] transition-all duration-200"
        >
          Se connecter à un compte existant
        </button>
      </div>

      {/* Footer */}
      <p className="absolute bottom-4 text-gray-500 text-sm">
        &copy; {new Date().getFullYear()} Shout. Tous droits réservés.
      </p>
    </div>
  );
};

export default RegisterForm;
