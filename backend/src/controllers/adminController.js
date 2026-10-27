// Console d'administration : pilotage, utilisateurs, contenus, temps réel, système, annonces, audit.
const mongoose = require("mongoose");
const User = require("../models/User");
const Shout = require("../models/Shout");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const MoodEntry = require("../models/MoodEntry");
const Notification = require("../models/Notification");
const Report = require("../models/Report");
const Circle = require("../models/Circle");
const CircleMessage = require("../models/CircleMessage");
const PostComment = require("../models/PostComment");
const { removePostComment, syncCommentsCount } = require("../services/postComments");
const { announceRemoval } = require("./moderationController");
const AdminAction = require("../models/AdminAction");
const { emitToUser, isOnline, disconnectUser, realtimeStats } = require("../socket");
const { isPushEnabled } = require("../config/firebase");
const { sendPushToUser } = require("../services/push");
const { accountBlock, canModerate } = require("../services/accountStatus");
const { DAY_MS, parsePeriod, fillDays, pctChange, median, valenceByDay, maskIdentifier } = require("../services/adminStats");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");
const { removeComment } = require("../services/comments");

const URGENT_REASONS = ["self_harm", "minor_safety"];
const CONTENT_MODELS = { shout: Shout, comment: Comment, post: Post, circle: Circle, circle_message: CircleMessage, post_comment: PostComment };
const OWNER_FIELD = { shout: "user", comment: "user", post: "userId", circle: "creator", circle_message: "user", post_comment: "user" };
const TEXT_FIELD = { shout: "content", comment: "content", post: "caption", circle: "title", circle_message: "text", post_comment: "content" };
const PAGE_SIZE = 25;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pageOf = (q) => Math.max(parseInt(q.page, 10) || 1, 1);

/** Trace une décision de l'équipe dans le journal d'audit. */
const audit = (req, action, { targetType = null, targetId = null, targetLabel = "", reason = "", meta = {} } = {}) =>
  AdminAction.create({ actor: req.user.id, action, targetType, targetId, targetLabel, reason: (reason || "").slice(0, 500), meta }).catch((err) =>
    console.error("❌ Audit:", err.message)
  );

