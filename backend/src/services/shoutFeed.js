// Fil « Pour toi » des shouts : candidats multi-sources, profil de goûts, classement, sessions.
const Shout = require("../models/Shout");
const Comment = require("../models/Comment");
const ShoutView = require("../models/ShoutView");
const FeedFeedback = require("../models/FeedFeedback");
const User = require("../models/User");
const { rankShouts, buildShoutProfile } = require("./echoRanking");
const { getSession, takePage } = require("./feedSessions");

const { REACTIONS } = Shout;
const DAY = 24 * 3600 * 1000;
const FIELDS = "user anonymous emotion createdAt commentsCount reportsCount reactions views";

/**
 * Plusieurs sources, comme X : le récent, ce qui marche sur 30 jours, les abonnements, les émotions
 * qui retiennent la personne. Fusionnées et dédoublonnées.
 */
async function candidates(filter, { following, tasteEmotions }) {
  const recent = Shout.find({ ...filter, createdAt: { $gte: new Date(Date.now() - 7 * DAY) } }).sort({ createdAt: -1 }).limit(400).select(FIELDS).lean();
  const top = Shout.find({ ...filter, createdAt: { $gte: new Date(Date.now() - 30 * DAY) }, commentsCount: { $gte: 2 } }).sort({ commentsCount: -1 }).limit(100).select(FIELDS).lean();
  const followed = following.length
    ? Shout.find({ ...filter, user: { $in: following }, anonymous: { $ne: true }, createdAt: { $gte: new Date(Date.now() - 14 * DAY) } }).sort({ createdAt: -1 }).limit(100).select(FIELDS).lean()
    : [];
  const taste = tasteEmotions.length
    ? Shout.find({ ...filter, emotion: { $in: tasteEmotions }, createdAt: { $gte: new Date(Date.now() - 21 * DAY) } }).sort({ createdAt: -1 }).limit(100).select(FIELDS).lean()
    : [];
  const lists = await Promise.all([recent, top, followed, taste]);
  const byId = new Map();
  lists.flat().forEach((s) => byId.set(String(s._id), s));
  // Communauté naissante : si tout est vide, les plus récents quelle que soit la date.
  if (!byId.size) (await Shout.find(filter).sort({ createdAt: -1 }).limit(200).select(FIELDS).lean()).forEach((s) => byId.set(String(s._id), s));
  return [...byId.values()];
}

async function profileFor(userId, sessionStart) {
  const reactionOr = REACTIONS.map((r) => ({ [`reactions.${r}`]: userId }));
  const [reacted, echoes, views, feedback, me] = await Promise.all([
    Shout.find({ $or: reactionOr }).sort({ createdAt: -1 }).limit(200).select("user anonymous emotion").lean(),
    Comment.find({ user: userId }).sort({ createdAt: -1 }).limit(150).populate("shout", "user anonymous emotion").lean(),
    ShoutView.find({ user: userId }).sort({ updatedAt: -1 }).limit(500).lean(),
    FeedFeedback.find({ user: userId, kind: "shout" }).sort({ createdAt: -1 }).limit(200).lean(),
    User.findById(userId).select("following interests").lean(),
  ]);
  // Les shouts anonymes ne nourrissent jamais l'affinité avec leur auteur.
  const toS = (s) => (s ? { userId: s.anonymous ? null : s.user, emotion: s.emotion } : null);
  const profile = buildShoutProfile({
    reacted: reacted.map(toS),
    echoed: echoes.map((c) => toS(c.shout)),
    views: views.map((v) => ({ shoutId: v.shout, userId: v.anonymous ? null : v.author, emotion: v.emotion, dwellMs: v.dwellMs, opened: v.opened, at: new Date(v.createdAt).getTime() })),
    notInterested: feedback.map((f) => ({ userId: f.author, emotion: f.emotion })),
    interests: me?.interests?.emotions || [],
    sessionStart,
  });
  return { profile, following: (me?.following || []).map(String), hidden: new Set(feedback.map((f) => String(f.target))) };
}

/**
 * Une page du fil. `cursor` = "page:graine" ; la première page ouvre une session.
 * @returns {Promise<{ page: {id, reason}[], nextCursor: string|null }>}
 */
async function forYouShouts({ userId, filter, viewerEmotion, cursor, limit = 20 }) {
  const [p, s] = String(cursor || "").split(":");
  const pageNo = Math.max(parseInt(p, 10) || 0, 0);
  const seed = s || Math.random().toString(36).slice(2, 8);
  const session = getSession("shouts", userId, seed, { create: pageNo === 0 });

  const { profile, following, hidden } = await profileFor(userId, session?.startedAt ?? Date.now());
  const tasteEmotions = [...profile.emotions.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e]) => e);
  const pool = (await candidates(filter, { following, tasteEmotions: [...new Set([...tasteEmotions, ...profile.interests])] })).filter(
    // Déjà servis dans la session : écartés AVANT le classement, pour que les règles de diversité
    // s'appliquent à la page réellement montrée.
    (c) => !hidden.has(String(c._id)) && !session?.served.has(String(c._id))
  );

  const ranked = rankShouts(
    pool.map((c) => ({
      _id: c._id,
      // Anonyme : aucun lien avec l'auteur dans le classement (pas de « Tu suis cette personne »).
      userId: c.anonymous && String(c.user) !== userId ? `anon:${c._id}` : String(c.user),
      emotion: c.emotion,
      createdAt: c.createdAt,
      commentsCount: c.commentsCount || 0,
      reportsCount: c.reportsCount || 0,
      views: c.views || 0,
      reactionCount: REACTIONS.reduce((n, r) => n + (c.reactions?.[r]?.length || 0), 0),
    })),
    { viewerId: userId, viewerEmotion, following: new Set(following), now: Date.now(), profile, seed }
  );

  let ids, hasMore;
  if (session) ({ ids, hasMore } = takePage(session, ranked.map((r) => r.id), limit));
  else {
    // Session perdue (redémarrage) : pagination simple sur le classement actuel.
    ids = ranked.slice(pageNo * limit, pageNo * limit + limit).map((r) => r.id);
    hasMore = ranked.length > pageNo * limit + limit;
  }
  const reasons = new Map(ranked.map((r) => [r.id, r.reason]));
  return { page: ids.map((id) => ({ id, reason: reasons.get(id) })), nextCursor: hasMore ? `${pageNo + 1}:${seed}` : null };
}

module.exports = { forYouShouts };
