// Fishing in full: what each species takes, the spinner and the dry fly, the ice hole, what may be
// kept, and the fish on a stick over the camp fire. (The basic states and the record: acts.)
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

async function rules() {
  const fd = await import('../../js/fishing/fishdata.js');
  check(fd.FISH.every((f) => fd.TAKES[f.id] && fd.TAKES[f.id].length === 4), 'every species of the valley says what it takes');
  check(fd.EXTRA.every((f) => !fd.TAKES[f.id]) && Object.keys(fd.KEEP_MIN).every((id) => { const f = fd.FISH.find((x) => x.id === id); return f && fd.KEEP_MIN[id] <= f.sizeRange[1]; }), 'the lengths for keeping are within reach of what is caught');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const share = (spot, season, hour, tech, id) => { let n = 0; for (let i = 0; i < 1500; i++) if (fd.drawFish(spot, season, hour, rnd, [], new Set(), tech).fish.id === id) n++; return n / 1500; };
  const pike = [share('pond', 0, 6, 'worm', 'pike'), share('pond', 0, 6, 'spin', 'pike')];
  const grayl = [share('riffle', 1, 6, 'worm', 'grayl'), share('riffle', 1, 6, 'fly', 'grayl')];
  const burbot = [share('pond', 3, 23, 'ice', 'burbot'), share('pond', 3, 12, 'ice', 'burbot')];
  check(pike[1] > pike[0] * 1.5 && grayl[1] > grayl[0] * 1.4, `the bait matters: pike on a spinner ${pike.map((v) => v.toFixed(2)).join(' -> ')}, grayling on a fly ${grayl.map((v) => v.toFixed(2)).join(' -> ')}`);
  check(burbot[0] > 0.3 && burbot[0] > burbot[1] * 3, `under the ice the burbot comes at night (${burbot[0].toFixed(2)} against ${burbot[1].toFixed(2)} at noon)`);
  let bull = 0; for (let i = 0; i < 1500; i++) if (/bull/.test(fd.drawFish('riffle', 1, 23, rnd, [], new Set(), 'spin').fish.id)) bull++;
  check(bull === 0, 'a bullhead never takes a spinner');
  check(fd.keepWhy('perch', 20) === '' && /cỡ/.test(fd.keepWhy('perch', 12)) && fd.keepWhy('salmon', 18) !== '' && fd.keepWhy('char', 48) !== '' && fd.keepWhy('minnow', 9) !== '', 'small fish, parr and char go back, each with its reason');
}

