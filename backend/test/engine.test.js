const test = require("node:test");
const assert = require("node:assert/strict");
const { rankShouts, scoreShout, buildShoutProfile } = require("../src/services/echoRanking");
const { rankPosts, buildProfile, trafficPool } = require("../src/services/postRanking");
const { getSession, takePage } = require("../src/services/feedSessions");

const NOW = Date.parse("2026-10-27T12:00:00Z");
const H = 3600 * 1000;
const sh = (id, userId, emotion, h, extra = {}) => ({ _id: id, userId, emotion, createdAt: new Date(NOW - h * H), reactionCount: 0, commentsCount: 0, reportsCount: 0, views: 0, ...extra });
const ctx = (profile, extra = {}) => ({ viewerId: "me", viewerEmotion: null, following: new Set(), now: NOW, profile, seed: "s", ...extra });

test("shouts : l'auteur avec qui on échange remonte", () => {
  const profile = buildShoutProfile({ echoed: [{ userId: "ami", emotion: "joie" }, { userId: "ami", emotion: "joie" }] });
  const ami = scoreShout(sh("a", "ami", "humour", 6, { reactionCount: 1 }), ctx(profile));
  const inconnu = scoreShout(sh("b", "x", "humour", 6, { reactionCount: 1 }), ctx(profile));
  assert.ok(ami.score > inconnu.score + 1);
  assert.equal(ami.reason, "affinity");
});

test("shouts : « Pas intéressé » fait reculer l'auteur et l'émotion", () => {
  const profile = buildShoutProfile({ notInterested: [{ userId: "relou", emotion: "colere" }] });
  const a = scoreShout(sh("a", "relou", "joie", 2), ctx(profile)).score;
  const b = scoreShout(sh("b", "autre", "joie", 2), ctx(profile)).score;
  assert.ok(a < b - 2);
  assert.ok(scoreShout(sh("c", "y", "colere", 2), ctx(profile)).score < scoreShout(sh("d", "z", "joie", 2), ctx(profile)).score);
});

test("shouts : déjà vu avant la session → très en dessous ; vu pendant la session → inchangé", () => {
  const start = NOW - H;
  const profile = buildShoutProfile({ views: [{ shoutId: "old", dwellMs: 3000, at: start - H }, { shoutId: "now", dwellMs: 3000, at: start + 1 }], sessionStart: start });
  const seen = scoreShout(sh("old", "u1", "joie", 3), ctx(profile)).score;
  const fresh = scoreShout(sh("new", "u2", "joie", 3), ctx(profile)).score;
  const inSession = scoreShout(sh("now", "u3", "joie", 3), ctx(profile)).score;
  assert.ok(seen < fresh * 0.5);
  assert.ok(Math.abs(inSession - fresh) < 0.5);
});

test("shouts : un shout qui décolle passe devant un shout tiède du même âge", () => {
  const profile = buildShoutProfile({});
  const hot = scoreShout(sh("a", "u1", "joie", 2, { reactionCount: 30, commentsCount: 12, views: 60 }), ctx(profile)).score;
  const tepid = scoreShout(sh("b", "u2", "joie", 2, { reactionCount: 1, commentsCount: 0, views: 60 }), ctx(profile)).score;
  assert.ok(hot > tepid + 1);
});

test("shouts : jamais trois fois la même émotion d'affilée si on peut l'éviter", () => {
  const list = [...Array.from({ length: 6 }, (_, i) => sh(`j${i}`, `u${i}`, "joie", 1, { reactionCount: 20 })), sh("t", "ut", "humour", 1), sh("s", "us", "surprise", 1)];
  const order = rankShouts(list, ctx(buildShoutProfile({}))).map((o) => list.find((x) => x._id === o.id).emotion);
  for (let i = 2; i < 6; i++) assert.ok(!(order[i] === order[i - 1] && order[i] === order[i - 2]), order.join(","));
});

test("shouts : un shout anonyme ne profite jamais de l'affinité avec son auteur", () => {
  const profile = buildShoutProfile({ reacted: [{ userId: "ami", emotion: "joie" }] });
  const r = scoreShout(sh("a", "anon:a", "joie", 3), ctx(profile));
  assert.notEqual(r.reason, "affinity");
});

test("vidéos : la session en cours pèse plus que l'historique", () => {
  const start = NOW - 10 * 60 * 1000;
  const p = (id, author, tags) => ({ author, tags, emotions: [] });
  const profile = buildProfile({
    views: [
      ...Array.from({ length: 5 }, () => ({ post: p("x", "a", ["foot"]), ratio: 1, completed: true, at: NOW - 20 * 24 * H, firstAt: NOW - 20 * 24 * H })),
      ...Array.from({ length: 3 }, () => ({ post: p("y", "b", ["danse"]), ratio: 1, completed: true, at: NOW - 60000, firstAt: NOW - 60000 })),
    ],
    now: NOW, sessionStart: start,
  });
  assert.ok(profile.tags.get("danse") > profile.tags.get("foot"));
});

test("vidéos : bassin de trafic — nouveauté testée, bonne rétention promue, mauvaise reculée", () => {
  const post = (plays, likes, completions) => ({ createdAt: new Date(NOW - 5 * H), stats: { plays, likes, completions, comments: 0, watchRatioSum: completions } });
  assert.equal(trafficPool(post(3, 0, 0), 0.2, NOW), 1);
  assert.ok(trafficPool(post(100, 40, 70), 0.2, NOW) > 0.5);
  assert.ok(trafficPool(post(100, 0, 2), 0.2, NOW) < 0);
});

test("vidéos : « Pas intéressé » cache la publication et fait reculer l'auteur", () => {
  const posts = [
    { _id: "p1", author: "relou", createdAt: new Date(NOW - H), tags: ["x"], emotions: [], stats: { plays: 50, likes: 30 } },
    { _id: "p2", author: "relou", createdAt: new Date(NOW - H), tags: ["x"], emotions: [], stats: { plays: 50, likes: 30 } },
    { _id: "p3", author: "ok", createdAt: new Date(NOW - 30 * H), tags: ["y"], emotions: [], stats: { plays: 50, likes: 5 } },
  ];
  const profile = buildProfile({ notInterested: [{ target: "p1", author: "relou", tags: ["x"] }], now: NOW });
  const order = rankPosts(posts, profile, { now: NOW, seed: "z" });
  assert.ok(!order.includes("p1"));
  assert.equal(order[0], "p3");
});

test("vidéos : les centres d'intérêt amorcent un fil pertinent dès le premier jour", () => {
  const profile = buildProfile({ interests: { topics: ["foot"] }, now: NOW });
  assert.ok(profile.tags.get("football") > 0);
});

test("sessions : aucune répétition d'une page à l'autre, même si le classement change", () => {
  const s = getSession("t", "u", "seed1", { create: true });
  const p1 = takePage(s, ["a", "b", "c", "d", "e"], 2);
  const p2 = takePage(s, ["b", "e", "a", "d", "c"], 2); // reclassé avec de nouveaux signaux
  assert.deepEqual(p1.ids, ["a", "b"]);
  assert.deepEqual(p2.ids, ["e", "d"]);
  assert.equal(getSession("t", "u", "inconnue"), null);
});
