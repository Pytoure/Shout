const User = require("../models/User");

/**
 * Ensemble des utilisateurs invisibles pour `userId` : ceux qu'il a bloqués et ceux qui l'ont bloqué.
 * @returns {Promise<Set<string>>}
 */
async function getHiddenUserIds(userId) {
  if (!userId) return new Set();
  const [me, blockers] = await Promise.all([
    User.findById(userId).select("blocked").lean(),
    User.find({ blocked: userId }).select("_id").lean(),
  ]);
  return new Set([...(me?.blocked || []).map(String), ...blockers.map((u) => u._id.toString())]);
}

async function isBlockedBetween(a, b) {
  return Boolean(
    await User.exists({
      $or: [
        { _id: a, blocked: b },
        { _id: b, blocked: a },
      ],
    })
  );
}

module.exports = { getHiddenUserIds, isBlockedBetween };
