// Walking with real keys held down: forward, strafing, running, and a boulder in the way.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function walk() {
  const b = await launch();
  try {
    const pos = () => b.eval('({ x: __av.camBase.x, z: __av.camBase.z, dist: __av.trek.dist, on: __av.walker.on })');
    // --- walking north from the camp, strafing, running
    await b.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=-40&z=60`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1200);
    const p0 = await pos();
    await b.hold('w', 2500);
    await sleep(600);
    const p1 = await pos();
    check(p1.z < p0.z - 2 && Math.abs(p1.x - p0.x) < 1, `W walks north: z ${p0.z.toFixed(1)} -> ${p1.z.toFixed(1)}`);
    check(p1.dist > p0.dist + 2, `trek distance counts up: +${(p1.dist - p0.dist).toFixed(1)} m`);
    await b.hold('d', 2000);
    await sleep(600);
    const p2 = await pos();
    check(p2.x > p1.x + 1.5, `D strafes east: x ${p1.x.toFixed(1)} -> ${p2.x.toFixed(1)}`);
    await b.hold('s', 2000);
    await sleep(600);
    const p3 = await pos();
    check(p3.z > p2.z + 1.5, `S walks back south: z ${p2.z.toFixed(1)} -> ${p3.z.toFixed(1)}`);
    const walked = Math.abs(p1.z - p0.z);
    await b.hold(['shift', 'w'], 2500);
    await sleep(600);
    const p4 = await pos();
    check(Math.abs(p4.z - p3.z) > walked * 1.4, `Shift runs faster: ${Math.abs(p4.z - p3.z).toFixed(1)} m against ${walked.toFixed(1)} m in the same time`);
    // --- a boulder in the way: you go round it, not through it
    const [rx, rz, size] = await b.eval('__av.rocks[8]');
    await b.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=${rx}&z=${rz + 9}`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1200);
    let nearest = 1e9;
    await b.key('keyDown', 'w');
    for (let i = 0; i < 40; i++) {
      await sleep(120);
      const p = await pos();
      nearest = Math.min(nearest, Math.hypot(p.x - rx, p.z - rz));
    }
    await b.key('keyUp', 'w');
    check(nearest > size * 0.8, `the boulder (size ${size}) stops you: never closer than ${nearest.toFixed(2)} m to its centre`);
    // --- inside the cabin: the four walls and the furniture hold you, the floor holds you up
    await b.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=-9.5&z=-10`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval('__av.enterRoom()');
    await sleep(500);
    const room = () => b.eval('(() => { const [x, z] = __av.room.toLocal(__av.camBase.x, __av.camBase.z); return { x, z, y: __av.camBase.y - __av.room.floorY, on: __av.indoor.on }; })()');
    let worst = { x: 0, z: 0 }, lowest = 9, highest = 0;
    for (const [keys, ms] of [['w', 4000], ['a', 3000], ['s', 6000], ['d', 5000], [['shift', 'w'], 3000], ['a', 4000], [['shift', 's'], 4000]]) {
      await b.key('keyDown', Array.isArray(keys) ? keys[0] : keys);
      if (Array.isArray(keys)) await b.key('keyDown', keys[1]);
      for (let t = 0; t < ms; t += 250) {
        await sleep(250);
        const p = await room();
        worst = { x: Math.max(worst.x, Math.abs(p.x)), z: Math.max(worst.z, Math.abs(p.z)) };
        lowest = Math.min(lowest, p.y); highest = Math.max(highest, p.y);
      }
      if (Array.isArray(keys)) await b.key('keyUp', keys[1]);
      await b.key('keyUp', Array.isArray(keys) ? keys[0] : keys);
    }
    check(worst.x < 2.18 && worst.z < 3.08, `29 s of walking and running about the room, into walls and furniture: never further than ${worst.x.toFixed(2)} m / ${worst.z.toFixed(2)} m from its middle (walls at 2.18 / 3.08)`);
    check(lowest > 1.4 && highest < 1.8, `the floor holds you: eye ${lowest.toFixed(2)}–${highest.toFixed(2)} m over it`);
    const bed = await b.eval('(() => { const r = __av.room; let inBed = 0; for (let i = 0; i < 60; i++) { const [x, z] = r.toWorld(-1.7 + (i % 6) * 0.1, -2.6 + Math.floor(i / 6) * 0.15); const [lx, lz] = r.toLocal(...r.confine(x, z, 0.32)); if (lx < -1.18 + 0.32 - 1e-3 && lz < -0.98 + 0.32 - 1e-3 && lz > -3.08) inBed++; } return inBed; })()');
    check(bed === 0, 'nobody can stand in the bed (every point in it is pushed out)');
    await b.eval('__av.leaveRoom()');
    await sleep(500);
    const outP = await pos();
    check(!(await b.eval('__av.indoor.on')) && Math.hypot(outP.x + 8.3, outP.z + 9) < 1, 'leaving puts you back on the porch');
    // --- the stream: you wade it (slowly, splashing) in summer and walk on it once it has frozen
    const wetSummer = await b.eval('__av.clock.setSeason("summer", true), __av.wetAt(__av.streamX(-70), -70)');
    await b.eval('__av.clock.setSeason("winter")');
    await b.waitFor('__av.clock.weights[3] > 0.95', 30000, 'winter to settle in');
    const wetWinter = await b.eval('__av.wetAt(__av.streamX(-70), -70)');
    check(wetSummer && !wetWinter, `the stream is water in summer (wet: ${wetSummer}) and ice you walk on in winter (wet: ${wetWinter})`);
    check(errorsOf(b).length === 0, `no console errors${errorsOf(b).length ? ': ' + errorsOf(b).join(' | ') : ''}`);
  } finally { await b.close(); }
}
