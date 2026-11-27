import { latest, messageStatus } from "./MessageStatus";

describe("confirmations de message", () => {
  const m = { createdAt: "2026-01-01T10:00:00Z" };
  it("envoyé, distribué puis lu selon les dates de l'autre personne", () => {
    expect(messageStatus(m, {})).toBe("sent");
    expect(messageStatus(m, { deliveredAt: "2026-01-01T09:59:00Z" })).toBe("sent");
    expect(messageStatus(m, { deliveredAt: "2026-01-01T10:00:05Z" })).toBe("delivered");
    expect(messageStatus(m, { deliveredAt: "2026-01-01T10:00:05Z", readAt: "2026-01-01T10:01:00Z" })).toBe("read");
  });
  it("en attente ou en échec avant tout", () => {
    expect(messageStatus({ ...m, pending: true }, { readAt: "2027-01-01" })).toBe("pending");
    expect(messageStatus({ ...m, failed: true }, {})).toBe("failed");
  });
  it("garde la date la plus récente", () => {
    expect(latest(null, "2026-01-02")).toBe("2026-01-02");
    expect(latest("2026-01-03", "2026-01-02")).toBe("2026-01-03");
    expect(latest(undefined, undefined)).toBe(null);
  });
});
