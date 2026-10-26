// Calculs dans le fuseau horaire de l'utilisateur (marché mondial).
const safeZone = (tz) => {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
};

/** Renvoie { day:"AAAA-MM-JJ", minutes: minutes écoulées depuis minuit } dans le fuseau donné. */
function localNow(tz = "UTC", date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: safeZone(tz),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMinutes = (hhmm = "00:00") => {
  const [h, m] = String(hhmm).split(":").map(Number);
  return ((h || 0) % 24) * 60 + ((m || 0) % 60);
};

/** Vrai si `minutes` est dans la plage [start, end), plage pouvant passer minuit. */
function inRange(minutes, start, end) {
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === e) return false;
  return s < e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
}

module.exports = { localNow, toMinutes, inRange, safeZone };
