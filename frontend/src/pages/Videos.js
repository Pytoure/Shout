// src/pages/Videos.js
import React, { useEffect, useState, useRef } from "react";
import { getPosts, followUser, unfollowUser, addReaction } from "../services/api";
import { useAuth } from "../context/AuthContext";
import BottomNav from "../components/BottomNav";
import { AiOutlinePause, AiOutlineSearch, AiOutlineClose } from "react-icons/ai";
import { BsVolumeUp, BsVolumeMute } from "react-icons/bs";

const reactionsList = [
  { type: "like", label: "💖" },
  { type: "empathie", label: "🤗" },
  { type: "compassion", label: "😢" },
  { type: "soutien", label: "👊" },
];

const Videos = () => {
  const {  token } = useAuth(); // <-- on prend token séparément
  const [posts, setPosts] = useState([]);
  const [filteredPosts, setFilteredPosts] = useState([]);
  const [pausedVideos, setPausedVideos] = useState({});
  const [mutedVideos, setMutedVideos] = useState({});
  const [expandedCaptions, setExpandedCaptions] = useState({});
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [reactionsCount, setReactionsCount] = useState({});
  const [followingUsers, setFollowingUsers] = useState({});
  const [errorMsg, setErrorMsg] = useState(null);

  const videoRefs = useRef([]);

  // --- Fetch posts ---
  useEffect(() => {
    const fetchPosts = async () => {
      if (!token) {
        console.warn("[DEBUG] Pas de token, fetchPosts annulé");
        return;
      }

      try {
        console.log("[DEBUG] Récupération des posts...");
        const data = await getPosts(token);
        console.log("[DEBUG] Réponse brute getPosts :", data);

        if (!Array.isArray(data)) {
          console.error("Réponse inattendue du backend :", data);
          setErrorMsg("Erreur lors du chargement des posts");
          return;
        }

        // Log de chaque post avant filtrage
        data.forEach((p, i) => {
          console.log(`[DEBUG] Post ${i}: _id=${p._id}, mediaUrl=${p.mediaUrl}, user=${p.user?._id}`);
        });

        // Filtrer les posts valides
        const validPosts = data.filter((p) => {
          const isValid = p?._id && p?.mediaUrl;
          if (!isValid) console.warn("[DEBUG] Post invalide filtré :", p);
          return isValid;
        });

        console.log("[DEBUG] Posts valides après filtrage :", validPosts);

        setPosts(validPosts);
        setFilteredPosts(validPosts);

        // Initialiser réactions et follow
        const initialReactions = {};
        const initialFollowing = {};
        validPosts.forEach((p) => {
          initialReactions[p._id] = p.reactions || {};
          if (p.user?._id) initialFollowing[p.user._id] = !!p.user.isFollowed;
        });
        setReactionsCount(initialReactions);
        setFollowingUsers(initialFollowing);

        console.log("[DEBUG] État final posts:", validPosts);
        console.log("[DEBUG] État final filteredPosts:", validPosts);
        console.log("[DEBUG] État initial des réactions :", initialReactions);
        console.log("[DEBUG] État initial des follows :", initialFollowing);
      } catch (err) {
        console.warn("[getPosts] Erreur réseau :", err);
        setErrorMsg("Impossible de se connecter au serveur.");
      }
    };

    fetchPosts();
  }, [token]); // <-- dépendance token

  // --- Lecture auto / pause ---
  useEffect(() => {
    if (!filteredPosts.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = videoRefs.current.indexOf(entry.target);
          if (index === -1) return;
          const video = entry.target;
          if (entry.isIntersecting) {
            video.play().catch(() => {});
            setPausedVideos((prev) => ({ ...prev, [index]: false }));
          } else {
            video.pause();
            setPausedVideos((prev) => ({ ...prev, [index]: true }));
          }
        });
      },
      { threshold: 0.9 }
    );

    videoRefs.current.forEach((v) => v && observer.observe(v));
    return () => observer.disconnect();
  }, [filteredPosts]);

  // --- Gestion clics ---
  const handleVideoClick = (index) => {
    const video = videoRefs.current[index];
    if (!video) return;
    if (video.paused) video.play().catch(() => setPausedVideos((prev) => ({ ...prev, [index]: false })));
    else {
      video.pause();
      setPausedVideos((prev) => ({ ...prev, [index]: true }));
    }
  };

  const toggleMute = (index) => {
    const video = videoRefs.current[index];
    if (!video) return;
    video.muted = !video.muted;
    setMutedVideos((prev) => ({ ...prev, [index]: video.muted }));
  };

  const toggleCaption = (postId) => {
    setExpandedCaptions((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  // --- Recherche ---
  const handleSearch = () => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return setFilteredPosts(posts);

    const filtered = posts.filter((p) =>
      [p.caption, ...(p.hashtags || []), ...(p.emotions || []), p.user?.username]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(query))
    );

    setFilteredPosts(filtered);
  };

  const resetSearch = () => {
    setFilteredPosts(posts);
    setSearchQuery("");
    setShowSearchBar(false);
  };

  // --- Réactions ---
  const handleReaction = async (postId, type) => {
    setReactionsCount((prev) => ({
      ...prev,
      [postId]: {
        ...prev[postId],
        [type]: (prev[postId]?.[type] || 0) + 1,
      },
    }));

    try {
      await addReaction(token, postId, type); // <-- utilise token ici
    } catch (err) {
      console.error("Erreur réaction:", err);
    }
  };

  // --- Follow / Unfollow ---
  const toggleFollow = async (userId) => {
    setFollowingUsers((prev) => ({ ...prev, [userId]: !prev[userId] }));
    try {
      if (followingUsers[userId]) await unfollowUser(token, userId);
      else await followUser(token, userId);
    } catch (err) {
      console.error("Erreur follow/unfollow:", err);
    }
  };

  if (errorMsg) {
    return (
      <div className="h-screen flex flex-col justify-center items-center text-white bg-black">
        <p className="text-lg mb-3">{errorMsg}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-blue-500 rounded text-white"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-black">
      {/* Barre de recherche */}
      <div className="fixed top-0 w-full z-50 flex justify-center items-center p-2">
        {!showSearchBar ? (
          <button onClick={() => setShowSearchBar(true)} className="text-white text-2xl">
            <AiOutlineSearch />
          </button>
        ) : (
          <div className="flex items-center w-full max-w-md bg-white rounded-full p-1 px-3">
            <input
              type="text"
              placeholder="Rechercher..."
              className="flex-1 p-2 bg-transparent focus:outline-none text-black"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <button onClick={handleSearch} className="text-black px-2 font-semibold">
              OK
            </button>
            <button onClick={resetSearch} className="text-black px-2 text-xl">
              <AiOutlineClose />
            </button>
          </div>
        )}
      </div>

      {/* Contenu principal */}
      <div className="flex-1 overflow-y-scroll snap-y snap-mandatory pt-14 pb-16">
        {filteredPosts.length === 0 ? (
          <div className="h-screen flex justify-center items-center text-white">
            <p>Aucun post trouvé 🚀</p>
          </div>
        ) : (
          filteredPosts.map((post, index) => {
            const isPaused = pausedVideos[index] || false;
            const isMuted = mutedVideos[index] || false;
            const isExpanded = expandedCaptions[post._id] || false;
            const isFollowing = followingUsers[post.user?._id] || false;

            return (
              <div
                key={post._id || index}
                className="h-[calc(100vh-70px)] flex justify-center items-center snap-start relative"
              >
                <div
                  className="relative w-full h-full md:w-[600px] md:h-[90%] flex justify-center items-center cursor-pointer"
                  onClick={() => handleVideoClick(index)}
                >
                  {post.mediaType === "video" ? (
                    <video
                      ref={(el) => (videoRefs.current[index] = el)}
                      src={post.mediaUrl}
                      loop
                      muted={isMuted}
                      playsInline
                      controls={false}
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img src={post.mediaUrl} alt="post" className="w-full h-full object-contain" />
                  )}

                  {/* Bouton mute */}
                  <button
                    className="absolute top-4 right-4 text-white text-2xl bg-black/40 p-2 rounded-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMute(index);
                    }}
                  >
                    {isMuted ? <BsVolumeMute /> : <BsVolumeUp />}
                  </button>

                  {/* Overlay pause */}
                  {isPaused && post.mediaType === "video" && (
                    <div className="absolute inset-0 flex justify-center items-center text-white text-6xl pointer-events-none">
                      <AiOutlinePause />
                    </div>
                  )}

                  {/* Profil et follow */}
                  <div className="absolute top-4 left-4 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={post.user?.avatar || "/default-avatar.png"}
                        alt={post.user?.username || "Utilisateur"}
                        className="w-10 h-10 rounded-full border-2 border-white"
                      />
                      <p className="text-white font-semibold">{post.user?.username || "Anonyme"}</p>
                    </div>
                    {post.user?._id && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFollow(post.user._id);
                        }}
                        className={`px-3 py-1 rounded text-sm font-semibold ${
                          isFollowing ? "bg-gray-300 text-black" : "bg-blue-500 text-white"
                        }`}
                      >
                        {isFollowing ? "Unfollow" : "Follow"}
                      </button>
                    )}
                  </div>

                  {/* Caption + tags */}
                  <div className="absolute bottom-16 left-4 text-white max-w-[70%]">
                    <p className="text-sm">
                      {isExpanded
                        ? post.caption
                        : post.caption?.length > 100
                        ? `${post.caption.slice(0, 100)}...`
                        : post.caption}{" "}
                      {post.caption?.length > 100 && (
                        <span
                          className="text-blue-400 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCaption(post._id);
                          }}
                        >
                          {isExpanded ? " Réduire" : " Lire la suite"}
                        </span>
                      )}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {post.hashtags?.map((h, i) => (
                        <span key={i} className="px-2 py-1 bg-blue-200 rounded text-xs">
                          #{h}
                        </span>
                      ))}
                      {post.emotions?.map((e, i) => (
                        <span key={i} className="px-2 py-1 bg-pink-200 rounded text-xs">
                          @{e}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Réactions */}
                  <div className="absolute right-4 bottom-16 flex flex-col items-center gap-4">
                    {reactionsList.map((r) => (
                      <button
                        key={r.type}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReaction(post._id, r.type);
                        }}
                        className="relative flex flex-col items-center justify-center w-12 h-12 bg-white/20 hover:bg-white/40 rounded-full text-xl text-white transition-transform transform hover:scale-125"
                      >
                        <span>{r.label}</span>
                        <span className="absolute bottom-[-10px] text-xs text-white">
                          {reactionsCount[post._id]?.[r.type] || 0}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default Videos;
