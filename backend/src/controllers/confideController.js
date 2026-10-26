// Le matching et l'envoi de messages passent par Socket.IO (voir socket.js).
// L'API REST sert à recharger l'historique d'une conversation en cours.
const ConfideMessage = require("../models/ConfideMessage");
const { isRoomMember, getRoom } = require("../socket");
const { asyncHandler, HttpError } = require("../utils/http");

exports.getRoom = asyncHandler(async (req, res) => {
  const { roomId } = req.params;
  if (!isRoomMember(roomId, req.user.id)) throw new HttpError(404, "Conversation terminée");

  const room = getRoom(roomId);
  const messages = await ConfideMessage.find({ roomId }).sort({ createdAt: 1 }).limit(500).lean();
  res.json({
    roomId,
    emotion: room.emotion,
    conversationId: room.conversationId || null,
    messages: messages.map((m) => ({
      _id: m._id,
      roomId,
      text: m.text,
      senderId: m.senderId.toString(),
      createdAt: m.createdAt,
    })),
  });
});
