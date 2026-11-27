import { EMOJI_CATEGORIES, pushRecent } from "./EmojiPicker";

describe("sélecteur d'emojis", () => {
  it("a des catégories remplies, sans doublon", () => {
    EMOJI_CATEGORIES.forEach((c) => {
      expect(c.list.length).toBeGreaterThan(20);
      expect(new Set(c.list).size).toBe(c.list.length);
    });
  });

  it("met l'emoji choisi en tête des récents, sans doublon et avec une limite", () => {
    expect(pushRecent(["😀", "❤️"], "❤️")).toEqual(["❤️", "😀"]);
    expect(pushRecent(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });
});
