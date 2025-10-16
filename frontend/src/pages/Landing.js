// src/pages/Landing.js
import React, { useEffect, useState, useMemo, useRef } from "react";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import { BsChatHeart } from "react-icons/bs";
import { RiQuillPenLine } from "react-icons/ri";
import { CgProfile } from "react-icons/cg";
import { getShouts, addReaction, followUser, unfollowUser } from "../services/api";
import socket from "../services/socket";

/* 🎨 Couleurs et polices des émotions */
const emotionColors = {
  amour: { gradient: "from-pink-300 to-red-400", font: "font-serif", text: "text-gray-900" },
  coeur_brise: { gradient: "from-gray-300 to-gray-500", font: "font-sans", text: "text-gray-900" },
  joie: { gradient: "from-yellow-200 to-yellow-400", font: "font-sans", text: "text-gray-900" },
  tristesse: { gradient: "from-blue-200 to-blue-400", font: "font-serif", text: "text-gray-100" },
  depression: { gradient: "from-gray-700 to-black", font: "font-mono", text: "text-gray-300" },
  colere: { gradient: "from-red-400 to-red-600", font: "font-sans", text: "text-gray-900" },
  jalousie: { gradient: "from-green-200 to-green-400", font: "font-sans", text: "text-gray-900" },
  stress: { gradient: "from-purple-200 to-purple-400", font: "font-sans", text: "text-gray-900" },
  nostalgie: { gradient: "from-pink-100 to-purple-200", font: "font-serif", text: "text-gray-900" },
  solitude: { gradient: "from-gray-200 to-gray-400", font: "font-mono", text: "text-gray-900" },
  surprise: { gradient: "from-orange-200 to-orange-400", font: "font-sans", text: "text-gray-900" },
  humour: { gradient: "from-yellow-300 to-orange-300", font: "font-sans", text: "text-gray-900" },
  peur: { gradient: "from-indigo-200 to-indigo-400", font: "font-mono", text: "text-gray-900" },
  degout: { gradient: "from-green-300 to-green-500", font: "font-sans", text: "text-gray-900" },
  autre: { gradient: "from-gray-100 to-gray-300", font: "font-sans", text: "text-gray-900" },
};

/* 🏷 Labels des émotions */
const emotionLabels = {
  amour: "Amour ❤️",
  coeur_brise: "Cœur brisé 💔",
  joie: "Joie 😂",
  tristesse: "Tristesse 😢",
  depression: "Dépression 🖤",
  colere: "Colère 😡",
  jalousie: "Jalousie 😠",
  stress: "Stress 😰",
  nostalgie: "Nostalgie 🥀",
  solitude: "Solitude 🌌",
  surprise: "Surprise 😲",
  humour: "Humour 🤣",
  peur: "Peur 😱",
  degout: "Dégoût 🤢",
  autre: "Autre ✨",
};

/* 💬 Réactions */
const reactionsList = [
  { type: "like", label: "Like 💖" },
  { type: "empathie", label: "Empathie 🤗" },
  { type: "compassion", label: "Compassion 😢" },
  { type: "soutien", label: "Soutien 👊" },
];

/* 🔝 Header */
const Header = () => {
  const navigate = useNavigate();
  return (
    <header className="flex justify-between items-center px-4 py-3 bg-white shadow-md fixed top-0 left-0 right-0 z-50">
      <h1 className="text-2xl font-bold text-blue-600">Shout</h1>
      <div className="flex space-x-6">
        <button onClick={() => navigate("/MeConfier")} className="flex flex-col items-center">
          <BsChatHeart className="text-2xl text-pink-500" />
          <span className="text-xs text-gray-700 mt-1">Me confier</span>
        </button>
        <button onClick={() => navigate("/CreateShout")} className="flex flex-col items-center">
          <RiQuillPenLine className="text-2xl text-green-500" />
          <span className="text-xs text-gray-700 mt-1">Shouter</span>
        </button>
        <button onClick={() => navigate("/profile")} className="flex flex-col items-center">
          <CgProfile className="text-2xl text-indigo-500" />
          <span className="text-xs text-gray-700 mt-1">Profil</span>
        </button>
      </div>
    </header>
  );
};

