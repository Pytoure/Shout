import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { AiOutlineArrowLeft, AiOutlineSend } from "react-icons/ai";
import { FaUserSecret, FaUserCheck } from "react-icons/fa";
import {
  fetchMessages,
  sendMessageToPeer,
  requestAnonymityAPI,
  revealAnonymityAPI,
} from "../services/api";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useSocket } from "../context/SocketContext";
import { useAuth } from "../context/AuthContext";

const ChatConfie = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialPair = location.state?.pair || null;
  const initialEmotion = location.state?.emotion || null;

  const { socket, connectUser, disconnectUser } = useSocket();
  const { user } = useAuth();

  const [pair, setPair] = useState(initialPair);
  const [emotion] = useState(initialEmotion);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [anonymityRequestSent, setAnonymityRequestSent] = useState(false);
  const [anonymityRevealed, setAnonymityRevealed] = useState(false);
  const [roomId, setRoomId] = useState(pair?.roomId || null);

  const messagesEndRef = useRef(null);

  // --- Scroll automatique ---
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => scrollToBottom(), [messages, scrollToBottom]);

  // --- Connexion socket ---
  useEffect(() => {
    if (!user?.id || !socket) return;

    connectUser(user);
    console.log("💡 ChatConfie: utilisateur connecté via socket", user.id);

    if (roomId) {
      socket.emit("joinRoom", roomId);
      console.log("💡 ChatConfie: joint la room", roomId);
    }

    return () => {
      if (roomId) socket.emit("leaveRoom", roomId);
      disconnectUser(user.id);
      console.log("💡 ChatConfie: utilisateur déconnecté", user.id);
    };
  }, [user, connectUser, disconnectUser, socket, roomId]);

  // --- Gestion des événements socket ---
  const handleNewMessage = useCallback(
    (msg) => {
      if (!msg || msg.roomId !== roomId) return;
      const normalized = {
        _id: msg._id || msg.id || Date.now(),
        text: msg.text,
        sender: msg.senderId === user.id ? "me" : "peer",
        createdAt: msg.createdAt || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, normalized]);
    },
    [roomId, user.id]
  );

  const handlePairConfirmed = useCallback(
    ({ pair: peerUser, roomId: newRoomId }) => {
      setPair({ ...peerUser, roomId: newRoomId });
      setRoomId(newRoomId);
      socket.emit("joinRoom", newRoomId);
    },
    [socket]
  );

  const handleAnonymityRequest = useCallback(
    ({ senderId, senderName, receiverId }) => {
      if (receiverId === user.id) {
        toast.info(`${senderName} a demandé à rester anonyme.`);
      }
    },
    [user.id]
  );

  const handleAnonymityRevealed = useCallback(
    ({ senderId, senderName, senderAvatar, receiverId }) => {
      if (receiverId === user.id && pair?.id === senderId) {
        setAnonymityRevealed(true);
        setPair((prev) => ({
          ...prev,
          username: senderName,
          avatar: senderAvatar || null,
        }));
        toast.success(`${senderName} a levé l'anonymat !`);
      }
    },
    [user.id, pair?.id]
  );

  useEffect(() => {
    if (!socket) return;

    socket.on("newMessage", handleNewMessage);
    socket.on("pairConfirmed", handlePairConfirmed);
    socket.on("anonymityRequested", handleAnonymityRequest);
    socket.on("anonymityRevealed", handleAnonymityRevealed);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("pairConfirmed", handlePairConfirmed);
      socket.off("anonymityRequested", handleAnonymityRequest);
      socket.off("anonymityRevealed", handleAnonymityRevealed);
    };
  }, [
    socket,
    handleNewMessage,
    handlePairConfirmed,
    handleAnonymityRequest,
    handleAnonymityRevealed,
  ]);

  // --- Chargement initial des messages ---
 // --- Chargement initial des messages après confirmation du pair ---
