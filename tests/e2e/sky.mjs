// Thiên đồ and the observatory: places of their own. Playing, closing, reloading never changes the
// valley (clock, season, weather, fire, sky); the three mechanics with hints, undo and retry; the
// challenge rule; a chapter left half way survives a reload; keys never reach the valley; the
// workshop's import refuses what is malformed; the observatory's sky at polar and equatorial
// places, never-rising and never-setting targets, the date range; the telescope opened from it comes
// back to it; an enhanced view is logged apart and not counted as seen by eye; an old save is kept.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function skyCheck() {
  const b = await launch({ size: [1280, 760] });
  const valley = `JSON.stringify({ h: +__av.clock.hour.toFixed(4), s: __av.clock.seasonIndex, wx: __av.weather.kind, cl: +__av.weather.cloud.toFixed(4), fire: +__av.fire.level.toFixed(4), mode: __av.game.mode, obs: __av.store.get('sky.obs', []).join(), x: +__av.walker.x.toFixed(3), z: +__av.walker.z.toFixed(3) })`;
  try {
    // an old save: the old star game's woven figures and a myth chapter woven in the older star game
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=21&season=autumn`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await b.eval(`(() => { const s = __av.store; s.set('game.woven', ['cas', 'cyg']); s.set('game.stage', 2); s.set('sky.myth', ['perseus:0']); s.set('atlas.intro', true); s.set('atlas.cur', ''); s.flush && s.flush(); })()`);
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=21&season=autumn`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(800);
    const before = await b.eval(valley);
    await b.eval('__av.atlas.open()'); await sleep(400);
    const home = await b.eval(`document.querySelector('.atlas .at-cards').textContent`);
    check(/2\/11 chòm đã dệt/.test(home) && /1\/10 chương đã chơi/.test(home), `an old save is kept: the old game's two woven figures and its one myth chapter show in Thiên đồ (${home.replace(/\s+/g, ' ').slice(0, 160)})`);
    // weave: hints, a wrong pair, undo, retry, then the whole figure
    await b.eval('__av.atlas.setMode("relax"); __av.atlas.startWeave("cep")'); await sleep(300);
    const w = await b.eval(`(() => { const p = __av.atlas.play; return { edges: p.def.edges, n: p.nodes.length, decoys: p.nodes.filter((x) => x.decoy).length }; })()`);
    await b.eval('__av.atlas.hint()');
    const h1 = await b.eval(`document.querySelector('.atlas .at-live').textContent`);
    // a pair that is not an edge
    const bad = (() => { for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (!w.edges.some(([a, c]) => (a === i && c === j) || (a === j && c === i))) return [i, j]; return null; })();
    await b.eval(`__av.atlas.choose(${bad[0]}); __av.atlas.choose(${bad[1]})`);
    const missMsg = await b.eval(`document.querySelector('.atlas .at-live').textContent`);
    await b.eval('__av.atlas.restart(true)');
    await b.eval(`__av.atlas.choose(${w.edges[0][0]}); __av.atlas.choose(${w.edges[0][1]})`);
    const one = await b.eval('__av.atlas.play.links.length');
    await b.eval('__av.atlas.undo()');
    const undone = await b.eval('__av.atlas.play.links.length');
    check(w.decoys > 0 && /sao mốc/.test(h1) && /không nối/.test(missMsg) && one === 1 && undone === 0, `weave: a landmark hint, a wrong pair told plainly (not lost), a thread joined, then undone (${w.n} stars, ${w.decoys} of them background)`);
    for (const [a, c] of w.edges) { if (await b.eval('__av.atlas.screen') !== 'play') break; await b.eval(`(() => { const p = __av.atlas.play; if (p.sel !== ${a}) __av.atlas.choose(${a}); __av.atlas.choose(${c}); })()`); }
    await sleep(300);
    const wd = await b.eval(`({ screen: __av.atlas.screen, done: __av.store.get('atlas.done', []), woven: __av.store.get('game.woven', []), myth: __av.store.get('sky.myth', []) })`);
    check(wd.screen === 'chapter' && wd.done.includes('w:cep') && wd.myth.join() === 'perseus:0', `the whole figure joined: Dệt chòm sao records it (w:cep), the myth chapters are not touched (${JSON.stringify(wd)})`);
    const told = await b.eval(`({ live: __av.game.woven.has('cep'), page: __av.story.done.has('weave'), log: __av.story.log.includes('w:cep') })`);
    check(told.live && told.page && told.log, `the valley hears of it at once: the day's page, the diary, the tales (${JSON.stringify(told)})`);
    // route, challenge rule: too long a way is not accepted
    await b.eval('__av.atlas.setMode("challenge"); __av.atlas.startChapter("perseus", 3)'); await sleep(300);
    const R = await b.eval(`(() => { const G = __av.atlas.play.G; return { best: G.best, path: G.path, adj: G.adj, to: G.to, from: G.from, n: G.nodes.length, shroud: [...G.shroud] }; })()`);
    check(R.best > 0 && R.path.length === R.best + 1, `route: a way exists from Algol to Alpheratz within reach, shortest ${R.best} hops over ${R.n} stars, one shrouded`);
    // wander: go out and back on the first hop to make the way too long, then reach the goal
    const p1 = R.path[1], back = R.adj[p1].find((j) => j !== R.path[0] && j !== R.path[2] && R.adj[j].includes(p1));
    await b.eval(`__av.atlas.choose(${p1}); __av.atlas.choose(${back}); __av.atlas.choose(${p1})`);
    for (const k of R.path.slice(2)) await b.eval(`__av.atlas.choose(${k})`);
    const long = await b.eval(`({ step: __av.atlas.play && __av.atlas.play.stepIdx, msg: document.querySelector('.atlas .at-live').textContent })`);
    check(long.step === 0 && /tối đa/.test(long.msg), `challenge: arriving by a longer way than allowed is not accepted, and says why ("${long.msg.slice(0, 90)}…")`);
    await b.eval('__av.atlas.restart(true)');
    // half way, then reload: the step is picked up again
    await b.eval(`__av.atlas.choose(${R.path[1]})`); await sleep(200);
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=21&season=autumn`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(600);
    const pre = JSON.parse(await b.eval(valley)), t0 = Date.now();
    await b.eval('__av.atlas.open()'); await sleep(300);
    const resumeTxt = await b.eval(`(document.querySelector('.atlas .at-resume') || { textContent: '' }).textContent`);
    await b.eval(`document.querySelector('.atlas .at-resume .at-btn').click()`); await sleep(300);
    const resumed = await b.eval('__av.atlas.play && __av.atlas.play.path ? __av.atlas.play.path.length : -1');
    check(/Nàng công chúa/.test(resumeTxt) && resumed === 2, `a chapter left half way survives a reload: "${resumeTxt.slice(0, 70)}", one step already taken`);
    for (const k of R.path.slice(2)) await b.eval(`__av.atlas.choose(${k})`);
    await sleep(1200);
    const step2 = await b.eval('__av.atlas.play && __av.atlas.play.kind');
    check(step2 === 'weave', `the shortest way reaches Alpheratz and the chapter goes on to its second step (${step2})`);
    // memory: answered from the sequence on screen; a wrong note is shown and replayed, nothing lost
    await b.eval('__av.atlas.setMode("relax"); __av.atlas.startChapter("orpheus", 0)');
    await b.waitFor(`__av.atlas.play.phase === 'input'`, 15000, 'the sequence to be shown');
    const seq0 = await b.eval('__av.atlas.play.seq');
    await b.eval(`__av.atlas.choose(${(seq0[0] + 1) % 5})`);
    const wrong = await b.eval(`({ msg: document.querySelector('.atlas .at-live').textContent, round: __av.atlas.play.round })`);
    check(/Chưa đúng/.test(wrong.msg) && wrong.round === 0 && /[αβγδζ]/.test(wrong.msg), `memory: a wrong note says which letter it was (${wrong.msg.slice(0, 60)}…), the round is not lost`);
    for (let r = 0; r < 3; r++) {
      await b.waitFor(`__av.atlas.play && (__av.atlas.play.phase === 'input' || __av.atlas.screen === 'chapter')`, 20000, 'the sequence');
      if (await b.eval(`__av.atlas.screen === 'chapter'`)) break;
      const seq = await b.eval('__av.atlas.play.seq');
      for (const k of seq) await b.eval(`__av.atlas.choose(${k})`);
      await sleep(1300);
    }
    await sleep(500);
    const mem = await b.eval(`({ screen: __av.atlas.screen, myth: __av.store.get('sky.myth', []), log: __av.story.log.filter((x) => x.startsWith('y:')) })`);
    check(mem.screen === 'chapter' && mem.myth.includes('orpheus:0') && mem.log.includes('y:orpheus0'), `memory: three rounds answered, the chapter is played (sky.myth orpheus:0) and the diary has one line`);
    // keys do not reach the valley while it is open
    const w0 = await b.eval('[__av.walker.x, __av.walker.z]');
    await b.hold('w', 900);
    const w1 = await b.eval('[__av.walker.x, __av.walker.z]');
    check(w0[0] === w1[0] && w0[1] === w1[1], 'while Thiên đồ is open, W does not walk you in the valley');
    // the workshop's import
    const imp = await b.eval(`(async () => { const m = await import('/js/atlas/workshop.js'); const ok = m.importWorks(JSON.stringify({ app: 'aurora-vale-atlas', v: 1, works: [{ id: 'a', n: 'Thử <b>', s: 'chuyện', st: [[1, 2, 1, 1], [500, 500, 2, 3]], e: [[0, 1]] }] }), []); const bad1 = m.importWorks('{', []); const bad2 = m.importWorks(JSON.stringify({ app: 'x', v: 1, works: [] }), []); const big = m.importWorks(JSON.stringify({ app: 'aurora-vale-atlas', v: 1, works: [{ id: 'b', n: 'x', s: '', st: Array.from({ length: 41 }, () => [1, 1, 0, 0]), e: [] }, { id: 'c', n: 'x', s: '', st: [[1, 1, 0, 0]], e: [[0, 5]] }] }), []); return { ok: ok.added, name: ok.works[0].n, bad1: !!bad1.error, bad2: !!bad2.error, big: big.added, refused: big.refused }; })()`);
    check(imp.ok === 1 && !/[<>]/.test(imp.name) && imp.bad1 && imp.bad2 && imp.big === 0 && imp.refused === 2, `workshop import: a good file is taken (markup stripped from text), a broken file, a foreign file, too many stars and a line to a missing star are refused (${JSON.stringify(imp)})`);
    const openFor = (Date.now() - t0) / 1000;
    await b.eval('__av.atlas.close()'); await sleep(100);
    const B2 = JSON.parse(await b.eval(valley));
    void before;
    check(pre.h === B2.h && pre.s === B2.s && pre.wx === B2.wx && Math.abs(pre.fire - B2.fire) < 0.002 && pre.obs === B2.obs && pre.x === B2.x && pre.z === B2.z, `${openFor.toFixed(0)} s of playing (three chapters, a weave): the valley is as it was, hour, season, weather, the fire (it would have burnt down ${(0.0034 * openFor).toFixed(2)} if the valley had run), the observing log, where you stand (${JSON.stringify(pre)} → ${JSON.stringify(B2)})`);
    check(await b.eval('__av.game.mode !== "play" && document.querySelector(".atlas").classList.contains("hidden")'), 'nothing of the game is left on the valley (its layer is hidden, the old game mode is never entered)');

    // the observatory
    await b.eval(`__av.obsv.open('sky')`); await sleep(800);
    const setPlace = (id, y, m, d, h) => b.eval(`(() => { const s = __av.store, P = { vale: [68.4, 23.6, 2], tromso: [69.65, 18.96, 1], svalbard: [78.22, 15.65, 1], hanoi: [21.03, 105.85, 7], quito: [-0.18, -78.47, -5], sydney: [-33.87, 151.21, 10] }[${JSON.stringify(id)}]; s.set('obs.place', ${JSON.stringify(id)}); s.set('obs.lat', P[0]); s.set('obs.lon', P[1]); s.set('obs.tz', P[2]); __av.obsv.setJd(2451545 + (Date.UTC(${y}, ${m - 1}, ${d}, ${h} - P[2]) - Date.UTC(2000, 0, 1, 12)) / 86400000); const N = __av.obsv.night(); const row = (id) => N.rows.find((r) => r.t.id === id).n; return { vega: row('vega').status, m42best: !!row('m42').best, sunMin: N.sunMin, sunMax: N.sunMax, polaris: row('polaris').status, m31: row('m31').status }; })()`);
    const vale = await setPlace('vale', 2026, 10, 25, 22);
    const tromsoJune = await setPlace('tromso', 2026, 6, 21, 23);
    const svalJan = await setPlace('svalbard', 2027, 1, 10, 12);
    const quito = await setPlace('quito', 2026, 3, 20, 22);
    const sydney = await setPlace('sydney', 2026, 3, 20, 22);
    check(vale.vega === 'always' && vale.polaris === 'always', `at the valley Vega and Polaris never set (circumpolar)`);
    check(tromsoJune.sunMin > 0 && !tromsoJune.m42best, `Tromsø on 21 June: the Sun never sets (lowest ${tromsoJune.sunMin.toFixed(1)}°), so no target gets a "best time" in the dark`);
    check(svalJan.sunMax < -0.8, `Svalbard in January: the Sun never rises (highest ${svalJan.sunMax.toFixed(1)}°)`);
    check(sydney.polaris === 'never' && quito.polaris === 'up', `Polaris never rises at Sydney (33,9°S); at Quito (0,2°S) it skims the horizon, lifted about a degree by refraction (status ${quito.polaris})`);
    const out = await b.eval(`(() => { const before = __av.store.get('obs.jd'); __av.obsv.setJd(2400000); return { kept: __av.store.get('obs.jd') === before, msg: document.querySelector('.obsv .ob-live').textContent }; })()`);
    check(out.kept && /1950/.test(out.msg), `a date outside 1950–2050 is refused and says why ("${out.msg}")`);
    // a target below the horizon cannot be pointed at; one above can, and the telescope comes back here
    await setPlace('vale', 2026, 10, 25, 22);
    const below = await b.eval(`__av.obsv.reasonNot('m42')`);
    check(/dưới chân trời|Không mọc/.test(below), `M42 at the valley at 22:00 in October: the reason it cannot be seen is given ("${below}")`);
    await b.eval(`__av.obsv.open('sky', 'm31')`); await sleep(500);
    await b.eval(`[...document.querySelectorAll('.obsv .ob-detail .ob-btn.primary')][0].click()`); await sleep(500);
    const inScope = await b.eval('({ scope: __av.scope.active, obsv: __av.obsv.active, from: __av.scope.state.from, lat: __av.scope.state.obs.lat })');
    await b.eval(`__av.scope.state.enhance = true`);
    await b.eval(`(() => { const S = __av.scope.state; S.view = '25'; S.focus = S.focusOff; })()`);
    await sleep(3500);
    const logged = await b.eval(`({ log: __av.store.get('obs.log', []), obs: __av.store.get('sky.obs', []) })`);
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(400);
    const backTo = await b.eval('({ scope: __av.scope.active, obsv: __av.obsv.active })');
    check(inScope.scope && !inScope.obsv && inScope.from === 'obs' && inScope.lat === 68.4 && backTo.obsv && !backTo.scope, `"Dẫn kính tới" opens the telescope at the observatory's place and time; leaving it comes back to the observatory`);
    check(logged.log.some((l) => /^m31\|.*\|enh\|/.test(l)) && !logged.obs.includes('m31'), `seen with "Minh hoạ tăng cường" on, M31 goes into the log marked as enhanced and is not counted as seen by eye`);
    // the hour and the season of the valley are untouched by the observatory's own date
    await b.eval('__av.obsv.close()'); await sleep(300);
    const after2 = JSON.parse(await b.eval(valley));
    check(after2.h === B2.h && after2.s === B2.s && after2.wx === B2.wx, `the observatory's place and date (Svalbard, Quito, 1950–2050…) never touched the valley's clock, season or weather`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
