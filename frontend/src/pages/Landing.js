// src/pages/Landing.js
import React, { useEffect, useState, useMemo, useRef } from "react";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import { BsChatHeart } from "react-icons/bs";
import { RiQuillPenLine } from "react-icons/ri";
import { CgProfile } from "react-icons/cg";
import { getShouts, addReaction, followUser, unfollowUser } from "../services/api";
import { useSocket } from "../context/SocketContext";

/* 🎨 Couleurs par émotion */
const emotionColors = {
  amour: { gradient: "from-pink-300 to-red-400", font: "font-serif" },
  coeur_brise: { gradient: "from-gray-300 to-gray-500", font: "font-sans" },
  joie: { gradient: "from-yellow-200 to-yellow-400", font: "font-sans" },
  tristesse: { gradient: "from-blue-200 to-blue-400", font: "font-serif" },
  depression: { gradient: "from-gray-700 to-black", font: "font-mono" },
  colere: { gradient: "from-red-400 to-red-600", font: "font-sans" },
  jalousie: { gradient: "from-green-200 to-green-400", font: "font-sans" },
  stress: { gradient: "from-purple-200 to-purple-400", font: "font-sans" },
  nostalgie: { gradient: "from-pink-100 to-purple-200", font: "font-serif" },
  solitude: { gradient: "from-gray-200 to-gray-400", font: "font-mono" },
  surprise: { gradient: "from-orange-200 to-orange-400", font: "font-sans" },
  humour: { gradient: "from-yellow-300 to-orange-300", font: "font-sans" },
  peur: { gradient: "from-indigo-200 to-indigo-400", font: "font-mono" },
  degout: { gradient: "from-green-300 to-green-500", font: "font-sans" },
  autre: { gradient: "from-gray-100 to-gray-300", font: "font-sans" },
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

/* 🔝 Header principal */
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

/* 🌍 Page principale */
const Landing = () => {
  const [shouts, setShouts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [activePulse, setActivePulse] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [followingUsers, setFollowingUsers] = useState({});
  const [currentTime, setCurrentTime] = useState({});
  const [durations, setDurations] = useState({});
  const [expandedShouts, setExpandedShouts] = useState({});

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const audioRefs = useRef({});
  const { socket } = useSocket();

  /* 🔌 Connexion socket */
  useEffect(() => {
    if (!userId) return;
    socket.connect();
    socket.emit("userConnected", userId);

    socket.on("newShout", (newShout) => {
      setShouts((prev) => [newShout, ...prev]);
      if (newShout.user?._id)
        setFollowingUsers((prev) => ({ ...prev, [newShout.user._id]: !!newShout.user.isFollowed }));
    });

    socket.on("updateReaction", ({ shoutId, reactions }) => {
      setShouts((prev) => prev.map((s) => (s._id === shoutId ? { ...s, reactions } : s)));
    });

    return () => socket.disconnect();
  }, [userId, socket]);

  /* 📥 Récupération initiale */
  useEffect(() => {
    const fetchShouts = async () => {
      setLoading(true);
      try {
        const data = await getShouts(token);
        setShouts(data);
        const initial = {};
        data.forEach((s) => {
          if (s.user?._id) initial[s.user._id] = !!s.user.isFollowed;
        });
        setFollowingUsers(initial);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger les shouts.");
      } finally {
        setLoading(false);
      }
    };
    fetchShouts();
  }, [token]);

  /* 💖 Réactions */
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
        Object.keys(reactions).forEach(
          (rType) => (reactions[rType] = reactions[rType]?.filter((id) => id !== userId) || [])
        );
        if (type !== userReaction(s))
          reactions[type] = reactions[type] ? [...reactions[type], userId] : [userId];
        socket.emit("reactShout", { shoutId, reactions });
        return { ...s, reactions };
      })
    );
    setActivePulse((p) => ({ ...p, [shoutId + "-" + type]: true }));
    setTimeout(() => setActivePulse((p) => ({ ...p, [shoutId + "-" + type]: false })), 350);
    addReaction(token, shoutId, type).catch(console.error);
  };

  /* 🔄 Suivre / désuivre */
  const toggleFollow = async (id) => {
    const isFollowing = followingUsers[id];
    setFollowingUsers((p) => ({ ...p, [id]: !isFollowing }));
    try {
      if (isFollowing) await unfollowUser(token, id);
      else await followUser(token, id);
    } catch {
      setFollowingUsers((p) => ({ ...p, [id]: isFollowing }));
    }
  };

  /* 🔎 Filtrage */
  const filteredShouts =
    filter === "all"
      ? shouts
      : filter === "audio"
      ? shouts.filter((s) => s.audio)
      : shouts.filter((s) => s.emotion === filter);

  /* ⏱ Audio */
  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = Math.floor(sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handlePlayPause = (id) => {
    const audio = audioRefs.current[id];
    if (!audio) return;
    audio.paused ? audio.play() : audio.pause();
  };

  const handleSeek = (id, v) => {
    const a = audioRefs.current[id];
    if (a) a.currentTime = v;
  };

  const handleBackForward = (id, off) => {
    const a = audioRefs.current[id];
    if (a) a.currentTime = Math.min(Math.max(a.currentTime + off, 0), a.duration);
  };

  const pulseStyle = `
    @keyframes reaction-pop {
      0% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.3); opacity: 0.7; }
      100% { transform: scale(1); opacity: 1; }
    }
    .animate-reaction { animation: reaction-pop 0.35s ease-in-out; }
  `;

  return (
    <Layout>
      <style>{pulseStyle}</style>
      <Header />

      {/* 🧭 Barre de filtrage */}
      <div className="flex gap-2 overflow-x-auto py-2 px-4 fixed top-[65px] left-1/2 transform -translate-x-1/2 max-w-md bg-white z-40 shadow-md rounded-b-lg">
        <button
          onClick={() => setFilter("all")}
          className={`px-2 py-1 rounded-full border text-xs ${
            filter === "all"
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-gray-700 border-gray-300"
          }`}
        >
          Tous
        </button>
        {Object.entries(emotionLabels).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-2 py-1 rounded-full border text-xs whitespace-nowrap ${
              filter === key
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300"
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => setFilter("audio")}
          className={`px-2 py-1 rounded-full border text-xs ${
            filter === "audio"
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-gray-700 border-gray-300"
          }`}
        >
          Audio 🔊
        </button>
      </div>

      {/* 🗣 Liste des shouts */}
      <main className="flex-1 px-2 sm:px-4 max-w-md mx-auto h-screen overflow-y-scroll snap-y snap-mandatory pt-[110px] pb-[120px]">
        {loading && <p className="text-center text-gray-400 py-6">Chargement des shouts...</p>}
        {error && <p className="text-center text-red-500 py-6">{error}</p>}
        {!loading && !error && filteredShouts.length === 0 && (
          <p className="text-center text-gray-400 py-6">Aucun shout pour le moment.</p>
        )}

        {filteredShouts.map((shout) => {
          const expanded = expandedShouts[shout._id];
          const isDepression = shout.emotion === "depression";
          const currentReaction = userReaction(shout);

          return (
            <div
              key={shout._id}
              className={`relative rounded-2xl shadow-md flex flex-col justify-between p-4 snap-start bg-gradient-to-r ${
                emotionColors[shout.emotion]?.gradient || "from-white to-gray-200"
              } ${emotionColors[shout.emotion]?.font || "font-sans"} ${
                isDepression ? "text-gray-200" : "text-gray-800"
              }`}
              style={{ minHeight: "100vh" }}
            >
              {/* Profil utilisateur */}
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-full bg-gray-300 overflow-hidden">
                  <img
                    src={shout.user?.avatar || "/default-avatar.png"}
                    alt={shout.user?.username || "Utilisateur"}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold">{shout.user?.username || "Anonyme"}</p>
                  <p className="text-xs">{new Date(shout.createdAt).toLocaleString()}</p>
                </div>
              </div>

              {/* Texte du shout */}
              {shout.content && (
                <div className={`${expanded ? "" : "line-clamp-5"} font-medium text-base sm:text-lg`}>
                  <div dangerouslySetInnerHTML={{ __html: shout.content }} />
                  {shout.content.length > 300 && (
                    <button
                      onClick={() =>
                        setExpandedShouts((p) => ({ ...p, [shout._id]: !expanded }))
                      }
                      className="text-blue-600 text-sm mt-1"
                    >
                      {expanded ? "Voir moins" : "Voir plus"}
                    </button>
                  )}
                </div>
              )}

              {/* Audio */}
              {shout.audio && (
                <div className="mt-2 p-2 border rounded-lg bg-white shadow flex flex-col gap-2 text-gray-800">
                  <span className="text-xs">🎵 Audio</span>
                  <audio
                    ref={(el) => (audioRefs.current[shout._id] = el)}
                    src={shout.audio}
                    onTimeUpdate={() =>
                      setCurrentTime((p) => ({
                        ...p,
                        [shout._id]: audioRefs.current[shout._id]?.currentTime || 0,
                      }))
                    }
                    onLoadedMetadata={() =>
                      setDurations((p) => ({
                        ...p,
                        [shout._id]: audioRefs.current[shout._id]?.duration || 0,
                      }))
                    }
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleBackForward(shout._id, -5)}
                      className="px-2 py-1 bg-gray-200 rounded"
                    >
                      ⏪ 5s
                    </button>
                    <button
                      onClick={() => handlePlayPause(shout._id)}
                      className="px-2 py-1 bg-gray-200 rounded"
                    >
                      {audioRefs.current[shout._id]?.paused ? "▶️" : "⏸️"}
                    </button>
                    <button
                      onClick={() => handleBackForward(shout._id, 5)}
                      className="px-2 py-1 bg-gray-200 rounded"
                    >
                      5s ⏩
                    </button>
                    <span className="text-xs">
                      {formatTime(currentTime[shout._id] || 0)} /{" "}
                      {formatTime(durations[shout._id] || 0)}
                    </span>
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

              {/* Badge émotion + follow */}
              <div className="absolute top-4 right-4 flex flex-col items-center gap-2">
                <div className="px-3 py-1 rounded-full text-xs font-semibold text-white bg-black/50">
                  {emotionLabels[shout.emotion] || "Autre ✨"}
                </div>
                {shout.user?._id && (
                  <button
                    onClick={() => toggleFollow(shout.user._id)}
                    className="w-12 h-6 bg-white/70 rounded-full text-[10px] shadow"
                  >
                    {followingUsers[shout.user._id] ? "✓ Follow" : "+ Follow"}
                  </button>
                )}
              </div>

              {/* Réactions */}
              <div
                className="absolute left-2 right-2 flex gap-2 px-2"
                style={{ bottom: "11rem" }}
              >
                {reactionsList.map((reaction) => (
                  <button
                    key={`${shout._id}-${reaction.type}`}
                    onClick={() => handleReaction(shout._id, reaction.type)}
                    className={`flex-1 flex items-center justify-center gap-1 text-[10px] sm:text-[12px] py-2 rounded shadow-md transition-all whitespace-nowrap
                      ${
                        activePulse[shout._id + "-" + reaction.type]
                          ? "animate-reaction bg-gray-300"
                          : currentReaction === reaction.type
                          ? "bg-gray-300"
                          : "hover:bg-gray-200"
                      }
                      ${isDepression ? "text-gray-200" : "text-gray-800"}
                    `}
                  >
                    {reaction.label} {shout.reactions?.[reaction.type]?.length || 0}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </main>
    </Layout>
  );
};

export default Landing;
