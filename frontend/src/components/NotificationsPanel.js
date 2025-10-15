import React from "react";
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

  return (
    <div
      className="w-80 max-w-full p-2 bg-white shadow-lg rounded overflow-y-auto"
      aria-label="Panneau des notifications"
    >
      {list.length === 0 ? (
        <div className="p-4 text-center text-gray-500">Aucune notification</div>
      ) : (
        list.map((n) => (
          <div
            key={n._id}
            className={`p-2 border-b last:border-b-0 ${
              n.isRead ? "opacity-60" : "opacity-100"
            }`}
          >
            <div className="font-semibold text-gray-800">
              {n.sender?.username || "Système"}
            </div>
            <div className="text-gray-700">{n.content}</div>
            <div className="text-xs mt-1 flex gap-2">
              {!n.isRead && (
                <button
                  onClick={() => markRead(n._id)}
                  className="text-blue-500 hover:underline"
                >
                  Marquer lu
                </button>
              )}
              {n.payload?.link && (
                <a
                  href={n.payload.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 hover:underline"
                >
                  Voir
                </a>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
