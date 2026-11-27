const test = require("node:test");
const assert = require("node:assert/strict");
const { messagePreview, VOICE_PREVIEW } = require("../src/services/directMessages");

test("aperçu d'un message : texte nettoyé et tronqué, vocal signalé", () => {
  assert.equal(messagePreview({ text: "  salut\n\ntoi  " }), "salut toi");
  assert.equal(messagePreview({ text: "a".repeat(300) }).length, 140);
  assert.equal(messagePreview({ text: "abcdef" }, 3), "abc");
  assert.equal(messagePreview({ text: "", audio: "https://x" }), VOICE_PREVIEW);
  assert.equal(messagePreview({ text: "légende", audio: "https://x" }), "légende");
  assert.equal(messagePreview({}), "");
});