useEffect(() => {
  const loadMessages = async () => {
    if (!pair?.id || !roomId) return; // on attend que le pair soit confirmé

    try {
      const data = await fetchMessages(user.token, pair.id);
      const list = Array.isArray(data) ? data : data.messages || [];
      const normalized = list.map((m) => ({
        _id: m._id || m.id,
        text: m.text,
        sender: m.senderId === user.id ? "me" : "peer",
        createdAt: m.createdAt,
      }));
      setMessages(normalized);
    } catch (err) {
      console.error("fetchMessages error:", err);
      toast.error("Erreur lors du chargement des messages.");
    }
  };

  loadMessages();
}, [pair?.id, roomId, user.token, user.id]);


  // --- Envoi de message ---
  const handleSend = async () => {
    if (!input.trim() || !pair?.id || !roomId) return;

    const textToSend = input.trim();
    const tempId = `tmp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, text: textToSend, sender: "me", createdAt: new Date().toISOString() },
    ]);
    setInput("");

    try {
      const saved = await sendMessageToPeer(user.token, {
        receiverId: pair.id,
        text: textToSend,
        roomId,
      });

      setMessages((prev) =>
        prev.map((m) => (m._id === tempId ? { ...m, _id: saved._id || saved.id } : m))
      );

      socket.emit("sendMessage", {
        senderId: user.id,
        receiverId: pair.id,
        text: textToSend,
        createdAt: saved.createdAt || new Date().toISOString(),
        _id: saved._id || saved.id,
        roomId,
      });
    } catch (err) {
      console.error("sendMessageToPeer error:", err);
      toast.error("Erreur lors de l'envoi du message.");
    }
  };

  // --- Demande anonymat ---
  const requestAnonymity = async () => {
    if (!pair?.id) return toast.error("Impossible de demander anonymat : pair manquant");
    try {
      await requestAnonymityAPI(user.token, pair.id);
      setAnonymityRequestSent(true);
      socket.emit("anonymityRequested", {
        senderId: user.id,
        senderName: user.username,
        receiverId: pair.id,
      });
      toast.success("Demande d'anonymat envoyée.");
    } catch (err) {
      console.error("requestAnonymity error:", err);
      toast.error("Erreur lors de la demande d'anonymat.");
    }
  };

  // --- Levée anonymat ---
  const revealAnonymity = async () => {
    if (!pair?.id) return toast.error("Impossible de lever anonymat : pair manquant");
    try {
      const data = await revealAnonymityAPI(user.token, pair.id);
      setAnonymityRevealed(true);
      setPair((prev) => ({
        ...prev,
        username: data.senderName || user.username,
        avatar: data.senderAvatar || null,
      }));
      socket.emit("anonymityRevealed", {
        senderId: user.id,
        senderName: data.senderName || user.username,
        senderAvatar: data.senderAvatar || null,
        receiverId: pair.id,
      });
      toast.success("Anonymat levé !");
    } catch (err) {
      console.error("revealAnonymity error:", err);
      toast.error("Erreur lors de la levée d'anonymat.");
    }
  };

  if (!pair) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Aucun pair sélectionné. Retournez à Me confier.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col pt-16">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-white shadow-md flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="text-gray-700 hover:text-blue-600 flex items-center gap-2"
          >
            <AiOutlineArrowLeft className="text-2xl" />
          </button>
          <div>
            <div className="font-semibold text-gray-800">
              {anonymityRevealed ? pair.username : "Anonyme"}
            </div>
            <div className="text-xs text-gray-500">{emotion || ""}</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {!anonymityRevealed && (
            <>
              <button
                onClick={requestAnonymity}
                className={`p-2 rounded-full ${
                  anonymityRequestSent ? "bg-gray-200 text-gray-400" : "bg-blue-600 text-white"
                }`}
              >
                <FaUserSecret />
              </button>
              <button onClick={revealAnonymity} className="p-2 rounded-full bg-green-600 text-white">
                <FaUserCheck />
              </button>
            </>
          )}
          {anonymityRevealed && pair.avatar && (
            <img src={pair.avatar} alt={pair.username} className="w-10 h-10 rounded-full" />
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 mt-20 space-y-3">
        {messages.length === 0 && (
          <p className="text-gray-400 text-center mt-10">
            Commencez la conversation en toute confiance ! 🌟
          </p>
        )}
        {messages.map((msg) => (
          <div
            key={msg._id}
            className={`max-w-[70%] p-3 rounded-xl ${
              msg.sender === "me" ? "bg-blue-100 self-end" : "bg-gray-200 self-start"
            }`}
          >
            {msg.sender === "peer" && (
              <strong>{anonymityRevealed ? `${pair.username}: ` : "Anonyme: "}</strong>
            )}
            {msg.text}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
        <div className="flex items-center p-3 border-t border-gray-300 bg-white">
              <input
            type="text"
            placeholder={`Exprime-toi (${emotion || "tes émotions"})...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            disabled={!pair?.id || !roomId} // désactive tant que pair non confirmé
          />
          <button
            onClick={handleSend}
            disabled={!pair?.id || !roomId} // idem
          >
            <AiOutlineSend />
          </button>

      </div>
    </div>
  );
};

export default ChatConfie;
