// The observatory, a place of its own: opening, using and closing it never changes the valley (clock,
// season, weather); its sky at polar and equatorial places, targets that never rise or never set, the
// date range; the telescope opened from it comes back to it; an enhanced view is logged apart and
// not counted as seen by eye. (Thuyền Mây, the other place, has its own suite: voyage.mjs.)
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function skyCheck() {
  const b = await launch({ size: [1280, 760] });
  const valley = `JSON.stringify({ h: +__av.clock.hour.toFixed(4), s: __av.clock.seasonIndex, wx: __av.weather.kind, cl: +__av.weather.cloud.toFixed(4), fire: +__av.fire.level.toFixed(4), obs: __av.store.get('sky.obs', []).join(), x: +__av.walker.x.toFixed(3), z: +__av.walker.z.toFixed(3) })`;
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=21&season=autumn`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(800);
    const B2 = JSON.parse(await b.eval(valley));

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
