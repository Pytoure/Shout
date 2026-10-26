// Rappel de check-in quotidien, à l'heure choisie par chaque utilisateur (dans son fuseau).
// Opt-in uniquement. Remarque : sur une instance Render gratuite mise en veille, le rappel
// ne part que si le serveur est éveillé.
const User = require("../models/User");
const MoodEntry = require("../models/MoodEntry");
const { notify } = require("../utils/notify");
const { localNow, toMinutes } = require("./time");

const TICK_MS = 5 * 60 * 1000;
const WINDOW_MIN = 15; // tolérance si un tick est manqué

async function tick() {
  const users = await User.find({ "notificationPrefs.checkin": true })
    .select("timezone notificationPrefs lastCheckinPromptDay")
    .lean();

  for (const u of users) {
    const { day, minutes } = localNow(u.timezone);
    if (u.lastCheckinPromptDay === day) continue;
    const target = toMinutes(u.notificationPrefs?.checkinTime || "20:00");
    if (minutes < target || minutes >= target + WINDOW_MIN) continue;

    // Déjà fait aujourd'hui : pas de rappel.
    if (await MoodEntry.exists({ user: u._id, day })) continue;

    await User.updateOne({ _id: u._id }, { lastCheckinPromptDay: day });
    await notify({ userId: u._id, type: "checkin", link: "/checkin" });
  }
}

function startCheckinScheduler() {
  const run = () => tick().catch((err) => console.error("❌ Check-in scheduler:", err.message));
  setInterval(run, TICK_MS).unref();
}

module.exports = { startCheckinScheduler, tick };
