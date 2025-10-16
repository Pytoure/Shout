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
  const { token } = useAuth();
  const [posts, setPosts] = useState([]);
  const [filteredPosts, setFilteredPosts] = useState([]);
  const [pausedVideos, setPausedVideos] = useState({});
  const [mutedVideos, setMutedVideos] = useState({});
  const [expandedCaptions, setExpandedCaptions] = useState({});
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [reactionsCount, setReactionsCount] = useState({});
  const [userReactions, setUserReactions] = useState({});
  const [followingUsers, setFollowingUsers] = useState({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [progressVideos, setProgressVideos] = useState({});
  const [screenHeight, setScreenHeight] = useState(window.innerHeight);

  const videoRefs = useRef([]);

  // --- Hauteur écran dynamique mobile ---
  useEffect(() => {
    const handleResize = () => setScreenHeight(window.innerHeight);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // --- Fetch posts ---
  useEffect(() => {
    if (!token) return;
    const fetchPosts = async () => {
      try {
        setLoading(true);
        const data = await getPosts(token);
        if (!Array.isArray(data)) throw new Error("Réponse invalide");
        const validPosts = data.filter(p => p?._id && p?.mediaUrl);
        setPosts(validPosts);
        setFilteredPosts(validPosts);

        const initialReactions = {};
        const initialUserReactions = {};
        const initialFollowing = {};
        validPosts.forEach(p => {
          initialReactions[p._id] = p.reactionCounts || {};
          initialUserReactions[p._id] = p.userReaction || {};
          if (p.user?._id) initialFollowing[p.user._id] = !!p.user.isFollowed;
        });
        setReactionsCount(initialReactions);
        setUserReactions(initialUserReactions);
        setFollowingUsers(initialFollowing);
      } catch (err) {
        console.error("Erreur fetchPosts :", err);
        setErrorMsg("Impossible de récupérer les posts.");
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, [token]);

  // --- Auto-play IntersectionObserver ---
  useEffect(() => {
    if (!filteredPosts.length) return;
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const index = videoRefs.current.indexOf(entry.target);
          if (index === -1) return;
          const video = entry.target;
          if (entry.isIntersecting && !pausedVideos[index]) video.play().catch(() => {});
          else video.pause();
        });
      },
      { threshold: 0.9 }
    );
    videoRefs.current.forEach(v => v && observer.observe(v));
    return () => observer.disconnect();
  }, [filteredPosts, pausedVideos]);

  // --- Video click ---
  const handleVideoClick = index => {
    const video = videoRefs.current[index];
    if (!video) return;
    const isPaused = !video.paused;
    if (isPaused) video.pause();
    else video.play().catch(() => {});
    setPausedVideos(prev => ({ ...prev, [index]: isPaused }));
  };

  // --- Progress bar ---
  const handleTimeUpdate = index => {
    const video = videoRefs.current[index];
    if (!video) return;
    const percent = (video.currentTime / video.duration) * 100 || 0;
    setProgressVideos(prev => ({ ...prev, [index]: percent }));
  };

  const handleSeek = (index, e) => {
    const video = videoRefs.current[index];
    if (!video) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = (clickX / rect.width) * video.duration;
    video.currentTime = newTime;
    setProgressVideos(prev => ({ ...prev, [index]: (newTime / video.duration) * 100 }));
  };

  // --- Mute/unmute ---
  const toggleMute = index => {
    const video = videoRefs.current[index];
    if (!video) return;
    video.muted = !video.muted;
    setMutedVideos(prev => ({ ...prev, [index]: video.muted }));
  };

  // --- Caption ---
  const toggleCaption = postId =>
    setExpandedCaptions(prev => ({ ...prev, [postId]: !prev[postId] }));

  // --- Search ---
  const handleSearch = () => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return setFilteredPosts(posts);
    const filtered = posts.filter(p =>
      [p.caption, ...(p.hashtags || []), ...(p.emotions || []), p.user?.username]
        .filter(Boolean)
        .some(f => f.toLowerCase().includes(query))
    );
    setFilteredPosts(filtered);
  };

  const resetSearch = () => {
    setFilteredPosts(posts);
    setSearchQuery("");
    setShowSearchBar(false);
  };

  // --- Reactions améliorées ---
  const handleReaction = async (postId, type) => {
    const currentReaction = Object.keys(userReactions[postId] || {}).find(
      r => userReactions[postId][r]
    );

    // Si même réaction cliquée, on ignore
    if (currentReaction === type) return;

    // Supprimer ancienne réaction si existante
    const updatedCounts = { ...reactionsCount[postId] };
    if (currentReaction) {
      updatedCounts[currentReaction] = Math.max(
        (updatedCounts[currentReaction] || 1) - 1,
        0
      );
    }

    // Ajouter la nouvelle réaction
    updatedCounts[type] = (updatedCounts[type] || 0) + 1;

    setReactionsCount(prev => ({ ...prev, [postId]: updatedCounts }));
    setUserReactions(prev => ({
      ...prev,
      [postId]: { [type]: true },
    }));

    try {
      await addReaction(token, postId, type);
    } catch {
      // En cas d'erreur, revert
      setReactionsCount(prev => ({ ...prev, [postId]: reactionsCount[postId] }));
      setUserReactions(prev => ({ ...prev, [postId]: userReactions[postId] }));
    }
  };

  // --- Follow/unfollow ---
  const toggleFollow = async userId => {
    const isFollowing = followingUsers[userId];
    setFollowingUsers(prev => ({ ...prev, [userId]: !isFollowing }));
    try {
      if (isFollowing) await unfollowUser(token, userId);
      else await followUser(token, userId);
    } catch {
      setFollowingUsers(prev => ({ ...prev, [userId]: isFollowing }));
    }
  };

  if (loading)
    return (
      <div className="h-screen flex justify-center items-center bg-black text-white">
        <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
      </div>
    );

  if (errorMsg)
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

  return (
    <div className="flex flex-col w-full bg-black" style={{ height: screenHeight }}>
      {/* Barre recherche */}
      <div className="fixed top-0 w-full z-50 flex justify-center items-center p-2">
        {!showSearchBar ? (
          <button
            onClick={() => setShowSearchBar(true)}
            className="text-white text-2xl"
          >
            <AiOutlineSearch />
          </button>
        ) : (
          <div className="flex items-center w-full max-w-md bg-white rounded-full p-1 px-3 shadow-md">
            <input
              type="text"
              placeholder="Rechercher..."
              className="flex-1 p-2 bg-transparent focus:outline-none text-black"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
            />
            <button onClick={handleSearch} className="text-black px-2 font-semibold">
              OK
            </button>
            <button
              onClick={resetSearch}
              className="text-black px-2 text-xl"
            >
              <AiOutlineClose />
            </button>
          </div>
        )}
      </div>

      {/* Contenu scrollable */}
      <div
        className="overflow-y-scroll snap-y snap-mandatory flex flex-col w-full"
        style={{ height: screenHeight }}
      >
        {filteredPosts.map((post, index) => {
          const isPaused = pausedVideos[index] || false;
          const isMuted = mutedVideos[index] || false;
          const isExpanded = expandedCaptions[post._id] || false;
          const isFollowing = followingUsers[post.user?._id] || false;
          const isMobile = window.innerWidth < 768;

          return (
            <div
              key={post._id || index}
              className={`snap-start relative w-full ${
                isMobile ? "h-screen" : "h-[70vh] flex justify-center items-center"
              }`}
            >
              <div
                className={`relative ${
                  isMobile
                    ? "w-full h-full"
                    : "w-[50%] h-full flex justify-center items-center"
                } cursor-pointer overflow-hidden`}
                onClick={() => handleVideoClick(index)}
              >
                {post.mediaType === "video" ? (
                  <video
                    ref={el => (videoRefs.current[index] = el)}
                    src={post.mediaUrl}
                    loop
                    muted={isMuted}
                    playsInline
                    controls={false}
                    autoPlay
                    onTimeUpdate={() => handleTimeUpdate(index)}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <img
                    src={post.mediaUrl}
                    alt="post"
                    className="object-cover w-full h-full"
                  />
                )}

                {/* Bouton volume */}
                {post.mediaType === "video" && (
                  <button
                    className="absolute top-4 right-4 text-white text-2xl bg-black/40 p-2 rounded-full"
                    onClick={e => {
                      e.stopPropagation();
                      toggleMute(index);
                    }}
                  >
                    {isMuted ? <BsVolumeMute /> : <BsVolumeUp />}
                  </button>
                )}

                {/* Pause overlay */}
                {isPaused && post.mediaType === "video" && (
                  <div className="absolute inset-0 flex justify-center items-center text-white text-6xl pointer-events-none bg-black/20">
                    <AiOutlinePause />
                  </div>
                )}

                {/* Info utilisateur */}
                <div className="absolute top-4 left-4 flex flex-col gap-2 bg-black/30 p-2 rounded-lg">
                  <div className="flex items-center gap-2">
                    <img
                      src={post.user?.avatar || "/default-avatar.png"}
                      alt={post.user?.username || "Utilisateur"}
                      className="w-10 h-10 rounded-full border-2 border-white"
                    />
                    <p className="text-white font-semibold">
                      {post.user?.username || "Anonyme"}
                    </p>
                  </div>
                </div>

                {/* Reactions + Follow */}
                <div
                  className={`absolute ${
                    isMobile ? "right-4 bottom-24" : "right-4 bottom-4"
                  } flex flex-col items-center gap-4`}
                >
                  {post.user?._id && (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        toggleFollow(post.user._id);
                      }}
                      className="w-14 h-6 bg-white/70 rounded-full text-[10px] shadow flex justify-center items-center mb-2"
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </button>
                  )}
                  {reactionsList.map(r => (
                    <button
                      key={r.type}
                      onClick={e => {
                        e.stopPropagation();
                        handleReaction(post._id, r.type);
                      }}
                      className={`relative flex flex-col items-center justify-center w-12 h-12 bg-white/20 hover:bg-white/40 rounded-full text-xl text-white transition-transform transform hover:scale-125 ${
                        userReactions[post._id]?.[r.type]
                          ? "scale-125 bg-white/60"
                          : ""
                      }`}
                    >
                      <span>{r.label}</span>
                      <span className="absolute bottom-[-10px] text-xs text-white">
                        {reactionsCount[post._id]?.[r.type] || 0}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Barre de progression */}
                {post.mediaType === "video" && !isMobile && (
                  <div className="absolute bottom-2 left-0 w-full px-4">
                    <div
                      className="h-2 w-full bg-gray-500 rounded cursor-pointer"
                      onClick={e => handleSeek(index, e)}
                    >
                      <div
                        className="h-2 bg-blue-500 rounded"
                        style={{ width: `${progressVideos[index] || 0}%` }}
                      ></div>
                    </div>
                  </div>
                )}

                {/* Légende */}
                <div className="absolute bottom-36 left-4 text-white max-w-[70%]">
                  <p className="text-sm">
                    {isExpanded
                      ? post.caption
                      : post.caption?.length > 100
                      ? `${post.caption.slice(0, 100)}...`
                      : post.caption}{" "}
                    {post.caption?.length > 100 && (
                      <span
                        className="text-blue-400 cursor-pointer"
                        onClick={e => {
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
                      <span
                        key={i}
                        className="px-2 py-1 bg-blue-200 rounded text-xs"
                      >
                        #{h}
                      </span>
                    ))}
                    {post.emotions?.map((e, i) => (
                      <span
                        key={i}
                        className="px-2 py-1 bg-pink-200 rounded text-xs"
                      >
                        @{e}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <BottomNav />
    </div>
  );
};

export default Videos;