const perDay = (Model, from, match = {}) =>
  Model.aggregate([
    { $match: { createdAt: { $gte: from }, ...match } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
  ]);

const countBetween = (Model, from, to, match = {}) => Model.countDocuments({ createdAt: { $gte: from, $lt: to }, ...match });

/** Indicateur avec comparaison à la période précédente de même durée. */
async function metric(Model, from, prevFrom, now, match) {
  const [current, previous] = await Promise.all([countBetween(Model, from, now, match), countBetween(Model, prevFrom, from, match)]);
  return { value: current, previous, change: pctChange(current, previous) };
}

// ---------------------------------------------------------------- Vue d'ensemble
exports.overview = asyncHandler(async (req, res) => {
  const days = parsePeriod(req.query.days);
  const now = new Date();
  const from = new Date(now - days * DAY_MS);
  const prevFrom = new Date(now - 2 * days * DAY_MS);
  const since = (ms) => ({ lastActiveAt: { $gte: new Date(now - ms) } });

  const [
    usersTotal, dau, wau, mau,
    signups, shouts, echoes, posts, messages, checkins, circles, circleMessages,
    shoutsWithEcho, reportsOpen, reportsUrgent,
    signupRows, shoutRows, echoRows, messageRows,
    emotionRows, valenceShoutRows, valenceMoodRows, firstEchoRows, retention,
  ] = await Promise.all([
    User.estimatedDocumentCount(),
    User.countDocuments(since(DAY_MS)),
    User.countDocuments(since(7 * DAY_MS)),
    User.countDocuments(since(30 * DAY_MS)),
    metric(User, from, prevFrom, now),
    metric(Shout, from, prevFrom, now),
    metric(Comment, from, prevFrom, now),
    metric(Post, from, prevFrom, now),
    metric(Message, from, prevFrom, now),
    metric(MoodEntry, from, prevFrom, now),
    metric(Circle, from, prevFrom, now),
    metric(CircleMessage, from, prevFrom, now),
    Shout.countDocuments({ createdAt: { $gte: from }, commentsCount: { $gt: 0 } }),
    Report.countDocuments({ status: "open" }),
    Report.countDocuments({ status: "open", reason: { $in: URGENT_REASONS } }),
    perDay(User, from),
    perDay(Shout, from),
    perDay(Comment, from),
    perDay(Message, from),
    Shout.aggregate([{ $match: { createdAt: { $gte: from } } }, { $group: { _id: "$emotion", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Shout.aggregate([
      { $match: { createdAt: { $gte: from } } },
      { $group: { _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, emotion: "$emotion" }, count: { $sum: 1 } } },
    ]),
    MoodEntry.aggregate([
      { $match: { createdAt: { $gte: from } } },
      { $group: { _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, emotion: "$emotion" }, count: { $sum: 1 } } },
    ]),
    // Délai avant le premier écho reçu d'une autre personne (minutes).
    Comment.aggregate([
      { $match: { createdAt: { $gte: from } } },
      { $sort: { createdAt: 1 } },
      { $lookup: { from: "shouts", localField: "shout", foreignField: "_id", as: "s", pipeline: [{ $project: { user: 1, createdAt: 1 } }] } },
      { $unwind: "$s" },
      { $match: { "s.createdAt": { $gte: from }, $expr: { $ne: ["$user", "$s.user"] } } },
      { $group: { _id: "$shout", first: { $first: "$createdAt" }, shoutAt: { $first: "$s.createdAt" } } },
      { $limit: 3000 },
      { $project: { minutes: { $divide: [{ $subtract: ["$first", "$shoutAt"] }, 60000] } } },
    ]),
    // Rétention J7 approximative : inscrits il y a 7 à 37 jours, revenus au moins 7 jours après.
    User.aggregate([
      { $match: { createdAt: { $gte: new Date(now - 37 * DAY_MS), $lt: new Date(now - 7 * DAY_MS) } } },
      { $group: { _id: null, cohort: { $sum: 1 }, back: { $sum: { $cond: [{ $gte: ["$lastActiveAt", { $add: ["$createdAt", 7 * DAY_MS] }] }, 1, 0] } } } },
    ]),
  ]);

  const valenceRows = [...valenceShoutRows, ...valenceMoodRows];
  const cohort = retention[0]?.cohort || 0;

  res.json({
    days,
    generatedAt: now,
    kpis: {
      usersTotal,
      dau,
      wau,
      mau,
      stickiness: mau ? Math.round((dau / mau) * 1000) / 10 : null,
      signups,
      shouts,
      echoes,
      posts,
      messages,
      checkins,
      circles,
      circleMessages,
      circlesActive: await Circle.countDocuments({ status: "active", hidden: false }),
      echoRate: shouts.value ? Math.round((shoutsWithEcho / shouts.value) * 1000) / 10 : null,
      medianFirstEchoMinutes: (() => {
        const m = median(firstEchoRows.map((r) => r.minutes));
        return m === null ? null : Math.round(m);
      })(),
      retentionD7: cohort ? Math.round(((retention[0].back || 0) / cohort) * 1000) / 10 : null,
      retentionCohort: cohort,
      reportsOpen,
      reportsUrgent,
    },
    series: {
      signups: fillDays(signupRows, days, now),
      shouts: fillDays(shoutRows, days, now),
      echoes: fillDays(echoRows, days, now),
      messages: fillDays(messageRows, days, now),
      valence: valenceByDay(valenceRows, days, now),
    },
    emotions: emotionRows.map((r) => ({ emotion: r._id || "autre", count: r.count })),
    realtime: realtimeStats(),
  });
});

// ---------------------------------------------------------------- Utilisateurs
const statusFilter = (status, now) => {
  if (status === "banned") return { status: "banned" };
  if (status === "suspended") return { status: "suspended", suspendedUntil: { $gt: now } };
  if (status === "active") return { $or: [{ status: "active" }, { status: { $exists: false } }, { status: "suspended", suspendedUntil: { $lte: now } }] };
  return {};
};

const userRow = (u, viewerRole, reportCounts = {}) => ({
  _id: u._id,
  username: u.username,
  avatar: u.avatar,
  emailOrPhone: viewerRole === "admin" ? u.emailOrPhone : maskIdentifier(u.emailOrPhone),
  role: u.role || "user",
  status: accountBlock(u)?.status || "active",
  suspendedUntil: accountBlock(u)?.until || null,
  suspendReason: u.suspendReason || "",
  createdAt: u.createdAt,
  lastActiveAt: u.lastActiveAt || null,
  followersCount: u.followersCount ?? (u.followers || []).length,
  online: isOnline(u._id.toString()),
  openReports: reportCounts[u._id.toString()] || 0,
});

exports.listUsers = asyncHandler(async (req, res) => {
  const now = new Date();
  const q = (req.query.q || "").trim();
  const filter = { ...statusFilter(req.query.status, now) };
  if (["user", "moderator", "admin"].includes(req.query.role)) filter.role = req.query.role;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    const or = [{ username: rx }, { emailOrPhone: rx }];
    if (isValidId(q)) or.push({ _id: q });
    filter.$and = [...(filter.$and || []), { $or: or }];
  }
  const sorts = { recent: { createdAt: -1 }, active: { lastActiveAt: -1 }, name: { username: 1 } };
  const sort = sorts[req.query.sort] || sorts.recent;
  const page = pageOf(req.query);

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort(sort)
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select("username avatar emailOrPhone role status suspendedUntil suspendReason createdAt lastActiveAt followers")
      .lean(),
  ]);

  const ids = users.map((u) => u._id);
  const counts = await Report.aggregate([{ $match: { targetUser: { $in: ids }, status: "open" } }, { $group: { _id: "$targetUser", n: { $sum: 1 } } }]);
  const reportCounts = Object.fromEntries(counts.map((c) => [c._id.toString(), c.n]));

  res.json({ total, page, pageSize: PAGE_SIZE, items: users.map((u) => userRow(u, req.user.role, reportCounts)) });
});

