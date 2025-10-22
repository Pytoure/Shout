// src/pages/ChatConfie.js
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
import { useSocket, getSocketUser } from "../context/SocketContext";
import { useAuth } from "../context/AuthContext";

const ChatConfie = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialPair = location.state || null;
  const initialEmotion = location.state?.emotion || null;

  const { socket, connectUser, disconnectUser, playSound } = useSocket();
  const { user } = useAuth();

  const [pair, setPair] = useState(initialPair);
  const [emotion] = useState(initialEmotion);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [anonymityRequestSent, setAnonymityRequestSent] = useState(false);
  const [anonymityRevealed, setAnonymityRevealed] = useState(false);
  const [roomId, setRoomId] = useState(initialPair?.roomId || initialPair?.pairId || null);
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const messagesEndRef = useRef(null);
  const pendingJoinRef = useRef(null); // holds current pending room to join
  const mountedRef = useRef(false);

  // --- Jouer son notification
  const playMessageSound = useCallback(() => {
    try {
      if (typeof playSound === "function") {
        playSound("message.mp3");
        return;
      }
      const audio = new Audio("/sounds/message.mp3");
      audio.volume = 0.6;
      audio.play().catch(() => {});
    } catch (err) {
      console.warn("Impossible de jouer le son de message :", err);
    }
  }, [playSound]);

  // --- Normalisation message
  const normalizeMessage = useCallback(
    (msg) => {
      if (!msg) return null;
      const id = msg._id || msg.id || `tmp-${Date.now()}-${Math.random()}`;
      const text = typeof msg.text === "string" ? msg.text : String(msg.text || "");
      const senderId = msg.senderId || msg.sender || msg.from || null;
      const sender =
        senderId && user?._id && senderId.toString() === user._id.toString() ? "me" : "peer";
      const createdAt = msg.createdAt || new Date().toISOString();
      return {
        _id: id,
        text,
        senderId,
        sender,
        createdAt,
        anonymityRequested: !!msg.anonymityRequested,
        anonymityRevealed: !!msg.anonymityRevealed,
        roomId: msg.roomId || pair?.roomId || pair?.pairId || "unknown",
        raw: msg,
      };
    },
    [user?._id, pair]
  );

  // --- Déduplication messages
  const pushMessageIfUnique = useCallback((incoming) => {
    if (!incoming) return;
    setMessages((prev) => {
      const exists = prev.some(
        (m) =>
          (m._id && incoming._id && m._id === incoming._id) ||
          (m.text === incoming.text &&
            Math.abs(new Date(m.createdAt) - new Date(incoming.createdAt)) < 2000)
      );
      if (exists) return prev;
      return [...prev, incoming];
    });
  }, []);

  const scrollToBottom = useCallback(() => {
    try {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch {
      messagesEndRef.current?.scrollIntoView();
    }
  }, []);

  // --- Join room helper (tries to join only when socket.connected, else waits for connect)
  const joinRoomSafely = useCallback(
    (r) => {
      if (!r || !socket) return;
      pendingJoinRef.current = r;

      const tryEmitJoin = () => {
        if (!socket) return;
        if (socket.connected) {
          try {
            socket.emit("joinRoom", r);
            console.log("ChatConfie: joinRoom emitted ->", r);
            pendingJoinRef.current = null;
          } catch (e) {
            console.warn("ChatConfie: joinRoom emit failed, retrying...", e);
          }
        } else {
          // If not connected, wait one 'connect' event (or retry few times)
          const onConnect = () => {
            try {
              socket.emit("joinRoom", r);
              console.log("ChatConfie: joinRoom emitted after connect ->", r);
              pendingJoinRef.current = null;
            } catch (e) {
              console.warn("ChatConfie: joinRoom emit failed after connect:", e);
            } finally {
              socket.off("connect", onConnect);
            }
          };
          socket.on("connect", onConnect);
          // also set a small retry in case connect didn't fire (defensive)
          let tries = 0;
          const retry = () => {
            if (!pendingJoinRef.current) return;
            if (socket.connected) {
              tryEmitJoin();
              return;
            }
            tries++;
            if (tries <= 5) setTimeout(retry, 500);
            else {
              console.warn("ChatConfie: joinRoom retry exhausted for", r);
              socket.off("connect", onConnect);
            }
          };
          setTimeout(retry, 500);
        }
      };

      tryEmitJoin();
    },
    [socket]
  );

  // --- Ensure rejoin on focus (mobile can lose socket on background)
  useEffect(() => {
    const onFocus = () => {
      const r = roomId || pair?.roomId || pair?.pairId;
      if (r) {
        joinRoomSafely(r);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [roomId, pair, joinRoomSafely]);

  // --- Connexion socket initiale (ensures connect event used)
  useEffect(() => {
    mountedRef.current = true;
    if (!user?._id || !socket) return;

    // On connect: register user and join room if any
    const onConnect = () => {
      console.log("ChatConfie: socket connected:", socket.id);
      connectUser(getSocketUser(user));
      // join pending room or initial
      const r = roomId || pair?.roomId || pair?.pairId;
      if (r) joinRoomSafely(r);
    };

    const onDisconnect = (reason) => {
      console.warn("ChatConfie: socket disconnected:", socket.id, "reason:", reason);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    // If socket is already connected (rare), run immediately
    if (socket.connected) {
      onConnect();
    }

    return () => {
      const rLeave = roomId || pair?.roomId || pair?.pairId;
      if (rLeave && socket && socket.connected) {
        try {
          socket.emit("leaveRoom", rLeave);
          console.log("ChatConfie: leaveRoom emitted ->", rLeave);
        } catch (e) {
          console.warn("ChatConfie: leaveRoom emit failed", e);
        }
      }
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      disconnectUser(user._id);
      mountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, socket, joinRoomSafely]);

  // --- Événements socket (message, pairConfirmed, anonymat)
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg) => {
      const normalized = normalizeMessage(msg);
      if (!normalized) return;
      if (roomId && normalized.roomId !== roomId) return;
      pushMessageIfUnique(normalized);
      if (normalized.sender === "peer") playMessageSound();
    };

    const handlePairConfirmed = ({ pair: peerUser, roomId: newRoomId }) => {
      // set pair + room and ensure join via joinRoomSafely
      setPair((prev) => ({ ...prev, ...peerUser, roomId: newRoomId }));
      setRoomId(newRoomId);
      joinRoomSafely(newRoomId);
      console.log("ChatConfie: pairConfirmed", peerUser, "room:", newRoomId);
    };

    const handleAnonymityRequest = ({ senderName, receiverId }) => {
      if (receiverId === user._id) toast.info(`${senderName} a demandé à rester anonyme.`);
    };

    const handleAnonymityRevealed = ({ senderId, senderName, senderAvatar, receiverId }) => {
      const isForThisChat =
        receiverId === user._id &&
        (pair?.user1Id === senderId || pair?.user2Id === senderId || pair?.receiverId === senderId);
      if (!isForThisChat) return;

      setAnonymityRevealed(true);
      setPair((prev) => ({
        ...prev,
        username: senderName,
        avatar: senderAvatar || null,
      }));
      toast.success(`${senderName} a levé l'anonymat !`);
    };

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
  }, [socket, normalizeMessage, pushMessageIfUnique, roomId, pair, playMessageSound, user._id, joinRoomSafely]);

  // --- Chargement initial messages via API
  useEffect(() => {
    const loadMessages = async () => {
      if (!pair?.pairId || !user?.token) return;
      setLoadingMessages(true);
      try {
        const data = await fetchMessages(user.token, pair.pairId);
        const normalized = (data || []).map(normalizeMessage).filter(Boolean);
        setMessages((prev) => {
          const merged = [...normalized];
          for (const m of prev) {
            if (m._id?.toString().startsWith("tmp-")) {
              const dup = merged.some(
                (x) => x.text === m.text && Math.abs(new Date(x.createdAt) - new Date(m.createdAt)) < 2000
              );
              if (!dup) merged.push(m);
            }
          }
          return merged;
        });
      } catch (err) {
        console.error("fetchMessages error:", err);
        toast.error("Erreur lors du chargement des messages.");
      } finally {
        setLoadingMessages(false);
      }
    };
    loadMessages();
  }, [pair?.pairId, user?.token, normalizeMessage]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // --- Envoi message
  const handleSend = async () => {
    if (!input.trim() || !pair || sending) return;

    const textToSend = input.trim();
    const tempId = `tmp-${Date.now()}`;
    const optimistic = {
      _id: tempId,
      text: textToSend,
      sender: "me",
      senderId: user._id,
      createdAt: new Date().toISOString(),
      roomId: pair?.roomId || pair?.pairId,
      pending: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);

    const receiverId = pair.receiverId || (pair.user1Id === user._id ? pair.user2Id : pair.user1Id);
    const currentRoom = pair?.roomId || pair?.pairId;
    if (!currentRoom || !socket) {
      toast.error("Impossible d’envoyer le message : connexion manquante ou room introuvable.");
      setSending(false);
      return;
    }

    // Ensure we are joined before sending (mobile edge-case)
    if (!socket.connected) {
      // try to rejoin then give a small delay before sending
      joinRoomSafely(currentRoom);
      // small wait (non-blocking UX), then send; we don't await connection here long
      await new Promise((res) => setTimeout(res, 300));
    }

    let saved = null;
    if (user?.token) {
      try {
        saved = await sendMessageToPeer(user.token, { receiverId, text: textToSend });
      } catch (apiErr) {
        console.warn("Erreur API sendMessageToPeer (on continue via socket) :", apiErr);
      }
    }

    try {
      socket.emit("sendMessage", {
        roomId: currentRoom,
        text: textToSend,
        senderId: user._id,
        receiverId,
        anonymityRequested: false,
      });
      if (saved?._id) {
        setMessages((prev) => prev.map((m) => (m._id === tempId ? { ...m, _id: saved._id, pending: false } : m)));
      } else {
        setMessages((prev) => prev.map((m) => (m._id === tempId ? { ...m, pending: false } : m)));
      }
    } catch (err) {
      console.error("Erreur socket emit sendMessage :", err);
      toast.error("Erreur lors de l'envoi du message.");
    } finally {
      setSending(false);
    }
  };

  // --- Anonymat
  const requestAnonymity = async () => {
    if (!pair?.roomId) return toast.error("Données manquantes pour la demande d'anonymat.");
    const receiverId = pair.user1Id === user._id ? pair.user2Id : pair.user1Id;
    try {
      if (user?.token) await requestAnonymityAPI(user.token, pair.roomId);
      setAnonymityRequestSent(true);
      socket?.emit("requestAnonymity", { senderId: user._id, senderName: user.username, receiverId });
      toast.success("Demande d'anonymat envoyée.");
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de la demande d'anonymat.");
    }
  };

  const revealAnonymity = async () => {
    if (!pair?.roomId) return toast.error("Données manquantes pour lever l'anonymat.");
    const receiverId = pair.user1Id === user._id ? pair.user2Id : pair.user1Id;
    try {
      const data = user?.token ? await revealAnonymityAPI(user.token, pair.roomId) : { senderName: user.username, senderAvatar: null };
      setAnonymityRevealed(true);
      setPair((prev) => ({ ...prev, username: data.senderName || user.username, avatar: data.senderAvatar || null }));
      socket?.emit("revealAnonymity", { senderId: user._id, senderName: data.senderName || user.username, senderAvatar: data.senderAvatar || null, receiverId });
      toast.success("Anonymat levé !");
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de la levée d'anonymat.");
    }
  };

  // --- Message Bubble
  const MessageBubble = ({ m }) => {
    if (!m) return null;
    const isMe = m.sender === "me";
    return (
      <div className={`flex items-end gap-2 ${isMe ? "justify-end" : "justify-start"}`} aria-live="polite">
        {!isMe && (
          <div className="w-8 h-8 flex-shrink-0">
            {anonymityRevealed && pair?.avatar ? (
              <img src={pair.avatar} alt={pair.username || "Peer"} className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-xs text-white">A</div>
            )}
          </div>
        )}
        <div className={`max-w-[80%] break-words p-3 rounded-2xl shadow-sm ${isMe ? "bg-blue-100 self-end text-gray-800 rounded-br-none" : "bg-gray-200 self-start text-gray-800 rounded-bl-none"}`}>
          {!isMe && <div className="text-xs text-gray-600 mb-1 font-medium">{anonymityRevealed ? pair.username : "Anonyme"}</div>}
          <div>{m.text}</div>
          <div className="text-[10px] text-gray-500 mt-1 text-right">{new Date(m.createdAt).toLocaleTimeString()}</div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col pt-16">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-white shadow-md flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-700 hover:text-blue-600 flex items-center gap-2" aria-label="Retour">
            <AiOutlineArrowLeft className="text-2xl" />
          </button>
          <div>
            <div className="font-semibold text-gray-800">{anonymityRevealed ? pair.username : "Anonyme"}</div>
            <div className="text-xs text-gray-500">{emotion || ""}</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {!anonymityRevealed && (
            <>
              <button onClick={requestAnonymity} className={`p-2 rounded-full ${anonymityRequestSent ? "bg-gray-200 text-gray-400" : "bg-blue-600 text-white"}`} aria-label="Demander anonymat">
                <FaUserSecret />
              </button>
              <button onClick={revealAnonymity} className="p-2 rounded-full bg-green-600 text-white" aria-label="Lever anonymat">
                <FaUserCheck />
              </button>
            </>
          )}
          {anonymityRevealed && pair?.avatar && <img src={pair.avatar} alt={pair.username} className="w-10 h-10 rounded-full" />}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 mt-20 space-y-3" role="log" aria-live="polite">
        {loadingMessages && <div className="text-center text-gray-500 py-4">Chargement des messages…</div>}
        {!loadingMessages && messages.length === 0 && <p className="text-gray-400 text-center mt-10">Commencez la conversation en toute confiance ! 🌟</p>}
        {messages.map((msg) => (msg?._id && typeof msg.text === "string" ? <MessageBubble key={msg._id} m={msg} /> : null))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex items-center p-3 border-t border-gray-300 bg-white">
        <input
          type="text"
          placeholder={`Exprime-toi (${emotion || "tes émotions"})...`}
          className="flex-1 p-2 border rounded-xl focus:ring-2 focus:ring-blue-400 mr-2"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSend();
            }
          }}
          aria-label="Votre message"
        />
        <button
          onClick={handleSend}
          disabled={sending || !input.trim()}
          className={`p-3 rounded-xl transition ${sending || !input.trim() ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-blue-600 text-white hover:bg-blue-700"}`}
          aria-label="Envoyer message"
        >
          <AiOutlineSend className="text-xl" />
        </button>
      </div>
    </div>
  );
};

export default ChatConfie;
