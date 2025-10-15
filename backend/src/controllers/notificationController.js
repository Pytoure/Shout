const Notification = require("../models/Notification");

// 🔹 Récupérer toutes les notifications d’un utilisateur
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .populate("senderId", "username avatar");

    return res.status(200).json({
      success: true,
      notifications,
    });
  } catch (error) {
    console.error("Erreur getNotifications:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des notifications",
      error: error.message,
    });
  }
};

// 🔹 Marquer une notification comme lue
exports.markAsRead = async (req, res) => {
  try {
    const notif = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );

    if (!notif) {
      return res.status(404).json({ success: false, message: "Notification introuvable" });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marquée comme lue",
      notification: notif,
    });
  } catch (error) {
    console.error("Erreur markAsRead:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la mise à jour de la notification",
      error: error.message,
    });
  }
};

// 🔹 Supprimer une notification
exports.deleteNotification = async (req, res) => {
  try {
    const notif = await Notification.findByIdAndDelete(req.params.id);

    if (!notif) {
      return res.status(404).json({ success: false, message: "Notification introuvable" });
    }

    return res.status(200).json({
      success: true,
      message: "Notification supprimée",
    });
  } catch (error) {
    console.error("Erreur deleteNotification:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression de la notification",
      error: error.message,
    });
  }
};
