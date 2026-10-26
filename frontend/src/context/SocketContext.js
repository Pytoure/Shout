import React, { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "../lib/api";
import { flushOutbox } from "../lib/outbox";
import { useAuth } from "./AuthContext";

const SocketContext = createContext({ socket: null, connected: false });

// Un seul socket authentifié par session ; il est recréé quand le jeton change.
export const SocketProvider = ({ children }) => {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      setConnected(false);
      return;
    }

    const s = io(SOCKET_URL, {
      auth: { token, visible: document.visibilityState === "visible" },
      transports: ["websocket", "polling"],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    // Au (re)branchement, on envoie les actions faites hors ligne.
    const onConnect = () => {
      setConnected(true);
      flushOutbox();
    };
    const onDisconnect = () => setConnected(false);
    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("connect_error", (err) => {
      if (process.env.NODE_ENV !== "production") console.warn("Socket:", err.message);
    });

    // Le serveur n'envoie de push que si l'app n'est pas au premier plan.
    // Sur mobile, on force aussi la reconnexion au retour au premier plan.
    const onVisible = () => {
      const visible = document.visibilityState === "visible";
      s.auth.visible = visible;
      if (s.connected) s.emit("presence", { visible });
      else if (visible) s.connect();
    };
    document.addEventListener("visibilitychange", onVisible);

    setSocket(s);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      s.removeAllListeners();
      s.disconnect();
    };
  }, [token]);

  return <SocketContext.Provider value={{ socket, connected }}>{children}</SocketContext.Provider>;
};

export const useSocket = () => useContext(SocketContext);

/** Abonne un handler à un événement socket le temps de vie du composant. */
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  const handlerRef = React.useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!socket) return;
    const listener = (...args) => handlerRef.current(...args);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event]);
}
