import { applyReaction } from "../hooks/useShoutActions";
import { compactNumber, formatDuration, timeAgo } from "./format";
import { htmlToText, sanitizeHtml } from "./sanitize";

describe("format", () => {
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
  const base = { _id: "s1", myReaction: null, reactionCounts: { like: 2 }, reactions: { like: ["a", "b"] } };

  it("ajoute, change puis retire une réaction", () => {
    const liked = applyReaction(base, "like", "me");
    expect(liked.myReaction).toBe("like");
    expect(liked.reactionCounts.like).toBe(3);

    const switched = applyReaction(liked, "soutien", "me");
    expect(switched.reactionCounts).toEqual({ like: 2, soutien: 1 });

    const removed = applyReaction(switched, "soutien", "me");
    expect(removed.myReaction).toBeNull();
    expect(removed.reactionCounts.soutien).toBe(0);
  });
});
