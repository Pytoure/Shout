import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { conversationsApi } from "../lib/api";
import { useAuth } from "./AuthContext";
import { useSocket, useSocketEvent } from "./SocketContext";

const MessagesContext = createContext({ unread: 0, requests: 0, refresh: () => {} });

/** Badge de la messagerie : messages non lus + demandes en attente. */
export const MessagesProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [counts, setCounts] = useState({ unread: 0, requests: 0 });
  const [activeConversation, setActiveConversation] = useState(null);
  const { socket } = useSocket();

  const refresh = useCallback(() => {
    if (!isAuthenticated) return;
    conversationsApi.unread().then(setCounts).catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) refresh();
    else setCounts({ unread: 0, requests: 0 });
  }, [isAuthenticated, refresh]);

  useSocketEvent("dm:message", ({ conversationId, message }) => {
    if (message.sender === user?._id) return;
    // Le message est arrivé sur cet appareil : l'expéditeur voit ✓✓ (où que l'on soit dans l'app).
    socket?.emit("dm:delivered", { conversationId });
    if (conversationId !== activeConversation) refresh();
  });
  useSocketEvent("dm:accepted", refresh);
  useSocketEvent("connect", refresh);

  const value = useMemo(
    () => ({ ...counts, total: counts.unread + counts.requests, refresh, setActiveConversation }),
    [counts, refresh]
  );
  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
};

export const useMessages = () => useContext(MessagesContext);
