// Archive les cercles restés silencieux plus de 24 h (les messages restent consultables par la modération).
const Circle = require("../models/Circle");
const { getIo } = require("../socket");
const { INACTIVE_ARCHIVE_MS } = require("./circles");

async function archiveInactive(now = Date.now()) {
  const stale = await Circle.find({ status: "active", lastActivityAt: { $lt: new Date(now - INACTIVE_ARCHIVE_MS) } }).select("_id").lean();
  if (!stale.length) return 0;
  await Circle.updateMany({ _id: { $in: stale.map((c) => c._id) } }, { status: "archived" });
  stale.forEach((c) => getIo()?.to(`circle:${c._id}`).emit("circle:closed", { circleId: c._id.toString() }));
  return stale.length;
}

function startCircleScheduler() {
  const run = () => archiveInactive().catch((err) => console.error("❌ Archivage des cercles:", err.message));
  setInterval(run, 30 * 60 * 1000).unref();
}

module.exports = { startCircleScheduler, archiveInactive };
