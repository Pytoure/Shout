// Mélange de contenus (vidéos dans le fil de shouts, shouts dans le fil de vidéos), à la manière
// d'Instagram ou Facebook : régulier, jamais deux insertions collées, sans doublon.

/**
 * @param {any[]} main      contenus principaux, dans l'ordre
 * @param {any[]} extra     contenus à insérer
 * @param {{ first?: number, every?: number, kind?: string, mainKind?: string }} opts
 *   first : position de la première insertion (après `first` éléments principaux)
 *   every : nombre d'éléments principaux entre deux insertions
 * @returns {{ kind: string, item: any, key: string }[]}
 */
export function interleave(main, extra, { first = 3, every = 7, kind = "extra", mainKind = "main" } = {}) {
  const out = [];
  let e = 0;
  main.forEach((item, i) => {
    out.push({ kind: mainKind, item, key: `${mainKind}:${item._id}` });
    const n = i + 1;
    const due = n === first || (n > first && (n - first) % every === 0);
    if (due && e < extra.length) {
      const x = extra[e++];
      out.push({ kind, item: x, key: `${kind}:${x._id}` });
    }
  });
  return out;
}

/** Répartit des tuiles en deux colonnes équilibrées selon leur hauteur estimée (grille « Explorer »). */
export function masonry(tiles, height, columns = 2) {
  const cols = Array.from({ length: columns }, () => ({ h: 0, items: [] }));
  tiles.forEach((t) => {
    const c = cols.reduce((best, col) => (col.h < best.h ? col : best), cols[0]);
    c.items.push(t);
    c.h += height(t);
  });
  return cols.map((c) => c.items);
}

/** Ratio hauteur / largeur d'un média, borné comme RedNote (ni trop plat, ni trop long). */
export function mediaRatio(post) {
  const r = post.width && post.height ? post.height / post.width : post.mediaType === "video" ? 4 / 3 : 5 / 4;
  return Math.min(4 / 3, Math.max(3 / 4, r));
}
