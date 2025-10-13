import React, { useEffect, useState, useMemo } from "react";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import { BsChatHeart } from "react-icons/bs";
import { RiQuillPenLine } from "react-icons/ri";
import { CgProfile } from "react-icons/cg";
import { getShouts, addReaction, followUser, unfollowUser } from "../services/api";
import socket from "../services/socket";

/* 🎨 Couleurs des émotions */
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
        <button
          aria-label="Me confier"
          onClick={() => navigate("/MeConfier")}
          className="flex flex-col items-center"
        >
          <BsChatHeart className="text-2xl text-pink-500" />
          <span className="text-xs text-gray-700 mt-1">Me confier</span>
        </button>
        <button
          aria-label="Créer un shout"
          onClick={() => navigate("/CreateShout")}
          className="flex flex-col items-center"
        >
          <RiQuillPenLine className="text-2xl text-green-500" />
          <span className="text-xs text-gray-700 mt-1">Shouter</span>
        </button>
        <button
          aria-label="Profil"
          onClick={() => navigate("/profile")}
          className="flex flex-col items-center"
        >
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

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");

  // ⚡ Socket.IO pour shouts et réactions
  useEffect(() => {
    if (!userId) return;

    socket.connect();
    socket.emit("userConnected", userId);

    socket.on("newShout", (newShout) => {
      setShouts((prev) => [newShout, ...prev]);
      if (newShout.user?._id) {
        setFollowingUsers(prev => ({
          ...prev,
          [newShout.user._id]: !!newShout.user.isFollowed
        }));
      }
    });

    socket.on("updateReaction", ({ shoutId, reactions }) => {
      setShouts((prev) =>
        prev.map((s) => (s._id === shoutId ? { ...s, reactions } : s))
      );
    });

    return () => socket.disconnect();
  }, [userId]);

  // ⚡ Fetch initial des shouts
  useEffect(() => {
    const fetchShouts = async () => {
      setLoading(true);
      try {
        const data = await getShouts(token);
        setShouts(data);

        // Initialisation follow/unfollow
        const initialFollowing = {};
        data.forEach(s => {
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

  // ⚡ User reaction memoisée
  const userReaction = useMemo(
    () => (shout) => {
      for (let r of reactionsList) {
        if (shout.reactions?.[r.type]?.includes(userId)) return r.type;
      }
      return null;
    },
    [userId]
  );

  // ⚡ Réagir à un shout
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
    setTimeout(() => setActivePulse(null), 350);

    addReaction(token, shoutId, type).catch((err) => console.error(err));
  };

  // ⚡ Follow/unfollow
  const toggleFollow = async (shoutUserId) => {
    const isFollowing = followingUsers[shoutUserId];
    setFollowingUsers(prev => ({ ...prev, [shoutUserId]: !isFollowing }));
    try {
      if (isFollowing) await unfollowUser(token, shoutUserId);
      else await followUser(token, shoutUserId);
    } catch {
      setFollowingUsers(prev => ({ ...prev, [shoutUserId]: isFollowing }));
    }
  };

  const filteredShouts =
    filter === "all" ? shouts : shouts.filter((s) => s.emotion === filter);

  const pulseStyle = `
    @keyframes pulse-pop {
      0% { transform: scale(1); }
      30% { transform: scale(1.3); }
      50% { transform: scale(1.45); }
      70% { transform: scale(1.3); }
      100% { transform: scale(1); }
    }
    .pulse-pop {
      animation: pulse-pop 0.35s cubic-bezier(0.68, -0.55, 0.27, 1.55);
    }
  `;

  return (
    <Layout>
      <style>{pulseStyle}</style>
      <Header />

      {/* Barre de filtrage */}
      <div className="flex gap-2 overflow-x-auto py-2 px-4 fixed top-[65px] left-1/2 transform -translate-x-1/2 w-full max-w-md bg-white z-40 shadow-md rounded-b-lg">
        <button
          onClick={() => setFilter("all")}
          className={`px-3 py-1 rounded-full border ${
            filter === "all"
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-gray-700 border-gray-300"
          }`}
        >
          Tous
        </button>
        {Object.keys(emotionLabels).map((key) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1 rounded-full border whitespace-nowrap ${
              filter === key
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300"
            }`}
          >
            {emotionLabels[key]}
          </button>
        ))}
      </div>

      {/* Liste des shouts */}
      <main className="flex-1 px-2 sm:px-4 max-w-md mx-auto h-screen overflow-y-scroll snap-y snap-mandatory pt-[120px] pb-[70px]">
        {loading && <p className="text-center text-gray-400 py-6">Chargement des shouts...</p>}
        {error && <p className="text-center text-red-500 py-6">{error}</p>}
        {!loading && filteredShouts.length === 0 && !error && (
          <p className="text-center text-gray-400 py-6">Aucun shout pour le moment.</p>
        )}

        {filteredShouts.map((shout) => {
          const currentReaction = userReaction(shout);
          return (
            <div
              key={shout._id}
              className={`relative rounded-2xl border shadow-md flex flex-col justify-between p-4 snap-start ${
                emotionColors[shout.emotion] || "bg-white border-gray-200"
              }`}
              style={{
                height: window.innerWidth < 768 ? "calc(100vh - 120px)" : "60vh",
              }}
            >
              {/* Badge émotion */}
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-semibold text-white bg-black/50">
                {emotionLabels[shout.emotion] || "Autre ✨"}
              </div>

              {/* Profil + date + follow/unfollow */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gray-300 overflow-hidden">
                    <img
                      src={shout.user?.avatar || "/default-avatar.png"}
                      alt={shout.user?.username || "Utilisateur"}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-gray-800 font-semibold text-sm">{shout.user?.username || "Anonyme"}</p>
                    <p className="text-gray-500 text-xs">{new Date(shout.createdAt).toLocaleString()}</p>
                  </div>
                </div>

                {shout.user?._id && (
                  <button
                    onClick={() => toggleFollow(shout.user._id)}
                    className="w-10 h-10 flex justify-center items-center rounded-full bg-blue-500 text-white text-sm"
                  >
                    {followingUsers[shout.user._id] ? "➖" : "➕"}
                  </button>
                )}
              </div>

              {/* Contenu */}
              <div className="flex-1 overflow-y-auto mt-2 mb-2 px-2">
                <div
                  className="text-gray-800 font-medium text-base sm:text-lg"
                  dangerouslySetInnerHTML={{ __html: shout.content }}
                />
              </div>

              {/* Réactions flottantes en bas */}
              <div className="absolute bottom-16 left-1/2 transform -translate-x-1/2 flex gap-2 px-2">
                {reactionsList.map((reaction) => (
                  <button
                    key={reaction.type}
                    onClick={() => handleReaction(shout._id, reaction.type)}
                    className={`flex-1 flex items-center justify-center gap-1 text-[10px] sm:text-[12px] py-2 rounded shadow-md transition whitespace-nowrap ${
                      activePulse === `${shout._id}-${reaction.type}`
                        ? "pulse-pop bg-gray-300"
                        : currentReaction === reaction.type
                        ? "bg-gray-300"
                        : "hover:bg-gray-200"
                    }`}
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
