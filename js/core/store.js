// The save file: one small document database in the visitor's own browser.
//
// The site has no server, so "the database" lives in localStorage under a single key, as one
// versioned JSON document. Everything that persists goes through here: settings, the trek
// log, the day's thread, the flower book and the constellation game.
//
//   store.get('settings.season', 'spring')     read a value (never throws)
//   store.set('trek.dist', 1234)               write a value (saved a moment later)
//   store.export() / store.import(text)        back the whole thing up, or restore it
//   store.reset()                              forget everything (display settings stay)
//   store.resetTable('me')                     forget one part only
//   store.onChange(fn) / store.edited / store.syncDoc() / store.adopt(doc)   for cloud.js (below)
//
// Rules it keeps:
//  - Reading and writing never throw: in private mode, or with storage full, the site simply
//    remembers nothing.
//  - Writes are batched (one disk write per burst) and flushed when the page is hidden.
//  - Anything read back, and anything imported, is cleaned against the schema below: unknown
//    keys are dropped, wrong types fall back to defaults, lists and strings are capped.
//  - Older saves (the separate keys the site used before) are folded in once, then removed.
//  - This is still the one source of truth. cloud.js keeps a copy of the progress on the
//    owner's Supabase project, but only ever reads and writes through here: `doc.t` is the time
//    of the last change to the progress (not to `cloud` or the quality setting), which is how
//    a copy elsewhere is judged newer or older. Supabase's own login session is kept here too
//    (`cloud.auth`, never exported, never uploaded), so no other module touches localStorage.
const KEY = 'aurora-vale-db';
const VERSION = 1;
const LEGACY = {
  quality: 'aurora-vale-quality',
  name: 'aurora-vale-name',
  trek: 'aurora-vale-trek-v1',
  story: 'aurora-vale-story-v1',
  game: 'aurora-vale-save-v2',
};

