// Graphe des abonnements : chaque lien est enregistré deux fois (following de l'un, followers de l'autre).
// D'anciennes versions ont pu laisser des doublons, des auto-abonnements, des comptes supprimés
// ou des liens à moitié écrits : les compteurs (longueur des tableaux) étaient alors faux.

const str = (id) => String(id?._id || id);

/**
 * Reconstruit un graphe cohérent (fonction pure, testée).
 * Un lien A → B existe si A suit B OU si B compte A parmi ses abonnés (lien à moitié écrit),
 * sauf auto-abonnement, compte inexistant ou blocage dans un sens ou dans l'autre.
 * @param {{_id, following?:[], followers?:[], blocked?:[]}[]} users
 * @returns {Map<string, {following:string[], followers:string[]}>}
 */
function rebuildFollowGraph(users) {
  const ids = new Set(users.map((u) => str(u._id)));
  const blocked = new Map(users.map((u) => [str(u._id), new Set((u.blocked || []).map(str))]));
  const isBlocked = (a, b) => blocked.get(a)?.has(b) || blocked.get(b)?.has(a);
  const edges = new Set();
  const add = (from, to) => {
    if (from === to || !ids.has(from) || !ids.has(to) || isBlocked(from, to)) return;
    edges.add(`${from}>${to}`);
  };
  for (const u of users) {
    const me = str(u._id);
    (u.following || []).forEach((to) => add(me, str(to)));
    (u.followers || []).forEach((from) => add(str(from), me));
  }
  const graph = new Map([...ids].map((id) => [id, { following: [], followers: [] }]));
  for (const e of edges) {
    const [from, to] = e.split(">");
    graph.get(from).following.push(to);
    graph.get(to).followers.push(from);
  }
  return graph;
}

const sameSet = (a = [], b = []) => {
  const sa = a.map(str);
  return sa.length === b.length && new Set(sa).size === sa.length && b.every((x) => sa.includes(x));
};

/** Répare la base au démarrage ; ne réécrit que les comptes incohérents. */
async function repairFollowGraph() {
  const User = require("../models/User");
  const users = await User.find().select("following followers blocked").lean();
  const graph = rebuildFollowGraph(users);
  const ops = [];
  for (const u of users) {
    const g = graph.get(str(u._id));
    if (!sameSet(u.following, g.following) || !sameSet(u.followers, g.followers)) {
      ops.push({ updateOne: { filter: { _id: u._id }, update: { $set: { following: g.following, followers: g.followers } } } });
    }
  }
  if (ops.length) {
    await User.bulkWrite(ops, { ordered: false });
    console.log(`🔧 Abonnements : ${ops.length} compte(s) corrigé(s)`);
  }
  return ops.length;
}

module.exports = { rebuildFollowGraph, repairFollowGraph, sameSet };
