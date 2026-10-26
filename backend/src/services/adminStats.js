// Calculs de la console admin (fonctions pures, testées).
const { scoreOf } = require("./emotions");

const DAY_MS = 24 * 3600 * 1000;
const PERIODS = [7, 30, 90];

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

/** Période demandée, bornée aux valeurs proposées par l'interface. */
const parsePeriod = (value) => (PERIODS.includes(Number(value)) ? Number(value) : 30);

/** Complète une série journalière : un point par jour, 0 si aucune donnée. */
function fillDays(rows, days, now = new Date()) {
  const byDay = new Map(rows.map((r) => [r._id, r.count]));
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = dayKey(now.getTime() - i * DAY_MS);
    out.push({ day, value: byDay.get(day) || 0 });
  }
  return out;
}

/** Variation en % entre deux périodes (null si la période précédente est vide). */
function pctChange(current, previous) {
  if (!previous) return current ? null : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function median(values) {
  const nums = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

/**
 * Climat émotionnel par jour : moyenne de la valence (-3 à +2) des shouts et check-ins.
 * @param {{_id:{day:string, emotion:string}, count:number}[]} rows
 */
function valenceByDay(rows, days, now = new Date()) {
  const acc = new Map();
  for (const r of rows) {
    const cur = acc.get(r._id.day) || { sum: 0, n: 0 };
    cur.sum += scoreOf(r._id.emotion) * r.count;
    cur.n += r.count;
    acc.set(r._id.day, cur);
  }
  return fillDays([], days, now).map(({ day }) => {
    const v = acc.get(day);
    return { day, value: v && v.n ? Math.round((v.sum / v.n) * 100) / 100 : null, samples: v ? v.n : 0 };
  });
}

/** Masque un e-mail ou un numéro pour les modérateurs (les admins voient tout). */
function maskIdentifier(id = "") {
  if (id.includes("@")) {
    const [name, domain] = id.split("@");
    return `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
  }
  return id.length > 4 ? `${"•".repeat(id.length - 4)}${id.slice(-4)}` : "••••";
}

module.exports = { DAY_MS, PERIODS, dayKey, parsePeriod, fillDays, pctChange, median, valenceByDay, maskIdentifier };
