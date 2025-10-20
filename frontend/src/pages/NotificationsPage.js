// ✅ src/pages/NotificationsPage.js
import React from "react";
import { useNotifications } from "../context/NotificationContext";
import { markNotificationRead } from "../services/api";
const messageIcon = "/icons/message.png";
const badgeIcon = "/icons/badge.png";
const systemIcon = "/logo.png";  

const NotificationsPage = () => {
  const { list, markReadLocal } = useNotifications();

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      markReadLocal(id);
    } catch (err) {
      console.error("Erreur marquer notification lu:", err);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case "message":
        return messageIcon;
      case "pair_request":
        return badgeIcon;
      default:
        return systemIcon;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white p-4 sm:p-6 md:p-8">
      <h1 className="text-2xl sm:text-3xl font-bold text-blue-600 mb-6 text-center">
        🔔 Notifications
      </h1>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <img
            src={systemIcon}
            alt="Aucune notification"
            className="w-24 h-24 mb-4 opacity-60"
          />
          <p className="text-gray-500 text-center text-lg">
            Aucune notification pour le moment
          </p>
        </div>
      ) : (
        <ul className="max-w-3xl mx-auto space-y-4">
          {list.map((notif) => {
            const senderName =
              notif.sender?.username || notif.sender || "Système";
            const icon = getIcon(notif.type);
            const borderColor =
              notif.type === "pair_request"
                ? "border-blue-400"
                : notif.type === "message"
                ? "border-green-400"
                : "border-gray-400";

            return (
              <li
                key={notif._id}
                className={`flex items-start gap-3 bg-white p-4 rounded-2xl shadow-md border-l-4 ${borderColor} transition hover:shadow-lg ${
                  notif.isRead ? "opacity-60" : ""
                }`}
              >
                {/* Icône */}
                <img
                  src={icon}
                  alt={notif.type}
                  className="w-10 h-10 rounded-full object-contain"
                />

                {/* Contenu */}
                <div className="flex-1">
                  <div className="font-semibold flex justify-between items-center">
                    <span className="text-gray-800">{senderName}</span>
                    <span className="text-xs text-gray-500 capitalize ml-2">
                      {notif.type?.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-1 text-gray-700 break-words">
                    {notif.content}
                  </div>

                  {/* Actions */}
                  <div className="text-xs mt-3 flex gap-3 items-center">
                    {!notif.isRead && (
                      <button
                        onClick={() => handleMarkRead(notif._id)}
                        className="text-blue-500 hover:underline font-medium transition"
                      >
                        Marquer comme lu
                      </button>
                    )}
                    {notif.payload?.link && (
                      <a
                        href={notif.payload.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-600 underline hover:text-blue-600 transition"
                      >
                        Voir
                      </a>
                    )}
                  </div>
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
