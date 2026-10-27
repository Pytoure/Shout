const test = require("node:test");
const assert = require("node:assert/strict");
const { formatShout } = require("../src/controllers/shoutController");

const author = { _id: "507f1f77bcf86cd799439011", username: "Awa", avatar: null };
const shout = (extra = {}) => ({ _id: "s1", content: "<p>Salut</p>", emotion: "joie", user: author, reactions: {}, reportsCount: 2, hidden: false, ...extra });

test("shout anonyme : l'auteur est retiré pour les autres et les visiteurs", () => {
  for (const viewer of [undefined, "507f1f77bcf86cd799439099"]) {
    const out = formatShout(shout({ anonymous: true }), viewer);
    assert.equal(out.user, null);
    assert.equal(out.anonymous, true);
    assert.equal(out.isMine, false);
    assert.ok(!JSON.stringify(out).includes(author._id));
  }
});

test("shout anonyme : l'auteur se reconnaît", () => {
  const out = formatShout(shout({ anonymous: true }), author._id);
  assert.equal(out.user.username, "Awa");
  assert.equal(out.isMine, true);
});

test("shout public : l'auteur reste visible, sans données de modération", () => {
  const out = formatShout(shout(), "507f1f77bcf86cd799439099");
  assert.equal(out.user.username, "Awa");
  assert.equal(out.anonymous, false);
  assert.equal(out.reportsCount, undefined);
});
