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
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [filteredPosts, setFilteredPosts] = useState([]);
  const [pausedVideos, setPausedVideos] = useState({});
  const [mutedVideos, setMutedVideos] = useState({});
  const [expandedCaptions, setExpandedCaptions] = useState({});
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [previewIndex, setPreviewIndex] = useState(null);
  const [reactionsCount, setReactionsCount] = useState({});
  const [followingUsers, setFollowingUsers] = useState({});

  const videoRefs = useRef([]);

  // Charger posts et initialiser réactions/follow
  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const data = await getPosts(user?.token);
        setPosts(data || []);
        setFilteredPosts(data || []);
        const initialReactions = {};
        const initialFollowing = {};
        data?.forEach((p) => {
          initialReactions[p._id] = p.reactions || {};
          initialFollowing[p.user._id] = p.user.isFollowed || false;
        });
        setReactionsCount(initialReactions);
        setFollowingUsers(initialFollowing);
      } catch (err) {
        console.error("Erreur chargement posts:", err);
      }
    };
    fetchPosts();
  }, [user]);

  // Auto-play/pause au scroll
  useEffect(() => {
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

  // Pause/play au clic
  const handleVideoClick = (index) => {
    const video = videoRefs.current[index];
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      setPausedVideos((prev) => ({ ...prev, [index]: false }));
    } else {
      video.pause();
      setPausedVideos((prev) => ({ ...prev, [index]: true }));
    }
  };

  // Toggle mute
  const toggleMute = (index) => {
    const video = videoRefs.current[index];
    if (!video) return;
    video.muted = !video.muted;
    setMutedVideos((prev) => ({ ...prev, [index]: video.muted }));
  };

  // Toggle caption
  const toggleCaption = (postId) => {
    setExpandedCaptions((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  // Search
  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    const query = searchQuery.toLowerCase();
    const filtered = posts.filter(
      (p) =>
        (p.caption && p.caption.toLowerCase().includes(query)) ||
        (p.hashtags && p.hashtags.some((h) => h.toLowerCase().includes(query))) ||
        (p.emotions && p.emotions.some((e) => e.toLowerCase().includes(query))) ||
        (p.user?.username && p.user.username.toLowerCase().includes(query))
    );
    setFilteredPosts(filtered);
  };

  const resetSearch = () => {
    setFilteredPosts(posts);
    setSearchQuery("");
    setShowSearchBar(false);
  };

  // Réactions
  const handleReaction = async (postId, type) => {
    try {
      await addReaction(postId, type, user.token);
      setReactionsCount((prev) => ({
        ...prev,
        [postId]: {
          ...prev[postId],
          [type]: prev[postId]?.[type] ? prev[postId][type] + 1 : 1,
        },
      }));
    } catch (err) {
      console.error("Erreur réaction:", err);
    }
  };

  // Follow / Unfollow
  const toggleFollow = async (userId) => {
    try {
      if (followingUsers[userId]) {
        await unfollowUser(userId, user.token);
      } else {
        await followUser(userId, user.token);
      }
      setFollowingUsers((prev) => ({ ...prev, [userId]: !prev[userId] }));
    } catch (err) {
      console.error("Erreur follow/unfollow:", err);
    }
  };

  // Mode preview
  if (previewIndex !== null) {
    const post = filteredPosts[previewIndex];
    const isPaused = pausedVideos[previewIndex] || false;
    const isMuted = mutedVideos[previewIndex] || false;
    const isExpanded = expandedCaptions[post._id] || false;
    const isFollowing = followingUsers[post.user._id] || false;

    return (
      <div className="min-h-screen bg-black p-4 flex flex-col items-center">
        <header className="w-full flex justify-between mb-4">
          <button onClick={() => setPreviewIndex(null)} className="text-white text-lg">
            ← Retour
          </button>
        </header>
        <div className="w-full max-w-md flex flex-col items-center">
          {post.mediaType === "video" ? (
            <video
              ref={(el) => (videoRefs.current[previewIndex] = el)}
              src={post.mediaUrl}
              loop
              muted={isMuted}
              playsInline
              controls
              autoPlay
              className="max-h-[60vh] w-full object-contain rounded-lg"
            />
          ) : (
            <img
              src={post.mediaUrl}
              alt="preview"
              className="max-h-[60vh] w-full object-contain rounded-lg"
            />
          )}

          {/* Infos et Follow */}
          <div className="mt-4 w-full flex justify-between items-center">
            <div>
              <p className="text-white font-semibold">{post.user?.username}</p>
              <p className="text-white text-sm mt-1">
                {isExpanded
                  ? post.caption
                  : post.caption?.length > 100
                  ? `${post.caption.slice(0, 100)}...`
                  : post.caption}{" "}
                {post.caption?.length > 100 && (
                  <span
                    className="text-blue-400 cursor-pointer"
                    onClick={() => toggleCaption(post._id)}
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
            <button
              onClick={() => toggleFollow(post.user._id)}
              className={`px-3 py-1 rounded font-semibold ${
                isFollowing ? "bg-gray-300 text-black" : "bg-blue-500 text-white"
              }`}
            >
              {isFollowing ? "Unfollow" : "Follow"}
            </button>
          </div>

          {/* Réactions */}
          <div className="flex gap-4 mt-4">
            {reactionsList.map((r) => (
              <button
                key={r.type}
                onClick={() => handleReaction(post._id, r.type)}
                className="relative px-3 py-1 bg-white/20 hover:bg-white/40 rounded-full transition-transform transform hover:scale-125 text-xl"
              >
                {r.label}
                <span className="absolute top-0 right-0 -mt-2 -mr-2 text-xs bg-red-500 px-1 rounded-full">
                  {reactionsCount[post._id]?.[r.type] || 0}
                </span>
              </button>
            ))}
          </div>

          {/* Son / Pause */}
          {post.mediaType === "video" && (
            <div className="flex gap-2 mt-4">
              <button
                className="px-3 py-1 bg-black/40 text-white rounded"
                onClick={() => toggleMute(previewIndex)}
              >
                {isMuted ? <BsVolumeMute /> : <BsVolumeUp />}
              </button>
              <button
                className="px-3 py-1 bg-black/40 text-white rounded"
                onClick={() => handleVideoClick(previewIndex)}
              >
                {isPaused ? "▶️" : "⏸️"}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Mode scroll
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

      {/* Contenu scrollable */}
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
            const isFollowing = followingUsers[post.user._id] || false;

            return (
              <div
                key={post._id || index}
                className="h-[calc(100vh-70px)] flex justify-center items-center snap-start relative"
              >
                <div
                  className="relative w-full h-full md:w-[600px] md:h-[90%] flex justify-center items-center cursor-pointer"
                  onClick={() => setPreviewIndex(index)}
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
                    <img
                      src={post.mediaUrl}
                      alt="post"
                      className="w-full h-full object-contain"
                    />
                  )}

                  {/* Overlay Pause */}
                  {isPaused && post.mediaType === "video" && (
                    <div className="absolute inset-0 flex justify-center items-center text-white text-6xl pointer-events-none">
                      <AiOutlinePause />
                    </div>
                  )}

                  {/* Toggle son */}
                  {post.mediaType === "video" && (
                    <button
                      className="absolute bottom-28 right-4 text-white text-2xl bg-black/40 p-2 rounded-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMute(index);
                      }}
                    >
                      {isMuted ? <BsVolumeMute /> : <BsVolumeUp />}
                    </button>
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
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleFollow(post.user._id); }}
                      className={`px-3 py-1 rounded text-sm font-semibold ${
                        isFollowing ? "bg-gray-300 text-black" : "bg-blue-500 text-white"
                      }`}
                    >
                      {isFollowing ? "Unfollow" : "Follow"}
                    </button>
                  </div>

                  {/* Caption + tags */}
                  <div className="absolute bottom-24 left-4 text-white max-w-[70%]">
                    <p className="text-sm">
                      {isExpanded
                        ? post.caption
                        : post.caption?.length > 100
                        ? `${post.caption.slice(0, 100)}...`
                        : post.caption}{" "}
                      {post.caption?.length > 100 && (
                        <span
                          className="text-blue-400 cursor-pointer"
                          onClick={(e) => { e.stopPropagation(); toggleCaption(post._id); }}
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

                  {/* Réactions verticales */}
                  <div className="absolute right-4 bottom-24 flex flex-col items-center gap-4">
                    {reactionsList.map((r) => (
                      <button
                        key={r.type}
                        onClick={(e) => { e.stopPropagation(); handleReaction(post._id, r.type); }}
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
