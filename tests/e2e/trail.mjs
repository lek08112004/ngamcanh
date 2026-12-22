// The short walk (trail.js): walked for real with W and Shift, steering toward each stop (the
// route must be walkable: over the footbridge, standing on its deck, no block in the way), each stop moves the compass on, the hill
// shows its card worked out from where things stand, the diary and the memory get a line once,
// Esc closes the card, and in winter the bridge says the river is ice.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function trailCheck() {
  const b = await launch({ size: [1100, 700] });
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=15.5&season=summer&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval(`(() => { const a = __av; a.walker.on = true; a.walker.x = 0; a.walker.z = 6; a.trail.start(); })()`);
    const seen = [], t0 = Date.now(), onBridge = [];
    let stuck = 0, last = null;
    await b.key('keyDown', 'shift'); await b.key('keyDown', 'w');
    while (Date.now() - t0 < 90000) {
      const s = await b.eval(`(() => { const a = __av, t = a.trail; if (!t.on) return { done: true }; const st = t.STOPS.find((x) => x.id === t.at); const yaw = Math.atan2(st.x - a.walker.x, -(st.z - a.walker.z)) * 180 / Math.PI; a.view.yaw = a.view.yawT = yaw; return { at: t.at, x: a.walker.x, z: a.walker.z, onB: a.river.onBridge(a.walker.x, a.walker.z), deck: a.groundAt(a.walker.x, a.walker.z) - a.terrainH(a.walker.x, a.walker.z) }; })()`);
      if (s.onB) onBridge.push(s.deck);
      if (s.done) break;
      if (!seen.includes(s.at)) seen.push(s.at);
      if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.3) stuck++; else stuck = 0;
      if (stuck > 6) break;
      last = s;
      await sleep(250);
    }
    await b.key('keyUp', 'w'); await b.key('keyUp', 'shift');
    const secs = (Date.now() - t0) / 1000;
    const end = await b.eval(`(() => { const a = __av; return { on: a.trail.on, x: a.walker.x, z: a.walker.z, card: !document.getElementById('trailCard').classList.contains('hidden'), lines: [...document.querySelectorAll('#trailLines li')].map((l) => l.textContent), log: a.story.log.filter((l) => l.startsWith('e:')), firsts: a.store.get('me.firsts', []) }; })()`);
    check(!end.on && seen.join(',') === 'start,bridge,across,slope,top', `the walk from the camp to the east hill, on foot with W and Shift: every stop reached in order (${seen.join(' → ')}), ${secs.toFixed(0)} s${stuck > 6 ? `, STUCK at ${last.x.toFixed(1)}, ${last.z.toFixed(1)}` : ''}`);
    check(onBridge.length >= 3 && Math.max(...onBridge) > 0.5, `over the river you walk on the footbridge's deck (${onBridge.length} samples on it, up to ${Math.max(0, ...onBridge).toFixed(2)} m above the water)`);
    check(end.card && end.lines.length >= 5 && end.lines.some((l) => /Nhà gỗ: phía tây/.test(l)) && end.lines.some((l) => /Mặt trời đang ở phía/.test(l)), `on the hill a card says what is seen and where (${end.lines.length} lines: "${end.lines[1]}", "${end.lines[end.lines.length - 1]}")`);
    check(end.log.join() === 'e:1' && end.firsts.includes('trail'), 'one diary line for the season and the first is kept');
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(200);
    check(await b.eval(`document.getElementById('trailCard').classList.contains('hidden')`), 'Esc puts the card away');
    await b.eval(`(() => { const a = __av; a.walker.x = 0; a.walker.z = 6; a.trail.start(); })()`);
    await b.eval(`(() => { const a = __av, t = a.trail.STOPS; for (const s of t) { a.walker.x = s.x; a.walker.z = s.z; a.camBase.x = s.x; a.camBase.z = s.z; a.trail.update(s.x, s.z); } })()`);
    check((await b.eval(`__av.story.log.filter((l) => l.startsWith('e:')).length`)) === 1, 'walking it again the same season writes no second line');
    // a winter ford
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=12&season=winter&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(600);
    await b.eval(`(() => { const t = __av.trail; t.start(); t.update(t.STOPS[0].x, t.STOPS[0].z); })()`);
    await sleep(100);
    const ford = await b.eval(`(() => { const a = __av, t = a.trail, s = t.STOPS[1]; t.update(s.x, s.z); return document.getElementById('toast') ? document.getElementById('toast').textContent : ''; })()`);
    check(/băng/.test(ford), `in winter the bridge says the river is ice ("${ford}")`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
