// src/pages/Profile.js
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AiFillHome, AiOutlinePlus, AiOutlineArrowLeft, AiOutlineAreaChart } from "react-icons/ai";
import { FaPlayCircle } from "react-icons/fa";
import { RiQuillPenLine } from "react-icons/ri";
import { CgProfile, CgUser } from "react-icons/cg";
import { useAuth } from "../context/AuthContext";
import { getProfile, getUserPosts, getUserShouts, addReaction } from "../services/api";

// 🎨 Couleurs émotions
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

// ⚡ Icônes de navigation bas
const BottomIcon = ({ Icon, label, onClick, color = "text-gray-700", active = false }) => (
  <button
    onClick={onClick}
    className="flex flex-col items-center justify-center focus:outline-none"
    aria-label={label}
    type="button"
  >
    <Icon className={`text-2xl ${active ? "text-blue-600" : color}`} />
    <span className="text-[10px] text-gray-600 mt-1 hidden sm:block">{label}</span>
  </button>
);

const Profile = () => {
  const navigate = useNavigate();
  const { user, token, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState("posts");
  const [posts, setPosts] = useState([]);
  const [shouts, setShouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pulseReaction, setPulseReaction] = useState(null);

  // 📌 Charger les données profil + posts + shouts
  useEffect(() => {
    const fetchData = async () => {
      if (!user || !token) return;
      try {
        const profileData = await getProfile(token);
        setProfile(profileData);

        const postsData = await getUserPosts(token, user._id || user.id);
        setPosts(postsData || []);

        const shoutsData = await getUserShouts(token, user._id || user.id);
        setShouts(shoutsData || []);
      } catch (err) {
        console.error("Erreur API:", err);
        setError("Impossible de charger vos données.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();

    // 🔄 Mettre à jour le profil quand l'utilisateur revient sur la page
    const handleVisibility = async () => {
      if (document.visibilityState === "visible") {
        try {
          const profileData = await getProfile(token);
          setProfile(profileData);
        } catch (err) {
          console.error("Erreur API:", err);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [user, token]);

  // 📌 Réagir à un shout
  const handleReaction = (shoutId, type) => {
    setShouts((prev) =>
      prev.map((s) => {
        if (s._id !== shoutId) return s;

        const reactions = { ...s.reactions };

        // Supprime toutes les réactions existantes de l'utilisateur
        Object.keys(reactions).forEach((rType) => {
          reactions[rType] = reactions[rType]?.filter((uid) => uid !== user._id) || [];
        });

        // Ajoute la nouvelle réaction si différente
        const current = reactionsList.find((r) => reactions[r.type]?.includes(user._id));
        if (type !== current?.type) {
          reactions[type] = reactions[type] ? [...reactions[type], user._id] : [user._id];
        }

        return { ...s, reactions };
      })
    );

    // Pulse visuel
    setPulseReaction(type);
    setTimeout(() => setPulseReaction(null), 300);

    // Envoi backend
    addReaction(token, shoutId, type).catch((err) => console.error(err));
  };

  // 📌 Détection de la réaction actuelle
  const userReaction = (shout) => {
    for (let r of reactionsList) {
      if (shout.reactions?.[r.type]?.includes(user._id)) return r.type;
    }
    return null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-600">
        Chargement...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-600">
        Profil introuvable.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col relative">
      {/* Header */}
      <header className="bg-white shadow-sm px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <button
          onClick={() => navigate(-1)}
          className="text-gray-700 hover:text-blue-600 transition flex items-center gap-1"
        >
          <AiOutlineArrowLeft className="text-xl" />
          <span className="hidden sm:block text-sm">Retour</span>
        </button>
        <h1 className="text-xl sm:text-2xl font-extrabold text-blue-600">Profil</h1>
        <div className="w-8" />
      </header>

      {/* Section profil */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-44">
        <div className="max-w-md mx-auto flex flex-col items-center gap-6">
          {/* Infos utilisateur */}
          <div className="flex flex-col items-center bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-6 shadow-md w-full">
            <div className="relative">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt="Avatar utilisateur"
                  className="w-24 h-24 rounded-full object-cover mb-3 border-4 border-blue-300"
                />
              ) : (
                <CgUser className="text-blue-500 w-24 h-24 rounded-full p-4 bg-white shadow mb-3" />
              )}

            {/* Input invisible pour upload avatar */}
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const formData = new FormData();
                formData.append("avatar", file);

                try {
                  const res = await fetch(`${process.env.REACT_APP_API_URL}/api/users/profile`, {
                    method: "PUT",
                    headers: {
                      // ⚠ ne PAS mettre Content-Type, fetch + FormData gèrent le multipart
                      Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                  });

                  // sécurité : vérifier si réponse JSON
                  const text = await res.text();
                  let data;
                  try {
                    data = JSON.parse(text);
                  } catch {
                    throw new Error("Réponse non JSON: " + text);
                  }

                  if (res.ok) {
                    setProfile((prev) => ({ ...prev, avatar: data.user.avatar }));
                  } else {
                    console.error(data.message);
                    alert("Erreur lors de la mise à jour de l'avatar");
                  }
                } catch (err) {
                  console.error("Erreur réseau:", err);
            alert("Erreur réseau");
          }
        }}
           className="absolute w-24 h-24 top-0 left-0 opacity-0 cursor-pointer rounded-full"
          />
            </div>

            <h2 className="text-xl font-semibold text-gray-800">{profile?.username}</h2>
            {profile?.bio && <p className="text-gray-500 text-sm">{profile.bio}</p>}
            <div className="flex gap-6 mt-2 text-gray-600 text-sm">
              <span>Posts: {posts.length}</span>
              <span>Shouts: {shouts.length}</span>
              <span>Abonnés: {profile?.followers?.length || 0}</span>
              <span>Suivis: {profile?.following?.length || 0}</span>
            </div>

            {/* Boutons Modifier profil & GEM */}
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => navigate("/edit-profile")}
                className="px-4 py-2 bg-blue-600 text-white rounded-full text-sm shadow hover:bg-blue-700 transition"
              >
                Modifier le profil
              </button>

              <button
                onClick={() => navigate("/gem")}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-full text-sm shadow hover:opacity-90 transition"
              >
                <AiOutlineAreaChart className="text-lg" />
                GEM
              </button>
            </div>
          </div>

          {error && (
            <p className="text-red-500 text-center text-sm mt-2">{error}</p>
          )}

          {/* Onglets */}
          <div className="flex border-b border-gray-300 w-full mt-4">
            <button
              className={`flex-1 py-3 ${
                activeTab === "posts"
                  ? "border-b-2 border-blue-600 font-bold text-blue-600"
                  : "text-gray-400"
              }`}
              onClick={() => setActiveTab("posts")}
            >
              Posts
            </button>
            <button
              className={`flex-1 py-3 ${
                activeTab === "shouts"
                  ? "border-b-2 border-blue-600 font-bold text-blue-600"
                  : "text-gray-400"
              }`}
              onClick={() => setActiveTab("shouts")}
            >
              Shouts
            </button>
          </div>

          {/* Contenu onglets */}
          <div className="w-full">
            {/* ---- POSTS ---- */}
            {activeTab === "posts" &&
              (posts.length > 0 ? (
                <div className="grid grid-cols-3 gap-1">
                  {posts.map((post) => (
                    <div
                      key={post._id}
                      className="relative aspect-square bg-gray-200 cursor-pointer"
                      onClick={() => navigate(`/post/${post._id}`)}
                    >
                      {post.mediaUrl?.includes(".mp4") ? (
                        <video
                          src={post.mediaUrl}
                          className="w-full h-full object-cover rounded"
                          muted
                        />
                      ) : (
                        <img
                          src={post.mediaUrl}
                          alt="post"
                          className="w-full h-full object-cover rounded"
                        />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-8">Aucun post</p>
              ))}

            {/* ---- SHOUTS ---- */}
            {activeTab === "shouts" &&
              (shouts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                  {shouts.map((shout) => {
                    const currentReaction = userReaction(shout);
                    return (
                      <div
                        key={shout._id}
                        onClick={() => navigate(`/shout/${shout._id}`)}
                        className={`relative rounded-2xl border p-3 sm:p-4 shadow-sm transition transform hover:scale-105 hover:shadow-lg cursor-pointer ${
                          emotionColors[shout.emotion] ||
                          "bg-white border-gray-200"
                        }`}
                      >
                        <div className="absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-semibold text-gray-800 border border-gray-300">
                          {emotionLabels[shout.emotion] || "Autre 🤷"}
                        </div>

                        {shout.media &&
                          (shout.media.endsWith(".mp4") ? (
                            <video controls className="rounded-xl w-full mb-2">
                              <source src={shout.media} type="video/mp4" />
                            </video>
                          ) : (
                            <img
                              src={shout.media}
                              alt="media"
                              onError={(e) => (e.target.src = "/default-media.png")}
                              className="rounded-xl w-full mb-2 object-cover"
                            />
                          ))}

                        <p className="text-gray-800 font-medium mb-2 text-sm sm:text-base line-clamp-3">
                          {shout.content}
                        </p>

                        <div className="flex flex-wrap items-center gap-1 mb-1">
                          {reactionsList.map((reaction) => (
                            <button
                              key={reaction.type}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleReaction(shout._id, reaction.type);
                              }}
                              className={`flex items-center gap-1 text-[10px] sm:text-[11px] p-1 rounded transition flex-shrink-0 ${
                                currentReaction === reaction.type ||
                                pulseReaction === reaction.type
                                  ? "bg-blue-400 text-white animate-pulse"
                                  : "hover:bg-gray-200"
                              }`}
                            >
                              {reaction.label}{" "}
                              {shout.reactions?.[reaction.type]?.length || 0}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-8">Aucun shout</p>
              ))}
          </div>
        </div>
      </main>

      {/* Déconnexion */}
      <button
        onClick={logout}
        className="fixed bottom-28 right-4 bg-red-500 text-white px-4 py-2 rounded-full text-xs sm:text-sm shadow-lg hover:bg-red-600 transition z-50"
      >
        Se déconnecter
      </button>

      {/* BottomNav */}
      <div className="fixed bottom-0 left-0 w-full z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-6 py-3 shadow-lg">
        <div className="flex justify-around items-center">
          <BottomIcon
            Icon={AiFillHome}
            label="Accueil"
            onClick={() => navigate("/landing")}
            color="text-blue-600"
          />
          <BottomIcon
            Icon={FaPlayCircle}
            label="Vidéos"
            onClick={() => navigate("/videos")}
            color="text-red-500"
          />
          <button
            onClick={() => navigate("/Upload")}
            className="bg-gradient-to-br from-pink-500 to-yellow-400 p-1 rounded-full shadow-2xl transform hover:scale-105 transition"
            aria-label="Ajouter"
            type="button"
          >
            <AiOutlinePlus className="text-white text-3xl" />
          </button>
          <BottomIcon
            Icon={RiQuillPenLine}
            label="Shouter"
            onClick={() => navigate("/CreateShout")}
            color="text-green-500"
          />
          <BottomIcon Icon={CgProfile} label="Profil" onClick={() => navigate("/profile")} active />
        </div>
      </div>
    </div>
  );
};

export default Profile;