exports.getUser = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const user = await User.findById(req.params.id).select("+fcmTokens").lean();
  if (!user) throw new HttpError(404, "Utilisateur introuvable");
  const id = user._id;

  const [shouts, comments, posts, messages, checkins, reportsAgainst, reportsFiled, recentShouts, recentPosts, recentComments, history, lastMood] = await Promise.all([
    Shout.countDocuments({ user: id }),
    Comment.countDocuments({ user: id }),
    Post.countDocuments({ userId: id }),
    Message.countDocuments({ sender: id }),
    MoodEntry.countDocuments({ user: id }),
    Report.aggregate([{ $match: { targetUser: id } }, { $group: { _id: { reason: "$reason", status: "$status" }, n: { $sum: 1 } } }]),
    Report.countDocuments({ reporter: id }),
    Shout.find({ user: id }).sort({ createdAt: -1 }).limit(8).select("content emotion hidden reportsCount commentsCount createdAt").lean(),
    Post.find({ userId: id }).sort({ createdAt: -1 }).limit(6).select("mediaUrl mediaType caption hidden createdAt").lean(),
    Comment.find({ user: id }).sort({ createdAt: -1 }).limit(8).select("content shout hidden anonymous createdAt").lean(),
    AdminAction.find({ targetId: id }).sort({ createdAt: -1 }).limit(20).populate("actor", "username avatar").lean(),
    MoodEntry.findOne({ user: id }).sort({ createdAt: -1 }).select("emotion day").lean(),
  ]);

  const byReason = {};
  let openAgainst = 0;
  for (const r of reportsAgainst) {
    byReason[r._id.reason] = (byReason[r._id.reason] || 0) + r.n;
    if (r._id.status === "open") openAgainst += r.n;
  }

  res.json({
    user: {
      ...userRow(user, req.user.role),
      bio: user.bio,
      gender: user.gender,
      language: user.language,
      timezone: user.timezone,
      dmPolicy: user.dmPolicy,
      isMinor: user.birthDate ? Date.now() - new Date(user.birthDate).getTime() < 18 * 365.25 * DAY_MS : null,
      followingCount: (user.following || []).length,
      devices: (user.fcmTokens || []).length,
      lastMood,
    },
    stats: { shouts, comments, posts, messages, checkins, reportsFiled, reportsAgainst: Object.values(byReason).reduce((a, b) => a + b, 0), openAgainst, byReason },
    recent: { shouts: recentShouts, posts: recentPosts, comments: recentComments },
    history,
    permissions: { canModerate: canModerate(req.user, user), canChangeRole: req.user.role === "admin" && String(id) !== req.user.id },
  });
});

