import { applyReaction } from "../hooks/useShoutActions";
import { compactNumber, formatDuration, lastSeenLabel, timeAgo } from "./format";
import { htmlToText, sanitizeHtml } from "./sanitize";

describe("format", () => {
  it("« vu·e à » suit les jours du calendrier, pas des tranches de 24 h", () => {
    const now = new Date(2026, 10, 27, 0, 30);
    expect(lastSeenLabel(new Date(2026, 10, 27, 0, 10), now)).toMatch(/aujourd'hui|today/);
    expect(lastSeenLabel(new Date(2026, 10, 26, 23, 50), now)).toMatch(/hier|yesterday/);
    expect(lastSeenLabel(new Date(2026, 10, 1, 12, 0), now)).toMatch(/le|on/);
    expect(lastSeenLabel("pas une date")).toBe("");
  });

  it("affiche des durées relatives courtes", () => {
    expect(timeAgo(new Date())).toBe("à l'instant");
    expect(timeAgo(new Date(Date.now() - 5 * 60000))).toBe("5 min");
    expect(timeAgo(new Date(Date.now() - 3 * 3600000))).toBe("3 h");
  });

  it("formate durées et grands nombres", () => {
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(NaN)).toBe("0:00");
    expect(compactNumber(999)).toBe("999");
  });
});

describe("sanitize", () => {
  it("retire les scripts et attributs dangereux", () => {
    const out = sanitizeHtml('<p onclick="x()">Salut<script>alert(1)</script><img src=x onerror=alert(1)></p>');
    expect(out).toBe("<p>Salut</p>");
  });

  it("ne conserve que l'alignement dans les styles", () => {
    expect(sanitizeHtml('<p style="text-align: center; color: red">a</p>')).toBe('<p style="text-align: center">a</p>');
    expect(sanitizeHtml('<p style="background:url(x)">a</p>')).toBe("<p>a</p>");
  });

  it("extrait le texte brut", () => {
    expect(htmlToText("<p><strong>Bonjour</strong>   le monde</p>")).toBe("Bonjour le monde");
  });
});

describe("applyReaction", () => {
  const base = { _id: "s1", myReaction: null, reactionCounts: { like: 2 } };

  it("ajoute, change puis retire une réaction", () => {
    const liked = applyReaction(base, "like");
    expect(liked.myReaction).toBe("like");
    expect(liked.reactionCounts.like).toBe(3);

    const switched = applyReaction(liked, "soutien");
    expect(switched.reactionCounts).toEqual({ like: 2, soutien: 1 });

    const removed = applyReaction(switched, "soutien");
    expect(removed.myReaction).toBeNull();
    expect(removed.reactionCounts.soutien).toBe(0);
  });
});

describe("i18n et notifications", () => {
  const { t, tp } = require("../i18n");
  const { notificationText } = require("./notificationText");

  it("interpole les variables", () => {
    expect(t("Bloquer {name}", { name: "Awa" })).toBe("Bloquer Awa");
    expect(tp(1, "{n} écho", "{n} échos")).toBe("1 écho");
    expect(tp(3, "{n} écho", "{n} échos")).toBe("3 échos");
  });

  it("construit le texte des notifications regroupées", () => {
    expect(notificationText({ type: "follow", count: 1, data: { actorName: "Kofi" } })).toBe("Kofi a commencé à te suivre");
    expect(notificationText({ type: "reaction", count: 4, data: { actorName: "Kofi" } })).toBe("Kofi et 3 autres personnes ont réagi à ton shout");
    expect(notificationText({ type: "comment", count: 1, data: { anonymous: true, actorName: "Kofi", preview: "Courage" } })).toBe("Quelqu'un a répondu à ton shout : « Courage »");
    expect(notificationText({ type: "system", content: "Ancien format" })).toBe("Ancien format");
  });
});

describe("media", () => {
  const { imageUrl, avatarUrl, videoPoster } = require("./media");
  const img = "https://res.cloudinary.com/demo/image/upload/v123/shout/a.jpg";
  const vid = "https://res.cloudinary.com/demo/video/upload/v123/shout/b.mp4";

  it("ajoute format, qualité et largeur aux images Cloudinary", () => {
    expect(imageUrl(img, 300)).toMatch(/\/upload\/f_auto,q_auto,w_\d+,c_limit\/v123\/shout\/a\.jpg$/);
  });
  it("ne touche pas aux URL externes ni aux URL déjà transformées", () => {
    expect(imageUrl("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
    const once = avatarUrl(img, 40);
    expect(avatarUrl(once, 40)).toBe(once);
  });
  it("produit une image d'aperçu pour une vidéo", () => {
    expect(videoPoster(vid, 360)).toMatch(/\/upload\/so_0,f_auto,q_auto,w_360,c_limit\/v123\/shout\/b\.jpg$/);
    expect(videoPoster(img.replace("cloudinary", "x"))).toBeUndefined();
  });
});

describe("feedMix", () => {
  const { interleave, masonry, mediaRatio } = require("./feedMix");
  const ids = (n, p) => Array.from({ length: n }, (_, i) => ({ _id: `${p}${i}` }));

  it("insère régulièrement, sans doublon ni insertions collées", () => {
    const mixed = interleave(ids(20, "s"), ids(5, "v"), { first: 3, every: 7, kind: "video", mainKind: "shout" });
    const positions = mixed.map((m, i) => (m.kind === "video" ? i : -1)).filter((i) => i >= 0);
    expect(positions).toEqual([3, 11, 19]);
    expect(new Set(mixed.map((m) => m.key)).size).toBe(mixed.length);
  });
  it("ne fait rien sans contenu à insérer", () => {
    expect(interleave(ids(4, "s"), []).length).toBe(4);
  });
  it("équilibre les colonnes et borne les ratios", () => {
    const [a, b] = masonry([{ h: 3 }, { h: 1 }, { h: 1 }, { h: 1 }], (t) => t.h);
    expect(a.length).toBe(1);
    expect(b.length).toBe(3);
    expect(mediaRatio({ width: 1080, height: 1920 })).toBeCloseTo(4 / 3);
    expect(mediaRatio({ width: 1920, height: 1080 })).toBeCloseTo(3 / 4);
    expect(mediaRatio({ mediaType: "video" })).toBeCloseTo(4 / 3);
  });
});