/* ---------- schema: [kind, default, limit] ---------- */
const str = (def, max = 24) => ['str', def, max];
const num = (def, min = 0, max = 1e9) => ['num', def, [min, max]];
const bool = (def) => ['bool', def];
const list = (max = 64, len = 24) => ['list', [], max, len];      // len: the longest item kept
const SCHEMA = {
  // telemetry: the visitor agreed to send one anonymous performance line (off unless they turn it on)
  // tags: the little name card that floats over Choco in the scene ("Tên bạn nhỏ", on unless turned off)
  // priority, lens, bloom, sway: how this device draws (see DISPLAY below): what the automatic
  // quality aims for (smooth / balanced / beauty), the soft-focus lens, the glow round bright
  // things, and the slow decorative drift of the camera
  settings: { quality: str('auto', 8), season: str('spring', 8), flow: bool(true), name: str('', 16), telemetry: bool(false), tags: bool(true),
    priority: str('balanced', 8), frames: str('calm', 8), lens: bool(true), bloom: bool(true), sway: bool(true), uiScale: num(1, 1, 1.25),
    // music (audio.js / music.js): the mode, its level, the valley's sounds' level (this device's own)
    music: str('ambient', 8), musicVol: num(0.8, 0, 1), natureVol: num(1, 0, 1),
    // controls (controls.js): keys given to other actions ('action=key'), how fast dragging turns
    // the view, and whether dragging up looks down (this device's own)
    keys: list(30, 20), look: num(1, 0.4, 2.5), invertY: bool(false),
    // the weather: 'auto' (it changes by itself) or 'clear' (always clear), this device's own
    weather: str('auto', 8) },
  trek: { dist: num(0), found: list(32) },
  // satchel: flowers picked but not yet pressed at the tent; log: the camp diary (short ids, newest last)
  story: { done: list(40), seen: list(16), flowers: list(24), satchel: list(24), log: list(64), folded: bool(false) },
  // from the old star game, kept: constellations woven there or sewn on the sail (they open the
  // tales in the journal), wishes and the best score
  game: { best: num(0), wishes: num(0), woven: list(16), stage: num(0, 0, 999) },
  // the shelf on the garden bench: the book left open, and the page each book was left at ('id:n')
  read: { book: str('', 16), at: list(12) },
  // Choco: how well it knows you (0..100, only ever grows, slowly, never decays with time away),
  // the moments that have happened (once each) and the habits you have seen it keep
  cat: { bond: num(0, 0, 100), marks: list(8), habits: list(16) },
  // what makes the valley yours (reset on its own, see resetMine): the valley's name, up to six
  // favourite views ('x,z,yaw,pitch', metres and degrees), the chosen decorations ('slot:variant')
  // and the first times worth remembering ('tea', 'fireside')
  // wishes: written on the sky lanterns, 'base36 time|season|text' (plain text, 80 characters)
  me: { valley: str('', 32), views: list(6), decor: list(8), firsts: list(24), wishes: list(12, 100) },
  // the cabin and the tent (dwelling.js): your own short notes written at the table, newest first,
  // each 'id|text' (plain text, never read as HTML, 280 characters at most, twelve notes at most);
  // the room's lamp and the candle on the table, the tent's door flap (tied back or let down), and
  // the last tea chosen, all as you left them
  home: { notes: list(12, 300), lamp: bool(true), candle: bool(true), flap: bool(true), tea: str('green', 12) },
  // fishing (fishdata.js): species landed at least once; the first landing of each, as
  // 'id|spot|season|part|cm' (written once, never overwritten); the largest of each 'id:cm';
  // how many fish were landed in all; relaxed or manual play; the bait last used; the creel: fish
  // kept for the camp fire and not eaten yet ('id:cm')
  fish: { seen: list(32), first: list(32), best: list(32), count: num(0, 0, 1e6), mode: str('relaxed', 8), bait: str('worm', 6), creel: list(4, 16) },
  // the sky (astro.js, telescope.js, myths.js): telescope targets observed (id, once each) and the
  // first observation of each 'id|season|hh'; myth chapters woven ('perseus:2'); the telescope's
  // helper (assist / manual)
  // read: chapter pages opened ('line:n'); myth is only what the old star game left
  sky: { obs: list(40), first: list(40), myth: list(16), read: list(16), scope: str('assist', 8) },
  // Thuyền Mây (js/voyage/progress.js reads and checks all of it): relaxed or sailor; sound, its
  // level; calm motion; the region sailed last and the boat there ('id,x,z,yaw,flame'); per region
  // 'id:thing': lamps lit, lines ('a-b'), rings made once, pages, crates; great lamps by region;
  // the shipyard's steps ('sail:2'), dyes, the dye worn, figures sewn and worn, figures drawn (JSON
  // each, workshop.js); the last lighthouse reached
  voyage: { mode: str('relax', 8), sound: bool(true), vol: num(0.8, 0, 1), calm: bool(false), intro: bool(false), region: num(0, 0, 6), pos: str('', 48),
    lamps: list(64, 16), links: list(160, 24), rings: list(64, 24), great: list(7, 8), pages: list(24, 10), crates: list(24, 10),
    ups: list(5, 10), dyes: list(8, 10), sail: str('plain', 10), sewn: list(11, 4), wear: list(16, 20), works: list(20, 3200), done: bool(false) },
  // Đài thiên văn (observatory.js): its own place and time, never the valley's (lat, lon in degrees,
  // tz hours east of UTC, place id or 'custom'; jd = the simulated moment, 0 = not chosen yet), the
  // instrument, the air's steadiness (arc-seconds), the targets put on tonight's list, and the
  // observing log ('id|utcISO|lat,lon|equip|eyepiece|mode|note', newest first, the note plain text)
  obs: { place: str('vale', 10), lat: num(68.4, -90, 90), lon: num(23.6, -180, 180), tz: num(2, -12, 14), jd: num(0, 0, 3e6),
    equip: str('r90', 8), seeing: num(2, 0.8, 4), plan: list(12, 12), log: list(60, 340) },
  // supabase-js's session (its storage adapter, see cloud.js): a JSON map of its keys. Local only.
  // (local only, never exported or uploaded) supabase-js's session; the server's revision of the
  // copy this device last matched (cloud.js put_save), the progress time it matched at, and the
  // account the progress here belongs to ('' = a guest's)
  cloud: { auth: str('', 16000), rev: num(0, 0, 1e12), synced: num(0, 0, 1e15), owner: str('', 40) },
};
// how this device draws: not progress (no change to doc.t), never taken from another copy, kept
// by a reset (a phone and a desktop want different ones)
const DISPLAY = ['quality', 'priority', 'frames', 'lens', 'bloom', 'sway', 'uiScale', 'music', 'musicVol', 'natureVol', 'keys', 'look', 'invertY', 'weather'];
// what stays on this device whatever another copy says: the session, and the display settings
const LOCAL_ONLY = { cloud: null, settings: DISPLAY };

