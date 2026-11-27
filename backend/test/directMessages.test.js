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

test("aperçu d'une photo ou d'une vidéo", () => {
  const { MEDIA_PREVIEW } = require("../src/services/directMessages");
  assert.equal(messagePreview({ media: { type: "image" } }), MEDIA_PREVIEW.image);
  assert.equal(messagePreview({ media: { type: "video" } }), MEDIA_PREVIEW.video);
  assert.equal(messagePreview({ text: "regarde", media: { type: "video" } }), "regarde");
});

test("média joint : uniquement notre compte Cloudinary, dimensions bornées", () => {
  const { parseMedia } = require("../src/services/directMessages");
  const url = "https://res.cloudinary.com/demo/image/upload/v1/posts/a.jpg";
  assert.equal(parseMedia(null, "demo"), null);
  assert.deepEqual(parseMedia({ url, type: "image", width: "1080.4", height: 0, duration: 9 }, "demo"), {
    url, type: "image", width: 1080, height: null, duration: null,
  });
  assert.equal(parseMedia({ url: "https://res.cloudinary.com/demo/video/upload/v1/posts/a.mp4", type: "video", duration: 12 }, "demo").duration, 12);
  assert.ok(parseMedia({ url, type: "video" }, "demo").error); // type incohérent avec l'URL
  assert.ok(parseMedia({ url: "https://evil.com/a.jpg", type: "image" }, "demo").error);
  assert.ok(parseMedia({ url: url.replace("demo", "autre"), type: "image" }, "demo").error);
  assert.ok(parseMedia({ url, type: "pdf" }, "demo").error);
  assert.ok(parseMedia({ url }, undefined).error);
});
