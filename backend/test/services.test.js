const test = require("node:test");
const assert = require("node:assert/strict");
const { rankShouts, scoreShout } = require("../src/services/echoRanking");
const { canStartConversation, isMinor } = require("../src/services/policy");
const { containsAbuse, showsDistress } = require("../src/services/textSafety");
const { localNow, inRange } = require("../src/services/time");
const { translate } = require("../src/services/messages");

const NOW = Date.parse("2026-10-27T12:00:00Z");
const hoursAgo = (h) => new Date(NOW - h * 3600 * 1000);
const shout = (id, userId, emotion, h, extra = {}) => ({ _id: id, userId, emotion, createdAt: hoursAgo(h), reactionCount: 0, commentsCount: 0, reportsCount: 0, ...extra });
const ctx = (extra = {}) => ({ viewerId: "me", viewerEmotion: null, following: new Set(), now: NOW, ...extra });

test("un shout récent sans écho remonte (personne ne crie dans le vide)", () => {
  const unanswered = scoreShout(shout("a", "u1", "joie", 3), ctx());
  const answered = scoreShout(shout("b", "u2", "joie", 3, { reactionCount: 5 }), ctx());
  assert.equal(unanswered.reason, "unanswered");
  assert.ok(unanswered.score > scoreShout(shout("c", "u3", "joie", 3, { reactionCount: 3 }), ctx()).score - 1);
  assert.notEqual(answered.reason, "unanswered");
});

test("la résonance favorise la même émotion que le lecteur", () => {
  const c = ctx({ viewerEmotion: "stress" });
  const same = scoreShout(shout("a", "u1", "stress", 10, { reactionCount: 4 }), c);
  const other = scoreShout(shout("b", "u2", "joie", 10, { reactionCount: 4 }), c);
  assert.equal(same.reason, "resonance");
  assert.ok(same.score > other.score);
});

test("mes propres shouts ne sont jamais « sans écho » pour moi", () => {
  assert.notEqual(scoreShout(shout("a", "me", "joie", 1), ctx()).reason, "unanswered");
});

test("les signalements pénalisent le classement", () => {
  const clean = scoreShout(shout("a", "u1", "joie", 5), ctx());
  const reported = scoreShout(shout("b", "u2", "joie", 5, { reportsCount: 2 }), ctx());
  assert.ok(clean.score > reported.score);
});

test("équilibre émotionnel : une personne qui va mal n'est pas noyée sous les contenus lourds", () => {
  const heavy = Array.from({ length: 8 }, (_, i) => shout(`h${i}`, `u${i}`, "depression", 1 + i * 0.1));
  const light = Array.from({ length: 4 }, (_, i) => shout(`l${i}`, `v${i}`, "joie", 30 + i, { reactionCount: 6 }));
  const order = rankShouts([...heavy, ...light], ctx({ viewerEmotion: "tristesse" }));
  const emotions = order.map((o) => [...heavy, ...light].find((s) => s._id === o.id).emotion);
  for (let i = 0; i + 4 <= 8; i++) {
    const windowHeavy = emotions.slice(i, i + 4).filter((e) => e === "depression").length;
    assert.ok(windowHeavy <= 2, `fenêtre ${i} : ${emotions.slice(i, i + 4)}`);
  }
  assert.equal(order.length, 12);
});

test("diversité : pas deux shouts d'affilée du même auteur quand c'est évitable", () => {
  const list = [shout("a", "u1", "joie", 1), shout("b", "u1", "joie", 1.1), shout("c", "u2", "joie", 5)];
  const order = rankShouts(list, ctx()).map((o) => list.find((s) => s._id === o.id).userId);
  for (let i = 1; i < order.length - 1; i++) assert.notEqual(order[i], order[i - 1]);
});

test("messagerie : règles de sécurité", () => {
  const base = { blocked: false, iFollowThem: false, theyFollowMe: false, senderMinor: false, recipientMinor: false, recipientPolicy: "everyone" };
  assert.deepEqual(canStartConversation(base), { allowed: true, status: "request" });
  assert.deepEqual(canStartConversation({ ...base, theyFollowMe: true }), { allowed: true, status: "active" });
  assert.equal(canStartConversation({ ...base, blocked: true }).reason, "blocked");
  assert.equal(canStartConversation({ ...base, recipientPolicy: "none" }).reason, "closed");
  assert.equal(canStartConversation({ ...base, recipientMinor: true, theyFollowMe: true }).reason, "minor");
  assert.equal(canStartConversation({ ...base, recipientMinor: true, theyFollowMe: true, iFollowThem: true }).allowed, true);
  assert.equal(canStartConversation({ ...base, recipientPolicy: "following" }).reason, "following_only");
  assert.ok(isMinor("2012-01-01", NOW));
  assert.ok(!isMinor("2000-01-01", NOW));
  assert.ok(!isMinor(null, NOW));
});

test("filtre de langage et signaux de détresse", () => {
  assert.ok(containsAbuse("T'es qu'une SALOPE"));
  assert.ok(containsAbuse("just kys"));
  assert.ok(!containsAbuse("Je te soutiens, courage à toi"));
  assert.ok(!containsAbuse("Les pédales de mon vélo"));
  assert.ok(showsDistress("J'ai envie d'en finir…"));
  assert.ok(showsDistress("I want to die"));
  assert.ok(!showsDistress("Je finis mon devoir"));
});

test("fuseaux horaires et heures calmes", () => {
  const date = new Date("2026-10-27T23:30:00Z");
  assert.deepEqual(localNow("Africa/Dakar", date), { day: "2026-10-27", minutes: 23 * 60 + 30 });
  assert.equal(localNow("Asia/Tokyo", date).day, "2026-10-28");
  assert.equal(localNow("Pas/Un_Fuseau", date).day, "2026-10-27");
  assert.ok(inRange(23 * 60, "22:00", "08:00"));
  assert.ok(inRange(7 * 60, "22:00", "08:00"));
  assert.ok(!inRange(12 * 60, "22:00", "08:00"));
  assert.ok(inRange(13 * 60, "12:00", "14:00"));
});

test("traduction des messages d'API", () => {
  assert.equal(translate("en", "Shout introuvable"), "Shout not found");
  assert.equal(translate("fr", "Shout introuvable"), "Shout introuvable");
  assert.equal(translate("en", "Message inconnu"), "Message inconnu");
});

test("push : messages data-only, regroupés par tag, urgence pour les messages privés", () => {
  const { buildPushMessage, underPushCap } = require("../src/services/push");
  const msg = buildPushMessage(["tok"], { title: "Kofi", body: "Salut", link: "/messages/c1", tag: "dm:c1", urgent: true });
  assert.equal(msg.notification, undefined, "pas de bloc notification (sinon doublon)");
  assert.equal(msg.data.link, "/messages/c1");
  assert.equal(msg.data.tag, "dm:c1");
  assert.equal(msg.webpush.headers.Urgency, "high");
  assert.equal(buildPushMessage(["t"], { body: "x" }).data.tag, "/notifications");
  const now = Date.now();
  for (let i = 0; i < 6; i++) assert.ok(underPushCap("cap-user", now));
  assert.ok(!underPushCap("cap-user", now), "plafond horaire respecté");
});
