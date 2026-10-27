// Signaux d'engagement : vues des shouts, « Pas intéressé », centres d'intérêt.
const Shout = require("../models/Shout");
const Post = require("../models/Post");
const ShoutView = require("../models/ShoutView");
const FeedFeedback = require("../models/FeedFeedback");
const User = require("../models/User");
const { EMOTIONS } = require("../models/Shout");
const { reachMilestone } = require("../services/milestones");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");

const MAX_DWELL = 5 * 60 * 1000;
const TOPICS = ["humour", "musique", "danse", "sport", "foot", "mode", "beaute", "gaming", "etudes", "amour", "amitie", "voyage", "food", "art", "motivation", "cinema", "tech", "nature"];

// POST /api/shouts/views  { events: [{ shoutId, dwellMs, opened }] }
exports.recordShoutViews = asyncHandler(async (req, res) => {
  const events = (Array.isArray(req.body.events) ? req.body.events.slice(0, 60) : []).filter((e) => isValidId(e?.shoutId) && Number(e.dwellMs) >= 0);
  if (!events.length) return res.status(204).end();
  const shouts = await Shout.find({ _id: { $in: events.map((e) => e.shoutId) }, hidden: { $ne: true } }).select("user emotion anonymous").lean();
  const byId = new Map(shouts.map((s) => [String(s._id), s]));

  for (const e of events) {
    const shout = byId.get(String(e.shoutId));
    if (!shout || String(shout.user) === req.user.id) continue; // ses propres vues ne comptent pas
    const dwellMs = Math.min(Number(e.dwellMs) || 0, MAX_DWELL);
    const before = await ShoutView.findOneAndUpdate(
      { user: req.user.id, shout: shout._id },
      {
        $inc: { impressions: 1, dwellMs },
        $set: { author: shout.user, emotion: shout.emotion, anonymous: Boolean(shout.anonymous), ...(e.opened ? { opened: true } : {}) },
      },
      { upsert: true, new: false }
    );
    // Portée : une personne n'est comptée qu'une fois.
    const update = before ? { $inc: { dwellSum: dwellMs } } : { $inc: { views: 1, dwellSum: dwellMs } };
    const after = await Shout.findOneAndUpdate({ _id: shout._id }, update, { new: true, projection: { views: 1 } }).lean();
    if (!before && after) reachMilestone({ kind: "shout", id: String(shout._id), authorId: shout.user, count: after.views });
  }
  res.status(204).end();
});

// POST /api/feed/not-interested  { kind: "shout"|"post", id }
exports.notInterested = asyncHandler(async (req, res) => {
  const { kind, id } = req.body;
  if (!["shout", "post"].includes(kind) || !isValidId(id)) throw new HttpError(400, "Contenu invalide");
  let info;
  if (kind === "shout") {
    const s = await Shout.findById(id).select("user emotion anonymous").lean();
    if (!s) throw new HttpError(404, "Shout introuvable");
    // Shout anonyme : on ne mémorise pas l'auteur (seulement l'émotion).
    info = { author: s.anonymous ? null : s.user, emotion: s.emotion, tags: [] };
  } else {
    const p = await Post.findById(id).select("userId tags emotions").lean();
    if (!p) throw new HttpError(404, "Publication introuvable");
    info = { author: p.userId, emotion: p.emotions?.[0]?.type || null, tags: (p.tags || []).map((t) => t.label) };
  }
  if (String(info.author) === req.user.id) throw new HttpError(400, "C'est ton propre contenu");
  await FeedFeedback.updateOne({ user: req.user.id, kind, target: id }, { $set: info }, { upsert: true });
  res.json({ ok: true });
});

// PUT /api/users/interests  { emotions: [], topics: [] }
exports.setInterests = asyncHandler(async (req, res) => {
  const emotions = [...new Set((req.body.emotions || []).filter((e) => EMOTIONS.includes(e)))].slice(0, 6);
  const topics = [...new Set((req.body.topics || []).filter((t) => TOPICS.includes(t)))].slice(0, 10);
  await User.updateOne({ _id: req.user.id }, { $set: { interests: { emotions, topics, setAt: new Date() } } });
  res.json({ interests: { emotions, topics } });
});

exports.TOPICS = TOPICS;
