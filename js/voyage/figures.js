// The figures that may be sewn on the sail: the eleven constellations (J2000 stars and the usual
// lines) and the ones you drew yourself. Each { id, name, pts: [[x, y, size]] in 0..1, lines, own? }.
import { allCons, MAGS } from '../sky/constellations.js';
import { loadWorks } from './workshop.js';

const SIZE = [0.7, 1.1, 1.6];
const SKY = allCons().map((c) => ({ id: c.id, name: c.name, pts: c.local.map(([x, y], i) => [x + 0.5, 0.5 - y, Math.max(0.6, 1.9 - 0.32 * MAGS[c.id][i])]), lines: c.edges }));
/** all of them now; the list is refilled in place when a drawing changes */
export function fillFigures(store, out = []) {
  const own = loadWorks(store).filter((w) => w.st.length > 1).map((w) => ({ id: `my-${w.id}`, name: w.n || 'Hình chưa đặt tên', own: true, pts: w.st.map(([x, y, s]) => [x / 1000, y / 1000, SIZE[s]]), lines: w.e }));
  out.splice(0, out.length, ...SKY, ...own);
  return out;
}