async function loadTarget(req) {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const target = await User.findById(req.params.id);
  if (!target) throw new HttpError(404, "Utilisateur introuvable");
  if (!canModerate(req.user, target)) throw new HttpError(403, "Action non autorisée");
  return target;
}

exports.suspendUser = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const days = Number(req.body.days);
  const reason = (req.body.reason || "").trim().slice(0, 300);
  if (!reason) throw new HttpError(400, "Indique une raison");
  const permanent = !days || days <= 0;
  if (permanent && req.user.role !== "admin") throw new HttpError(403, "Seul un admin peut désactiver définitivement un compte");

  target.status = permanent ? "banned" : "suspended";
  target.suspendedUntil = permanent ? null : new Date(Date.now() + Math.min(days, 365) * DAY_MS);
  target.suspendReason = reason;
  await target.save();
  disconnectUser(target._id.toString());

  await audit(req, permanent ? "user.ban" : "user.suspend", { targetType: "user", targetId: target._id, targetLabel: target.username, reason, meta: { days: permanent ? null : days } });
  res.json({ message: permanent ? "Compte désactivé" : "Compte suspendu", status: target.status, suspendedUntil: target.suspendedUntil });
});

exports.restoreUser = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  target.status = "active";
  target.suspendedUntil = null;
  target.suspendReason = "";
  await target.save();
  await audit(req, "user.restore", { targetType: "user", targetId: target._id, targetLabel: target.username, reason: req.body.reason });
  res.json({ message: "Compte réactivé" });
});

exports.setRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!User.ROLES.includes(role)) throw new HttpError(400, "Rôle invalide");
  if (req.params.id === req.user.id) throw new HttpError(400, "Tu ne peux pas modifier ton propre rôle");
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const target = await User.findById(req.params.id);
  if (!target) throw new HttpError(404, "Utilisateur introuvable");
  const previous = target.role;
  target.role = role;
  await target.save();
  await audit(req, "user.role", { targetType: "user", targetId: target._id, targetLabel: target.username, meta: { from: previous, to: role } });
  res.json({ message: "Rôle mis à jour", role });
});

/** Masque d'un coup tous les contenus d'un compte (spam, raid). */
exports.hideAllContent = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const id = target._id;
  const results = await Promise.all([
    Shout.updateMany({ user: id, hidden: false }, { hidden: true }),
    Comment.updateMany({ user: id, hidden: false }, { hidden: true }),
    Post.updateMany({ userId: id, hidden: false }, { hidden: true }),
    PostComment.updateMany({ user: id, hidden: false }, { hidden: true }),
  ]);
  const hidden = results.reduce((n, r) => n + r.modifiedCount, 0);
  // Les compteurs des publications commentées par ce compte suivent.
  const touched = await PostComment.distinct("post", { user: id });
  await Promise.all(touched.map((p) => syncCommentsCount(p)));
  await audit(req, "user.hide_all", { targetType: "user", targetId: id, targetLabel: target.username, reason: req.body.reason, meta: { hidden } });
  res.json({ message: "Contenus masqués", hidden });
});