async function open(query) {
  const b = await launch({ size: [1280, 800], gpu: true });
  await b.goto(`${BASE}/package.json`);
  await b.eval('localStorage.clear()');
  await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&seed=4&q=low&weather=clear&${query}`);
  try { await b.waitFor('window.__av && __av.started()', 40000, 'the scene to start'); } catch (e) {
    const at = await b.eval(`location.href + ' | ' + ((document.getElementById('loaderStep') || {}).textContent || 'no loader') + ' | ' + performance.getEntriesByType('resource').length + ' files'`);
    await b.close();
    throw new Error(`${e.message} (${at}) ${b.logs.slice(0, 4).join(' | ')}`);
  }
  await sleep(1200);
  return b;
}
const goTo = (b, i) => b.eval(`(() => { const s = __av.fishing.spots[${i}]; __av.walker.on = true; __av.walker.x = s.x; __av.walker.z = s.z + 0.3; })()`);
const St = (b, k = 'state') => b.eval(`__av.fishing.state.${k}`);
const until = (b, s, ms = 20000) => b.waitFor(`__av.fishing.state.state === '${s}'`, ms, `the state ${s}`);
/** put a chosen fish on the line, now */
const force = (b, id, cm) => b.eval(`(() => { const S = __av.fishing.state; S.catch = { fish: __av.fishById('${id}'), cm: ${cm} }; S.bit = true; S.biteWindow = S.t + 5; __av.fishing.strike(); })()`);

async function openWater(b) {
  try {
    await goTo(b, 0); await sleep(900);
    await b.eval('__av.startFishing()'); await sleep(1300);
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: '2' }))`); await sleep(200);
    check(await St(b, 'bait') === 'spin' && await b.eval(`__av.store.get('fish.bait')`) === 'spin' && await b.eval(`document.querySelector('.fish-baits [data-bait=spin]').getAttribute('aria-pressed')`) === 'true', 'key 2 puts the spinner on, and it is remembered');
    // the spinner: nothing while it lies still; it comes in while E is held
    await b.eval('__av.fishing.cast()'); await until(b, 'wait');
    check(await b.eval('__av.fishing.setBait("worm")') === false, 'the bait cannot be changed while the line is out');
    await b.eval('__av.fishing.state.windAt = 99');
    const d = () => b.eval('(() => { const S = __av.fishing.state; return Math.hypot(S.bobber.x - S.spot.x, S.bobber.z - S.spot.z); })()');
    const d0 = await d(); await sleep(900); const d1 = await d();
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))`); await sleep(900); const d2 = await d();
    check(Math.abs(d1 - d0) < 0.01 && d2 < d1 - 0.3, `the spinner lies still until E is held, then runs in (${d0.toFixed(1)}, ${d1.toFixed(1)}, ${d2.toFixed(1)} m)`);
    await until(b, 'aim');
    check(await b.eval(`__av.store.get('fish.count', 0)`) === 0, 'wound in without a fish: ready to cast again, nothing recorded');
    // manual play: slack in the moment of the take and it is off; a tight line hooks it
    await b.eval(`dispatchEvent(new KeyboardEvent('keyup', { key: 'e' })); __av.fishing.setMode('manual'); __av.fishing.cast()`); await until(b, 'wait');
    await b.eval('__av.fishing.state.windAt = 0; __av.fishing.reel(true)');
    await b.waitFor('__av.fishing.state.bit', 5000, 'the take');
    await b.eval('__av.fishing.reel(false)'); await sleep(300);
    const off = !(await St(b, 'bit')) && await St(b) === 'wait';
    await b.eval('__av.fishing.state.windAt = 0; __av.fishing.reel(true)');
    await until(b, 'hooked', 5000);
    check(off, 'by hand: let go as it strikes and it is off; keep winding and it is on');
    await b.eval(`__av.fishing.reel(false); __av.fishing.setMode('relaxed'); __av.stopFishing()`); await until(b, 'off', 5000);
    // the dry fly rides the current down, and is taken at the top
    await b.eval('__av.startFishing()'); await sleep(900);
    await b.eval('__av.fishUI.setBait("fly"); __av.fishing.cast()'); await until(b, 'wait');
    await b.eval('__av.fishing.state.biteAt = 1e9');
    const z0 = await St(b, 'bobber.z'); await sleep(1500); const z1 = await St(b, 'bobber.z');
    check(z1 < z0 - 0.3, `the fly drifts down with the current (${(z0 - z1).toFixed(2)} m in 1.5 s)`);
    await b.eval('__av.fishing.state.drift = 5'); await until(b, 'aim', 5000);
    check(true, 'at the end of its drift it comes back in');
    // a fish of a good size is kept once; a small one is refused
    await b.eval('__av.fishUI.setBait("worm"); __av.fishing.cast()'); await until(b, 'wait');
    await force(b, 'trout', 20); await b.eval('__av.fishing.state.dist = 0.9'); await until(b, 'landed', 5000);
    const small = await b.eval(`({ hidden: [...document.querySelectorAll('.catch-row .chip')].at(-1).classList.contains('hidden'), why: document.querySelector('.catch-keep').textContent })`);
    await b.eval('__av.fishUI.keep()');
    check(small.hidden && /35/.test(small.why) && await St(b) === 'landed', `a small trout cannot be kept ("${small.why}")`);
    await b.eval('__av.fishing.release()'); await until(b, 'aim', 8000);
    for (const [id, cm] of [['trout', 41], ['perch', 22], ['perch', 24]]) {
      await b.eval('__av.fishing.cast()'); await until(b, 'wait');
      await force(b, id, cm); await b.eval('__av.fishing.state.dist = 0.9'); await until(b, 'landed', 5000);
      await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: '2' })); __av.fishUI.keep()`); await sleep(1100);
    }
    const creel = await b.eval(`__av.store.get('fish.creel').join()`);
    check(creel === 'trout:41,perch:22' && await St(b) === 'landed', `the creel holds two, each once; the third has to go back (${creel})`);
    await b.eval('__av.stopFishing()'); await until(b, 'off', 8000);
    check(!(await b.eval('!!__av.fishing.group.children.find((c) => c.userData.fish)')), 'no fish is left behind in the scene');

    // over the fire
    await b.eval('__av.walker.x = 6.9; __av.walker.z = -4.3; __av.fire.level = 0.9; __av.view.yaw = __av.view.yawT = -75'); await sleep(900);
    check(await b.eval('__av.actKind()') === 'grill', 'beside the fire with a fish in the creel, the button offers to grill it');
    await b.eval('__av.fire.level = 0; __av.doGrill()');
    check(await b.eval('__av.grill.state.state') === 'off', 'not over a dead fire');
    await b.eval('__av.fire.level = 0.9; __av.doGrill(); __av.doGrill()'); await sleep(400);
    const t0 = await b.eval('__av.grill.state.t');
    await b.eval('__av.fire.level = 0'); await sleep(300); const t1 = await b.eval('__av.grill.state.t'); await sleep(400);
    check(await b.eval('__av.grill.state.state') === 'first' && t0 > 0 && await b.eval('__av.grill.state.t') === t1, 'it cooks while the fire burns and waits when it dies');
    await b.eval('__av.fire.level = 0.9; __av.grill.state.t = 17.8'); await sleep(700);
    check(await b.eval('__av.grill.state.state') === 'turn' && /Trở/.test(await b.eval(`document.getElementById('actBtn').textContent`)), 'one side done: the button says to turn it');
    await b.eval('__av.doGrill(); __av.grill.state.t = 17.8'); await sleep(700);
    const kept = await b.eval(`__av.store.get('fish.creel').join()`);
    await b.eval('__av.fire.level = 0; __av.doGrill()'); await sleep(200);     // cooked: a dead fire is no matter
    const ate = await b.eval(`({ creel: __av.store.get('fish.creel').join(), log: __av.store.get('story.log', []).filter((x) => x.startsWith('g:')).join(), first: __av.store.get('me.firsts', []).includes('grill'), left: __av.grill.active })`);
    check(kept === 'trout:41,perch:22' && ate.creel === 'perch:22' && ate.log === 'g:trout' && ate.first && !ate.left, `eaten: out of the creel only then, one diary line (${JSON.stringify(ate)})`);
    const errs = errorsOf(b);
    check(errs.length === 0, `no console errors in open water${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
  } finally { await b.close(); }
}

async function iceWater(b) {
  try {
    await goTo(b, 0); await sleep(900);
    await b.eval('__av.startFishing()'); await sleep(200);
    check(!(await b.eval('__av.fishing.active')), 'no drilling over the riffle, where the ice is thin');
    await goTo(b, 2); await sleep(1200);
    await b.eval('__av.startFishing()'); await sleep(1500);
    check(await St(b, 'ice') === true && await b.eval(`document.querySelector('.fish-baits').classList.contains('hidden')`), 'on the frozen pond it is ice fishing, with its own jig');
    await b.waitFor('__av.fishing.state.aimOk', 4000, 'a place on the ice');
    await b.eval('__av.fishing.cast()'); await sleep(1500);
    check(await St(b) === 'drill' && await St(b, 'drill') === 0, 'the auger is set down and waits for you');
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))`); await sleep(900);
    await b.eval(`dispatchEvent(new KeyboardEvent('keyup', { key: 'e' }))`); await sleep(150);
    const p = await St(b, 'drill'); await sleep(400);
    check(p > 0.1 && p < 0.7 && await St(b, 'drill') === p, `it goes down only while E is held (${Math.round(p * 100)}%)`);
    await b.eval('__av.fishing.reel(true)'); await until(b, 'aim');
    const hole = await b.eval(`(() => { const h = __av.fishing.holeAt('pond'), c = __av.camTarget; return h && Math.hypot(h.x - c.x, h.z - c.z); })()`);
    check(hole > 0.8 && hole < 1.3, `the hole is open and you sit beside it (${hole && hole.toFixed(2)} m)`);
    await b.eval('__av.fishing.cast()'); await until(b, 'wait');
    const x0 = await St(b, 'bobber.x'); await sleep(600);
    await force(b, 'burbot', 44); await sleep(300);
    check(await St(b) === 'hooked' && Math.abs(await St(b, 'bobber.x') - x0) < 1e-6 && await St(b, 'dist') > 2, 'the fish fights straight down through the hole');
    await b.eval('__av.fishing.reel(true)'); await until(b, 'landed', 45000);
    check(await b.eval(`__av.store.get('me.firsts', []).includes('ice') && __av.store.get('fish.first')[0].startsWith('burbot|pond|3|')`), 'the first fish through the ice is remembered');
    await b.eval('__av.fishing.release()'); await until(b, 'aim', 5000);
    await b.eval('__av.stopFishing()'); await sleep(500);
    check(await b.eval('__av.walker.on') && await b.eval('!!__av.fishing.near(__av.walker.x, __av.walker.z)'), 'standing up by the hole you can sit down to it again');
    // the thaw while you sit there
    await b.eval('__av.startFishing()'); await sleep(500);
    await b.eval('__av.clock.setSeason("spring")');
    await b.waitFor('!__av.fishing.active', 20000, 'the thaw to end it');
    const bank = await b.eval(`(() => { const s = __av.fishing.spots[2]; return Math.hypot(__av.walker.x - s.x, __av.walker.z - s.z); })()`);
    check(bank < 0.6 && await b.eval(`__av.fishing.holeAt('pond') === null`), `the thaw puts you back on the bank and closes the hole (${bank.toFixed(2)} m)`);
    const errs = errorsOf(b);
    check(errs.length === 0, `no console errors on the ice${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
  } finally { await b.close(); }
}

/** the two halves share nothing, so they run side by side (started one after the other: loading is
 *  the heavy part); arg 'water' or 'ice' runs one of them */
export default async function fishing(arg) {
  await rules();
  // one browser after the other: two at once are too much for a small machine
  if (arg !== 'ice') await openWater(await open('hour=10&season=summer'));
  if (arg !== 'water') await iceWater(await open('hour=12&season=winter'));
}
