// frontend/src/pages/DemandesPair.js
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getPendingRequests, respondToRequest } from "../services/api";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import socket, { connectUser, disconnectUser } from "../services/socket";

const DemandesPair = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]); // array of { senderId, senderName, senderAvatar }
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const username = JSON.parse(localStorage.getItem("user") || "{}")?.username || "Anonyme";

  const fetchRequests = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getPendingRequests(token);
      // API returns an array of users who sent pending requests (as earlier controller returned users)
      // Normalize to our format
      const list = Array.isArray(res)
        ? res.map((u) => ({
            senderId: u._id || u.id,
            senderName: "Anonyme",
            senderAvatar: u.avatar || `https://i.pravatar.cc/40?u=${u._id || u.id}`,
          }))
        : [];
      setRequests(list);
    } catch (err) {
      console.error("fetchRequests error:", err);
      setStatus("Erreur de connexion au serveur.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    // connect socket for real-time incomingPairRequest
    if (userId) connectUser(userId, username);

    // listen socket incoming requests
    socket.on("incomingPairRequest", ({ sender }) => {
      if (!sender || !sender.id) return;
      const newReq = {
        senderId: sender.id,
        senderName: sender.username || "Anonyme",
        senderAvatar: `https://i.pravatar.cc/40?u=${sender.id}`,
      };
      setRequests((prev) => {
        // avoid duplicates
        if (prev.some((r) => r.senderId === newReq.senderId)) return prev;
        return [newReq, ...prev];
      });
      toast.info("Nouvelle demande de pair !");
    });

    // also listen for pairConfirmed (if this user accepted and sender was notified)
    socket.on("pairConfirmed", (payload) => {
      if (payload && payload.pair) {
        // If pairConfirmed received here, navigate to chat as responder
        navigate("/ChatConfie", { state: { pair: payload.pair } });
      }
    });

    fetchRequests();
    const interval = setInterval(fetchRequests, 5000);
    return () => {
      clearInterval(interval);
      socket.off("incomingPairRequest");
      socket.off("pairConfirmed");
      disconnectUser(userId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchRequests, userId]);

  const handleResponse = async (senderId, accept) => {
    try {
      // Call API to mark response server-side (DB + FCM)
      const res = await respondToRequest(token, { senderId, accept });
      // Emit socket response so sender gets realtime notification
      socket.emit("respondPair", {
        responderId: userId,
        senderId,
        accept,
        responderName: username,
        responderAvatar: null,
      });

      // Remove from UI
      setRequests((prev) => prev.filter((r) => r.senderId !== senderId));

      if (accept) {
        toast.success("Demande acceptée !");
        // we will be navigated by pairConfirmed socket event (server emits to both), but also navigate here as fallback
        navigate("/ChatConfie", { state: { pair: res.pair || { id: senderId, name: "Anonyme" } } });
      } else {
        toast.info("Demande refusée.");
      }
    } catch (err) {
      console.error("handleResponse error:", err);
      toast.error("Erreur lors de la réponse à la demande.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex flex-col pt-6 px-4">
      <ToastContainer position="top-right" autoClose={3000} />
      <button onClick={() => navigate(-1)} className="mb-4 text-blue-600 underline flex items-center gap-1">
        ← Retour
      </button>

      <h1 className="text-2xl font-bold text-blue-600 mb-6">Demandes de Pair</h1>

      {status && <p className="text-red-500 mb-4">{status}</p>}

      {loading ? (
        <p>Chargement des demandes...</p>
      ) : requests.length === 0 ? (
        <p>Aucune demande en attente.</p>
      ) : (
        <ul className="space-y-4">
          {requests.map((req) => (
            <li key={req.senderId} className="bg-white p-4 rounded-2xl shadow-md flex justify-between items-center">
              <div className="flex items-center gap-3">
                <img src={req.senderAvatar} alt={req.senderName} className="w-10 h-10 rounded-full object-cover" />
                <span>{req.senderName}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleResponse(req.senderId, true)} className="px-3 py-1 bg-green-500 text-white rounded-xl">
                  Accepter
                </button>
                <button onClick={() => handleResponse(req.senderId, false)} className="px-3 py-1 bg-red-500 text-white rounded-xl">
                  Refuser
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default DemandesPair;
