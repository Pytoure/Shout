import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getShouts, addReaction } from "../services/api";
import { useSwipeable } from "react-swipeable";

// --- Mappings émotion / couleurs ---
const emotionColors = {
  amour: "bg-pink-100 border-pink-400",
  coeur_brise: "bg-red-100 border-red-400",
  joie: "bg-yellow-100 border-yellow-400",
  tristesse: "bg-blue-100 border-blue-400",
  depression: "bg-indigo-100 border-indigo-400",
  colere: "bg-orange-100 border-orange-400",
  jalousie: "bg-fuchsia-100 border-fuchsia-400",
  stress: "bg-purple-100 border-purple-400",
  nostalgie: "bg-teal-100 border-teal-400",
  solitude: "bg-gray-100 border-gray-400",
  surprise: "bg-purple-200 border-purple-500",
  humour: "bg-yellow-200 border-yellow-400",
  peur: "bg-indigo-200 border-indigo-500",
  degout: "bg-green-100 border-green-400",
  autre: "bg-gray-100 border-gray-400",
};

const emotionLabels = {
  amour: "Amour ❤️",
  joie: "Joie 😊",
  humour: "Humour 🤣",
  coeur_brise: "Cœur brisé 💔",
  tristesse: "Tristesse 😢",
  depression: "Dépression 😔",
  colere: "Colère 😡",
  jalousie: "Jalousie 😠",
  stress: "Stress 😖",
  nostalgie: "Nostalgie 😌",
  solitude: "Solitude 😔",
  surprise: "Surprise 😲",
  peur: "Peur 😨",
  degout: "Dégoût 🤢",
  autre: "Autre 🤷",
};

const reactionsList = [
  { type: "like", label: "Like ❤️" },
  { type: "empathie", label: "Empathie 🤗" },
  { type: "compassion", label: "Compassion 😢" },
  { type: "soutien", label: "Soutien 👊" },
];

// --- Fonction pour nettoyer tout HTML ---
const cleanHTML = (html) => {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || "";
};

const ShoutDetail = () => {
  const { id } = useParams();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [shouts, setShouts] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pulseReaction, setPulseReaction] = useState(null);
  const containerRef = useRef();

  // Charger tous les shouts
  useEffect(() => {
    const fetchShouts = async () => {
      try {
        const data = await getShouts(token);
        setShouts(data);
        const index = data.findIndex((s) => s._id === id);
        setCurrentIndex(index >= 0 ? index : 0);
      } catch (err) {
        console.error(err);
      }
    };
    fetchShouts();
  }, [id, token]);

  // Gestion des réactions
  const handleReactionClick = (shoutId, type) => {
    setShouts((prev) =>
      prev.map((s) => {
        if (s._id !== shoutId) return s;

        const reactions = { ...s.reactions };
        Object.keys(reactions).forEach((rType) => {
          reactions[rType] = reactions[rType]?.filter((uid) => uid !== user._id) || [];
        });

        const alreadyReacted = reactions[type]?.includes(user._id);
        if (!alreadyReacted) {
          reactions[type] = reactions[type]
            ? [...reactions[type], user._id]
            : [user._id];
        }

        return { ...s, reactions };
      })
    );

    setPulseReaction(type);
    setTimeout(() => setPulseReaction(null), 300);
    addReaction(token, shoutId, type).catch((err) => console.error(err));
  };

  const userReaction = (shout) => {
    for (let r of reactionsList) {
      if (shout.reactions?.[r.type]?.includes(user._id)) return r.type;
    }
    return null;
  };

  const handlers = useSwipeable({
    onSwipedLeft: () =>
      currentIndex < shouts.length - 1 && setCurrentIndex(currentIndex + 1),
    onSwipedRight: () =>
      currentIndex > 0 && setCurrentIndex(currentIndex - 1),
    preventDefaultTouchmoveEvent: true,
    trackMouse: true,
  });

  if (!shouts.length)
    return (
      <div className="flex items-center justify-center min-h-screen text-gray-600">
        Chargement des shouts...
      </div>
    );

  const shout = shouts[currentIndex];
  const currentReaction = userReaction(shout);

  return (
    <div
      {...handlers}
      ref={containerRef}
      className="w-full min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4"
    >
      {/* Bouton retour */}
      <button
        onClick={() => navigate("/profile")}
        className="absolute top-6 left-4 z-50 px-3 py-1 bg-white bg-opacity-80 rounded-full shadow hover:bg-opacity-100 transition"
      >
        ← Profil
      </button>

      {/* Shout principal */}
      <div
        className={`w-full max-w-md h-[70vh] p-4 sm:p-6 rounded-2xl shadow-lg border relative flex flex-col justify-between transition-colors duration-500 overflow-hidden ${
          emotionColors[shout.emotion] || "bg-white border-gray-200"
        }`}
      >
        {/* Date et émotion */}
        <div className="absolute top-4 left-4 text-xs text-gray-700">
          {new Date(shout.createdAt).toLocaleDateString()}
        </div>
        <div className="absolute top-4 right-4">
          <span className="px-3 py-1 bg-white rounded-full text-xs font-semibold shadow">
            {emotionLabels[shout.emotion] || "Autre 🤷"}
          </span>
        </div>

        {/* Contenu du shout */}
        <div className="overflow-y-auto flex-1 mb-16 mt-8">
          {shout.media && (
            <div className="w-full h-2/3 mb-4 flex justify-center items-center">
              {shout.media.endsWith(".mp4") ? (
                <video controls className="w-full h-full object-cover rounded-xl">
                  <source src={shout.media} type="video/mp4" />
                </video>
              ) : (
                <img
                  src={shout.media}
                  alt="shout"
                  onError={(e) => (e.target.src = "/default-media.png")}
                  className="w-full h-full object-cover rounded-xl"
                />
              )}
            </div>
          )}
          <p className="text-gray-800 text-base sm:text-lg text-center whitespace-pre-wrap break-words">
            {cleanHTML(shout.content)}
          </p>
        </div>

        {/* Réactions */}
        <div className="absolute bottom-4 left-0 w-full px-2 flex justify-around">
          {reactionsList.map((r) => (
            <button
              key={r.type}
              onClick={() => handleReactionClick(shout._id, r.type)}
              className={`flex flex-col items-center px-3 py-1 border rounded-md text-sm transition ${
                currentReaction === r.type || pulseReaction === r.type
                  ? "bg-blue-400 text-white animate-pulse"
                  : "bg-white border-gray-300 hover:bg-gray-200"
              }`}
            >
              <span className="font-medium">{r.label}</span>
              <span className="text-xs mt-1">
                {shout.reactions?.[r.type]?.length || 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Navigation entre shouts */}
      <div className="flex justify-between w-full max-w-md mt-4">
        <button
          onClick={() => currentIndex > 0 && setCurrentIndex(currentIndex - 1)}
          disabled={currentIndex === 0}
          className={`flex-1 mr-2 py-2 rounded-full text-white font-semibold transition ${
            currentIndex === 0
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          ← Précédent
        </button>
        <button
          onClick={() =>
            currentIndex < shouts.length - 1 && setCurrentIndex(currentIndex + 1)
          }
          disabled={currentIndex === shouts.length - 1}
          className={`flex-1 ml-2 py-2 rounded-full text-white font-semibold transition ${
            currentIndex === shouts.length - 1
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          Suivant →
        </button>
      </div>
    </div>
  );
};

export default ShoutDetail;
