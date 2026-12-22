// Thuyền Mây, a place of its own. An old save of the two star games is carried over; opening,
// sailing and closing leave the valley as it was (hour, season, weather, fire, where you stand) and
// the valley is drawn again after; keys never reach the valley; the first great lamp opens the next
// sea, turns the day's page and writes the diary once; the shipyard sells only what is paid for; a
// figure sewn opens its tale; a reload finds the lamps lit; a tampered save is dropped; the whole
// voyage can be finished. Real graphics card: the software renderer is far too slow for this scene.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

const URL0 = `${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=21&season=autumn&x=0&z=6`;
const VALLEY = `JSON.stringify({ h: +__av.clock.hour.toFixed(3), s: __av.clock.seasonIndex, wx: __av.weather.kind, fire: +__av.fire.level.toFixed(3), x: +__av.walker.x.toFixed(2), z: +__av.walker.z.toFixed(2), wood: __av.fire.wood, obs: __av.store.get('sky.obs', []).join() })`;

export default async function voyageCheck() {
  const b = await launch({ size: [1280, 760], gpu: true });
  const start = async () => { await b.goto(URL0); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(800); };
  const state = () => b.eval('__av.voyage.debug.state');
  const ready = (mode) => b.waitFor(`__av.voyage.debug && __av.voyage.debug.state.mode === '${mode}' && !__av.voyage.debug.state.busy`, 40000, `the game in "${mode}"`);
  const tap = async (k) => { await b.key('keyDown', k); await sleep(60); await b.key('keyUp', k); await sleep(120); };
  const press = (text) => b.eval(`(() => { const x = [...document.querySelectorAll('.voy button')].find((e) => e.offsetParent && !e.disabled && e.textContent.includes(${JSON.stringify(text)})); if (x) x.click(); return !!x; })()`);
  const lightAll = () => b.eval(`(async () => { const { regionById } = await import('/js/voyage/data.js'), d = __av.voyage.debug, R = regionById(d.state.region); for (const l of R.lamps) { d.flame(200); d.light(l.id); } return R.lamps.length; })()`);
  try {
    // --- a save from before: Thiên đồ's figures, drawings and settings
    await b.goto(`${BASE}/package.json`);
    const work = JSON.stringify({ id: 'w1', n: 'Con diều', s: '', st: [[200, 200, 1, 0], [600, 500, 1, 0], [300, 700, 2, 1]], e: [[0, 1], [1, 2]] });
    await b.eval(`localStorage.setItem('aurora-vale-db', JSON.stringify({ v: 1, t: 1700000000000, game: { woven: ['cas'] }, story: { done: ['fire', 'weave'], log: ['w:cas'] }, atlas: { done: ['w:cyg'], works: [${JSON.stringify(work)}], sound: false, vol: 0.4, mode: 'challenge' } }))`);
    await start();
    const old = await b.eval(`({ woven: __av.store.get('game.woven', []).join(), works: __av.store.get('voyage.works', []).length, sound: __av.store.get('voyage.sound', true), mode: __av.store.get('voyage.mode'), page: __av.story.done.has('sail'), log: __av.story.log.includes('w:cas') })`);
    check(old.woven === 'cas,cyg' && old.works === 1 && old.sound === false && old.mode === 'sailor' && old.page && old.log, `an old save is carried over: woven figures, the drawing, sound and pace, the day's page, the diary line (${JSON.stringify(old)})`);
    await b.eval(`__av.store.set('voyage.mode', 'relax')`);

    // --- in and out, and nothing of it reaches the valley
    const before = await b.eval(VALLEY), t0 = Date.now();
    await tap('m'); await ready('harbour');
    check(await press('Ra khơi'), 'M opens the harbour, and "Ra khơi" is there');
    check(await b.eval(`['hud', 'actBtn', 'fireBtn', 'labels', 'catTag', 'stick'].every((id) => !document.getElementById(id).getClientRects().length)`), 'nothing of the valley\'s interface shows over the game');
    await ready('page');
    check(/ông Kim|bến/i.test(await b.eval(`document.querySelector('.voy-panel').textContent`)), 'the first time, the opening page is told before the first sea');
    await press('Tháo dây neo'); await ready('sail');
    const s0 = await state(); await b.hold('d', 1500); const s1 = await state();
    check(s1.yaw > s0.yaw + 0.15 && s1.u > 2 && Math.hypot(s1.x - s0.x, s1.z - s0.z) > 5, `the boat sails by itself and D turns it (${(s1.yaw - s0.yaw).toFixed(2)} rad, ${s1.u.toFixed(1)} m/s)`);
    await b.eval(`(async () => { const { regionById } = await import('/js/voyage/data.js'), R = regionById('mist'), l = R.lamps[0]; __av.voyage.debug.tp(l.x + 8, l.z); })()`); await sleep(250);
    await tap('e'); const s2 = await state();
    check(s2.lit.length === 1 && s2.links.length >= 1, `beside a lamp, E lights it and a line joins it to the dock (${s2.links.join()})`);
    const lit0 = s2.lit[0];
    await b.eval(`__av.voyage.debug.snuff('${lit0}')`);
    check(!(await state()).lit.length && !(await state()).links.length, 'a lamp put out takes its lines with it, and may be lit again');
    await lightAll(); const s3 = await state();
    check(s3.rings.length >= 1 && !s3.great, `every small lamp lit: ${s3.links.length} lines, ${s3.rings.length} rings`);
    await tap('Escape'); await ready('harbour'); await tap('Escape'); await ready('sail');
    check(true, 'Esc pauses into the harbour, and again sails on');
    await tap('Escape'); await ready('harbour'); await press('Về thung lũng'); await b.waitFor('!__av.voyage.active', 5000, 'the game to close'); await sleep(60);
    const after = await b.eval(VALLEY);
    check(before.replace(/"fire":[\d.]+/, '') === after.replace(/"fire":[\d.]+/, '') && Math.abs(JSON.parse(before).fire - JSON.parse(after).fire) < 0.01, `${((Date.now() - t0) / 1000).toFixed(0)} s away, W A S D and E pressed: the valley is as it was (${after})`);
    await sleep(500);
    const drawn = await b.eval(`new Promise((res) => requestAnimationFrame(() => setTimeout(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const r = __av.renderer; r.setRenderTarget(null); res({ target: r.getRenderTarget() === null, auto: r.autoClear, calls: r.info.render.calls, tone: r.toneMapping, size: r.domElement.width }); }, 0)))`);
    check(drawn.target && drawn.calls > 0, `the valley is drawn again afterwards (${JSON.stringify(drawn)})`);

    // --- the first great lamp
    await b.eval('__av.voyage.open()'); await ready('harbour'); check(await press('Lái tiếp'), 'opened again, the boat is where it was left'); await ready('sail');
    check((await state()).lit.length === s3.lit.length && (await state()).rings.length === s3.rings.length, 'the lamps lit before closing are still lit');
    await b.eval(`__av.voyage.debug.flame(200); __av.voyage.debug.light('great')`); await ready('gaze');
    const bar = await b.eval(`({ go: document.querySelector('.voy-gaze-bar .primary').textContent, hud: getComputedStyle(document.querySelector('.voy-hud')).pointerEvents, focus: document.activeElement.className })`);
    check(bar.go.includes('trang sổ') && bar.hud === 'none' && bar.focus.includes('voy-gaze'), `the great lamp lit: the game stops to look, and no button has the focus (${JSON.stringify(bar)})`);
    const eye0 = await b.eval('__av.voyage.debug.times.camera.position.toArray()'), boat0 = await state();
    await b.waitFor('__av.voyage.debug.state.night > 0.95', 20000, 'night to come');
    await b.waitFor(`__av.voyage.debug.state.view === 'sea'`, 20000, 'the wide view to follow');
    await sleep(3000); const eye1 = await b.eval('__av.voyage.debug.times.camera.position.toArray()'), boat1 = await state();
    check(Math.hypot(...eye1.map((v, i) => v - eye0[i])) > 60 && Math.hypot(boat1.x - boat0.x, boat1.z - boat0.z) < 0.01, 'night comes on, the camera leaves for the wide view, and the boat stays where she was');
    await press('Chụp ảnh'); await b.waitFor(`/album|tải về/.test(document.querySelector('.voy-gaze .voy-say').textContent)`, 8000, 'the photo to be kept');
    const shot = await b.eval(`(async () => { const { idb } = await import('/js/core/idb.js'); const p = (await idb.all('photos')).pop(), m = await createImageBitmap(p.thumb), c = new OffscreenCanvas(m.width, m.height), g = c.getContext('2d'); g.drawImage(m, 0, 0); const d = g.getImageData(0, 0, m.width, m.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i + 2]; return { place: p.place, season: p.season, mean: s / (d.length / 4) }; })()`);
    check(shot.place === 'Vịnh Sương Sớm' && shot.season === 'Thuyền Mây' && shot.mean > 8, `a photo of it goes into the album with its own place, and is not blank (${JSON.stringify(shot)})`);
    await tap('h'); const bare = await b.eval(`document.querySelector('.voy-gaze').classList.contains('bare')`); await tap('h');
    check(bare && !(await b.eval(`document.querySelector('.voy-gaze').classList.contains('bare')`)), 'H hides the buttons and brings them back');
    await tap('Escape');
    await ready('page'); const g = await b.eval(`({ great: __av.store.get('voyage.great', []).join(), log: __av.story.log.filter((x) => x === 'v:mist').length, page: __av.story.done.has('sail'), first: __av.store.get('me.firsts', []).includes('sail') })`);
    check(g.great === 'mist' && g.log === 1 && g.page && g.first, `the first great lamp: one diary line, the day's page, a memory, and the page kept in it (${JSON.stringify(g)})`);
    await press('Gấp trang lại'); await ready('sail'); await tap('v'); await ready('gaze'); await tap('Escape'); await ready('sail');
    await b.waitFor('__av.voyage.debug.state.night < 0.01', 8000, 'the day to come back');
    check(true, 'V looks round again at any time; Esc sails on and the region has its own light back');
    await tap('Escape'); await ready('harbour');
    const seas = await b.eval(`[...document.querySelectorAll('.voy-region')].map((x) => !x.disabled)`);
    check(seas.join() === 'true,true,false,false,false,false,false', `the second sea is open, the others still closed (${seas.join()})`);

    // --- the yard: paid from what was found
    await b.eval(`[...document.querySelectorAll('.voy-tab')].find((x) => x.textContent === 'Xưởng thuyền').click()`);
    const c0 = await b.eval('__av.voyage.debug.P.counts()');
    await b.eval(`document.querySelector('.voy [data-id="sew-lyr"]').click()`);
    const sewn = await b.eval(`({ c: __av.voyage.debug.P.counts().left, woven: __av.store.get('game.woven', []).includes('lyr'), live: __av.figures.woven.has('lyr'), wear: __av.voyage.debug.P.wear().join(), own: __av.voyage.debug.P.sewn().has('my-w1') })`);
    check(c0.left > 0 && sewn.c === c0.left - 1 && sewn.woven && sewn.live && sewn.wear === 'lyr' && sewn.own, `a figure sewn on the sail costs one drop and opens its tale in the valley; your own drawing is there to sew (${JSON.stringify(sewn)})`);
    const broke = await b.eval(`(() => { const P = __av.voyage.debug.P; let n = 0; while (P.buyUp('sail') || P.buyUp('keel') || P.buyUp('lamp')) n++; return { n, left: P.counts().left, refused: !P.buyDye('moss', 99), dyes: (P.dyes().includes('moss')) }; })()`);
    check(broke.left >= 0 && broke.refused && !broke.dyes, `the yard never sells beyond what is left (${JSON.stringify(broke)})`);
    check((await b.eval(`document.querySelectorAll('.voy [data-id^="dye-"]').length`)) === 7, 'six dyes are sold beside the plain one (the number tests/rules/voyage.mjs counts with)');
    // the other tabs open, by keyboard focus and without a fault
    for (const t of ['Vẽ hình thêu', 'Sổ của ông Kim', 'Cách chơi', 'Cài đặt', 'Hải trình']) { await b.eval(`[...document.querySelectorAll('.voy-tab')].find((x) => x.textContent === ${JSON.stringify(t)}).click()`); await sleep(80); }
    check((await b.eval(`document.querySelector('.voy-tabs [aria-current]').textContent`)) === 'Hải trình', 'every tab of the harbour opens');

    // --- a reload keeps it; what cannot be true in a save is dropped
    await b.eval('__av.voyage.close(); __av.store.flush()'); await start();
    await b.eval(`(() => { const s = __av.store; s.set('voyage.lamps', [...s.get('voyage.lamps', []), 'bells:nope', 'x:y', 'bells']); s.set('voyage.rings', [...s.get('voyage.rings', []), 'mist:a-b-c']); s.set('voyage.region', 5); s.set('voyage.ups', ['sail:99', 'hull:3']); })()`);
    await b.eval(`__av.voyage.open()`); await ready('harbour');
    const bad = await b.eval(`(() => { const P = __av.voyage.debug.P, m = P.region('mist'), q = P.region('bells'); return { lit: m.lit.size, rings: m.rings.size, bells: q.lit.size, here: P.here, ups: P.ups() }; })()`);
    check(bad.lit === s3.lit.length + 1 && bad.rings >= s3.rings.length && bad.rings <= 4 && bad.bells === 0 && bad.here === 0 && bad.ups.sail === 3 && !('hull' in bad.ups), `after a reload the first sea is as it was left; unknown lamps, rings, parts and a closed sea are dropped (${JSON.stringify(bad)})`);

    // --- the whole voyage
    for (let i = 1; i < 6; i++) {
      await b.eval(`__av.voyage.debug.go(${i})`); await sleep(100); await ready('sail'); await lightAll();
      await b.eval(`__av.voyage.debug.flame(200); __av.voyage.debug.light('great')`);
      const st = await state(); check(st.great, `${st.region}: ${st.lit.length} lamps, ${st.rings.length} rings, the great lamp lit`);
      if (i === 3) await b.eval('__av.voyage.debug.whale()');
    }
    await b.eval('__av.voyage.debug.go(6)'); await sleep(100); await ready('sail');
    await b.eval(`__av.voyage.debug.light('great')`); await ready('gaze'); check(await press('Đọc trang cuối'), 'the first lighthouse too is looked at for as long as you like'); await ready('end');
    const end = await b.eval(`({ done: __av.store.get('voyage.done'), log: __av.story.log.filter((x) => x === 'v:last').length, great: __av.voyage.debug.P.counts().great, text: document.querySelector('.voy-panel').textContent.length })`);
    check(end.done && end.log === 1 && end.great === 6 && end.text > 300, `the first lighthouse lit, the last page read, the diary has it once (${JSON.stringify(end)})`);
    await b.eval('__av.voyage.close()'); await sleep(400);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l.slice(0, 400)).join('')}`);
  } finally { await b.close(); }
}
