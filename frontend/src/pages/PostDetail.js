// src/pages/PostDetail.js
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { CgProfile } from "react-icons/cg";
import { useAuth } from "../context/AuthContext";
import { getPosts } from "../services/api";

const PostDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const [posts, setPosts] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const postsData = await getPosts(token);
        setPosts(postsData || []);

        // Trouver l’index du post actuel
        const index = postsData.findIndex((p) => p._id === id);
        setCurrentIndex(index !== -1 ? index : 0);
      } catch (err) {
        console.error("Erreur lors du chargement des posts:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, [id, token]);

  const currentPost = currentIndex !== null ? posts[currentIndex] : null;

  const handleNext = () => {
    if (currentIndex < posts.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  if (loading || !currentPost) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-600">
        Chargement...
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
        <h1 className="text-lg sm:text-xl font-extrabold text-blue-600">Détail du post</h1>
        <div className="w-8" />
      </header>

      {/* Contenu principal */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24">
        <div className="max-w-xl mx-auto flex flex-col items-center gap-6">
          {/* Carte du post */}
          <div className="bg-white rounded-2xl shadow-md p-4 sm:p-6 w-full">
            {/* Auteur */}
            <div className="flex items-center gap-3 mb-4">
              <CgProfile className="text-blue-500 w-10 h-10 p-2 bg-gray-100 rounded-full shadow" />
              <div>
                <h3 className="font-semibold text-gray-800">
                  {currentPost?.author?.username || "Utilisateur"}
                </h3>
                <p className="text-xs text-gray-500">
                  {new Date(currentPost.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Média */}
            {currentPost.mediaUrl &&
              (currentPost.mediaUrl.endsWith(".mp4") ? (
                <video
                  src={currentPost.mediaUrl}
                  controls
                  className="rounded-xl w-full mb-4 shadow"
                />
              ) : (
                <img
                  src={currentPost.mediaUrl}
                  alt="media"
                  onError={(e) => (e.target.src = "/default-media.png")}
                  className="rounded-xl w-full mb-4 object-cover shadow"
                />
              ))}

            {/* Légende */}
            {currentPost.caption && (
              <p className="text-gray-700 mb-3 text-sm sm:text-base">{currentPost.caption}</p>
            )}

            {/* Hashtags */}
            {currentPost.hashtags?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {currentPost.hashtags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded-full shadow-sm"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Navigation entre posts */}
          <div className="flex justify-between w-full max-w-xl mt-4">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className={`px-4 py-2 rounded-full text-sm shadow ${
                currentIndex === 0
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              Précédent
            </button>
            <button
              onClick={handleNext}
              disabled={currentIndex === posts.length - 1}
              className={`px-4 py-2 rounded-full text-sm shadow ${
                currentIndex === posts.length - 1
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              Suivant
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PostDetail;
