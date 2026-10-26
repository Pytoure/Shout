import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { notificationsApi } from "../lib/api";
import { resumePush } from "../lib/push";
import { playSound } from "../lib/sound";
import { notificationText } from "../lib/notificationText";
import { useAuth } from "./AuthContext";
import { useSocketEvent } from "./SocketContext";

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [list, setList] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const listRef = React.useRef(list);
  listRef.current = list;

  const refresh = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const data = await notificationsApi.list();
      setList(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      /* silencieux : la cloche restera simplement vide */
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setList([]);
      setUnreadCount(0);
      return;
    }
    refresh();
    resumePush();
  }, [isAuthenticated, refresh]);

  // Notification temps réel.
  useSocketEvent("notification", (notif) => {
    // Une notification regroupée revient avec le même identifiant : on la remonte en tête.
    const existing = listRef.current.find((n) => n._id === notif._id);
    setList((prev) => [notif, ...prev.filter((n) => n._id !== notif._id)]);
    if (!existing || existing.isRead) setUnreadCount((c) => c + 1);
    playSound("message", 0.4);
    const text = notificationText(notif);
    if (document.visibilityState === "visible") {
      toast(text, { toastId: `${notif._id}-${notif.count || 1}`, autoClose: 3500 });
    } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        const n = new Notification("Shout", { body: text, icon: "/Shout192.png", badge: "/icons/badge.png" });
        n.onclick = () => {
          window.focus();
          if (notif.link) window.location.assign(notif.link);
        };
      } catch {
        /* certains navigateurs mobiles n'autorisent que le service worker */
      }
    }
  });

  const markRead = useCallback((id) => {
    const target = listRef.current.find((n) => n._id === id);
    if (!target || target.isRead) return;
    setList((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    notificationsApi.markRead(id).catch(() => {});
  }, []);

  const markAllRead = useCallback(() => {
    setList((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    notificationsApi.markAllRead().catch(() => {});
  }, []);

  const remove = useCallback((id) => {
    const target = listRef.current.find((n) => n._id === id);
    if (target && !target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
    setList((prev) => prev.filter((n) => n._id !== id));
    notificationsApi.remove(id).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ list, unreadCount, loading, refresh, markRead, markAllRead, remove }),
    [list, unreadCount, loading, refresh, markRead, markAllRead, remove]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export const useNotifications = () => useContext(NotificationContext);
