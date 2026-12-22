// The activities: fishing and the fish book, the myth chapters, the telescope and
// the solar-system model. Data checks run here in Node (the data modules import no three.js);
// the rest drives the page.
import { BASE, check, launch, sleep } from '../lib/harness.mjs';

export default async function actsCheck() {
  const fd = await import('../../js/fishing/fishdata.js');
  const astro = await import('../../js/sky/astro.js');
  const myths = await import('../../js/sky/myths.js');
  const FAMS = ['salmonid', 'coregonid', 'pike', 'perch', 'cyprinid', 'burbot', 'stickle', 'cottid', 'eel', 'smelt'];
  // --- the fish data
  const ids = fd.ALL_FISH.map((f) => f.id);
  check(new Set(ids).size === ids.length, `every species has its own id (${ids.length})`);
  check(fd.ALL_FISH.length >= 24 && fd.FISH.length >= 16, `at least 24 real species in the book, at least 16 that can be caught (${fd.ALL_FISH.length} / ${fd.FISH.length})`);
  const spotIds = fd.SPOTS.map((s) => s.id);
  const missing = fd.ALL_FISH.filter((f) => !(f.vi && f.sci && f.url && f.max && f.id_ && f.id_.length >= 2 && f.range && f.about && f.iucn && FAMS.includes(f.shape.fam) && f.look && f.look.pat));
  check(!missing.length, `no species is missing names, sizes, identification, range, text, source or a body family (${missing.map((f) => f.id)})`);
  const badSpots = fd.FISH.filter((f) => !f.habitat.every((h) => spotIds.includes(h)) || !Object.keys(f.bite.spots).every((k) => f.habitat.includes(k)) || f.sizeRange[0] <= 0 || f.sizeRange[1] <= f.sizeRange[0]);
  check(!badSpots.length, `each valley fish bites only where it lives, with a sane size range (${badSpots.map((f) => f.id)})`);
  check(fd.EXTRA.every((f) => f.why && !f.bite), 'the reference pages say why they are not in the valley, and none can be caught');
  const looks = new Set(fd.ALL_FISH.map((f) => `${f.shape.fam}|${f.shape.depth}|${f.shape.width}|${f.look.pat}`));
  check(looks.size === fd.ALL_FISH.length, 'no two species share the same body family, proportions and pattern');
  // the draw: thousands of bites at every spot, season and hour
  let wrong = 0, outside = 0, n = 0;
  const per = {};
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const sp of fd.SPOTS) for (let season = 0; season < 3; season++) for (const hour of [5, 12, 19, 23]) for (let i = 0; i < 300; i++) {
    const r = fd.drawFish(sp.id, season, hour, rnd, [], new Set());
    n++;
    if (!r) { wrong++; continue; }
    if (!r.fish.habitat.includes(sp.id)) wrong++;
    if (r.cm < r.fish.sizeRange[0] || r.cm > r.fish.sizeRange[1]) outside++;
    (per[sp.id] = per[sp.id] || new Set()).add(r.fish.id);
  }
  check(!wrong && !outside, `${n} bites: every fish from a species that lives at that spot, every size inside its range (${wrong} wrong place, ${outside} outside)`);
  check(Object.values(per).every((s) => s.size >= 5), `each spot has several possible species (${Object.entries(per).map(([k, s]) => `${k} ${s.size}`).join(', ')})`);
  const caught = new Set(Object.values(per).flatMap((s) => [...s]));
  check(caught.size === fd.FISH.length, `all ${fd.FISH.length} valley species can actually be caught somewhere (${caught.size})`);
  // --- the sky's arithmetic against known events
  const jd = (y, m, d, h) => astro.julian(y, m, d, h);
  check(astro.moonPos(jd(2026, 1, 3, 12)).illum > 0.97 && astro.moonPos(jd(2026, 1, 18, 12)).illum < 0.03, 'the Moon: full on 3 Jan 2026, new on 18 Jan 2026');
  check(astro.planetGeo('jupiter', jd(2026, 1, 10, 0)).elong > 175, 'Jupiter is at opposition around 10 Jan 2026');
  check(Math.abs(astro.saturnRingTilt(jd(2025, 3, 23, 12))) < 1, "Saturn's rings are edge-on on 23 Mar 2025");
  let antares = -90; for (let h = 0; h < 24; h += 0.5) antares = Math.max(antares, astro.toHorizon(16.49, -26.43, jd(2027, 1, 16, h)).alt);
  const pol = astro.toHorizon(2.53, 89.26, jd(2027, 1, 16, 20)).alt;
  check(antares < 0 && Math.abs(pol - astro.OBSERVER.lat) < 1.2, `from 68.4°N Antares never rises (highest ${antares.toFixed(1)}°) and Polaris stands at about the latitude (${pol.toFixed(1)}°)`);
  check(myths.MYTH_LINES.length >= 2 && myths.MYTH_LINES.every((l) => l.chapters.every((c) => c.tale.length && c.sky.length && c.skysrc.length) && l.src.length), 'two myth lines, every chapter with a tale, a sky page and sources');

  // --- in the page
  const b = await launch({ size: [1280, 800] });
  try {
    // an old save, from before fishing and the computed sky: its progress and Choco's bond stay, the new tables start empty
    await b.goto(`${BASE}/package.json`);
    await b.eval(`localStorage.setItem('aurora-vale-db', JSON.stringify({ v: 1, t: 1700000000000, settings: { quality: 'low' }, game: { woven: ['cas', 'lyr'], stage: 2, best: 900 }, cat: { bond: 33, marks: ['hello'] }, story: { log: ['r:1'] } }))`);
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&hour=7&season=summer&seed=4`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    const old = await b.eval(`({ bond: __av.store.get('cat.bond'), marks: __av.store.get('cat.marks', []).join(), woven: __av.store.get('game.woven', []).join(), stage: __av.store.get('game.stage'), seen: __av.store.get('fish.seen', []).length, obs: __av.store.get('sky.obs', []).length, myth: __av.store.get('sky.myth', []).length, mode: __av.store.get('fish.mode') })`);
    check(old.bond === 33 && old.marks === 'hello' && old.woven === 'cas,lyr' && old.stage === 2 && old.seen === 0 && old.obs === 0 && old.myth === 0 && old.mode === 'relaxed', `an old save keeps Choco and the star game, the new tables start empty (${JSON.stringify(old)})`);

    // --- fishing: the states, cancelling, the record written once
    const S = (k) => b.eval(`__av.fishing.state.${k}`);
    await b.eval(`(() => { const s = __av.fishing.spots[0]; __av.walker.on = true; __av.walker.x = s.x; __av.walker.z = s.z + 0.4; })()`);
    await sleep(900);
    check(await b.eval('__av.actKind()') === 'fish', 'on the bank the button offers fishing');
    await b.eval('__av.startFishing()'); await sleep(1200);
    await b.eval('__av.view.pitch = __av.view.pitchT = 30'); await sleep(400);
    const why = await b.eval('__av.fishing.cast()');
    check(await S('state') === 'aim' && why !== '', `looking at the sky, the cast is refused with a reason ("${why}")`);
    await b.eval('__av.view.pitch = __av.view.pitchT = -24'); await sleep(500);
    check(await b.eval('__av.fishing.cast()') === '' && await S('state') === 'cast', 'looking at the water, the float flies');
    await sleep(1300);
    check(await S('state') === 'wait', 'the float lands and you wait');
    const early = await b.eval('__av.fishing.strike()');
    check(await S('state') === 'wait' && /sớm/.test(early), 'striking before the float goes under only says so; nothing is lost');
    // walking off mid-fight puts everything away and records nothing
    await b.eval('__av.fishing.state.biteAt = __av.fishing.state.t'); await sleep(200);
    await b.eval('__av.fishing.strike()'); await sleep(200);
    check(await S('state') === 'hooked', 'a strike in time hooks the fish');
    await b.eval('__av.stopFishing()'); await sleep(900);
    check(await S('state') === 'off' && await b.eval('__av.walker.on') && (await b.eval(`__av.store.get('fish.count', 0)`)) === 0, 'leaving with a fish on: the rod is put away, you can walk, nothing is recorded');
    // a fish that gets away (manual play, too much tension) is not recorded either
    await b.eval('__av.startFishing()'); await sleep(700);
    await b.eval('__av.fishUI && __av.fishing.setMode("manual"); __av.view.pitch = __av.view.pitchT = -24'); await sleep(400);
    await b.eval('__av.fishing.cast()'); await sleep(1300);
    await b.eval('__av.fishing.state.biteAt = __av.fishing.state.t'); await sleep(200);
    await b.eval('__av.fishing.strike()'); await sleep(100);
    await b.eval('__av.fishing.state.over = 5; __av.fishing.state.tension = 1.4'); await sleep(400);
    check(['retrieve', 'aim'].includes(await S('state')) && (await b.eval(`__av.store.get('fish.count', 0)`)) === 0, 'in manual play a fish can slip the hook: it swims off, nothing is recorded, nothing is lost');
    await sleep(800);
    // a landed fish: recorded once, however often the buttons are pressed
    await b.eval('__av.fishing.setMode("relaxed"); __av.view.pitch = __av.view.pitchT = -24'); await sleep(300);
    await b.eval('__av.fishing.cast()'); await sleep(1300);
    await b.eval('__av.fishing.state.biteAt = __av.fishing.state.t'); await sleep(200);
    await b.eval('__av.fishing.strike(); __av.fishing.reel(true)');
    await b.waitFor('__av.fishing.state.state === "landed"', 60000, 'the fish to be landed');
    await b.eval('__av.fishing.reel(false)');
    const fid = await b.eval('__av.fishing.state.catch.fish.id');
    for (let i = 0; i < 5; i++) { await b.eval('__av.fishing.release(); document.getElementById("actBtn").click()'); }
    await sleep(3500);
    const rec = await b.eval(`({ count: __av.store.get('fish.count'), seen: __av.store.get('fish.seen', []), first: __av.store.get('fish.first', []), best: __av.store.get('fish.best', []), log: __av.store.get('story.log', []).filter((x) => x.startsWith('a:')) })`);
    check(rec.count === 1 && rec.seen.length === 1 && rec.seen[0] === fid && rec.first.length === 1 && rec.first[0].startsWith(fid + '|') && rec.best.length === 1 && rec.log.length === 1, `a landed ${fid} is written once: seen, first catch, best size, one diary line (${JSON.stringify(rec)})`);
    check(await S('state') === 'aim' && !(await b.eval('!!__av.fishing.group.children.find((c) => c.userData && c.userData.fish)')), 'released: the fish swims off and is removed; you are ready to cast again');
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(700);
    check(await S('state') === 'off' && await b.eval('__av.walker.on'), 'Esc puts the rod away');

    // --- the fish book
    await b.eval(`document.getElementById('qJournal').click()`); await sleep(300);
    await b.eval(`document.getElementById('tab-fish').click()`); await sleep(1500);
    const book = await b.eval(`({ tiles: document.querySelectorAll('#fishBook .fb-tile').length, caught: document.querySelectorAll('#fishBook .fb-tile.caught').length, extra: document.querySelectorAll('#fishBook .fb-tile.extra').length })`);
    check(book.tiles === 26 && book.caught === 1 && book.extra === 8, `the book lists 26 species, the one you caught in colour, 8 reference pages (${JSON.stringify(book)})`);
    await b.eval(`(() => { const i = document.querySelector('.fb-search'); i.value = 'zzzz'; i.dispatchEvent(new Event('input')); })()`); await sleep(200);
    check(await b.eval(`!document.querySelector('.fb-empty').classList.contains('hidden') && document.querySelectorAll('#fishBook .fb-tile').length === 0`), 'a search with no match says so');
    const walkBefore = await b.eval('__av.walker.x');
    await b.eval(`(() => { const i = document.querySelector('.fb-search'); i.focus(); })()`);
    await b.hold('w', 300);
    check(Math.abs((await b.eval('__av.walker.x')) - walkBefore) < 1e-6 && await b.eval('document.querySelector(".fb-search") === document.activeElement'), 'typing in the search does not walk');
    await b.eval(`(() => { const i = document.querySelector('.fb-search'); i.value = 'hồi'; i.dispatchEvent(new Event('input')); document.querySelector('#fishBook .fb-tile').click(); })()`); await sleep(1200);
    check(await b.eval(`!!document.querySelector('#fishBook .fb-stage canvas') && /FishBase/.test(document.getElementById('fishBook').textContent)`), 'a species page has its turning model and its sources');
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(300);
    check(await b.eval(`document.getElementById('journal').classList.contains('hidden')`), 'Esc closes the journal');

    // --- the telescope (the clock is held while you look, the Moon is recorded once)
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&season=winter&time=night`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1200);
    await b.eval(`__av.store.set('settings.flow', true)`);
    await b.eval(`(() => { __av.walker.on = true; __av.walker.x = -2; __av.walker.z = 105.6; })()`); await sleep(900);
    check(await b.eval('__av.actKind()') === 'scope', 'beside the telescope the button offers a look through it');
    await b.click('#actBtn'); await sleep(500);
    const h0 = await b.eval('__av.clock.hour');
    await b.eval(`(() => { const s = __av.scope.state; s.target = 'moon'; document.querySelector('.scope-select').value = 'moon'; document.querySelectorAll('.scope-row')[1].children[1].click(); document.querySelector('.scope-side > button.chip').click(); })()`);
    await sleep(4500);
    check(Math.abs((await b.eval('__av.clock.hour')) - h0) < 1e-6, 'the valley clock does not move while you look through the telescope');
    const obs = await b.eval(`__av.store.get('sky.obs', [])`);
    await sleep(2500);
    check(obs.join() === 'moon' && (await b.eval(`__av.store.get('sky.obs', []).length`)) === 1 && (await b.eval(`__av.store.get('story.log', []).filter((x) => x === 'o:moon').length`)) === 1, `the Moon, centred and sharp, is recorded once (${obs})`);
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(100);
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(400);
    check(!(await b.eval('__av.scope.active')) && !(await b.eval(`document.body.classList.contains('scoping')`)), 'Esc leaves the telescope (the card first)');

    // --- the solar-system model: opened and closed many times, the page does not grow
    await b.eval('__av.openOrrery()'); await sleep(250); await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(150);   // its info panel is filled once
    const yaw0 = await b.eval('__av.view.yawT'), nodes0 = await b.eval('document.getElementsByTagName("*").length'), hour0 = await b.eval('__av.clock.hour');
    for (let i = 0; i < 12; i++) { await b.eval('__av.openOrrery()'); await sleep(250); await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(150); }
    const nodes1 = await b.eval('document.getElementsByTagName("*").length');
    check(nodes1 === nodes0 && Math.abs((await b.eval('__av.view.yawT')) - yaw0) < 1e-6 && Math.abs((await b.eval('__av.clock.hour')) - hour0) < 1e-6, `the model opened and closed 12 times: the page does not grow (${nodes0} → ${nodes1} elements), your view and the clock are as they were`);

    // --- a myth chapter: recorded once, the classic stage untouched, back to the valley after
    const stage0 = await b.eval('__av.game.stage');
    const weave = `(() => { const g = __av.game, c = g.current; const order = [0], seen = new Set([0]); while (order.length < c.lit.length) for (const k of [...order]) for (const j of c.def.adj[k]) if (!seen.has(j)) { seen.add(j); order.push(j); } for (const k of order) { g.charge = 9; g._lightNode(c, k); } })()`;
    void weave;
    // (the myth chapters are played in Thiên đồ now, a place of its own: see the "sky" suite)
    for (let i = 0; i < 2; i++) {
      await b.eval(`__av.startMythChapter('orion', 0)`); await sleep(400);
      await b.eval(`(() => { const a = __av.atlas; a.store; document.querySelector('.atlas .at-btn.primary') && 0; a.startChapter('orion', 0); })()`); await sleep(300);
      await b.eval(`(() => { const a = __av.atlas, p = a.play; for (const [x, y] of p.def.edges) { if (a.play !== p) break; if (p.sel !== x) a.choose(x); a.choose(y); } })()`); await sleep(400);
      await b.eval('__av.atlas.close()'); await sleep(300);
    }
    const my = await b.eval(`({ myth: __av.store.get('sky.myth', []), log: __av.store.get('story.log', []).filter((x) => x === 'y:orion0').length, stage: __av.game.stage, mode: document.body.classList.contains('view'), open: __av.atlas.active })`);
    check(my.myth.join() === 'orion:0' && my.log === 1 && my.stage === stage0 && my.mode && !my.open, `a myth chapter played twice in Thiên đồ is recorded once; the old game's own progress is untouched; closing returns to the valley (${JSON.stringify(my)})`);

    // --- export and import carry the new tables
    const exported = await b.eval('__av.store.export()');
    const back = JSON.parse(exported);
    check(back.fish && back.sky && back.sky.obs.includes('moon') && back.sky.myth.includes('orion:0') && back.cat.bond === 33, 'the backup file carries the fish, the sky and Choco');
    check(!(await b.eval(`__av.store.import('{"v":1,"fish":{"seen":"oops"}}') && __av.store.get('fish.seen', []).length > 0`)), 'a malformed fish table in an imported file is cleaned, not trusted');
    check(!b.logs.some((l) => /error|exception/i.test(l)), `no console errors${b.logs.filter((l) => /error|exception/i.test(l)).slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
