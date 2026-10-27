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

// ---------------------------------------------------------------- Console admin
const { accountBlock, canModerate, bootstrapAdmins } = require("../src/services/accountStatus");
const { fillDays, pctChange, median, valenceByDay, maskIdentifier, parsePeriod } = require("../src/services/adminStats");

test("accountBlock : suspension active, expirée, bannissement", () => {
  const now = new Date("2026-05-01T12:00:00Z");
  assert.equal(accountBlock({ status: "active" }, now), null);
  assert.equal(accountBlock({ status: "suspended", suspendedUntil: new Date("2026-04-30T00:00:00Z") }, now), null);
  assert.equal(accountBlock({ status: "suspended", suspendedUntil: new Date("2026-05-03T00:00:00Z") }, now).status, "suspended");
  assert.equal(accountBlock({ status: "banned" }, now).status, "banned");
});

test("canModerate : personne ne se sanctionne, les modérateurs ne touchent pas l'équipe", () => {
  const admin = { id: "a", role: "admin" };
  const mod = { id: "m", role: "moderator" };
  assert.equal(canModerate(admin, { _id: "a", role: "admin" }), false);
  assert.equal(canModerate(admin, { _id: "m", role: "moderator" }), true);
  assert.equal(canModerate(mod, { _id: "u", role: "user" }), true);
  assert.equal(canModerate(mod, { _id: "x", role: "admin" }), false);
  assert.equal(canModerate({ id: "u", role: "user" }, { _id: "v", role: "user" }), false);
});

test("bootstrapAdmins lit ADMIN_EMAILS", () => {
  assert.deepEqual(bootstrapAdmins({ ADMIN_EMAILS: " Me@Shout.app , +221770000000 " }), ["me@shout.app", "+221770000000"]);
  assert.deepEqual(bootstrapAdmins({}), []);
  assert.deepEqual(bootstrapAdmins({ ADMIN_EMAILS: "\"Toure@Gmail.com\"" }), ["toure@gmail.com"]);
});

test("statistiques admin : séries, variations, médiane, climat, masquage", () => {
  const now = new Date("2026-05-10T10:00:00Z");
  const series = fillDays([{ _id: "2026-05-09", count: 4 }], 3, now);
  assert.deepEqual(series, [{ day: "2026-05-08", value: 0 }, { day: "2026-05-09", value: 4 }, { day: "2026-05-10", value: 0 }]);
  assert.equal(pctChange(150, 100), 50);
  assert.equal(pctChange(5, 0), null);
  assert.equal(pctChange(0, 0), 0);
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
  const v = valenceByDay([{ _id: { day: "2026-05-10", emotion: "joie" }, count: 1 }, { _id: { day: "2026-05-10", emotion: "tristesse" }, count: 1 }], 2, now);
  assert.deepEqual(v[1], { day: "2026-05-10", value: 0, samples: 2 });
  assert.equal(v[0].value, null);
  assert.equal(maskIdentifier("louis@mail.com"), "lo•••@mail.com");
  assert.equal(maskIdentifier("+221771234567"), "•••••••••4567");
  assert.equal(parsePeriod("90"), 90);
  assert.equal(parsePeriod("12"), 30);
});

// ---------------------------------------------------------------- Vocal et Cercles
const { isVoiceUrl, parseVoice } = require("../src/services/voice");
const { audienceOf, canJoin, nextHost, isMuted } = require("../src/services/circles");

test("messages vocaux : seules nos URL Cloudinary sont acceptées", () => {
  const ok = "https://res.cloudinary.com/shoutcloud/video/upload/v1700/voice/abc123.webm";
  assert.equal(isVoiceUrl(ok, "shoutcloud"), true);
  assert.equal(isVoiceUrl(ok, "autre"), false);
  assert.equal(isVoiceUrl("https://evil.com/voice/x.webm", "shoutcloud"), false);
  assert.equal(isVoiceUrl("https://res.cloudinary.com/shoutcloud/video/upload/v1/posts/x.mp4", "shoutcloud"), false);
  assert.deepEqual(parseVoice({ audio: ok, audioDuration: 500 }, "shoutcloud"), { audio: ok, audioDuration: 60 });
  assert.equal(parseVoice({}, "shoutcloud"), null);
  assert.deepEqual(parseVoice({ audio: "x" }, "shoutcloud"), { error: "Message vocal invalide" });
});

test("cercles : public, adhésion, hôte, muet", () => {
  const now = new Date("2026-06-01T00:00:00Z").getTime();
  assert.equal(audienceOf("2012-01-01", now), "minor");
  assert.equal(audienceOf("1995-01-01", now), "adult");
  assert.equal(audienceOf(null, now), "adult");

  const circle = { status: "active", audience: "adult", banned: ["b"], maxMembers: 2, members: [{ user: "h", role: "host", alias: 1, joinedAt: "2026-01-01" }] };
  assert.deepEqual(canJoin(circle, { userId: "u", audience: "adult" }), { ok: true });
  assert.equal(canJoin(circle, { userId: "u", audience: "minor" }).reason, "audience");
  assert.equal(canJoin(circle, { userId: "b", audience: "adult" }).reason, "banned");
  assert.equal(canJoin({ ...circle, status: "archived" }, { userId: "u", audience: "adult" }).reason, "closed");
  assert.equal(canJoin({ ...circle, members: [...circle.members, { user: "x" }] }, { userId: "u", audience: "adult" }).reason, "full");
  assert.equal(canJoin(circle, { userId: "h", audience: "adult" }).already, true);

  const members = [
    { user: "h", joinedAt: "2026-01-01" },
    { user: "c", joinedAt: "2026-01-03" },
    { user: "b", joinedAt: "2026-01-02" },
  ];
  assert.equal(nextHost(members, "h").user, "b");
  assert.equal(nextHost([{ user: "h" }], "h"), null);

  assert.equal(isMuted({ mutedUntil: new Date(Date.now() + 60000) }), true);
  assert.equal(isMuted({ mutedUntil: null }), false);
});

