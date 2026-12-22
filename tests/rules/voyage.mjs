// The rules of Thuyền Mây in Node, no browser: every region can always be finished, every ring that
// is counted can be closed, what is earned pays for what is sold, every page has its text, and a
// workshop file that is malformed is refused.
//   node tests/rules/voyage.mjs    (also: npm run test:rules, node tests/run.mjs rules)
import { REGIONS } from '../../js/voyage/data.js';
import { allRings, greatReady, joins, nodesOf, oil, ringsOf, spent, SEW_COST, UPS, UP_COST } from '../../js/voyage/rules.js';
import { importWorks } from '../../js/voyage/workshop.js';
import { PAGES } from '../../js/voyage/story.js';
import { allCons } from '../../js/sky/constellations.js';

const fails = [];
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) fails.push(text); };
const DYES_SOLD = 6;                          // boat.js needs three.js, so the count is repeated here (tests/e2e/voyage.mjs compares it)

/** every state a region can be brought to by lighting and putting out its lamps, in any order */
function explore(R) {
  const ids = R.lamps.map((l) => l.id), seen = new Set(['|']), queue = [[[], []]], rings = new Set();
  let states = 0, stuck = 0;
  while (queue.length) {
    const [lit, links] = queue.pop(), on = new Set(lit), ready = greatReady(R, on, links);
    states++;
    if (lit.length === ids.length && !ready) stuck++;
    for (const k of ringsOf(ready ? [...links, ...joins(R, 'great', on, links)] : links)) rings.add(k);
    for (const id of ids) {
      const l = on.has(id) ? lit.filter((x) => x !== id) : [...lit, id].sort();
      const k = on.has(id) ? links.filter((x) => !x.split('-').includes(id)) : [...links, ...joins(R, id, on, links)].sort();
      const key = `${l}|${k}`;
      if (!seen.has(key)) { seen.add(key); queue.push([l, k]); }
    }
  }
  return { states, stuck, rings };
}

let rings = 0, crates = 0;
const play = REGIONS.filter((R) => !R.last);
for (const R of play) {
  const { states, stuck, rings: got } = explore(R), all = allRings(R);
  check(stuck === 0, `${R.name}: with every lamp lit the great lamp can always be lit, whatever the order (${states} states)`);
  check(got.size === all.length && all.every((k) => got.has(k)) && R.ringCount === all.length, `${R.name}: all ${all.length} rings it counts can be closed`);
  const ids = nodesOf(R).map((n) => n.id);
  check(new Set(ids).size === ids.length && ids.every((i) => !/[-:|]/.test(i)), `${R.name}: lamp names are unique and safe in the save`);
  check(PAGES[R.id].length === 3 && PAGES[R.id].every(([h, t]) => h && t.length > 80), `${R.name}: three pages of the notebook`);
  rings += all.length; crates += R.crates.length;
}
const earned = oil({ rings, crates, great: play.length });
const sold = spent(Object.fromEntries(Object.keys(UPS).map((k) => [k, UP_COST.length])), DYES_SOLD, allCons().length);
check(earned >= sold && SEW_COST > 0, `everything in the yard can be bought with what there is to find (${earned} drops, ${sold} asked)`);

const file = (works, app = 'aurora-vale-atlas') => JSON.stringify({ app, v: 1, works });
const good = { id: 'a', n: 'Thử <b>', s: 'chuyện', st: [[1, 2, 1, 1], [500, 500, 2, 3]], e: [[0, 1]] };
const took = importWorks(file([good]), []);
check(took.added === 1 && !/[<>]/.test(took.works[0].n), 'a good workshop file is taken, markup stripped from its text');
const refuses = (text) => { const r = importWorks(text, []); return !!r.error || (r.added === 0 && r.refused === 1); };
check(refuses('{') && refuses(file([good], 'x')), 'a broken file and a file of another program are refused');
check(refuses(file([{ ...good, st: Array(41).fill([1, 1, 1, 1]) }])) && refuses(file([{ ...good, e: [[0, 9]] }])), 'too many stars, or a line to a star that is not there, are refused');

if (fails.length) { console.log(`\n${fails.length} check(s) failed`); process.exit(1); }
console.log('\nall voyage rules hold');
