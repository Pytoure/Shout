const Notification = require("../models/Notification");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

exports.getNotifications = asyncHandler(async (req, res) => {
  const { limit, before } = parsePagination(req.query, { defaultLimit: 30 });
  const filter = { userId: req.user.id };
  if (before) filter.createdAt = { $lt: before };

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit).populate("senderId", "username avatar"),
    Notification.countDocuments({ userId: req.user.id, isRead: false }),
  ]);
  res.json({ notifications, unreadCount });
});

exports.markAsRead = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Notification introuvable");
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { isRead: true },
    { new: true }
  );
  if (!notif) throw new HttpError(404, "Notification introuvable");
  res.json({ notification: notif });
});

exports.markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user.id, isRead: false }, { isRead: true });
  res.json({ message: "Toutes les notifications sont lues" });
});

exports.deleteNotification = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Notification introuvable");
  const notif = await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
  if (!notif) throw new HttpError(404, "Notification introuvable");
  res.json({ message: "Notification supprimée" });
});