function cleanValue(rule, v) {
  const [kind, def, lim, len] = rule;
  if (kind === 'str') return typeof v === 'string' ? v.slice(0, lim) : def;
  if (kind === 'num') return Number.isFinite(v) ? Math.min(lim[1], Math.max(lim[0], v)) : def;
  if (kind === 'bool') return typeof v === 'boolean' ? v : def;
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x) => typeof x === 'string').map((x) => x.slice(0, len || 24)))].slice(0, lim);
}
/** saves from before Thuyền Mây: what the star games held that still means something */
function bringForward(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  if (raw.story && Array.isArray(raw.story.done) && raw.story.done.includes('weave')) raw = { ...raw, story: { ...raw.story, done: raw.story.done.map((x) => (x === 'weave' ? 'sail' : x)) } };   // the page about weaving is the page about sailing now
  if (!raw.atlas || typeof raw.atlas !== 'object' || raw.voyage) return raw;
  const { atlas, ...rest } = raw, woven = (Array.isArray(atlas.done) ? atlas.done : []).filter((x) => typeof x === 'string' && x.startsWith('w:')).map((x) => x.slice(2));
  return { ...rest, voyage: { works: atlas.works, sound: atlas.sound, vol: atlas.vol, mode: atlas.mode === 'challenge' ? 'sailor' : 'relax' },
    game: { ...rest.game, woven: [...(rest.game && Array.isArray(rest.game.woven) ? rest.game.woven : []), ...woven] } };
}
/** a complete, well-formed document built from whatever was handed in */
function clean(raw) {
  raw = bringForward(raw);
  const doc = { v: VERSION, t: raw && Number.isFinite(raw.t) ? raw.t : 0 };
  for (const [table, fields] of Object.entries(SCHEMA)) {
    const src = raw && typeof raw[table] === 'object' && raw[table] ? raw[table] : {};
    doc[table] = {};
    for (const [field, rule] of Object.entries(fields)) doc[table][field] = cleanValue(rule, src[field]);
  }
  return doc;
}

/* ---------- storage access that cannot throw ---------- */
const disk = {
  read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
  write(key, text) { try { localStorage.setItem(key, text); return true; } catch (e) { return false; } },
  remove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } },
};
const parse = (text) => { try { return JSON.parse(text); } catch (e) { return null; } };

/** fold the separate keys of earlier versions into one document */
function migrateLegacy() {
  const raw = {};
  let found = false;
  const quality = disk.read(LEGACY.quality), name = disk.read(LEGACY.name);
  if (quality !== null || name !== null) { raw.settings = { quality: quality || 'auto', name: name || '' }; found = true; }
  for (const table of ['trek', 'story', 'game']) {
    const old = parse(disk.read(LEGACY[table]));
    if (old && typeof old === 'object') { raw[table] = old; found = true; }
  }
  return found ? raw : null;
}

class Store {
  constructor() {
    this.timer = 0;
    this.listeners = [];
    this.persistent = true;            // false once a write has failed (private mode, quota)
    const saved = parse(disk.read(KEY));
    if (saved && typeof saved === 'object') {
      this.doc = clean(saved);
    } else {
      const legacy = migrateLegacy();
      this.doc = clean(legacy || {});
      if (legacy && this.flush()) for (const key of Object.values(LEGACY)) disk.remove(key);
    }
    if (typeof addEventListener === 'function') {
      addEventListener('pagehide', () => this.flush());
      addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    }
  }

