// The rules of lamps, lines and rings. Pure: no drawing, no save; tests run them in Node.
//   - a lamp newly lit joins up to three of the nearest lit lamps within the region's reach, unless a
//     tall stone stands between them or a line already there would be crossed: so the order matters;
//   - any small lamp may be put out and lit again, so no order is ever a dead end;
//   - three lamps joined each to each are a ring; a ring pays once;
//   - the great lamp takes fire once a chain of lines from the dock comes within its reach.
export const TALL = 13;        // stones lower than this do not stop a line

export const nodesOf = (R) => [{ id: 'dock', ...R.dock }, ...R.lamps, ...(R.great ? [{ id: 'great', ...R.great }] : [])];
export const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function past(a, b, c) {                      // how near the way from a to b passes the point c
  const dx = b.x - a.x, dz = b.z - a.z, k = Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * k - c.x, a.z + dz * k - c.z);
}
export function crosses(a, b, c, d) {
  const s = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return s(a, b, c) * s(a, b, d) < -1e-6 && s(c, d, a) * s(c, d, b) < -1e-6;
}
export const blocked = (R, a, b) => R.rocks.some((r) => r.h > TALL && past(a, b, r) < r.r * 0.82);
/** the lines a lamp would make if it were lit now: [key] */
export function joins(R, id, lit, links) {
  const all = nodesOf(R), by = (i) => all.find((n) => n.id === i), me = by(id), out = [];
  const near = all.filter((n) => n.id !== id && (n.id === 'dock' || lit.has(n.id)) && gap(me, n) <= R.reach).sort((a, b) => gap(me, a) - gap(me, b));
  for (const n of near) {
    if (out.length >= 3) break;
    if (blocked(R, me, n)) continue;
    if ([...links, ...out].some((k) => {
      const [p, q] = k.split('-');
      return p !== id && q !== id && p !== n.id && q !== n.id && crosses(me, n, by(p), by(q));
    }))
      continue;
    out.push(key(id, n.id));
  }
  return out;
}
export function ringsOf(links) {
  const L = new Set(links), ids = [...new Set([...L].flatMap((k) => k.split('-')))].sort(), out = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++)
      if (L.has(key(ids[i], ids[j])))
        for (let k = j + 1; k < ids.length; k++)
          if (L.has(key(ids[i], ids[k])) && L.has(key(ids[j], ids[k])))
            out.push(`${ids[i]}-${ids[j]}-${ids[k]}`);
  return out;
}
/** every lamp a chain of lines reaches from the dock */
export function chain(links) {
  const seen = new Set(['dock']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const k of links) {
      const [a, b] = k.split('-');
      if (seen.has(a) !== seen.has(b)) {
        seen.add(a);
        seen.add(b);
        grew = true;
      }
    }
  }
  return seen;
}
/** may the great lamp be lit now? */
export function greatReady(R, lit, links) {
  const c = chain(links);
  return joins(R, 'great', new Set([...lit].filter((i) => c.has(i))), links).length > 0;
}
/** every ring that could ever be made in a region (its lines all possible, and not crossing) */
export function allRings(R) {
  const n = nodesOf(R), ok = (a, b) => gap(a, b) <= R.reach && !blocked(R, a, b), out = [];
  for (let i = 0; i < n.length; i++)
    for (let j = i + 1; j < n.length; j++)
      if (ok(n[i], n[j]))
        for (let k = j + 1; k < n.length; k++)
          if (ok(n[i], n[k]) && ok(n[j], n[k]))
            out.push([n[i].id, n[j].id, n[k].id].sort().join('-'));
  return out;
}
/* ---------- the shipyard: star oil is counted from what was done, never saved ---------- */
export const UPS = { sail: 'Buồm', keel: 'Sống thuyền', lamp: 'Đèn mũi', wings: 'Cánh lượn', bell: 'Chuông' };
export const UP_COST = [2, 3, 5], DYE_COST = 2, SEW_COST = 1;
export const FLAME = [100, 130, 170, 220], BELL = [120, 180, 250, 340];
export function oil({ rings, crates, great }) { return rings + crates + great * 3; }
export function spent(ups, dyes, sewn) {
  return Object.values(ups).reduce((s, l) => s + UP_COST.slice(0, l).reduce((a, b) => a + b, 0), 0) + dyes * DYE_COST + sewn * SEW_COST;
}
