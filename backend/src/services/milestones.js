// Paliers de portée : « Ton shout a touché 100 personnes 🚀 ». Uniquement de vrais chiffres.
const { notify } = require("../utils/notify");

const MILESTONES = [10, 50, 100, 250, 500, 1000, 5000, 10000, 50000, 100000];

/**
 * À appeler juste après l'incrément du compteur de personnes touchées.
 * @param {{ kind: "shout"|"post", id: string, authorId: string, count: number }} p
 */
function reachMilestone({ kind, id, authorId, count }) {
  if (!authorId || !MILESTONES.includes(count)) return;
  notify({
    userId: String(authorId),
    type: "milestone",
    data: { count, target: kind },
    link: kind === "post" ? `/videos?v=${id}` : `/shout/${id}`,
    groupKey: `milestone:${kind}:${id}`,
  });
}

module.exports = { reachMilestone, MILESTONES };
