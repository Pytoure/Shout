import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  AiFillHome,
  AiOutlinePlus,
  AiOutlineArrowLeft,
  AiOutlineAreaChart,
} from "react-icons/ai";
import { FaPlayCircle } from "react-icons/fa";
import { RiQuillPenLine } from "react-icons/ri";
import { CgProfile, CgUser } from "react-icons/cg";
import { useAuth } from "../context/AuthContext";
import { getProfile, getUserPosts, getUserShouts } from "../services/api";

// 🎨 Couleurs des émotions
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

// 🏷️ Labels des émotions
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

// ⚡ Icône de navigation bas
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
  const [activeSection, setActiveSection] = useState("profile"); // profil ou paramètres
  const [posts, setPosts] = useState([]);
  const [shouts, setShouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");

  // Pagination shouts
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const ITEMS_PER_PAGE = 10;

  // 🔄 Charger profil + posts + shouts
  useEffect(() => {
    if (!user || !token) return;
    const fetchData = async () => {
      try {
        const [profileData, postsData, shoutsData] = await Promise.all([
          getProfile(token),
          getUserPosts(token, user._id),
          getUserShouts(token, user._id, 1, ITEMS_PER_PAGE),
        ]);
        setProfile(profileData);
        setPosts(postsData || []);
        setShouts(shoutsData || []);
        setUsername(profileData?.username || "");
        setBio(profileData?.bio || "");
        setIsAnonymous(profileData?.isAnonymous || false);
        if (shoutsData.length < ITEMS_PER_PAGE) setHasMore(false);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger vos données.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, token]);

  // Charger plus de shouts
  const loadMoreShouts = useCallback(async () => {
    try {
      const newShouts = await getUserShouts(token, user._id, page + 1, ITEMS_PER_PAGE);
      if (newShouts.length === 0) setHasMore(false);
      else {
        setShouts((prev) => [...prev, ...newShouts]);
        setPage((prev) => prev + 1);
      }
    } catch (err) {
      console.error(err);
    }
  }, [page, token, user._id]);

  const handleSave = () => {
    // future: appeler une API PUT /updateProfile
    console.log("Modifications enregistrées :", { username, bio, isAnonymous });
    alert("✅ Modifications enregistrées !");
    setActiveSection("profile");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4 animate-pulse">
        <div className="w-24 h-24 rounded-full bg-gray-200" />
        <div className="w-32 h-4 bg-gray-200 rounded" />
        <div className="w-48 h-3 bg-gray-200 rounded" />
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
        {activeSection === "profile" ? (
          <>
            <button
              onClick={() => navigate(-1)}
              className="text-gray-700 hover:text-blue-600 transition flex items-center gap-1"
            >
              <AiOutlineArrowLeft className="text-xl" />
              <span className="hidden sm:block text-sm">Retour</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold text-blue-600">Profil</h1>
            <div className="w-8" />
          </>
        ) : (
          <>
            <button
              onClick={() => setActiveSection("profile")}
              className="text-gray-700 hover:text-blue-600 transition flex items-center gap-1"
            >
              <AiOutlineArrowLeft className="text-xl" />
              <span className="hidden sm:block text-sm">Retour</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold text-blue-600">
              Paramètres
            </h1>
            <div className="w-8" />
          </>
        )}
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-44">
        <div className="max-w-md mx-auto flex flex-col items-center gap-6">
          {activeSection === "profile" ? (
            <>
              {/* Infos utilisateur */}
              <div className="flex flex-col items-center bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-6 shadow-md w-full">
                {profile.avatar ? (
                  <img
                    src={profile.avatar}
                    alt="Avatar utilisateur"
                    className="w-24 h-24 rounded-full object-cover mb-3 border-4 border-blue-300"
                  />
                ) : (
                  <CgUser className="text-blue-500 w-24 h-24 rounded-full p-4 bg-white shadow mb-3" />
                )}
                <h2 className="text-xl font-semibold text-gray-800">{profile?.username}</h2>
                {profile?.bio && <p className="text-gray-500 text-sm">{profile.bio}</p>}

                <div className="flex gap-6 mt-2 text-gray-600 text-sm">
                  <span>Posts: {posts.length}</span>
                  <span>Shouts: {shouts.length}</span>
                  <span>Abonnés: {profile?.followers?.length || 0}</span>
                  <span>Suivis: {profile?.following?.length || 0}</span>
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => setActiveSection("settings")}
                    className="px-4 py-2 bg-blue-600 text-white rounded-full text-sm shadow hover:bg-blue-700 transition"
                  >
                    Paramètres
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

              {/* Posts & Shouts */}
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

              <div className="w-full">
                {activeTab === "posts" &&
                  (posts.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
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
                              preload="metadata"
                            />
                          ) : (
                            <img
                              src={post.mediaUrl}
                              alt="post"
                              className="w-full h-full object-cover rounded"
                              loading="lazy"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400 text-center py-8">Aucun post</p>
                  ))}

                {activeTab === "shouts" &&
                  (shouts.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {shouts.map((shout) => (
                        <div
                          key={shout._id}
                          className={`relative aspect-square rounded-lg shadow-sm hover:shadow-md transition cursor-pointer p-3 flex flex-col justify-between ${
                            emotionColors[shout.emotion] || "bg-gray-100"
                          }`}
                          onClick={() => navigate(`/shout/${shout._id}`)}
                        >
                          <div className="absolute top-2 left-2 px-2 py-1 rounded-full text-xs font-semibold text-gray-800 border border-gray-300">
                            {emotionLabels[shout.emotion] || "Autre 🤷"}
                          </div>
                          <div
                            className="text-gray-800 text-sm line-clamp-3 overflow-hidden"
                            dangerouslySetInnerHTML={{ __html: shout.content }}
                          />
                        </div>
                      ))}

                      {hasMore && (
                        <button
                          className="text-blue-600 text-center w-full py-3"
                          onClick={loadMoreShouts}
                        >
                          Charger plus
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-400 text-center py-8">Aucun shout</p>
                  ))}
              </div>
            </>
          ) : (
            // 🔧 Section Paramètres
            <div className="bg-white rounded-2xl shadow-md p-6 w-full">
              <h2 className="text-xl font-semibold text-blue-600 mb-4">
                Modifier le profil
              </h2>

              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nom d'utilisateur"
                className="w-full p-2 border rounded-lg mb-3"
              />

              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Bio"
                className="w-full p-2 border rounded-lg mb-3"
              />

              <div className="flex items-center justify-between border p-3 rounded-lg mb-3">
                <div>
                  <p className="font-medium text-gray-700">Rester anonyme</p>
                  <p className="text-sm text-gray-500">
                    Masque ton nom sur tes publications.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAnonymous(!isAnonymous)}
                  className={`relative w-12 h-6 rounded-full transition ${
                    isAnonymous ? "bg-blue-600" : "bg-gray-300"
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition ${
                      isAnonymous ? "translate-x-6" : ""
                    }`}
                  ></span>
                </button>
              </div>

              <button
                onClick={handleSave}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
              >
                Enregistrer
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Déconnexion */}
      <button
        onClick={logout}
        className="fixed bottom-28 right-4 bg-red-500 text-white px-4 py-2 rounded-full text-xs sm:text-sm shadow-lg hover:bg-red-600 transition z-50"
      >
        Se déconnecter
      </button>

      {/* Navigation bas */}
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