  /** read 'table.field'; lists come back as copies */
  get(path, fallback) {
    const [table, field] = path.split('.');
    const v = this.doc[table] ? this.doc[table][field] : undefined;
    if (v === undefined) return fallback;
    return Array.isArray(v) ? [...v] : v;
  }

  /** write 'table.field'; the value is cleaned against the schema first */
  set(path, value) {
    const [table, field] = path.split('.');
    const rule = SCHEMA[table] && SCHEMA[table][field];
    if (!rule) return;
    const before = JSON.stringify(this.doc[table][field]);
    this.doc[table][field] = cleanValue(rule, Array.isArray(value) ? value : value instanceof Set ? [...value] : value);
    this.touch();
    if (table === 'cloud' || (table === 'settings' && DISPLAY.includes(field))) return;
    if (JSON.stringify(this.doc[table][field]) === before) return;     // nothing really changed
    this.doc.t = Date.now();
    for (const fn of this.listeners) { try { fn(path); } catch (e) { /* a listener must not break a save */ } }
  }

  /** called after every real change to the progress */
  onChange(fn) { this.listeners.push(fn); }
  /** when the progress last changed (ms since 1970; 0 = never) */
  get edited() { return this.doc.t || 0; }
  /** the progress as it goes to another copy: without what stays on this device */
  syncDoc() {
    const d = JSON.parse(JSON.stringify(this.doc));
    delete d.cloud;
    for (const f of LOCAL_ONLY.settings) delete d.settings[f];
    return d;
  }
  /** take another copy's progress as ours, keeping what stays on this device */
  adopt(raw) {
    if (!raw || typeof raw !== 'object') return false;
    const cloud = this.doc.cloud, display = DISPLAY.map((f) => this.doc.settings[f]);
    const doc = clean(raw);
    doc.cloud = cloud;
    DISPLAY.forEach((f, i) => { doc.settings[f] = display[i]; });
    this.doc = doc;
    this.flush();
    return true;
  }

  /** several fields of one table at once */
  patch(table, fields) { for (const [field, value] of Object.entries(fields)) this.set(`${table}.${field}`, value); }

  touch() {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 400);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = 0;
    this.persistent = disk.write(KEY, JSON.stringify(this.doc));
    return this.persistent;
  }

  /** the whole save as text, for a backup file */
  export() {
    const { cloud, ...rest } = this.doc;          // the login session never goes into a backup file
    void cloud;
    return JSON.stringify({ app: 'aurora-vale', exported: new Date().toISOString(), ...rest }, null, 2);
  }

  /** replace the save with a backup; returns false if the text is not one */
  import(text) {
    const raw = parse(String(text).slice(0, 200000));
    if (!raw || typeof raw !== 'object' || raw.app !== 'aurora-vale') return false;
    const cloud = this.doc.cloud, display = DISPLAY.map((f) => this.doc.settings[f]);
    this.doc = clean(raw);
    this.doc.cloud = cloud;
    DISPLAY.forEach((f, i) => { this.doc.settings[f] = display[i]; });   // this device's, not the file's
    this.doc.t = Date.now();                       // a restored backup is the newest progress
    for (const fn of this.listeners) { try { fn('*'); } catch (e) { /* ignore */ } }
    return this.flush() || true;
  }

  reset() {
    const settings = Object.fromEntries(DISPLAY.map((f) => [f, this.doc.settings[f]]));   // display settings, not progress: keep them
    const cloud = this.doc.cloud;
    this.doc = clean({ settings, cloud, t: Date.now() });
    for (const fn of this.listeners) { try { fn('*'); } catch (e) { /* ignore */ } }
    this.flush();
  }
}

export const store = new Store();
/** the table's fields back to their defaults (one part of the save, the rest untouched) */
Store.prototype.resetTable = function resetTable(table) {
  if (!SCHEMA[table]) return;
  for (const [field, rule] of Object.entries(SCHEMA[table])) this.set(`${table}.${field}`, Array.isArray(rule[1]) ? [] : rule[1]);
};
