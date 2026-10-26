// Limite par utilisateur (anti-spam des échos et messages).
module.exports = function userRateLimit({ windowMs, max, message }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, list] of hits) {
      const fresh = list.filter((t) => now - t < windowMs);
      fresh.length ? hits.set(k, fresh) : hits.delete(k);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const key = req.user?.id || req.ip;
    const now = Date.now();
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) return res.status(429).json({ message });
    list.push(now);
    hits.set(key, list);
    next();
  };
};