// ---------------------------------------------------------------- Contenus
exports.listContent = asyncHandler(async (req, res) => {
  const type = CONTENT_MODELS[req.query.type] ? req.query.type : "shout";
  const Model = CONTENT_MODELS[type];
  const owner = OWNER_FIELD[type];
  const filter = {};
  if (req.query.status === "hidden") filter.hidden = true;
  if (req.query.status === "visible") filter.hidden = false;
  if (req.query.status === "reported") filter.reportsCount = { $gt: 0 };
  if (type === "shout" && req.query.emotion) filter.emotion = String(req.query.emotion);
  if (isValidId(req.query.user)) filter[owner] = req.query.user;
  const q = (req.query.q || "").trim();
  if (q) filter[TEXT_FIELD[type]] = { $regex: escapeRegex(q), $options: "i" };
  const page = pageOf(req.query);

  const [total, items] = await Promise.all([
    Model.countDocuments(filter),
    Model.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select("-reactions")
      .populate(owner, "username avatar")
      .lean(),
  ]);

  res.json({
    total,
    page,
    pageSize: PAGE_SIZE,
    type,
    items: items.map((it) => ({ ...it, author: it[owner] || null })),
  });
});

exports.moderateContent = asyncHandler(async (req, res) => {
  const { type, id, action } = req.params;
  const Model = CONTENT_MODELS[type];
  if (!Model || !isValidId(id) || !["hide", "restore", "delete"].includes(action)) throw new HttpError(400, "Action invalide");
  const doc = await Model.findById(id);
  if (!doc) throw new HttpError(404, "Contenu introuvable");
  if (action === "hide") {
    doc.hidden = true;
    await doc.save();
    announceRemoval(type, doc);
  } else if (action === "restore") {
    doc.hidden = false;
    doc.reportsCount = 0;
    await doc.save();
    if (type === "post_comment") await syncCommentsCount(doc.post);
  } else if (type === "comment") {
    await removeComment(doc);
  } else if (type === "post_comment") {
    await removePostComment(doc);
  } else {
    await doc.deleteOne();
    if (type === "shout") await Comment.deleteMany({ shout: id });
    if (type === "circle") await CircleMessage.deleteMany({ circle: id });
    announceRemoval(type, doc);
  }

  // Les signalements ouverts sur ce contenu suivent la décision.
  await Report.updateMany(
    { targetType: type, targetId: id, status: "open" },
    { status: action === "restore" ? "dismissed" : "resolved", resolution: action }
  );
  const label = (doc[TEXT_FIELD[type]] || "").replace(/<[^>]+>/g, " ").trim().slice(0, 80);
  await audit(req, `content.${action}`, { targetType: type, targetId: doc._id, targetLabel: label, reason: req.body?.reason });
  res.json({ message: "Contenu mis à jour" });
});

// ---------------------------------------------------------------- Signalements
exports.listReports = asyncHandler(async (req, res) => {
  const status = ["open", "resolved", "dismissed"].includes(req.query.status) ? req.query.status : "open";
  const filter = { status };
  if (Report.REASONS.includes(req.query.reason)) filter.reason = req.query.reason;
  if (Report.TARGET_TYPES.includes(req.query.type)) filter.targetType = req.query.type;

  const reports = await Report.find(filter)
    .sort({ createdAt: status === "open" ? 1 : -1 }) // ouverts : les plus anciens d'abord (SLA)
    .limit(200)
    .populate("reporter", "username avatar")
    .populate("targetUser", "username avatar role status suspendedUntil")
    .lean();

  // Un contenu signalé plusieurs fois n'apparaît qu'une fois, avec toutes ses raisons.
  const groups = new Map();
  for (const r of reports) {
    const key = `${r.targetType}:${r.targetId}`;
    const g = groups.get(key) || { ...r, reasons: {}, reporters: [], count: 0 };
    g.reasons[r.reason] = (g.reasons[r.reason] || 0) + 1;
    if (r.reporter && g.reporters.length < 5) g.reporters.push(r.reporter);
    g.count += 1;
    if (URGENT_REASONS.includes(r.reason)) g.urgent = true;
    if (new Date(r.createdAt) < new Date(g.createdAt)) g.createdAt = r.createdAt;
    groups.set(key, g);
  }
  const list = [...groups.values()];

  const userIds = [...new Set(list.map((g) => g.targetUser?._id?.toString()).filter(Boolean))];
  const priorRows = userIds.length
    ? await Report.aggregate([
        { $match: { targetUser: { $in: userIds.map((i) => new mongoose.Types.ObjectId(i)) } } },
        { $group: { _id: "$targetUser", total: { $sum: 1 }, upheld: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } } } },
      ])
    : [];
  const prior = Object.fromEntries(priorRows.map((p) => [p._id.toString(), p]));

  const withPreview = await Promise.all(
    list.map(async (g) => {
      let preview = null;
      if (g.targetType === "shout") preview = await Shout.findById(g.targetId).select("content emotion hidden createdAt").lean();
      if (g.targetType === "comment") preview = await Comment.findById(g.targetId).select("content audio hidden shout").lean();
      if (g.targetType === "circle") preview = await Circle.findById(g.targetId).select("title description emotion hidden status").lean();
      if (g.targetType === "circle_message") preview = await CircleMessage.findById(g.targetId).select("text audio hidden circle").lean();
      if (g.targetType === "post") preview = await Post.findById(g.targetId).select("mediaUrl mediaType caption hidden").lean();
      if (g.targetType === "post_comment") preview = await PostComment.findById(g.targetId).select("content hidden post").lean();
      if (g.targetType === "message") preview = await Message.findById(g.targetId).select("text createdAt").lean();
      if (g.targetType === "user") preview = await User.findById(g.targetId).select("username avatar bio").lean();
      const history = prior[g.targetUser?._id?.toString()] || { total: 0, upheld: 0 };
      return { ...g, preview: preview || null, authorHistory: { total: history.total, upheld: history.upheld } };
    })
  );

  withPreview.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || b.count - a.count || new Date(a.createdAt) - new Date(b.createdAt));
  const counts = await Report.aggregate([{ $match: { status: "open" } }, { $group: { _id: "$reason", n: { $sum: 1 } } }]);
  res.json({ items: withPreview, openByReason: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
});

