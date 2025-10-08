// src/pages/EditProfile.js
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { useAuth } from "../context/AuthContext";
import { getProfile, updateProfile } from "../services/api";

// Liste d’avatars humains style Bitmoji (tu peux en ajouter autant que tu veux)
const predefinedAvatars = [
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Amelia",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Sophia",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Isabella",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Ethan",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Noah",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=James",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Ava",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Mia",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Lucas",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Oliver",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Emma",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=William",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Charlotte",
  "https://api.dicebear.com/6.x/adventurer/svg?seed=Benjamin",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Liam",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Katherine",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Christian",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Leo",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Sara",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Christopher",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Wyatt",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Brian",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Riley",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Vivian",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Alexander",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Nolan",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Jude",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Emery",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Avery",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Destiny",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Kimberly",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Ryker",
  "https://api.dicebear.com/9.x/adventurer/svg?seed=Amaya",
];

const EditProfile = () => {
  const navigate = useNavigate();
  const { token } = useAuth();

  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showAvatars, setShowAvatars] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const profileData = await getProfile(token);
        setUsername(profileData.username || "");
        setBio(profileData.bio || "");
        setPreview(profileData.avatar || null);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger le profil.");
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [token]);

  // Upload d'une image perso
  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validation taille
    if (file.size > 2 * 1024 * 1024) {
      return alert("L'image ne doit pas dépasser 2 Mo.");
    }

    // Validation type
    if (!file.type.startsWith("image/")) {
      return alert("Le fichier doit être une image.");
    }

    setAvatar(file);
    setPreview(URL.createObjectURL(file));
    setShowAvatars(false);
  };

  // Sélection d'un avatar prédéfini
  const handleSelectAvatar = (url) => {
    setPreview(url);
    setAvatar(null);
    setShowAvatars(false);
  };

  // Supprimer avatar actuel
  const handleRemoveAvatar = () => {
    setPreview(null);
    setAvatar(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("username", username);
      formData.append("bio", bio);

      if (avatar) {
        formData.append("avatar", avatar);
      } else if (preview) {
        formData.append("avatarUrl", preview);
      }

      await updateProfile(token, formData);
      setSuccess("Profil mis à jour avec succès !");
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Erreur lors de la mise à jour du profil.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-600">
        Chargement...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 bg-white shadow-md px-4 py-3 flex items-center gap-4 z-50">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 transition"
          aria-label="Retour"
        >
          <AiOutlineArrowLeft className="text-2xl text-gray-700" />
        </button>
        <h1 className="text-2xl font-extrabold text-blue-600">Modifier le profil</h1>
      </header>

      {/* Formulaire */}
      <main className="flex-1 flex flex-col items-center justify-start pt-24 px-4 pb-24">
        <div className="w-full max-w-md p-6 bg-white rounded-3xl shadow-lg flex flex-col gap-4">
          {error && <p className="text-red-500 text-center">{error}</p>}
          {success && <p className="text-green-500 text-center">{success}</p>}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col items-center relative">
              {preview ? (
                <img
                  src={preview}
                  alt="Aperçu avatar"
                  className="w-24 h-24 rounded-full object-cover mb-2 border-4 border-blue-300 cursor-pointer transition-transform duration-300 ease-in-out transform hover:scale-105"
                  onClick={() => fileInputRef.current.click()}
                />
              ) : (
                <div
                  className="w-24 h-24 rounded-full bg-gray-200 mb-2 flex items-center justify-center text-gray-500 cursor-pointer"
                  onClick={() => fileInputRef.current.click()}
                >
                  Avatar
                </div>
              )}

              {/* Bouton supprimer avatar */}
              {preview && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600 transition"
                  aria-label="Supprimer avatar"
                >
                  ✕
                </button>
              )}

              {/* Input caché */}
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleAvatarChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setShowAvatars(!showAvatars)}
                className="mt-2 px-3 py-1 bg-gradient-to-r from-pink-400 to-yellow-400 text-white text-sm font-semibold rounded-xl hover:scale-105 transition-transform"
              >
                🎨 Choisir un avatar
              </button>
            </div>

            {showAvatars && (
              <div className="grid grid-cols-3 gap-3 mt-4 max-h-64 overflow-y-auto p-2 border rounded-xl">
                {predefinedAvatars.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt="avatar option"
                    className={`w-16 h-16 rounded-full cursor-pointer border-2 transition-transform duration-200 ease-in-out ${
                      preview === url ? "border-blue-500 scale-105" : "border-transparent"
                    }`}
                    onClick={() => handleSelectAvatar(url)}
                  />
                ))}
              </div>
            )}

            <div className="flex flex-col">
              <label className="text-gray-700 font-semibold text-sm">Nom d'utilisateur</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-blue-400"
                required
              />
            </div>

            <div className="flex flex-col">
              <label className="text-gray-700 font-semibold text-sm">Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="p-3 rounded-xl border border-gray-300 resize-none focus:ring-2 focus:ring-blue-400"
                rows={4}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 rounded-2xl bg-gradient-to-br from-pink-500 to-yellow-400 text-white font-semibold hover:scale-105 transition-transform disabled:opacity-50"
            >
              {submitting ? "⏳ Enregistrement..." : "💾 Enregistrer"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default EditProfile;
