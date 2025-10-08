// frontend/src/pages/ChatConfie.js
import React, { useEffect, useRef, useState } from "react";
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
import socket, { connectUser } from "../services/socket";

const ChatConfie = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialPair = location.state?.pair || null;
  const initialEmotion = location.state?.emotion || null;

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const username = JSON.parse(localStorage.getItem("user") || "{}")?.username || "Anonyme";

  const [pair, setPair] = useState(initialPair);
  const [emotion] = useState(initialEmotion);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [anonymityRequestSent, setAnonymityRequestSent] = useState(false);
  const [anonymityRevealed, setAnonymityRevealed] = useState(false);
  const [pairName, setPairName] = useState(pair?.name || "Anonyme");
  const [pairAvatar, setPairAvatar] = useState(pair?.avatar || null);

  const messagesEndRef = useRef(null);

  // connect socket and register user
  useEffect(() => {
    if (userId) connectUser(userId, username);

    // listen for incoming realtime messages
    socket.on("newMessage", (msg) => {
      // msg expected: { senderId, receiverId, text, createdAt, ... }
      if (!msg) return;
      // only append if message concerns this chat
      const otherId = pair?.id;
      if (!otherId) return;
      if (msg.senderId === otherId || msg.receiverId === otherId) {
        // Normalize message shape to match UI
        const normalized = {
          _id: msg._id || msg.id || Date.now(),
          text: msg.text,
          sender: msg.senderId === userId ? "me" : "peer",
          createdAt: msg.createdAt || new Date().toISOString(),
        };
        setMessages((prev) => [...prev, normalized]);
      }
    });

    // listen for pairConfirmed if navigated here without payload
    socket.on("pairConfirmed", (payload) => {
      if (payload && payload.pair) {
        setPair(payload.pair);
        setPairName(payload.pair.name || "Anonyme");
        setPairAvatar(payload.pair.avatar || null);
      }
    });

    return () => {
      socket.off("newMessage");
      socket.off("pairConfirmed");
      // don't disconnect here if you want the socket alive across pages;
      // if you want to disconnect when leaving chat, call disconnectUser(userId) on unmount
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair, userId]);

  // initial fetch messages via API (polling fallback)
  useEffect(() => {
    const loadMessages = async () => {
      if (!pair || !pair.id) return;
      try {
        const data = await fetchMessages(token, pair.id);
        // API shape may be array or { messages: [...] }, normalize:
        const list = Array.isArray(data) ? data : data.messages || [];
        const normalized = list.map((m) => ({
          _id: m._id || m.id,
          text: m.text,
          sender: m.senderId === userId ? "me" : "peer",
          createdAt: m.createdAt,
        }));
        setMessages(normalized);
        // scroll to bottom after load
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      } catch (err) {
        console.error("fetchMessages error:", err);
      }
    };
    loadMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !pair || !pair.id) return;
    const textToSend = input.trim();

    // optimistic UI
    const tempId = `tmp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, text: textToSend, sender: "me", createdAt: new Date().toISOString() },
    ]);
    setInput("");

    try {
      // save on backend
      const saved = await sendMessageToPeer(token, { receiverId: pair.id, text: textToSend });
      // replace tmp message id with saved._id
      setMessages((prev) => prev.map((m) => (m._id === tempId ? { ...m, _id: saved._id || saved.id } : m)));
      // emit socket for real-time delivery
      socket.emit("sendMessage", {
        senderId: userId,
        receiverId: pair.id,
        text: textToSend,
        createdAt: saved.createdAt || new Date().toISOString(),
        _id: saved._id || saved.id || undefined,
      });
    } catch (err) {
      console.error("sendMessageToPeer error:", err);
      toast.error("Erreur lors de l'envoi du message.");
      // rollback optimistic if you want
    }
  };

  const requestAnonymity = async () => {
    if (!pair || !pair.id) return;
    try {
      const lastMessage = [...messages].reverse().find((m) => m.sender === "peer");
      if (!lastMessage) return toast.info("Aucun message du pair pour demander anonymat.");
      await requestAnonymityAPI(token, lastMessage._id);
      setAnonymityRequestSent(true);
      toast.success("Demande d'anonymat envoyée.");
    } catch (err) {
      console.error("requestAnonymity error:", err);
      toast.error("Erreur lors de la demande d'anonymat.");
    }
  };

  const revealAnonymity = async () => {
    if (!pair || !pair.id) return;
    try {
      const lastMessage = [...messages].reverse().find((m) => m.sender === "peer");
      if (!lastMessage) return toast.info("Aucun message du pair pour lever l'anonymat.");
      const data = await revealAnonymityAPI(token, lastMessage._id);
      setAnonymityRevealed(true);
      setPairName(data.senderName || "Anonyme");
      setPairAvatar(data.senderAvatar || null);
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

      <div className="fixed top-0 left-0 right-0 z-50 bg-white shadow-md flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-700 hover:text-blue-600 flex items-center gap-2">
            <AiOutlineArrowLeft className="text-2xl" />
          </button>
          <div>
            <div className="font-semibold text-gray-800">{anonymityRevealed ? pairName : "Anonyme"}</div>
            <div className="text-xs text-gray-500">{emotion ? emotion : ""}</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {!anonymityRevealed && (
            <>
              <button onClick={requestAnonymity} className={`p-2 rounded-full ${anonymityRequestSent ? "bg-gray-200 text-gray-400" : "bg-blue-600 text-white"}`}>
                <FaUserSecret />
              </button>
              <button onClick={revealAnonymity} className="p-2 rounded-full bg-green-600 text-white">
                <FaUserCheck />
              </button>
            </>
          )}
          {anonymityRevealed && pairAvatar && <img src={pairAvatar} alt={pairName} className="w-10 h-10 rounded-full" />}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 mt-20 space-y-3">
        {messages.length === 0 && <p className="text-gray-400 text-center mt-10">Commencez la conversation en toute confiance ! 🌟</p>}
        {messages.map((msg) => (
          <div key={msg._id} className={`max-w-[70%] p-3 rounded-xl ${msg.sender === "me" ? "bg-blue-100 self-end" : "bg-gray-200 self-start"}`}>
            {msg.sender === "peer" && <strong>{anonymityRevealed ? `${pairName}: ` : "Anonyme: "}</strong>}
            {msg.text}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex items-center p-3 border-t border-gray-300 bg-white">
        <input
          type="text"
          placeholder={`Exprime-toi (${emotion || "tes émotions"})...`}
          className="flex-1 p-2 border rounded-xl focus:ring-2 focus:ring-blue-400 mr-2"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
        />
        <button onClick={handleSend} className="bg-blue-600 text-white p-3 rounded-xl hover:bg-blue-700 transition">
          <AiOutlineSend className="text-xl" />
        </button>
      </div>
    </div>
  );
};

export default ChatConfie;
