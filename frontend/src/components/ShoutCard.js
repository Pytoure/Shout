// src/components/ShoutCard.js
import React from "react";
import { Card, CardContent } from "./ui/Card";

// 🎨 Couleurs émotions (à garder identiques à Profile.js)
const emotionColors = {
  amour: "bg-pink-300 border-pink-400",
  coeur_brise: "bg-red-300 border-red-400",
  joie: "bg-yellow-300 border-yellow-400",
  tristesse: "bg-blue-300 border-blue-400",
  depression: "bg-indigo-300 border-indigo-400",
  colere: "bg-orange-300 border-orange-400",
  jalousie: "bg-fuchsia-300 border-fuchsia-400",
  stress: "bg-purple-300 border-purple-400",
  nostalgie: "bg-teal-300 border-teal-400",
  solitude: "bg-gray-300 border-gray-400",
  surprise: "bg-purple-300 border-purple-400",
  humour: "bg-yellow-300 border-yellow-400",
  peur: "bg-indigo-300 border-indigo-400",
  degout: "bg-green-300 border-green-400",
  autre: "bg-gray-300 border-gray-400",
};

// 🏷️ Labels émotions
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

// 🔥 Réactions possibles
const reactionsList = [
  { type: "like", label: "Like 💖" },
  { type: "empathie", label: "Empathie 🤗" },
  { type: "compassion", label: "Compassion 😢" },
  { type: "soutien", label: "Soutien 👊" },
];

const ShoutCard = ({ shout, userId, handleReaction, pulseReaction }) => {
  const currentReaction = Object.keys(shout.reactions || {}).find((type) =>
    shout.reactions[type]?.includes(userId)
  );

  return (
    <Card className={`border ${emotionColors[shout.emotion] || ""}`}>
      {/* Contenu HTML TipTap */}
      <CardContent content={shout.content} />

      {/* Émotion et catégorie */}
      <div className="mt-2 text-sm text-gray-500 flex justify-between">
        <span>Émotion: {emotionLabels[shout.emotion] || "Autre 🤷"}</span>
        {shout.category && <span>Catégorie: {shout.category}</span>}
      </div>

      {/* Media (image ou vidéo) */}
      {shout.media && (
        <div className="mt-2">
          {shout.media.endsWith(".mp4") ? (
            <video
              controls
              className="rounded-xl w-full max-h-80 object-cover"
              preload="metadata"
            >
              <source src={shout.media} type="video/mp4" />
            </video>
          ) : (
            <img
              src={shout.media}
              alt="media"
              className="rounded-xl w-full max-h-80 object-cover"
              loading="lazy"
              onError={(e) => (e.target.src = "/default-media.png")}
            />
          )}
        </div>
      )}

      {/* Réactions */}
      <div className="flex flex-wrap items-center gap-1 mt-2">
        {reactionsList.map((reaction) => (
          <button
            key={reaction.type}
            onClick={() => handleReaction(shout._id, reaction.type)}
            className={`text-[10px] p-1 rounded transition flex-shrink-0 ${
              currentReaction === reaction.type || pulseReaction === reaction.type
                ? "bg-blue-400 text-white animate-pulse"
                : "hover:bg-gray-200"
            }`}
          >
            {reaction.label} {shout.reactions?.[reaction.type]?.length || 0}
          </button>
        ))}
      </div>
    </Card>
  );
};

export default ShoutCard;