// ---------------------------------------------------------------- Temps réel
exports.realtime = asyncHandler(async (req, res) => {
  const now = Date.now();
  const from = new Date(now - 60 * 60 * 1000);
  const bucket = (Model) =>
    Model.aggregate([
      { $match: { createdAt: { $gte: from } } },
      { $group: { _id: { $floor: { $divide: [{ $subtract: [new Date(now), "$createdAt"] }, 5 * 60 * 1000] } }, count: { $sum: 1 } } },
    ]);
  const [shouts, echoes, messages, latestUsers] = await Promise.all([
    bucket(Shout),
    bucket(Comment),
    bucket(Message),
    User.find().sort({ createdAt: -1 }).limit(6).select("username avatar createdAt").lean(),
  ]);
  const series = Array.from({ length: 12 }, (_, i) => {
    const slot = 11 - i;
    const pick = (rows) => rows.find((r) => r._id === slot)?.count || 0;
    return { minutesAgo: slot * 5, shouts: pick(shouts), echoes: pick(echoes), messages: pick(messages) };
  });
  res.json({ ...realtimeStats(), lastHour: series, latestUsers, at: new Date(now) });
});

// ---------------------------------------------------------------- Système
exports.system = asyncHandler(async (req, res) => {
  const conn = mongoose.connection;
  let dbPingMs = null;
  let dbStats = null;
  try {
    const t0 = Date.now();
    await conn.db.admin().command({ ping: 1 });
    dbPingMs = Date.now() - t0;
    const s = await conn.db.stats();
    dbStats = { collections: s.collections, objects: s.objects, dataSize: s.dataSize, storageSize: s.storageSize, indexSize: s.indexSize };
  } catch {
    /* statistiques indisponibles sur certaines offres */
  }

  const models = { User, Shout, Comment, Post, Message, Conversation, MoodEntry, Notification, Report, AdminAction, Circle, CircleMessage };
  const counts = Object.fromEntries(
    await Promise.all(Object.entries(models).map(async ([name, M]) => [name, await M.estimatedDocumentCount().catch(() => null)]))
  );
  const mem = process.memoryUsage();

  res.json({
    server: {
      uptimeSec: Math.round(process.uptime()),
      node: process.version,
      platform: `${process.platform}/${process.arch}`,
      memory: { rss: mem.rss, heapUsed: mem.heapUsed, heapTotal: mem.heapTotal },
      env: process.env.NODE_ENV || "development",
      commit: (process.env.RENDER_GIT_COMMIT || "").slice(0, 7) || null,
      service: process.env.RENDER_SERVICE_NAME || null,
      startedAt: new Date(Date.now() - process.uptime() * 1000),
    },
    database: { state: ["déconnectée", "connectée", "connexion…", "déconnexion…"][conn.readyState] || "inconnue", connected: conn.readyState === 1, pingMs: dbPingMs, name: conn.name, stats: dbStats },
    integrations: {
      push: isPushEnabled(),
      cloudinary: Boolean(process.env.CLOUD_NAME && process.env.CLOUD_API_KEY && process.env.CLOUD_API_SECRET),
      adminBootstrap: Boolean(process.env.ADMIN_EMAILS),
      frontendUrl: process.env.FRONTEND_URL || null,
    },
    counts,
    realtime: realtimeStats(),
  });
});

