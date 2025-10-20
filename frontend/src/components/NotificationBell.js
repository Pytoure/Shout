// src/components/NotificationBell.js
import React, { useEffect } from "react";
import { useNotifications } from "../context/NotificationContext";
import { useSocket } from "../context/SocketContext";

export default function NotificationBell({ onOpen }) {
  const { unreadCount, list } = useNotifications();
  const { playSound, showNotification } = useSocket();

  // ✅ Joue un son + affiche une notif quand une nouvelle arrive
  useEffect(() => {
    if (list.length === 0) return;

    const lastNotification = list[list.length - 1];
    if (!lastNotification) return;

    // Lecture du son
    playSound("message.mp3");

    // Notification native avec icônes personnalisées
    showNotification(
      "Nouvelle notification 🔔",
      lastNotification.title || lastNotification.body || "Quelqu’un t’a envoyé un message !",
      "/icons/message.png",
      "/icons/badge.png"
    );
  }, [list, playSound, showNotification]);

  return (
    <button
      onClick={onOpen}
      className="relative p-1 focus:outline-none hover:scale-105 transition-transform duration-150"
      aria-label="Notifications"
    >
      {/* Icône cloche */}
      <img
        src="/icons/message.png"
        alt="Notifications"
        className="w-6 h-6 object-contain"
      />

      {/* Badge du nombre de notifications non lues */}
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-semibold w-5 h-5 flex items-center justify-center rounded-full shadow-md">
          {unreadCount}
        </span>
      )}
    </button>
  );
}
