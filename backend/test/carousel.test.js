const test = require("node:test");
const assert = require("node:assert/strict");
const { findGroups } = require("../src/services/postGroups");

const T0 = Date.parse("2026-10-20T10:00:00Z");
const p = (id, user, ms, extra = {}) => ({ _id: id, userId: user, createdAt: new Date(T0 + ms), caption: "", tags: [], ...extra });

test("anciennes publications découpées : regroupées par envoi", () => {
  const posts = [
    p("a1", "u1", 0, { caption: "Ma ville", tags: [{ label: "dakar" }] }), p("a2", "u1", 5), p("a3", "u1", 9),
    p("b1", "u1", 60000, { caption: "Autre jour" }), // envoi séparé
    p("c1", "u2", 0), p("c2", "u2", 12),
  ];
  const groups = findGroups(posts).map((g) => g.map((x) => x._id));
  assert.deepEqual(groups, [["a1", "a2", "a3"], ["c1", "c2"]]);
});

test("regroupement prudent : jamais une publication avec sa propre légende, ni un carrousel existant, ni un contenu masqué", () => {
  const posts = [
    p("a1", "u1", 0), p("a2", "u1", 10, { caption: "Légende à elle" }),
    p("b1", "u2", 0, { media: [{}, {}] }), p("b2", "u2", 10),
    p("c1", "u3", 0), p("c2", "u3", 10, { hidden: true }),
    p("d1", "u4", 0, { hidden: true }), p("d2", "u4", 10),
  ];
  assert.deepEqual(findGroups(posts), []);
});