// ---------------------------------------------------------------- Annonces
const AUDIENCES = { all: null, active7: 7, active30: 30 };

exports.announce = asyncHandler(async (req, res) => {
  const message = (req.body.message || "").trim();
  const title = (req.body.title || "").trim().slice(0, 60);
  const link = typeof req.body.link === "string" && req.body.link.startsWith("/") ? req.body.link.slice(0, 200) : null;
  const audience = req.body.audience in AUDIENCES ? req.body.audience : "all";
  if (!message || message.length > 280) throw new HttpError(400, "Le message doit faire entre 1 et 280 caractères");

  const filter = { status: { $ne: "banned" } };
  if (AUDIENCES[audience]) filter.lastActiveAt = { $gte: new Date(Date.now() - AUDIENCES[audience] * DAY_MS) };
  const recipients = await User.find(filter).select("_id").lean();

  const content = title ? `${title} — ${message}` : message;
  let created = 0;
  for (let i = 0; i < recipients.length; i += 1000) {
    const docs = await Notification.insertMany(
      recipients.slice(i, i + 1000).map((u) => ({ userId: u._id, type: "system", content, link, data: { text: content, title, message } })),
      { ordered: false }
    );
    created += docs.length;
    for (const d of docs) {
      const uid = d.userId.toString();
      if (isOnline(uid)) emitToUser(uid, "notification", { _id: d._id, type: "system", data: d.data, count: 1, content, link, isRead: false, createdAt: d.createdAt, senderId: null });
    }
  }

  // Push en arrière-plan (respecte heures calmes et plafond), sans bloquer la réponse.
  const wantPush = Boolean(req.body.push) && isPushEnabled();
  if (wantPush) {
    (async () => {
      const cursor = User.find({ _id: { $in: recipients.map((r) => r._id) }, "fcmTokens.0": { $exists: true } })
        .select("+fcmTokens language timezone notificationPrefs")
        .cursor();
      for await (const u of cursor) {
        await sendPushToUser(u, { title: title || "Shout", body: message, link: link || "/notifications", tag: "announce" }).catch(() => {});
      }
    })().catch((err) => console.error("❌ Annonce push:", err.message));
  }

  await audit(req, "announce", { targetType: "all", targetLabel: title || message.slice(0, 60), meta: { message, title, link, audience, recipients: created, push: wantPush } });
  res.status(201).json({ message: "Annonce envoyée", recipients: created, push: wantPush });
});

exports.listAnnouncements = asyncHandler(async (req, res) => {
  const items = await AdminAction.find({ action: "announce" }).sort({ createdAt: -1 }).limit(30).populate("actor", "username avatar").lean();
  res.json(items);
});

// ---------------------------------------------------------------- Journal d'audit
exports.auditLog = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.action) filter.action = { $regex: `^${escapeRegex(String(req.query.action))}` };
  if (isValidId(req.query.actor)) filter.actor = req.query.actor;
  if (isValidId(req.query.target)) filter.targetId = req.query.target;
  const page = pageOf(req.query);
  const [total, items] = await Promise.all([
    AdminAction.countDocuments(filter),
    AdminAction.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).populate("actor", "username avatar role").lean(),
  ]);
  res.json({ total, page, pageSize: 50, items });
});

exports.audit = audit;
