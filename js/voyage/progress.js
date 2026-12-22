// The one place where Thuyền Mây reads and writes the save (table `voyage`, js/core/store.js).
// Everything read is checked against the regions: an unknown lamp, a line to a lamp that is dark, a
// ring that cannot be, are dropped. Star oil is counted from what was done, never saved.
import { REGIONS, regionById } from './data.js';
import { allRings, key, oil, spent, UPS, UP_COST } from './rules.js';
import { DYE_IDS } from './boat.js';

export function createProgress(store, figures) {
  const get = (f, d) => store.get(`voyage.${f}`, d), set = (f, v) => store.set(`voyage.${f}`, v);
  const split = (s) => {
    const i = s.indexOf(':');
    return [s.slice(0, i), s.slice(i + 1)];
  };
  const list = (f) => get(f, []).map(split);
  const rings = Object.fromEntries(REGIONS.map((R) => [R.id, new Set(R.last ? [] : allRings(R))]));
  const P = {
    region(id) {
      const R = regionById(id), ids = new Set([...R.lamps.map((l) => l.id), 'great']),
        of = (f) => list(f).filter(([r]) => r === id).map(([, v]) => v);
      const great = get('great', []).includes(id), lit = new Set(of('lamps').filter((l) => ids.has(l) && l !== 'great'));
      if (great) lit.add('great');
      const links = of('links').filter((k) => {
        const [a, b] = k.split('-');
        return a !== b && b && [a, b].every((x) => x === 'dock' || lit.has(x)) && key(a, b) === k;
      });
      return { lit, links, great, rings: new Set(of('rings').filter((k) => rings[id].has(k))),
        pages: new Set(of('pages').filter((n) => ['0', '1', '2'].includes(n)).map(Number)),
        crates: new Set(of('crates').filter((n) => R.crates[n]).map(Number)) };
    },
    save(id, S) {
      const keep = (f) => get(f, []).filter((s) => split(s)[0] !== id), put = (f, v) => set(f, [...keep(f), ...[...v].map((x) => `${id}:${x}`)]);
      put('lamps', [...S.lit].filter((l) => l !== 'great'));
      put('links', S.links);
      put('rings', S.rings);
      put('pages', S.pages);
      put('crates', S.crates);
      const g = new Set(get('great', []));
      if (S.great) g.add(id);
      set('great', [...g]);
    },
    /** a region opens when the great lamp before it burns; the last when all six do */
    open(i) {
      const g = get('great', []);
      return i === 0 || (REGIONS[i].last ? REGIONS.slice(0, 6).every((R) => g.includes(R.id)) : g.includes(REGIONS[i - 1].id));
    },
    get here() {
      const i = Math.min(REGIONS.length - 1, Math.round(get('region', 0)));
      return P.open(i) ? i : 0;
    }, set here(i) { set('region', i); },
    get done() { return get('done', false); }, set done(v) { set('done', v); },
    ups() {
      const u = Object.fromEntries(Object.keys(UPS).map((k) => [k, 0]));
      for (const [k, v] of list('ups'))
        if (k in u)
          u[k] = Math.min(UP_COST.length, Math.max(0, Number(v) | 0));
      return u;
    },
    dyes() { return ['plain', ...get('dyes', []).filter((d) => d !== 'plain' && DYE_IDS.includes(d))]; },
    get dye() {
      const d = get('sail', 'plain');
      return P.dyes().includes(d) ? d : 'plain';
    }, set dye(v) { set('sail', v); },
    /** figures that may be worn on the sail: sewn here, woven in the old star game, or your own */
    sewn() {
      const has = [...store.get('game.woven', []), ...get('sewn', [])];
      return new Set(figures.filter((f) => f.own || has.includes(f.id)).map((f) => f.id));
    },
    wear() {
      const own = P.sewn();
      return get('wear', []).filter((id) => own.has(id));
    }, setWear(v) { set('wear', v); },
    counts() {
      const all = REGIONS.filter((R) => !R.last).map((R) => P.region(R.id)), n = (f) => all.reduce((s, r) => s + r[f].size, 0);
      const c = { lamps: all.reduce((s, r) => s + r.lit.size, 0), rings: n('rings'), pages: n('pages'), crates: n('crates'),
        great: all.filter((r) => r.great).length };
      c.earned = oil(c);
      c.left = Math.max(0, c.earned - spent(P.ups(), P.dyes().length - 1, get('sewn', []).length));
      return c;
    },
    buyUp(k) {
      const u = P.ups(), cost = UP_COST[u[k]];
      if (cost === undefined || P.counts().left < cost)
        return false;
      u[k]++;
      set('ups', Object.entries(u).filter(([, v]) => v).map(([a, v]) => `${a}:${v}`));
      return true;
    },
    buyDye(d, cost) {
      if (P.dyes().includes(d)) {
        P.dye = d;
        return true;
      }
      if (P.counts().left < cost)
        return false;
      set('dyes', [...get('dyes', []), d]);
      P.dye = d;
      return true;
    },
    /** a figure sewn counts as woven for the valley's own books and tales (game.woven) */
    sew(id, cost) {
      if (P.sewn().has(id))
        return true;
      if (P.counts().left < cost)
        return false;
      set('sewn', [...get('sewn', []), id]);
      store.set('game.woven', [...store.get('game.woven', []), id]);
      P.setWear([...P.wear(), id]);
      return true;
    },
    get, set,
  };
  return P;
}
