// src/components/NotificationsPanel.js
import React, { useEffect } from "react";
import { useNotifications } from "../context/NotificationContext";
import { markNotificationRead } from "../services/api";

export default function NotificationsPanel() {
  const { list, markReadLocal } = useNotifications();

  const markRead = async (id) => {
    try {
      await markNotificationRead(id);
      markReadLocal(id);
    } catch (e) {
      console.error("Erreur lors du marquage comme lu :", e);
    }
  };

  // ✅ Lecture du son à chaque nouvelle notification
  useEffect(() => {
    if (list.length === 0) return;

    const lastNotif = list[list.length - 1];
    if (!lastNotif || lastNotif.isRead) return;

    const audio = new Audio("/sounds/message.mp3");
    audio.volume = 0.5;
    audio.play().catch(() => {});
  }, [list]);

  return (
    <div
      className="w-80 max-w-full p-2 bg-white shadow-xl rounded-lg overflow-y-auto border border-gray-100"
      aria-label="Panneau des notifications"
    >
      {list.length === 0 ? (
        <div className="p-4 text-center text-gray-500 text-sm">
          Aucune notification 📭
        </div>
      ) : (
        list.map((n) => (
          <div
            key={n._id}
            className={`flex items-start gap-3 p-3 border-b last:border-b-0 rounded-md transition-all duration-150 ${
              n.isRead ? "opacity-60" : "bg-gray-50 hover:bg-gray-100"
            }`}
          >
            {/* Icône associée */}
            <img
              src={
                n.type === "pair_request"
                  ? "/icons/badge.png"
                  : n.type === "message"
                  ? "/icons/message.png"
                  : "/icons/message.png"
              }
              alt="Icône notification"
              className="w-8 h-8 object-contain rounded-full"
            />

            {/* Contenu texte */}
            <div className="flex-1">
              <div className="font-semibold text-gray-800 text-sm">
                {n.sender?.username || "Système"}
              </div>
              <div className="text-gray-700 text-sm">{n.content}</div>

              <div className="text-xs mt-2 flex gap-3">
                {!n.isRead && (
                  <button
                    onClick={() => markRead(n._id)}
                    className="text-blue-500 hover:text-blue-700 hover:underline transition-colors duration-150"
                  >
                    Marquer lu
                  </button>
                )}
                {n.payload?.link && (
                  <a
                    href={n.payload.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-600 hover:text-gray-800 hover:underline transition-colors duration-150"
                  >
                    Voir
                  </a>
                )}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