// ---------------------------------------------------------------- Abonnements
const { rebuildFollowGraph } = require("../src/services/follows");

test("abonnements : graphe cohérent malgré des données abîmées", () => {
  const users = [
    // A suit B (enregistré des deux côtés), A en double, A se suit lui-même, A suit un compte supprimé.
    { _id: "A", following: ["B", "B", "A", "ghost"], followers: [] },
    // B : le lien de A est bien présent ; C suit B mais seul B l'a enregistré (lien à moitié écrit).
    { _id: "B", following: [], followers: ["A", "C"] },
    // C suit D, mais D a bloqué C : le lien ne compte pas.
    { _id: "C", following: ["D"], followers: [] },
    { _id: "D", following: [], followers: ["C"], blocked: ["C"] },
  ];
  const g = rebuildFollowGraph(users);
  assert.deepEqual(g.get("A"), { following: ["B"], followers: [] });
  assert.deepEqual(g.get("B").followers.sort(), ["A", "C"]);
  assert.deepEqual(g.get("C"), { following: ["B"], followers: [] });
  assert.deepEqual(g.get("D"), { following: [], followers: [] });
});

test("texte des notifications : commentaire sur une publication", () => {
  const { notificationText } = require("../src/services/notificationText");
  assert.equal(notificationText("fr", "comment", { actorName: "Kofi", preview: "Trop beau", target: "post" }, 1), "Kofi a commenté ta publication : « Trop beau »");
  assert.equal(notificationText("en", "comment", { actorName: "Kofi", target: "post" }, 3), "Kofi and 2 others commented on your post");
  assert.equal(notificationText("fr", "comment", { actorName: "Kofi", preview: "Courage" }, 1), "Kofi a répondu à ton shout : « Courage »");
});

// ---------------------------------------------------------------- Classement « Pour toi »
const { rankPosts, buildProfile, quality } = require("../src/services/postRanking");

test("classement : les goûts de la personne passent devant, le déjà-vu recule", () => {
  const now = new Date("2026-10-27T12:00:00Z").getTime();
  const h = (n) => new Date(now - n * 3600 * 1000);
  const base = { tags: [], emotions: [], stats: {} };
  const posts = [
    { ...base, _id: "foot", author: "kofi", createdAt: h(5), tags: ["foot"] },
    { ...base, _id: "food", author: "lea", createdAt: h(5), tags: ["cuisine"] },
    { ...base, _id: "seen", author: "ines", createdAt: h(1), tags: ["cuisine"] },
  ];
  const profile = buildProfile({
    views: [
      { postId: "x1", post: { author: "lea", tags: ["cuisine"], emotions: [] }, ratio: 1, completed: true, watchMs: 20000 },
      { postId: "seen", post: { author: "ines", tags: ["cuisine"], emotions: [] }, ratio: 0.95, watchMs: 15000 },
      { postId: "x2", post: { author: "kofi", tags: ["foot"], emotions: [] }, ratio: 0.05, watchMs: 800 },
    ],
  });
  const order = rankPosts(posts, profile, { now, seed: "s" });
  assert.equal(order[0], "food"); // auteur et hashtag aimés
  assert.equal(order[order.length - 1], "seen"); // déjà regardé en entier
});

test("classement : diversité des auteurs, ordre stable pour une même graine, sans profil", () => {
  const now = Date.now();
  const posts = ["a", "b", "c", "d"].map((id, i) => ({ _id: id, author: i < 3 ? "same" : "other", createdAt: new Date(now - i * 1000), tags: [], emotions: [], stats: {} }));
  const order = rankPosts(posts, null, { now, seed: "x" });
  assert.deepEqual(order, rankPosts(posts, null, { now, seed: "x" }));
  const authors = order.map((id) => posts.find((p) => p._id === id).author);
  assert.ok(authors.slice(0, 3).includes("other")); // l'autre auteur s'intercale tôt
  assert.ok(quality({ stats: { likes: 1, plays: 1 } }) < 0.3); // un seul j'aime ne suffit pas à tout écraser
});

test("partage : texte brut d'un shout, entités décodées", () => {
  const { htmlToText } = require("../src/services/html");
  assert.equal(htmlToText("<p>J&#39;ai peur&nbsp;&amp; <strong>mal</strong></p><p>Aide</p>"), "J'ai peur & mal Aide");
});

test("aperçus : les emojis sont retirés du texte des images", () => {
  const { stripEmoji, cloudinaryCover } = require("../src/services/ogImage");
  assert.equal(stripEmoji("Coucher de soleil 🌅 à Ngor ❤️"), "Coucher de soleil à Ngor");
  assert.equal(
    cloudinaryCover("https://res.cloudinary.com/x/video/upload/v1/posts/a.mp4", true),
    "https://res.cloudinary.com/x/video/upload/so_0,c_fill,g_auto,w_1200,h_630,f_jpg,q_80/v1/posts/a.jpg"
  );
});
