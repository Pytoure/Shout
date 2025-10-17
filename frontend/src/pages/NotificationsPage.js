// src/pages/NotificationsPage.js
import React from "react";
import { useNotifications } from "../context/NotificationContext";

const NotificationsPage = () => {
  const { list, markNotificationReadAndLocal } = useNotifications();

  const handleMarkRead = async (id) => {
    try {
      await markNotificationReadAndLocal(id);
    } catch (err) {
      console.error("Erreur marquer notification lu:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white p-4">
      <h1 className="text-2xl font-bold text-blue-600 mb-4">Notifications</h1>

      {list.length === 0 ? (
        <p className="text-gray-700">Aucune notification</p>
      ) : (
        <ul className="space-y-4">
          {list.map((notif) => {
            const senderName = notif.sender?.username || notif.sender || "Système";
            const borderClass =
              notif.type === "pair_request"
                ? "border-l-4 border-blue-400"
                : notif.type === "message"
                ? "border-l-4 border-green-400"
                : "border-l-4 border-gray-400";

            return (
              <li
                key={notif._id}
                className={`bg-white p-4 rounded-2xl shadow-md ${notif.isRead ? "opacity-60" : ""} ${borderClass}`}
              >
                <div className="font-semibold flex justify-between items-center">
                  <span>{senderName}</span>
                  <span className="text-xs text-gray-500 ml-2">{notif.type}</span>
                </div>
                <div className="mt-1">{notif.content}</div>
                <div className="text-xs mt-2 flex gap-2">
                  {!notif.isRead && (
                    <button
                      onClick={() => handleMarkRead(notif._id)}
                      className="text-blue-500 hover:underline transition"
                    >
                      Marquer lu
                    </button>
                  )}
                  {notif.payload?.link && (
                    <a
                      href={notif.payload.link}
                      className="text-gray-600 underline hover:text-blue-600 transition"
                    >
                      Voir
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default NotificationsPage;
