// src/pages/MeConfier.js
import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import BottomNav from "../components/BottomNav";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { FiBell } from "react-icons/fi";
import { useSocket } from "../context/SocketContext";

const MeConfier = () => {
  const navigate = useNavigate();
  const { socket, connectUser } = useSocket();

  const [emotion, setEmotion] = useState("heureux");
  const emotionRef = useRef(emotion);
  const [preferredGender, setPreferredGender] = useState("any");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pendingRequestCount, setPendingRequestCount] = useState(0);

  const userId = localStorage.getItem("userId");
  const username = JSON.parse(localStorage.getItem("user") || "{}")?.username || "Anonyme";

  // 🔄 Garde la ref à jour pour la navigation
  useEffect(() => {
    emotionRef.current = emotion;
  }, [emotion]);

  // --- Init Socket.IO et listeners ---
  useEffect(() => {
    if (!userId || !socket) return;

    console.log("⚡ MeConfier initialisation socket pour", userId);

    // Reconnexion automatique
    if (!socket.connected) {
      connectUser({ id: userId, username });
    }

    const handlePairConfirmed = (payload) => {
      console.log("✅ Pair confirmé reçu :", payload);

      if (!payload?.pair) {
        console.error("❌ Aucun pair dans payload :", payload);
        setError("Erreur de création du pair. Veuillez réessayer.");
        setLoading(false);
        return;
      }

      // 🧩 Structure complète du pair
      console.log("🧩 Structure complète du payload.pair :", JSON.stringify(payload.pair, null, 2));

      const pair = payload.pair;
      const pairId = pair._id || pair.id || pair.pairId;

      // Déterminer le receiverId
      const receiverId = pair.user1Id === userId ? pair.user2Id : pair.user1Id;

      if (!pairId || !receiverId) {
        console.error("❌ Données incomplètes pour ChatConfie :", { pairId, receiverId });
        setError("Impossible d'initialiser le chat. Données manquantes.");
        setLoading(false);
        return;
      }

      console.log("🚀 Redirection vers ChatConfie avec :", { pairId, receiverId });

      navigate("/ChatConfie", {
        state: {
          pairId,
          receiverId,
          emotion: emotionRef.current,
        },
      });

      setLoading(false);
    };

    const handleNewPairRequest = () => setPendingRequestCount((prev) => prev + 1);

    // Cleanup listeners existants
    socket.off("pairConfirmed");
    socket.off("newPairRequest");

    socket.on("pairConfirmed", handlePairConfirmed);
    socket.on("newPairRequest", handleNewPairRequest);

    return () => {
      socket.off("pairConfirmed", handlePairConfirmed);
      socket.off("newPairRequest", handleNewPairRequest);
    };
  }, [userId, username, socket, navigate, connectUser]);

  // --- Demande de pair ---
  const handleConnect = () => {
    if (!userId || !socket) {
      setError("Impossible de se connecter : socket non disponible");
      console.log("❌ handleConnect aborted : socket ou userId manquant");
      return;
    }

    setLoading(true);
    setError("");
    setStatus("🔎 Recherche d'un pair...");

    socket.emit("requestPair", {
      userId,
      username,
      emotion,
      gender: localStorage.getItem("gender") || "any",
      preferredGender,
      autoConfirm: true,
    });

    // Feedback immédiat
    socket.once("pairRequestDelivered", () => {
      setStatus("Pair trouvé : redirection imminente...");
    });

    socket.once("waitingForPair", () => {
      setStatus("Aucun pair disponible pour le moment. Réessayez plus tard.");
      setLoading(false);
    });
  };

  const handleRetry = () => {
    setStatus("");
    setLoading(false);
    setError("");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex flex-col pt-0">
      <header className="bg-white shadow-sm px-4 py-3 flex items-center justify-between fixed top-0 w-full z-40">
        <button
          onClick={() => navigate(-1)}
          className="text-gray-700 hover:text-blue-600 transition flex items-center gap-1"
        >
          <AiOutlineArrowLeft className="text-2xl" />
          <span className="hidden sm:block text-sm">Retour</span>
        </button>
        <h1 className="text-2xl font-extrabold text-blue-600">Me confier</h1>
        <div className="relative">
          <button
            onClick={() => navigate("/notifications")}
            className="text-gray-700 hover:text-blue-600 transition"
            title="Voir les notifications"
          >
            <FiBell className="text-2xl" />
            {pendingRequestCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 flex items-center justify-center rounded-full">
                {pendingRequestCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6 pt-24">
        <div className="bg-white shadow-2xl rounded-3xl p-6 w-full max-w-md text-center border border-gray-200">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">
            Comment te sens-tu aujourd'hui ? ✨
          </h2>

          <select
            value={emotion}
            onChange={(e) => setEmotion(e.target.value)}
            className="w-full p-4 rounded-2xl border-2 border-gray-300 focus:ring-2 focus:ring-blue-400 text-gray-700 font-semibold text-lg mb-4 transition"
          >
            {[
              "heureux", "triste", "stressé", "colère", "amoureux",
              "fatigué", "solitaire", "motivé", "rêveur", "excité",
              "déprimé", "jalousie", "autre",
            ].map((emo) => (
              <option key={emo} value={emo}>{emo}</option>
            ))}
          </select>

          <select
            value={preferredGender}
            onChange={(e) => setPreferredGender(e.target.value)}
            className="w-full p-4 rounded-2xl border-2 border-gray-300 focus:ring-2 focus:ring-pink-400 text-gray-700 font-semibold text-lg mb-6 transition"
          >
            {["any", "male", "female"].map((gender) => (
              <option key={gender} value={gender}>{gender}</option>
            ))}
          </select>

          <button
            onClick={handleConnect}
            className={`w-full py-3 rounded-2xl font-semibold text-white transition transform hover:scale-105 shadow-lg ${
              loading ? "bg-gray-400 cursor-not-allowed" : "bg-gradient-to-r from-pink-500 to-yellow-400 hover:opacity-90"
            }`}
          >
            {loading ? status : "💬 Se connecter à un pair"}
          </button>

          {status && !loading && (
            <button onClick={handleRetry} className="mt-3 text-sm text-blue-600 underline">
              Réessayer
            </button>
          )}

          {error && <p className="mt-3 text-red-500 text-sm">{error}</p>}
        </div>
      </main>

      <BottomNav active="confier" />
    </div>
  );
};

export default MeConfier;