const Landing = () => {
  const [shouts, setShouts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [activePulse, setActivePulse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [followingUsers, setFollowingUsers] = useState({});
  const [currentTime, setCurrentTime] = useState({});
  const [durations, setDurations] = useState({});
  const [expandedShouts, setExpandedShouts] = useState({});

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const audioRefs = useRef({});

  useEffect(() => {
    if (!userId) return;
    socket.connect();
    socket.emit("userConnected", userId);

    socket.on("newShout", (newShout) => {
      setShouts((prev) => [newShout, ...prev]);
      if (newShout.user?._id) {
        setFollowingUsers((prev) => ({ ...prev, [newShout.user._id]: !!newShout.user.isFollowed }));
      }
    });

    socket.on("updateReaction", ({ shoutId, reactions }) => {
      setShouts((prev) => prev.map((s) => (s._id === shoutId ? { ...s, reactions } : s)));
    });

    return () => socket.disconnect();
  }, [userId]);

  useEffect(() => {
    const fetchShouts = async () => {
      setLoading(true);
      try {
        const data = await getShouts(token);
        setShouts(data);

        const initialFollowing = {};
        data.forEach((s) => {
          if (s.user?._id) initialFollowing[s.user._id] = !!s.user.isFollowed;
        });
        setFollowingUsers(initialFollowing);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger les shouts.");
      } finally {
        setLoading(false);
      }
    };
    fetchShouts();
  }, [token]);

  const userReaction = useMemo(
    () => (shout) => {
      for (let r of reactionsList) {
        if (shout.reactions?.[r.type]?.includes(userId)) return r.type;
      }
      return null;
    },
    [userId]
  );

  const handleReaction = async (shoutId, type) => {
    setShouts((prev) =>
      prev.map((s) => {
        if (s._id !== shoutId) return s;
        const reactions = { ...s.reactions };
        Object.keys(reactions).forEach((rType) => {
          reactions[rType] = reactions[rType]?.filter((id) => id !== userId) || [];
        });
        if (type !== userReaction(s)) {
          reactions[type] = reactions[type] ? [...reactions[type], userId] : [userId];
        }
        socket.emit("reactShout", { shoutId, reactions });
        return { ...s, reactions };
      })
    );
    setActivePulse(`${shoutId}-${type}`);
    setTimeout(() => setActivePulse(null), 400);
    addReaction(token, shoutId, type).catch((err) => console.error(err));
  };

  const toggleFollow = async (shoutUserId) => {
    const isFollowing = followingUsers[shoutUserId];
    setFollowingUsers((prev) => ({ ...prev, [shoutUserId]: !isFollowing }));
    try {
      if (isFollowing) await unfollowUser(token, shoutUserId);
      else await followUser(token, shoutUserId);
    } catch {
      setFollowingUsers((prev) => ({ ...prev, [shoutUserId]: isFollowing }));
    }
  };

  const filteredShouts =
    filter === "all"
      ? shouts
      : filter === "audio"
      ? shouts.filter((s) => s.audio)
      : shouts.filter((s) => s.emotion === filter);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = Math.floor(seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handlePlayPause = (id) => {
    const audio = audioRefs.current[id];
    if (!audio) return;
    if (audio.paused) audio.play();
    else audio.pause();
  };

  const handleSeek = (id, value) => {
    const audio = audioRefs.current[id];
    if (audio) audio.currentTime = value;
  };

  const handleBackForward = (id, offset) => {
    const audio = audioRefs.current[id];
    if (audio) audio.currentTime = Math.min(Math.max(audio.currentTime + offset, 0), audio.duration);
  };

  const pulseStyle = `
    @keyframes pulse-pop {
      0% { transform: scale(1); opacity: 0.8; }
      30% { transform: scale(1.3); opacity: 1; }
      50% { transform: scale(1.45); opacity: 1; }
      70% { transform: scale(1.3); opacity: 1; }
      100% { transform: scale(1); opacity: 0.8; }
    }
    .pulse-pop {
      animation: pulse-pop 0.4s cubic-bezier(0.68, -0.55, 0.27, 1.55);
    }
  `;

  return (
    <Layout>
      <style>{pulseStyle}</style>
      <Header />

      {/* Barre de filtrage compacte */}
      <div className="flex gap-2 overflow-x-auto py-1 px-3 fixed top-[65px] left-1/2 transform -translate-x-1/2 max-w-lg bg-white z-40 shadow-md rounded-full">
        <button
          onClick={() => setFilter("all")}
          className={`px-3 py-1 rounded-full border ${filter === "all" ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 border-gray-300"}`}
        >
          Tous
        </button>
        {Object.keys(emotionLabels).map((key) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1 rounded-full border whitespace-nowrap ${filter === key ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 border-gray-300"}`}
          >
            {emotionLabels[key]}
          </button>
        ))}
        <button
          onClick={() => setFilter("audio")}
          className={`px-3 py-1 rounded-full border ${filter === "audio" ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 border-gray-300"}`}
        >
          Audio 🔊
        </button>
      </div>

      {/* Liste des shouts, un à la fois */}
      <main className="flex-1 px-2 sm:px-4 max-w-md mx-auto h-screen overflow-y-scroll snap-y snap-mandatory pt-[120px] pb-[60px]">
        {loading && <p className="text-center text-gray-400 py-6">Chargement des shouts...</p>}
        {error && <p className="text-center text-red-500 py-6">{error}</p>}
        {!loading && filteredShouts.length === 0 && !error && <p className="text-center text-gray-400 py-6">Aucun shout pour le moment.</p>}

        {filteredShouts.map((shout) => {
          const currentReaction = userReaction(shout);
          const isExpanded = expandedShouts[shout._id] || false;
          const emotion = emotionColors[shout.emotion] || emotionColors.autre;

          return (
            <div
              key={shout._id}
              className={`relative rounded-2xl flex flex-col justify-between p-4 snap-start bg-gradient-to-r ${emotion.gradient} ${emotion.font} ${emotion.text} shadow-lg`}
              style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}
            >
              {/* Contenu texte + audio */}
              <div className="flex-1 overflow-y-auto mb-16">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-12 h-12 rounded-full bg-gray-300 overflow-hidden">
                    <img src={shout.user?.avatar || "/default-avatar.png"} alt={shout.user?.username || "Utilisateur"} className="w-full h-full object-cover"/>
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{shout.user?.username || "Anonyme"}</p>
                    <p className="text-xs">{new Date(shout.createdAt).toLocaleString()}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 overflow-y-auto max-h-[calc(100%-80px)]">
                  {shout.content && (
                    <div className={`${isExpanded ? "" : "line-clamp-5"} font-medium text-base sm:text-lg`}>
                      <div dangerouslySetInnerHTML={{ __html: shout.content }} />
                      {shout.content.length > 300 && (
                        <button onClick={() => setExpandedShouts(prev => ({ ...prev, [shout._id]: !isExpanded }))} className="text-blue-600 text-sm mt-1">
                          {isExpanded ? "Voir moins" : "Voir plus"}
                        </button>
                      )}
                    </div>
                  )}

                  {shout.audio && (
                    <div className="mt-2 p-2 border rounded-lg bg-white/80 shadow flex flex-col gap-2 w-full">
                      <audio
                        ref={(el) => (audioRefs.current[shout._id] = el)}
                        src={shout.audio}
                        onTimeUpdate={() =>
                          setCurrentTime(prev => ({ ...prev, [shout._id]: audioRefs.current[shout._id]?.currentTime || 0 }))
                        }
                        onLoadedMetadata={() =>
                          setDurations(prev => ({ ...prev, [shout._id]: audioRefs.current[shout._id]?.duration || 0 }))
                        }
                      />
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleBackForward(shout._id, -5)} className="px-2 py-1 bg-gray-200 rounded">⏪ 5s</button>
                        <button onClick={() => handlePlayPause(shout._id)} className="px-2 py-1 bg-gray-200 rounded">{audioRefs.current[shout._id]?.paused ? "▶️" : "⏸️"}</button>
                        <button onClick={() => handleBackForward(shout._id, 5)} className="px-2 py-1 bg-gray-200 rounded">5s ⏩</button>
                        <span className="text-xs">{formatTime(currentTime[shout._id] || 0)} / {formatTime(durations[shout._id] || 0)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={durations[shout._id] || 0}
                        value={currentTime[shout._id] || 0}
                        onChange={(e) => handleSeek(shout._id, Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Reactions flottantes au dessus du navbar */}
              <div className="fixed bottom-[80px] left-1/2 transform -translate-x-1/2 flex gap-2 z-50">
                {reactionsList.map((reaction) => (
                  <button
                    key={reaction.type}
                    onClick={() => handleReaction(shout._id, reaction.type)}
                    className={`flex items-center justify-center gap-1 px-3 py-1 rounded-full shadow-md transition-colors text-sm ${
                      activePulse === `${shout._id}-${reaction.type}` ? "pulse-pop bg-gray-300" : currentReaction === reaction.type ? "bg-gray-300" : "bg-white hover:bg-gray-200"
                    }`}
                  >
                    {reaction.label} {shout.reactions?.[reaction.type]?.length || 0}
                  </button>
                ))}
              </div>

              {/* Toggle follow + badge émotion */}
              <div className="absolute top-4 right-4 flex flex-col items-center gap-2">
                <div className="px-3 py-1 rounded-full text-xs font-semibold text-white bg-black/50">
                  {emotionLabels[shout.emotion] || "Autre"}
                </div>
                {shout.user?._id && shout.user._id !== userId && (
                  <button
                    onClick={() => toggleFollow(shout.user._id)}
                    className={`px-2 py-1 rounded-full text-xs font-semibold shadow-md ${
                      followingUsers[shout.user._id] ? "bg-red-500 text-white" : "bg-green-500 text-white"
                    }`}
                  >
                    {followingUsers[shout.user._id] ? "Se désabonner" : "Suivre"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </main>
    </Layout>
  );
};

export default Landing;
