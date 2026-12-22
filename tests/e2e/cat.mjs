// Choco: the name card, what it does with what you offer, its limits, what is saved.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function catCheck() {
  const b = await launch();
  const open = async (q) => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&seed=11&${q}`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(900); };
  const tag = () => b.eval('(() => { const t = document.getElementById("catTag"); return { shown: t.style.display !== "none" && Number(t.style.opacity || 0) > 0.3, text: t.querySelector(".pet-tag-name").textContent, sub: t.querySelector(".pet-tag-sub").textContent, op: Number(t.style.opacity || 0) }; })()');
  // look at a point from where you stand
  const face = (x, z) => b.eval(`(() => { const dx = ${x} - __av.camBase.x, dz = ${z} - __av.camBase.z; __av.view.yaw = __av.view.yawT = Math.atan2(dx, -dz) * 180 / Math.PI; __av.view.pitch = __av.view.pitchT = -12; })()`);
  try {
    // a clean slate: an old save without any of Choco's fields still loads, with defaults
    await open('hour=10&season=summer&x=1&z=-2');
    const old = await b.eval('(() => { const d = JSON.parse(__av.store.export()); delete d.cat; delete d.settings.tags; return __av.store.import(JSON.stringify(d)) && { bond: __av.store.get("cat.bond"), marks: __av.store.get("cat.marks"), tags: __av.store.get("settings.tags") }; })()');
    check(old && old.bond === 0 && old.marks.length === 0 && old.tags === true, `a save from before Choco's fields loads with defaults (bond ${old.bond}, tags ${old.tags})`);
    await b.eval('__av.store.reset(); __av.catMind.bond = 0; __av.catMind.marks.clear(); __av.catMind.habits.clear(); __av.story.log.length = 0');

    // the name card: over its head near by, faded out far off, gone behind you, in zen, when turned off
    await b.eval('__av.cat.hold("sit"); __av.cat.place(1, -4.5, 0, "sit", 99); __av.corgi.hold("sit"); __av.corgi.place(-6, 4, 0, "sit", 99)');
    await face(1, -4.5);
    await sleep(1500);
    let t = await tag();
    const pos = await b.eval('(() => { const r = document.getElementById("catTag").getBoundingClientRect(); const p = __av.cat.headPos(new __av.camera.position.constructor()).project(__av.camera); return { tagBottom: r.bottom, tagX: (r.left + r.right) / 2, headY: (-p.y * 0.5 + 0.5) * innerHeight, headX: (p.x * 0.5 + 0.5) * innerWidth }; })()');
    check(t.shown && t.text === 'Choco' && pos.tagBottom < pos.headY && Math.abs(pos.tagX - pos.headX) < 40, `"Choco" floats over its head (card bottom ${pos.tagBottom.toFixed(0)} px, head ${pos.headY.toFixed(0)} px, ${Math.abs(pos.tagX - pos.headX).toFixed(0)} px across)`);
    await b.eval('__av.view.yaw = __av.view.yawT = __av.view.yaw + 180');
    await sleep(900);
    check(!(await tag()).shown, 'behind you: no card');
    await face(1, -4.5);
    await b.eval('__av.cat.place(1, -22, 0, "sit", 99)');
    await sleep(1200);
    check(!(await tag()).shown, 'eighteen metres off: no card');
    await b.eval('__av.cat.place(1, -4.5, 0, "sit", 99)');
    await sleep(1200);
    await b.hold('h', 60);
    await sleep(600);
    const zenHidden = await b.eval('getComputedStyle(document.getElementById("catTag")).display === "none"');
    await b.hold('h', 60);
    check(zenHidden, 'zen mode hides the card');
    await b.click('#tagBtn');
    await sleep(800);
    check(!(await tag()).shown && (await b.eval('__av.store.get("settings.tags")')) === false, '"Tên bạn nhỏ" turns it off, and that is saved');
    await b.click('#tagBtn');
    // behind the cabin's wall: hidden (and you cannot call it through the wall)
    await b.eval('(() => { const c = Math.cos(-0.9), s = Math.sin(-0.9); const w = (lx, lz) => [-13 + c * lx - s * lz, -14 + s * lx + c * lz]; const [cx, cz] = w(0, -4.6), [px, pz] = w(0, 5.0); __av.cat.place(cx, cz, 0, "sit", 99); __av.walker.on = false; __av.camTarget.set(px, __av.terrainH(px, pz) + 1.7, pz); __av.camBase.copy(__av.camTarget); })()');
    await face(...(await b.eval('[__av.cat.x, __av.cat.z]')));
    await sleep(1500);
    check(!(await tag()).shown && (await b.eval('__av.catMind.can("call")')) !== '', `behind the cabin it shows no card and cannot be called ("${await b.eval('__av.catMind.can("call")')}")`);

    // beside it with your eyes level it used to be under the bottom of the picture: opening the
    // menu and sitting down with it must bring it into view (above the menu)
    await open('hour=10&season=summer&x=1&z=-2');
    await b.eval('__av.cat.hold("sit"); __av.cat.place(1, -3.7, Math.PI, "sit", 99); __av.corgi.hold("sit"); __av.corgi.place(-6, 4, 0, "sit", 99)');
    await b.eval('__av.view.yaw = __av.view.yawT = 0; __av.view.pitch = __av.view.pitchT = 0');
    await sleep(700);
    const inView = () => b.eval(`(() => { const p = __av.cat.headPos(new __av.camera.position.constructor()).project(__av.camera); return [+p.x.toFixed(2), +p.y.toFixed(2)]; })()`);
    const level = await inView();
    await b.hold('e', 60);
    await sleep(2600);
    const menuView = await inView();
    await b.eval('document.querySelector(\'#catMenu [data-act="sit"]\').click()');
    await sleep(2600);
    const sitView = await inView();
    const visible = ([x, y]) => Math.abs(x) < 0.7 && y > -0.15 && y < 0.85;   // above the menu, inside the frame
    check(!visible(level) && visible(menuView) && visible(sitView), `the menu turns your eyes to it: eyes level ${level}, menu open ${menuView}, sitting with it ${sitView}`);
    const up = await b.eval(`!document.getElementById('upBtn').classList.contains('hidden')`);
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);   // the menu first
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);   // then you stand up
    await sleep(300);
    check(up && !(await b.eval('__av.seat.on')), 'sitting with it shows "get up"; Esc closes the menu, then stands you up');

    // free again: what it does with what you offer
    await open('hour=10&season=summer&x=1&z=-2');
    await b.eval('__av.cat.free(); __av.cat.place(1, -3.6, Math.PI, "sit", 4); __av.catMind.moved(); __av.corgi.hold("sit"); __av.corgi.place(-6, 4, 0, "sit", 99)');
    await sleep(800);
    await face(1, -3.6);
    await sleep(700);
    check((await b.eval('document.getElementById("actBtn").textContent')) === 'Choco · E', 'beside it, the action reads "Choco · E"');
    await b.hold('e', 60);
    await sleep(300);
    check(!(await b.eval('document.getElementById("catMenu").classList.contains("hidden")')), 'E opens what you can do with it');
    const b0 = await b.eval('__av.catMind.bond');
    await b.hold('1', 60);
    await sleep(400);
    const p1 = await b.eval('({ state: __av.cat.state, cur: __av.catMind.debug().cur, lock: __av.catMind.lock, bond: __av.catMind.bond })');
    check(p1.cur === 'petted' && p1.state === 'happy' && p1.lock && p1.bond > b0, `1 strokes it: accepted (${p1.cur}, ${p1.state}, locked), and it knows you a little better`);
    await b.hold('1', 60);
    await sleep(200);
    check((await b.eval('__av.catMind.can("pet")')) === 'Chờ một chút', 'a second stroke straight away waits for its cooldown');
    // stroked again and again: it says no, gently, then goes a little way off
    await sleep(3600);
    const said = [];
    for (let i = 0; i < 4; i++) { await b.eval('__av.catMind.offerCool.pet = 0'); said.push(await b.eval('__av.catMind.offer("pet")')); await sleep(250); }
    await sleep(600);
    const away = await b.eval('({ cur: __av.catMind.debug().cur, away: __av.cat.expr.away, tol: __av.catMind.tol })');
    check(said.some((s) => /quay đầu|phẩy/.test(s)) && (away.cur === 'avoid' || away.away > 0.5), `stroked over and over it turns away and leaves (${away.cur}, tol ${away.tol.toFixed(2)})`);
    check(!(await b.eval('__av.catMind.marks.size')), 'and no moment is recorded for it');
    // the bond cannot be farmed: thirty accepted strokes in a row add at most six points
    await b.eval('__av.catMind.moved(); __av.cat.place(1, -3.3, Math.PI, "sit", 4)');
    await sleep(300);
    const farm = await b.eval(`(() => { const m = __av.catMind; const b0 = m.bond; m.gains.length = 0; let took = 0;
      for (let i = 0; i < 30; i++) { m.moved(); m.offerCool.pet = 0; m.tol = 1; __av.cat.place(1, -3.3, Math.PI, 'sit', 4); m.offer('pet'); if (m.debug().cur === 'petted') took++; }
      return { b0, b1: m.bond, took }; })()`);
    check(farm.took === 30 && farm.b1 > farm.b0 && farm.b1 - farm.b0 <= 6.001, `thirty accepted strokes in a row: +${(farm.b1 - farm.b0).toFixed(2)} points (each kind counts less when repeated; cap 6 per ten minutes)`);
    // a moment is written once (offered again after it happened, no second line)
    await b.eval('__av.catMind.offerCool.hand = 0; __av.catMind.tol = 1; __av.catMind.needs.social = 1; __av.catMind.bond = 50; __av.cat.place(1, -3.3, Math.PI, "sit", 4); __av.catMind.moved()');
    let hello = false;
    for (let k = 0; k < 4 && !hello; k++) {
      await b.eval('__av.catMind.offerCool.hand = 0; __av.catMind.tol = 1; __av.catMind.offer("hand")');
      for (let w = 0; w < 40 && !hello && (await b.eval('__av.catMind.debug().cur')) === 'hand'; w++) { await sleep(250); hello = await b.eval('__av.catMind.marks.has("hello")'); }
    }
    await b.waitFor('__av.catMind.debug().cur !== "hand"', 15000, 'the greeting to finish');
    await b.eval('__av.catMind.offerCool.hand = 0; __av.catMind.tol = 1; __av.catMind.offer("hand")');
    await b.waitFor('__av.catMind.debug().cur !== "hand"', 15000, 'the second greeting to finish');
    const lines = await b.eval('__av.story.log.filter((x) => x === "q:hello").length');
    check(hello && lines === 1 && (await b.eval('__av.store.get("cat.marks")')).includes('hello'), `holding out a hand: it sniffs, then rubs past you; "Lời chào" is written once (${lines} line) and saved`);
    // asleep: you cannot play with it, and calling only turns an ear
    await b.eval('__av.catMind.moved(); __av.cat.place(1, -3.4, 0, "sleep", 99); __av.catMind.moved()');
    await b.eval('__av.cat.setState("sleep", 1e4)');
    check(/ngủ/.test(await b.eval('__av.catMind.can("play")')), 'asleep, it cannot be asked to play');
    await sleep(300);
    const callAsleep = await b.eval('__av.catMind.offerCool.call = 0; __av.catMind.offer("call")');
    await sleep(1500);
    check(/vẫn ngủ/.test(callAsleep) && (await b.eval('__av.cat.state')) === 'sleep', `called while asleep: "${callAsleep}" (and it sleeps on)`);
    // you walk off in the middle of it: nothing is left hanging
    await b.eval('__av.catMind.moved(); __av.cat.place(1, -3.6, Math.PI, "sit", 4); __av.catMind.moved(); __av.catMind.offerCool.hand = 0; __av.catMind.tol = 1; __av.catMind.offer("hand")');
    await sleep(600);
    await b.eval('__av.walker.on = false; __av.camTarget.set(20, __av.terrainH(20, 20) + 1.7, 20); __av.camBase.copy(__av.camTarget)');
    await sleep(9000);
    const left = await b.eval('({ cur: __av.catMind.debug().cur, lock: __av.catMind.lock, lean: __av.cat.lean })');
    check(left.cur !== 'hand' && !left.lock && left.lean === 0, `you walk away mid-greeting: it lets go and carries on (${left.cur})`);
    // the ball of wool: watch, stalk, pounce, and then a wash
    await b.eval('__av.walker.on = false; __av.camTarget.set(1, __av.terrainH(1, -2) + 1.7, -2); __av.camBase.copy(__av.camTarget)');
    await b.eval('__av.cat.place(1, -3.6, Math.PI, "sit", 4); __av.catMind.moved(); __av.catMind.needs.play = 1; __av.catMind.needs.energy = 1; __av.catMind.tol = 1; __av.catMind.offerCool.play = 0');
    await sleep(300);
    const said2 = await b.eval('__av.catMind.offer("play")');
    const mind0 = await b.eval('__av.catMind.clock'), wall0 = Date.now();
    const seen = new Set();
    let kicked = false;
    for (let i = 0; i < 70; i++) { await sleep(200); seen.add(await b.eval('__av.cat.state')); kicked = kicked || (await b.eval('__av.toy.speed() > 0.5')); }
    check(/cuộn len/.test(said2) && seen.has('stalk') && seen.has('pounce') && kicked, `rolling the wool: it stalks, pounces, bats it (${[...seen].join(', ')})`);
    // The game lasts by Choco's own clock (8 beats a second, no catching up after a slow frame):
    // up to five rounds with play at 1, then a wash and a rest, about 40 s of that clock; the
    // longest its steps allow is about 80 s. Under a loaded machine its clock falls behind the wall,
    // so the wait is on its clock, with a wall-time limit only as a safety net.
    await b.waitFor(`!__av.catMind.playing || __av.catMind.clock - ${mind0} > 80`, 240000, 'the game to end (by the cat clock)');
    const game = await b.eval(`({ playing: __av.catMind.playing, mindS: __av.catMind.clock - ${mind0} })`);
    check(!game.playing, `the game ends by itself: ${game.mindS.toFixed(1)} s by Choco's clock (bound 80), ${((Date.now() - wall0) / 1000).toFixed(1)} s on the wall`);
    await sleep(8500);
    check(!(await b.eval('__av.toy.active')), 'after the game the wool is put away');
    // the star game: no card over it, and it keeps living
    await open('time=night&x=1&z=-2');
    await b.click('#segPlay');
    await sleep(1500);
    check(!(await tag()).shown && (await b.eval('typeof __av.catMind.debug().cur')) === 'string', 'during the star game there is no card');
    await b.click('#segView');
    // stuck in the stream (unfrozen): it gets itself out
    await open('hour=10&season=summer&x=-20&z=-40');
    const wet = await b.eval('(() => { for (let z = -45; z > -70; z -= 1) { const x = __av.streamX(z); if (__av.wetAt(x, z)) return [x, z]; } return null; })()');
    await b.eval(`__av.cat.place(${wet[0]}, ${wet[1]}, 0, "sit", 2); __av.catMind.moved()`);
    await b.waitFor('!__av.wetAt(__av.cat.x, __av.cat.z)', 15000, 'the cat to get out of the water');
    check(true, 'put down in the stream, it walks out of the water');
    // into the cabin with you when it is near; left outside (and unseen) when it is far off
    await open('time=day&x=-9.5&z=-10');
    await b.eval('__av.cat.place(-8, -8, 0, "sit", 3); __av.catMind.moved()');
    await b.hold('e', 80);
    await sleep(2600);
    check(await b.eval('__av.cat.inside && __av.cat.group.visible'), 'it was near the porch, so it comes in with you');
    await b.hold('e', 80); await sleep(1500);         // (going in no longer rests: by the door, E is "Rời nhà")
    check(await b.eval('!__av.cat.inside && !__av.indoor.on'), 'and comes out again with you');
    await b.eval('__av.cat.place(30, 12, 0, "sit", 3); __av.catMind.moved()');
    await b.eval('__av.camBase.set(-9.5, __av.camBase.y, -10)');
    await sleep(400);
    await b.hold('e', 80);
    await sleep(2600);
    const st = await b.eval('({ inside: __av.cat.inside, vis: __av.cat.group.visible, can: __av.catMind.can("pet"), menu: document.getElementById("actBtn").textContent })');
    check(!st.inside && !st.vis && st.can === 'Choco không ở đây' && !/Choco/.test(st.menu), `from the garden it stays outside: not shown in the room, nothing offered ("${st.can}")`);
    // reading on the garden bench: once it knows you, it comes along the walk and lies at your feet
    await open('hour=10&season=summer&spot=bench');
    await b.eval('__av.catMind.bond = 20; __av.catMind.marks.delete("reading"); __av.cat.free(); __av.cat.place(-1.5, -3.5, 0, "sit", 2); __av.catMind.moved()');
    await sleep(1200);
    await b.hold('e', 80);
    await sleep(800);
    check(await b.eval('__av.book.open'), 'sitting down to read on the bench');
    const t0 = Date.now();
    await b.waitFor('__av.catMind.marks.has("reading")', 150000, 'Choco to come to the bench');
    const there = await b.eval('({ d: Math.hypot(__av.cat.x - __av.camBase.x, __av.cat.z - __av.camBase.z), wet: __av.wetAt(__av.cat.x, __av.cat.z) })');
    check(there.d < 2 && !there.wet, `while you read, Choco walks the ${((Date.now() - t0) / 1000).toFixed(0)} s along the walk and lies down ${there.d.toFixed(2)} m from you`);
    check(errorsOf(b).length === 0, `no console errors${errorsOf(b).length ? ': ' + errorsOf(b).join(' | ') : ''}`);
  } finally { await b.close(); }
}
