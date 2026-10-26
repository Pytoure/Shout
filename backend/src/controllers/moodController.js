const MoodEntry = require("../models/MoodEntry");
const User = require("../models/User");
const { EMOTIONS } = require("../models/Shout");
const { localNow } = require("../services/time");
const { asyncHandler, HttpError } = require("../utils/http");

// Check-in privé du jour (remplace celui du jour s'il existe déjà).
exports.checkin = asyncHandler(async (req, res) => {
  const { emotion, note } = req.body;
  if (!EMOTIONS.includes(emotion)) throw new HttpError(400, "Émotion invalide");
  const user = await User.findById(req.user.id).select("timezone").lean();
  const { day } = localNow(user?.timezone);

  const entry = await MoodEntry.findOneAndUpdate(
    { user: req.user.id, day },
    { emotion, note: (note || "").slice(0, 280) },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.status(201).json(entry);
});

exports.listMoods = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  const entries = await MoodEntry.find({ user: req.user.id, createdAt: { $gte: since } }).sort({ day: -1 }).lean();
  const user = await User.findById(req.user.id).select("timezone").lean();
  const today = localNow(user?.timezone).day;
  res.json({ entries, today: entries.find((e) => e.day === today) || null });
});
