import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getPendingRequests, respondToRequest } from "../services/api";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import socket, { connectUser, disconnectUser } from "../services/socket";
import { CgProfile } from "react-icons/cg";

const DemandesPair = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const username =
    JSON.parse(localStorage.getItem("user") || "{}")?.username || "Anonyme";

  const fetchRequests = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getPendingRequests(token);
      if (Array.isArray(res)) {
        // On filtre les demandes pour ne pas inclure soi-même
        const filtered = res
          .filter(u => u._id !== userId)
          .map(u => ({ senderId: u._id, senderName: u.username || "Anonyme" }));
        setRequests(filtered);
        setStatus(filtered.length === 0 ? "Aucune demande en attente." : "");
      } else {
        setRequests([]);
        setStatus("Aucune demande en attente.");
      }
    } catch (err) {
      console.error("fetchRequests error:", err);
      setRequests([]);
      setStatus("Erreur de connexion au serveur.");
    } finally {
      setLoading(false);
    }
  }, [token, userId]);

  useEffect(() => {
    if (!userId) return;
    connectUser(userId, username);

    const handleNewPairRequest = ({ sender }) => {
      if (sender._id === userId) return;
      setRequests(prev => {
        if (prev.some(r => r.senderId === sender._id)) return prev;
        return [{ senderId: sender._id, senderName: sender.username || "Anonyme" }, ...prev];
      });
      toast.info("Nouvelle demande de pair !");
    };

    const handlePairResponded = ({ pair, accepted }) => {
      if (!pair) return;
      setRequests(prev => prev.filter(r => r.senderId !== pair._id));
      if (accepted) {
        navigate("/ChatConfie", { state: { pair } });
      } else {
        toast.info("La demande a été refusée par le pair.");
      }
    };

    socket.on("newPairRequest", handleNewPairRequest);
    socket.on("pairConfirmed", handlePairResponded);

    fetchRequests();
    const interval = setInterval(fetchRequests, 5000);

    return () => {
      clearInterval(interval);
      socket.off("newPairRequest", handleNewPairRequest);
      socket.off("pairConfirmed", handlePairResponded);
      disconnectUser(userId);
    };
  }, [fetchRequests, userId, navigate, username]);

  const handleResponse = async (senderId, accept) => {
    try {
      setRequests(prev => prev.filter(r => r.senderId !== senderId));

      const res = await respondToRequest(token, { senderId, accept });

      socket.emit("respondPair", {
        responderId: userId,
        senderId,
        accept,
        responderName: username,
      });

      if (accept) {
        toast.success("Demande acceptée !");
        if (res?.pair) navigate("/ChatConfie", { state: { pair: res.pair } });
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
      <button
        onClick={() => navigate(-1)}
        className="mb-4 text-blue-600 underline flex items-center gap-1"
      >
        ← Retour
      </button>

      <h1 className="text-2xl font-bold text-blue-600 mb-6">Demandes de Pair</h1>

      {status && <p className="text-gray-700 mb-4">{status}</p>}

      {loading ? (
        <p>Chargement des demandes...</p>
      ) : requests.length === 0 ? (
        <p>Aucune demande en attente.</p>
      ) : (
        <ul className="space-y-4">
          {requests.map(req => (
            <li
              key={req.senderId}
              className="bg-white p-4 rounded-2xl shadow-md flex justify-between items-center"
            >
              <div className="flex items-center gap-3">
                <CgProfile className="w-10 h-10 text-gray-400" />
                <span>{req.senderName}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleResponse(req.senderId, true)}
                  className="px-3 py-1 bg-green-500 text-white rounded-xl"
                >
                  Accepter
                </button>
                <button
                  onClick={() => handleResponse(req.senderId, false)}
                  className="px-3 py-1 bg-red-500 text-white rounded-xl"
                >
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
