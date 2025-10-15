// frontend/src/pages/MeConfier.js
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import BottomNav from "../components/BottomNav";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { FiBell } from "react-icons/fi";
import {
  connectToPeer,
  getPendingRequests,
  checkPendingRequest,
} from "../services/api";
import socket, { connectUser, disconnectUser } from "../services/socket";

const MeConfier = () => {
  const navigate = useNavigate();
  const [emotion, setEmotion] = useState("heureux");
  const [preferredGender, setPreferredGender] = useState("any");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pendingRequestCount, setPendingRequestCount] = useState(0);

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const username =
    JSON.parse(localStorage.getItem("user") || "{}")?.username || "Anonyme";

  const emotionsList = [
    { value: "heureux", label: "😊 Heureux" },
    { value: "triste", label: "😢 Triste" },
    { value: "stressé", label: "😰 Stressé" },
    { value: "colère", label: "😡 En colère" },
    { value: "amoureux", label: "😍 Amoureux" },
    { value: "fatigué", label: "🥱 Fatigué" },
    { value: "solitaire", label: "😔 Seul" },
    { value: "motivé", label: "💪 Motivé" },
    { value: "rêveur", label: "🌙 Rêveur" },
    { value: "excité", label: "🤩 Excité" },
    { value: "déprimé", label: "😞 Déprimé" },
    { value: "jalousie", label: "🟢 Jalousie" },
    { value: "autre", label: "🌈 Autre" },
  ];

  const gendersList = [
    { value: "any", label: "🌟 Peu importe" },
    { value: "male", label: "👨 Homme" },
    { value: "female", label: "👩 Femme" },
  ];

  // --- Fonction fetch pending requests avec useCallback ---
  const fetchPendingRequests = useCallback(async () => {
    try {
      const statusRes = await checkPendingRequest(token);
      if (statusRes?.pending) {
        setStatus("🔔 Vous avez une demande en attente.");
        setLoading(false);
      } else {
        setStatus("");
      }

      const requests = await getPendingRequests(token);
      setPendingRequestCount(Array.isArray(requests) ? requests.length : 0);
    } catch (err) {
      console.error("fetchPendingRequests error:", err);
      setPendingRequestCount(0);
      setStatus("");
    }
  }, [token]);

  // --- Init Socket.IO ---
  useEffect(() => {
    if (userId) connectUser(userId, username);

    socket.on("pairConfirmed", (payload) => {
      if (payload?.pair) {
        setLoading(false);
        navigate("/ChatConfie", { state: { pair: payload.pair, emotion } });
      }
    });

    socket.on("newPairRequest", () => {
      setPendingRequestCount((prev) => prev + 1);
    });

    return () => {
      socket.off("pairConfirmed");
      socket.off("newPairRequest");
      disconnectUser(userId);
    };
  }, [userId, username, navigate, emotion]);

  // --- Pending requests polling ---
  useEffect(() => {
    fetchPendingRequests();
    const interval = setInterval(fetchPendingRequests, 5000);
    return () => clearInterval(interval);
  }, [fetchPendingRequests]);

  // --- Handle Connect ---
  const handleConnect = async () => {
    setLoading(true);
    setError("");
    setStatus("🔎 Recherche d'un pair...");
    try {
      const response = await connectToPeer(token, { emotion, preferredGender });
      if (!response || !response.success) {
        setStatus("Aucun pair disponible. Réessayez plus tard.");
        setLoading(false);
        return;
      }
      setStatus("En attente de confirmation du pair...");
    } catch (err) {
      console.error(err);
      setError("Une erreur est survenue. Veuillez réessayer.");
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setStatus("");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex flex-col pt-0">
      {/* Header */}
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
            onClick={() => navigate("/DemandesPair")}
            className="text-gray-700 hover:text-blue-600 transition"
            title="Voir les demandes"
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

      {/* Main */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 pt-24">
        <div className="bg-white shadow-2xl rounded-3xl p-6 w-full max-w-md text-center border border-gray-200">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">
            Comment te sens-tu aujourd'hui ? ✨
          </h2>

          <select
            value={emotion}
            onChange={(e) => setEmotion(e.target.value)}
            className="w-full p-4 rounded-2xl border-2 border-gray-300 focus:ring-2 focus:ring-blue-400 text-gray-700 font-semibold text-lg mb-4 transition"
            disabled={loading}
          >
            {emotionsList.map((emo) => (
              <option key={emo.value} value={emo.value}>
                {emo.label}
              </option>
            ))}
          </select>

          <select
            value={preferredGender}
            onChange={(e) => setPreferredGender(e.target.value)}
            className="w-full p-4 rounded-2xl border-2 border-gray-300 focus:ring-2 focus:ring-pink-400 text-gray-700 font-semibold text-lg mb-6 transition"
            disabled={loading}
          >
            {gendersList.map((gender) => (
              <option key={gender.value} value={gender.value}>
                {gender.label}
              </option>
            ))}
          </select>

          <button
            onClick={handleConnect}
            disabled={loading}
            className={`w-full py-3 rounded-2xl font-semibold text-white transition transform hover:scale-105 shadow-lg ${
              loading
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-gradient-to-r from-pink-500 to-yellow-400 hover:opacity-90"
            }`}
          >
            {loading ? status : "💬 Se connecter à un pair"}
          </button>

          {status && !loading && (
            <button
              onClick={handleRetry}
              className="mt-3 text-sm text-blue-600 underline"
            >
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
