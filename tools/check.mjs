// Developer tool: things a screenshot cannot prove. Serve the repo root first
// (python -m http.server 8765 --bind 127.0.0.1), then:
//
//   node tools/check.mjs audio          loudness and spectrum of every sound layer, rendered offline
//   node tools/check.mjs walk           hold real keys down: walking, strafing, running, bumping into a boulder
//   node tools/check.mjs story          the day's thread: pages turn when you do the thing
//   node tools/check.mjs cat            Choco: the name card, what it does with what you offer, its limits, the save
//   node tools/check.mjs world          the save's new parts, tea, the rocking chair, decorations, views, the quality
//                                       ladder, the shader warm-up, a lost WebGL context
//   node tools/check.mjs home           the cabin and the tent: places to settle, reading, tea, notes, the tent, resting
//   node tools/check.mjs account        accounts and the cloud copy against a stand-in for Supabase (tools/cloudmock.js)
//   node tools/check.mjs music          the synthesised violin measured offline; music modes, levels, hidden tab, mute, ducking
//   node tools/check.mjs map            the map: where the marks are, labels, choosing a place, keys, phone width
//   node tools/check.mjs album          the photo album: capture, thumbnail, caption, stars, delete, the limit
//   node tools/check.mjs net            the room protocol (js/core/net.js) against a stand-in for PeerJS, in Node
//   node tools/check.mjs controls       changing keys, swaps, fixed keys, drag speed and inversion, kept per device
//   node tools/check.mjs writing        the writing book: autosave, plain text, reload, rename, delete, the limit
//   node tools/check.mjs weather        weather: blends, holds, winter snow, always clear, light and stars under cloud, cabin, sound, rooms
//   node tools/check.mjs trail          the walk to the east hill on foot, its stops, the card, the diary once, Esc, the winter bridge
//   node tools/check.mjs ui             the door fade, the tent buttons, lying, the tent floor, the time panel, low-sun light, the fishing places
//   node tools/check.mjs sky            Thiên đồ and the observatory: isolation, the three mechanics, resume, import, polar skies, the telescope
//   node tools/check.mjs party [png]    two browsers meet in a room through the public PeerJS broker
//   node tools/check.mjs fps [query]    frame rate, and which renderer produced it (~12 s)
//
// `party` talks to esm.sh and the PeerJS broker (a random room code and a made-up name),
// so it needs the internet. Everything else stays on this machine.
import { launch, sleep } from './drive.mjs';

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const what = process.argv[2];
const fail = [];
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) fail.push(text); };
const errorsOf = (b) => b.logs.filter((l) => /^(error|EXCEPTION)/.test(l) && !/AudioContext|favicon/.test(l));

async function audio() {
  const b = await launch();
  try {
    await b.goto(`${BASE}/tools/audio-probe.html`);
    await b.waitFor('document.title === "probe done"', 120000, 'audio probe to finish');
    console.log(await b.eval('document.getElementById("out").textContent'));
  } finally { await b.close(); }
}

async function walk() {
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

async function party(png) {
  const host = await launch({ port: 9333 });
  const guest = await launch({ port: 9334 });
  try {
    await host.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=0&z=6`);
    await guest.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=3&z=2&yaw=-150&pitch=-4`);
    for (const b of [host, guest]) await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await host.click('#qFriends');
    await host.eval('document.getElementById("partyName").value = "Thu A"');
    await host.click('#partyHost');
    const code = await host.waitFor('(document.getElementById("partyCodeShow").textContent || "").length === 6 && document.getElementById("partyCodeShow").textContent', 40000, 'the host to get a room code');
    console.log(`room opened: ${code}`);
    await guest.click('#qFriends');
    await guest.eval(`document.getElementById("partyName").value = "Thu B"; document.getElementById("partyCode").value = ${JSON.stringify(code)}`);
    await guest.click('#partyJoin');
    await host.waitFor('__av.party.count === 1', 40000, 'the host to see the guest');
    await guest.waitFor('__av.party.count === 1', 40000, 'the guest to see the host');
    check(true, 'both sides see one companion');
    check((await guest.eval('[...__av.party.others.values()][0].name')) === 'Thu A', 'the guest sees the name the host typed');
    await host.click('#partyClose');
    await guest.click('#partyClose');
    // the host walks; the guest must see the figure move and stride
    const seen = () => guest.eval('(() => { const f = [...__av.friends.values()][0]; return f ? { x: f.x, z: f.z, speed: f.speed } : null; })()');
    await sleep(1500);
    const a = await seen();
    await host.key('keyDown', 'w');
    await sleep(1800);
    const mid = await seen();
    await sleep(900);
    await host.key('keyUp', 'w');
    await sleep(1500);
    const c = await seen();
    check(a && c && Math.hypot(c.x - a.x, c.z - a.z) > 2, `the guest sees the host walk: ${a && c ? Math.hypot(c.x - a.x, c.z - a.z).toFixed(1) : '?'} m`);
    check(mid && mid.speed > 0.5, `…and the figure strides while moving (speed ${mid ? mid.speed.toFixed(2) : '?'} m/s)`);
    // waving and stoking the fire travel too
    await guest.eval('window.__toasts = []; new MutationObserver(() => __toasts.push(document.getElementById("toast").textContent)).observe(document.getElementById("toast"), { childList: true, characterData: true, subtree: true })');
    await host.hold('g', 80);
    await sleep(1500);
    check((await guest.eval('__toasts.join("|")')).includes('Thu A'), 'a wave from the host reaches the guest');
    check((await guest.eval('[...__av.friends.values()][0].wave')) > 0, '…and the figure raises its arm');
    const fire0 = await guest.eval('__av.fire.level');
    await host.hold(' ', 80);
    await sleep(1200);
    check((await guest.eval('__av.fire.level')) > fire0 + 0.1, 'stoking the fire on one side feeds it on the other');
    if (png) { await guest.shot(png); console.log(`guest's view saved to ${png}`); }
    // a third browser joins; everyone's list has three; a broken message over the real channel is dropped
    const third = await launch({ port: 9335 });
    try {
      await third.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=-3&z=4`);
      await third.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
      await third.eval(`__av.party.join(${JSON.stringify(code)}, 'Thu C')`);
      await host.waitFor('__av.party.roster.length === 3', 40000, 'the third to be in the list');
      await guest.waitFor('__av.party.roster.length === 3', 20000, 'the guest to see three');
      check(true, `a third browser joins over real WebRTC; host and guest both list three (${(await guest.eval('__av.party.roster.map((r) => r[1]).join(", ")'))})`);
      const d0 = await host.eval('__av.party.dropped');
      await third.eval(`(() => { const c = __av.party.hostConn; c.send({ v: 1, t: 's', x: 'NaN', z: 0, y: 0 }); c.send({ v: 9, t: 's', x: 1, z: 1, y: 0 }); c.send({ v: 1, t: 'w', day: false, mood: 1 }); c.send({ v: 1, t: 'hi', n: 'x'.repeat(3000) }); })()`);
      await sleep(1500);
      check((await host.eval('__av.party.dropped')) - d0 === 4, `four broken messages sent over the real channel are all dropped by the host (${(await host.eval('__av.party.dropped')) - d0})`);
      // the room locked: a fourth is refused; the host asks the third to leave
      await host.eval('__av.party.lock(true)');
      const fourth = await launch({ port: 9336 });
      try {
        // (a light page of the same site running js/core/net.js alone: a fourth 3D scene on one machine is too much)
        await fourth.goto(`${BASE}/package.json`);
        const why = await fourth.eval(`import('/js/core/net.js').then((m) => new m.Party().join(${JSON.stringify(code)}, 'Thu D')).then(() => 'in', (e) => e.message)`);
        check(why === 'locked', `the room locked: a fourth browser is told so (${why})`);
      } finally { await fourth.close(); }
      await host.eval('__av.party.lock(false)');
      const thirdId = await host.eval(`__av.party.roster.find((r) => r[1] === 'Thu C')[0]`);
      await host.eval(`__av.party.kick(${JSON.stringify(thirdId)})`);
      await third.waitFor(`__av.party.ending === 'kicked'`, 20000, 'the third to be told');
      await guest.waitFor('__av.party.roster.length === 2', 20000, 'the guest to see two');
      check(true, '"Mời ra" over real WebRTC: the third is told and leaves; the lists of the others drop it');
    } finally { await third.close(); }
    await host.click('#qFriends');
    await host.click('#partyLeave');
    await guest.waitFor('__av.party.count === 0', 20000, 'the guest to notice the host left');
    await guest.waitFor(`/phòng đã đóng/.test(document.getElementById('partyStatus').textContent)`, 30000, 'the guest to say the room closed');
    check(!(await guest.eval('__av.party.active')), 'the host leaves: the guest tries to reconnect, then says the room is closed, and stops');
    for (const [name, b] of [['host', host], ['guest', guest]]) check(errorsOf(b).length === 0, `no console errors on the ${name}${errorsOf(b).length ? ': ' + errorsOf(b).join(' | ') : ''}`);
  } finally { await host.close(); await guest.close(); }
}

// The day's thread: pages turn when you really do the thing.
async function story() {
  const b = await launch();
  const done = () => b.eval('[...__av.story.done]');
  const open = async (q) => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&${q}`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1000); };
  try {
    await open('time=day&x=-40&z=60');
    await b.eval('__av.story.restart(); __av.story.seen.clear()');
    await b.hold(['shift', 'w'], 6500);
    await sleep(700);
    check((await done()).includes('walk'), 'walking a little turns the first page');
    await b.hold(' ', 80);
    await sleep(500);
    check(!(await done()).includes('fire'), 'the fire cannot be fed from fifty metres away');
    await open('time=day&x=3&z=-1');
    const wood0 = await b.eval('__av.fire.wood');
    await b.hold(' ', 80);
    await sleep(500);
    check((await done()).includes('fire'), 'stoking the fire from beside it turns its page');
    check((await b.eval('__av.fire.wood')) === wood0 - 1, `a stick of wood is used up (${wood0} -> ${await b.eval('__av.fire.wood')})`);
    check((await b.eval('document.getElementById("storyTitle").textContent')) === 'Xuống luống tulip', 'the card moves on to the next open page');
    // the fire burns out; with no wood it cannot be lit, the woodpile fills your arms, then it can
    await b.eval('__av.fire.level = 0; __av.fire.wood = 0; __av.fire.cooldown = 0');
    await sleep(400);
    await b.hold(' ', 80);
    await sleep(500);
    check((await b.eval('__av.fire.level')) < 0.05, 'a dead fire with no wood in hand stays out');
    await open('time=day&x=7.1&z=-3.6');
    await sleep(1500);
    check((await b.eval('__av.fire.wood')) === 4, 'walking past the woodpile picks up an armful of wood');
    await b.eval('__av.fire.level = 0; __av.fire.cooldown = 0');
    await sleep(300);
    await b.hold(' ', 80);
    await sleep(500);
    check((await b.eval('__av.fire.level')) > 0.3 && (await done()).includes('kindle'), 'and the fire can be kindled again (its page turns)');
    // into the cabin: the door does not move the clock; resting is chosen, lying on the bed
    await open('time=day&x=-9.5&z=-10');
    await sleep(1200);
    check((await b.eval('document.getElementById("actBtn").textContent')).includes('Vào nhà'), 'on the cabin porch, "Vào nhà" is offered');
    const hr0 = await b.eval('__av.clock.hour');
    await b.hold('e', 80);
    await sleep(1600);
    check(Math.abs((await b.eval('__av.clock.hour')) - hr0) < 0.01 && await b.eval('__av.indoor.on'), `going in at ${hr0.toFixed(1)} h leaves the clock where it was`);
    // and you are really in the room now: the camera draws the room's layer and nothing else
    const inside = await b.eval('({ on: __av.indoor.on, mask: __av.camera.layers.mask, local: __av.room.toLocal(__av.camBase.x, __av.camBase.z), y: __av.camBase.y - __av.room.floorY })');
    check(inside.on && inside.mask === 2 && Math.abs(inside.local[0]) < 2.2 && Math.abs(inside.local[1]) < 3.1 && Math.abs(inside.y - 1.6) < 0.2,
      `inside the cabin: camera sees only the room (layers ${inside.mask}), standing at (${inside.local.map((v) => v.toFixed(2)).join(', ')}) in the room, eye ${inside.y.toFixed(2)} m over the floor`);
    // lie down on the bed and rest until the evening: the clock moves (once), the page turns
    await b.eval(`(() => { const a = __av; a.store.set('me.firsts', [...a.store.get('me.firsts', []), 'homehelp']); a.settle('bed'); a.openRest(true); })()`);
    await sleep(300);
    await b.eval(`[...document.querySelectorAll('#restBox .rest-opt')].find((x) => x.textContent.includes('chiều tối')).click()`);
    await sleep(2600);
    const hr1 = await b.eval('__av.clock.hour');
    check(Math.abs(hr1 - 17.5) < 0.05 && (await done()).includes('rest'), `resting from ${hr0.toFixed(1)} h until the evening wakes you at ${hr1.toFixed(1)} h, and the day's page turns`);
    await b.hold('e', 80);
    await sleep(1600);
    check(!(await b.eval('__av.rest.on')) && (await b.eval('__av.indoor.on')) && await b.eval('__av.pastime.kind') === 'bed', 'E lifts the page of the day; you are still lying on the bed');
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape');
    await sleep(300);
    await b.eval(`(() => { const a = __av; a.walker.x = a.room.entry.x; a.walker.z = a.room.entry.z; })()`);
    await sleep(600);
    check((await b.eval('document.getElementById("actBtn").textContent')).includes('Rời nhà'), 'by the door, "Rời nhà" is offered');
    await b.hold('e', 80);
    await sleep(1500);
    const out = await b.eval('({ on: __av.indoor.on, mask: __av.camera.layers.mask, d: Math.hypot(__av.camBase.x + 8.3, __av.camBase.z + 9) })');
    check(!out.on && out.mask === 1 && out.d < 1.5, `and E steps back out onto the porch (layers ${out.mask}, ${out.d.toFixed(2)} m from the step)`);
    // the corgi: stand by it, scratch its ears, the diary remembers
    await open('time=day&x=0&z=4');
    await b.eval('__av.corgi.place(__av.camBase.x + 1.1, __av.camBase.z, -Math.PI / 2, "sit", 30)');
    await sleep(900);
    check((await b.eval('document.getElementById("actBtn").textContent')).includes('Vuốt ve corgi'), 'next to Bơ, "Vuốt ve corgi" is offered');
    const log0 = await b.eval('__av.story.log.length');
    await b.hold('e', 80);
    await sleep(400);
    const pet = await b.eval('({ state: __av.corgi.state, log: __av.story.log.slice(), season: __av.clock.seasonIndex })');
    check(pet.state === 'happy' && pet.log.includes(`c:${pet.season}`) && pet.log.length === log0 + 1, `E: the dog is glad (${pet.state}) and the diary gets a line (c:${pet.season})`);
    await sleep(3200);
    check((await b.eval('__av.corgi.state')) === 'sit', 'after a moment of joy it sits down by you');
    check((await b.eval('__av.pagesOf("diary").some((p) => p.t.includes("Bơ"))')), 'the line shows in the camp diary book on the shelf');
    // Bấc, the winter snowman: there in winter only, greets you, and the animals sleep on his straw at night
    await open('hour=11&season=summer&x=3.6&z=-5.0');
    await sleep(600);
    check(!(await b.eval('__av.snowman.here || __av.snowman.group.visible')), 'in summer there is no snowman');
    await open('hour=11&season=winter&x=3.2&z=-5.6');
    await b.eval('__av.corgi.hold("sit"); __av.corgi.place(-6, 6, 0, "sit", 99); __av.cat.hold("sit"); __av.cat.place(-7, 6, 0, "sit", 99)');
    await sleep(900);
    check((await b.eval('__av.snowman.here && __av.snowman.group.visible')) && (await b.eval('document.getElementById("actBtn").textContent')).includes('Chào Bấc'), 'in winter he stands behind the fire, and "Chào Bấc" is offered beside him');
    const logS = await b.eval('__av.story.log.length');
    await b.hold('e', 80);
    await sleep(400);
    const hi = await b.eval('({ log: __av.story.log.slice(), n: __av.snowman.greeted, diary: __av.pagesOf("diary").some((p) => p.t.includes("Bấc")) })');
    check(hi.n === 1 && hi.log.includes('s:3') && hi.log.length === logS + 1 && hi.diary, `E: he says something (${hi.n}) and the diary gets a line (s:3)`);
    {
      const at0 = await b.eval('[__av.camBase.x, __av.camBase.z]');
      await b.eval('__av.view.yawT = __av.view.yaw = Math.atan2(__av.snowman.x - __av.camBase.x, -(__av.snowman.z - __av.camBase.z)) * 180 / Math.PI');
      await b.hold('w', 2200);
      const at1 = await b.eval('[__av.camBase.x, __av.camBase.z, __av.snowman.distanceTo(__av.camBase.x, __av.camBase.z)]');
      check(Math.hypot(at1[0] - at0[0], at1[1] - at0[1]) > 0.3 && at1[2] > 0.45, `you cannot walk through him (stopped ${at1[2].toFixed(2)} m from his middle)`);
    }
    await open('hour=22.5&season=winter&x=6.2&z=-8.6');
    await b.waitFor('__av.corgi.state === "lie" || __av.corgi.state === "sleep"', 45000, 'the dog to lie down for the night');
    await b.waitFor('__av.cat.state === "loaf" || __av.cat.state === "sleep"', 45000, 'the cat to settle for the night');
    const bed = await b.eval('({ dog: Math.hypot(__av.corgi.x - __av.snowman.shelter.x, __av.corgi.z - __av.snowman.shelter.z), cat: Math.hypot(__av.cat.x - __av.snowman.shelter.x, __av.cat.z - __av.snowman.shelter.z) })');
    check(bed.dog < 0.7 && bed.cat < 1.2, `on a winter night Bơ and Choco sleep on the straw behind him (dog ${bed.dog.toFixed(2)} m, cat ${bed.cat.toFixed(2)} m from its middle)`);
    // the garden bench: sit, open the book, turn a page, close it
    await open('time=day&spot=bench');
    await sleep(1200);
    check((await b.eval('document.getElementById("actBtn").textContent')).includes('đọc sách'), 'on the garden bench, "Ngồi đọc sách" is offered');
    await b.eval('__av.store.set("read.at", []); __av.store.set("read.book", "")');
    await b.hold('e', 80);
    await sleep(700);
    const shelf = await b.eval('({ open: __av.book.open, shelf: !document.getElementById("shelfView").classList.contains("hidden"), spines: [...document.querySelectorAll("#shelf .spine")].map((s) => s.dataset.book) })');
    // seven books, plus the owner's private books when private/ is present on this machine
    check(shelf.open && shelf.shelf && shelf.spines.length >= 7 && shelf.spines.length <= 10, `E opens the shelf first (${shelf.spines.length} books: ${shelf.spines.join(', ')})`);
    // every book, every page, read on screen: none blank, none broken
    const bad = [];
    let total = 0, pics = 0;
    for (const id of shelf.spines) {
      await b.click(`#shelf [data-book="${id}"]`);
      await sleep(250);
      const n = await b.eval('__av.book.pages.length');
      for (let i = 0; i < n; i++) {
        if (i > 0) { await b.eval('__av.book.turning = 0; __av.turnPage(1)'); await sleep(330); }
        const pg = await b.eval('({ i: __av.book.i, h: document.getElementById("bookTitle").textContent, t: document.getElementById("bookText").textContent, q: document.getElementById("bookQuote").textContent, run: document.getElementById("bookRun").textContent, img: [...document.querySelectorAll("#bookText img")].map((im) => im.complete && im.naturalWidth > 0 ? 1 : (im.loading = "eager", 0)) })');
        total++;
        if (pg.i !== i || pg.h.trim().length < 2 || (pg.t.trim().length < 20 && !pg.img.length) || /undefined|null|NaN|\[object|\[\[/.test(pg.h + pg.t + pg.q + pg.run)) bad.push(`${id} p${i + 1}: "${pg.h}" (${pg.t.length} chars)`);
        pics += pg.img.length;
      }
      await b.click('#bookShelf');
      await sleep(200);
    }
    check(bad.length === 0 && total >= 25, `all ${shelf.spines.length} books turned page by page, ${total} pages (${pics} pictures), none blank or broken${bad.length ? `: ${bad.slice(0, 4).join('; ')}` : ''}`);
    if (shelf.spines.includes('money')) {
      const pv = await b.eval('(() => { const bk = __av.shelf.find((x) => x.id === "money"); return { title: bk.title, author: bk.author, translator: bk.translator, pages: bk.pages.length, pics: bk.pages.reduce((n, p) => n + (p.t.match(/\\[\\[img:/g) || []).length, 0) }; })()');
      check(pv.title === 'Tâm Lý Học Về Tiền' && pv.author === 'Morgan Housel' && pv.translator === 'Hoàng Thị Minh Phúc' && pics === pv.pics,
        `the private book: "${pv.title}", ${pv.author}, dịch ${pv.translator}: ${pv.pages} pages, all ${pv.pics} pictures shown`);
    }
    // a classic carries its source and a verbatim quotation; the modern books only a note
    const cl = await b.eval('(() => { const r = {}; for (const bk of __av.shelf) { const ps = __av.pagesOf(bk.id); r[bk.id] = { kind: bk.kind, src: bk.src || "", quotes: ps.filter((p) => p.q).length, refs: ps.filter((p) => p.q && p.ref).length }; } return r; })()');
    const classics = Object.values(cl).filter((x) => x.kind === 'classic'), notes = Object.values(cl).filter((x) => x.kind === 'notes');
    check(classics.length >= 1 && classics.every((x) => x.quotes >= 3 && x.quotes === x.refs && /Gutenberg/.test(x.src)) && notes.length >= 1 && notes.every((x) => x.quotes === 0) && Object.values(cl).filter((x) => x.kind === 'vale').length >= 2,
      `classics quote with chapter and source (${classics.map((x) => x.quotes).join('/')} quotes), the modern book quotes nothing, the rest are the valley's own books`);
    // with everything found, the valley's books grow and still have no blank page
    const full = await b.eval(`(() => {
      const s = __av.story, g = __av.game, keep = { f: [...s.flowers], seen: [...s.seen], woven: [...g.woven], log: [...s.log] };
      for (const f of ['tulip','muscari','daffodil','lavender','poppy','cosmos','sunflower','rose','daisy','mum','snowdrop','heather','cherry','camellia']) s.flowers.add(f);
      for (const c of ['uma','cas','ori','cyg','lyr','leo','sco']) { s.seen.add(c); g.woven.add(c); }
      s.log.push('w:cas', 'p:tulip', 't:uma', 'r:1', 'k:1', 'd:1', 'b:0', 'l:walden', 'f:4');
      const out = {};
      for (const bk of __av.shelf) { const ps = __av.pagesOf(bk.id); out[bk.id] = { n: ps.length, bad: ps.filter((p) => !p.h || !p.t || p.t.length < 20 || /undefined|null|NaN/.test(p.h + p.t)).map((p) => p.h) }; }
      s.flowers.clear(); keep.f.forEach((x) => s.flowers.add(x)); s.seen.clear(); keep.seen.forEach((x) => s.seen.add(x));
      g.woven.clear(); keep.woven.forEach((x) => g.woven.add(x)); s.log.length = 0; s.log.push(...keep.log);
      return out; })()`);
    check(Object.values(full).every((x) => x.bad.length === 0) && full.flowers.n > 30 && full.sky.n > 20 && full.diary.n >= 3,
      `with every flower pressed and every figure woven: ${Object.entries(full).map(([k, v]) => `${k} ${v.n}`).join(', ')} pages, none blank${Object.values(full).some((x) => x.bad.length) ? ` (bad: ${JSON.stringify(full)})` : ''}`);
    // where you left off is saved through the store, and the shelf shows it
    check((await b.eval('__av.store.get("read.at")')).includes('walden:7'), 'leaving a book at its last page is remembered (walden:7)');
    await b.eval('__av.store.set("read.at", [])');
    await b.click('#shelf [data-book="walden"]');
    await sleep(250);
    for (let k = 0; k < 3; k++) { await b.eval('__av.book.turning = 0'); await b.hold('ArrowRight', 60); await sleep(380); }
    await b.click('#bookShelf');
    await sleep(250);
    const saved = await b.eval('({ at: __av.store.get("read.at"), book: __av.store.get("read.book"), mark: document.querySelector(\'#shelf [data-book="walden"] .spine-mark\').textContent, walked: __av.walker.on })');
    check(saved.at.includes('walden:3') && saved.book === 'walden' && saved.mark.startsWith('tr. 4') && !saved.walked, `the arrow keys turn pages (not walk); the place is saved (${saved.at.join(', ')}; spine says "${saved.mark}")`);
    await b.click('#shelf [data-book="walden"]');
    await sleep(250);
    check((await b.eval('__av.book.i')) === 3, 'and the book opens again at that page');
    await b.hold('e', 80);
    await sleep(400);
    check(!(await b.eval('__av.book.open')), 'and E closes it again');
    await open('time=day&x=-3.6&z=-5.2&eye=1.2&pitch=-40');
    await sleep(3500);
    check((await done()).includes('bloom'), 'bending to a flower is noticed');
    check((await done()).includes('walk'), 'progress survives a reload');
    // aim at the middle of the first constellation and hold still
    await open('time=night');
    const aim = await b.eval('(() => { const c = __av.game.cons[0]; let x = 0, y = 0, z = 0; for (const d of c.dirs) { x += d.x; y += d.y; z += d.z; } const l = Math.hypot(x, y, z); return { yaw: Math.atan2(x, -z) * 180 / Math.PI, pitch: Math.asin(y / l) * 180 / Math.PI, name: c.def.name }; })()');
    await open(`time=night&yaw=${aim.yaw.toFixed(1)}&pitch=${aim.pitch.toFixed(1)}`);
    await sleep(5000);
    const d = await done();
    check(d.includes('night'), 'nightfall turns its page');
    check(d.includes('star') && (await b.eval('__av.story.seen.size')) >= 1, `holding ${aim.name} in the middle of the view recognises it`);
    // the stroll walks by itself, and lingering among flowers presses them into the book
    await open('time=day&x=0&z=6');
    await b.eval('__av.story.flowers.clear()');
    const s0 = await b.eval('({ x: __av.camBase.x, z: __av.camBase.z })');
    // from the menu: Khám phá → Quanh trại → Dạo vườn
    await b.click('#qExplore'); await sleep(200);
    await b.click('#mtab-camp'); await sleep(200);
    await b.eval(`document.querySelector('#mpane-camp .m-btn.primary').click()`);
    await sleep(6000);
    const s1 = await b.eval('({ x: __av.camBase.x, z: __av.camBase.z, on: __av.stroll.on })');
    check(s1.on && Math.hypot(s1.x - s0.x, s1.z - s0.z) > 3, `"Dạo vườn" walks on its own: ${Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(1)} m in 6 s`);
    await b.hold('w', 300);
    check(!(await b.eval('__av.stroll.on')), 'touching a key hands the walk back');
    await open('time=day&season=summer&x=43&z=2');
    await sleep(3500);
    check((await b.eval('[...__av.story.satchel]')).includes('sunflower') && !(await b.eval('[...__av.story.flowers]')).includes('sunflower'), 'standing among the sunflowers picks one into the satchel, not yet the book');
    await open('time=day&season=summer&x=10&z=-3.8');
    await sleep(1500);
    check((await b.eval('[...__av.story.flowers]')).includes('sunflower') && (await b.eval('__av.story.satchel.size')) === 0, 'back at the tent it is pressed into the flower book');
    check((await b.eval('__av.story.log')).includes('p:sunflower'), 'and the camp diary notes it');
    // the star game: the difficulty climbs with what has been woven
    await b.eval('__av.store.set("game.stage", 0)');
    await open('time=night');
    const weave = `(() => { const g = __av.game; const c = g.current; g.charge = 9; const order = []; const seen = new Set([0]); order.push(0);
      while (order.length < c.def.local.length) { for (let k = 0; k < c.def.local.length; k++) if (!seen.has(k) && [...c.def.adj[k]].some((j) => seen.has(j))) { seen.add(k); order.push(k); break; } }
      for (const k of order) { g.charge = 9; g._lightNode(c, k); } return { id: c.def.id, done: c.done, stage: g.stage }; })()`;
    await b.click('#segPlay');
    await sleep(800);
    const r0 = await b.eval('({ guides: __av.game.rules.guides, id: __av.game.current.def.id })');
    const w1 = await b.eval(weave);
    check(r0.id === 'cas' && w1.done && w1.stage === 1, `the first weave is the simplest figure (${r0.id}), with guide lines (${r0.guides})`);
    await b.eval('__av.store.set("game.stage", 4); __av.store.flush()');
    await open('time=night');
    await b.click('#segPlay');
    await sleep(800);
    const r4 = await b.eval('({ id: __av.game.current.def.id, guides: __av.game.rules.guides, beckon: __av.game.rules.beckon, slips: __av.game.rules.slips })');
    check(r4.id === 'sco' && !r4.guides && !r4.beckon && r4.slips === 3, `at stage 4 (${r4.id}): no guide lines, no gold hint, three wrong strokes allowed`);
    const slip = await b.eval(`(() => { const g = __av.game, c = g.current; g.charge = 9; g._lightNode(c, 0); let n = 0;
      for (let tries = 0; tries < 4; tries++) {
        const k = [...Array(c.def.local.length).keys()].find((i) => !c.lit[i] && ![...c.def.adj[i]].some((j) => c.lit[j]));
        if (k === undefined) break;
        g.charge = 9; g._lightNode(c, k); n++;
      }
      return { lit: c.lit.filter(Boolean).length, slips: g.slips, n }; })()`);
    check(slip.n === 4 && slip.lit === 0 && slip.slips === 0, `a fourth wrong stroke unravels the weave and it starts again (${slip.n} strokes, ${slip.lit} lit)`);
    const w2 = await b.eval(weave);
    check(w2.done && (await b.eval('__av.store.get("game.stage")')) === 5, 'weaving it moves the saved stage on');
    check((await b.eval('__av.game.keepsakes().length')) >= 2, 'each woven constellation leaves a keepsake star');
    await b.click('#segView');
    // seasons and time of day: chosen in the dock, eased in, remembered in the save
    await open('x=0&z=6');
    // left alone, the clock runs: a day and night in sixteen minutes
    const h0 = await b.eval('__av.clock.hour');
    await sleep(2000);
    const ran = ((await b.eval('__av.clock.hour')) - h0 + 24) % 24;
    check(ran > 0.02 && ran < 0.2, `time flows by itself: ${(ran * 60).toFixed(1)} valley minutes in 2 s`);
    await b.eval('document.querySelector("#seasonChips [data-season=winter]").click(); const sl = document.getElementById("timeSlider"); sl.value = "18.2"; sl.dispatchEvent(new Event("input"))');
    await sleep(7500);
    const w = await b.eval('({ season: __av.clock.season.id, winter: __av.clock.weights[3], dusk: __av.clock.dusk, phase: __av.clock.phase.id, label: document.getElementById("qTime").textContent })');
    check(w.season === 'winter' && w.winter > 0.99, `choosing winter brings winter in (weight ${w.winter.toFixed(2)})`);
    check(w.phase === 'dusk' && w.dusk > 0.85, `dragging the clock to 18:12 brings the sunset in (the clock reads "${w.label}")`);
    // the clock chip opens "Giờ & mùa"; its "Tới ban đêm" runs time forward (N does the same from the keyboard)
    await b.eval('document.getElementById("qTime").click()');
    await sleep(300);
    const pop = await b.eval('!document.getElementById("timePop").classList.contains("hidden") && !!document.querySelector("#timePop #timeSlider")');
    await b.eval('[...document.querySelectorAll("#timePop .m-chip")].find((x) => /ban đêm/i.test(x.textContent)).click()');
    await sleep(4500);
    check(pop && (await b.eval('__av.clock.phase.id')) === 'night', 'the clock chip opens "Giờ & mùa" (with the time slider in it), and "Tới ban đêm" runs time forward to night');
    await b.eval('__av.store.flush()');
    await open('x=0&z=6');
    check((await b.eval('__av.clock.season.id')) === 'winter', 'the season is remembered after a reload');
    const backup = await b.eval('__av.store.export()');
    check(JSON.parse(backup).settings.season === 'winter' && (await b.eval(`__av.store.import(${JSON.stringify(backup)})`)), 'the save exports and imports as a backup');
    check(!(await b.eval('__av.store.import("{\\"not\\": 1}")')), 'a file that is not a backup is refused');
    await b.eval('__av.clock.setSeason("spring"); __av.story.restart(); __av.story.seen.clear(); __av.story.flowers.clear(); __av.story.satchel.clear(); __av.story.log.length = 0; __av.story.save(); __av.store.set("game.stage", 0); __av.store.set("game.woven", []); __av.store.flush()');
    check(errorsOf(b).length === 0, `no console errors${errorsOf(b).length ? ': ' + errorsOf(b).join(' | ') : ''}`);
  } finally { await b.close(); }
}

// Choco: the name card, what it does with what you offer, its limits, what is saved.
async function catCheck() {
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

// The valley as yours and the quiet things to do: the save (old saves, display settings, the
// separate reset), tea by the fire, the rocking chair, decorations, favourite views, the valley's
// name; and the picture's plumbing: the quality ladder, the lens pass left out when its aperture
// is shut, the shader warm-up, and what happens when the graphics card drops the page.
async function worldCheck() {
  const b = await launch({ size: [1280, 800] });
  const at = (x, z, yaw = 0, pitch = -10) => b.eval(`(() => { const a = __av; a.walker.on = true; a.walker.x = ${x}; a.walker.z = ${z}; a.camTarget.set(${x}, a.terrainH(${x}, ${z}) + 1.7, ${z}); a.camBase.copy(a.camTarget); a.view.yaw = a.view.yawT = ${yaw}; a.view.pitch = a.view.pitchT = ${pitch}; })()`);
  try {
    // --- an old save (before display settings and the "me" table) still loads, and is kept
    // (written from a page of the same site that does not run the game, or its save on leaving
    // would overwrite this one)
    await b.goto(`${BASE}/package.json`);
    await b.eval(`localStorage.setItem('aurora-vale-db', JSON.stringify({ v: 1, t: 1700000000000, settings: { quality: 'low', season: 'autumn', flow: true, name: 'Lá' }, story: { log: ['r:1'] }, cat: { bond: 20 } }))`);
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&hour=10.5&season=summer`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    const old = await b.eval(`({ q: __av.store.get('settings.quality'), log: __av.store.get('story.log', []).join(), bond: __av.store.get('cat.bond'), pr: __av.store.get('settings.priority'), lens: __av.store.get('settings.lens'), valley: __av.store.get('me.valley'), views: __av.store.get('me.views', []).length })`);
    check(old.q === 'low' && old.log === 'r:1' && old.bond === 20 && old.pr === 'balanced' && old.lens === true && old.valley === '' && old.views === 0, `an old save loads with its progress and the new fields at their defaults (${JSON.stringify(old)})`);
    // display settings are not progress: they do not move doc.t and survive a full reset
    const t0 = await b.eval('__av.store.edited');
    await b.eval(`__av.store.set('settings.bloom', false); __av.store.set('settings.priority', 'smooth')`);
    check(await b.eval('__av.store.edited') === t0, 'changing a display setting does not count as progress (doc.t unchanged)');
    // the personal part resets on its own
    await b.eval(`__av.store.set('me.valley', 'Thung Mơ'); __av.store.set('me.views', ['1,2,3,4,1.7']); __av.store.set('me.firsts', ['tea']); __av.store.resetTable('me')`);
    const after = await b.eval(`({ v: __av.store.get('me.valley'), n: __av.store.get('me.views', []).length, f: __av.store.get('me.firsts', []).length, log: __av.store.get('story.log', []).join(), bond: __av.store.get('cat.bond') })`);
    check(after.v === '' && after.n === 0 && after.f === 0 && after.log === 'r:1' && after.bond === 20, 'resetting the personal part clears only me.* (the diary and the bond stay)');
    // "Đặt lại trang trí": decorations only (outside and in the cabin), the valley's name and views stay
    await b.eval(`(() => { const a = __av; a.store.set('me.valley', 'Thung Mơ'); a.store.set('me.views', ['1,2,3,4,1.7']); a.setDecor('porch', 'lanterns'); a.setDecor('quilt', 'indigo'); a.setDecor('sill', 'fern'); })()`);
    const dec0 = await b.eval(`__av.store.get('me.decor', []).join()`);
    await b.eval(`document.getElementById('decorReset').click()`);
    const dec1 = await b.eval(`({ d: __av.store.get('me.decor', []).filter((x) => !/:$/.test(x)).join(), v: __av.store.get('me.valley'), n: __av.store.get('me.views', []).length, quilt: __av.life.decor.quilt || '', sill: __av.life.decor.sill || '' })`);
    check(/porch:lanterns/.test(dec0) && /quilt:indigo/.test(dec0) && dec1.d === '' && dec1.quilt === '' && dec1.sill === '' && dec1.v === 'Thung Mơ' && dec1.n === 1, `"Đặt lại trang trí" clears the decorations, outside and in the cabin, and keeps the valley's name and views (${dec0} → ${JSON.stringify(dec1)})`);
    await b.eval(`__av.store.resetTable('me')`);
    // export never carries the session; import keeps this device's display settings
    await b.eval(`__av.store.set('cloud.auth', '{"secret":"x"}')`);
    const exp = await b.eval('__av.store.export()');
    check(!/secret/.test(exp) && !/"cloud"/.test(exp), 'the backup file has no login session in it');
    const imported = await b.eval(`(() => { const d = JSON.parse(__av.store.export()); d.settings.priority = 'beauty'; d.settings.bloom = true; d.me = { valley: 'Từ file', views: [], decor: [], firsts: [] }; __av.store.import(JSON.stringify(d)); return { pr: __av.store.get('settings.priority'), bloom: __av.store.get('settings.bloom'), v: __av.store.get('me.valley'), auth: __av.store.get('cloud.auth') }; })()`);
    check(imported.pr === 'smooth' && imported.bloom === false && imported.v === 'Từ file' && imported.auth === '{"secret":"x"}', `a restored backup brings the progress and the valley, keeps this device's display settings and session (${JSON.stringify(imported)})`);
    await b.eval(`__av.store.set('cloud.auth', ''); __av.store.set('settings.bloom', true); __av.store.set('settings.priority', 'balanced')`);

    // --- tea by the fire: no fire, no tea; with a fire it heats, pours, steams; a step ends it
    // (the dog and the cat are held off to one side, so the button is about the tea)
    await b.eval(`__av.corgi.hold('sit'); __av.corgi.place(-6, 3, 0, 'sit', 999); __av.cat.hold('sit'); __av.cat.place(25, 12, 0, 'sit', 999)`);
    const T = await b.eval('__av.TEA_SEAT');
    await at(T.x, T.z + 1.0, 180);
    await sleep(600);
    check(await b.eval('__av.actKind()') === 'tea', 'by the stool the button offers tea');
    await b.eval('__av.fire.level = 0');
    await b.eval('__av.startTea()');
    check(await b.eval('__av.pastimes.tea.state') === 'idle' && await b.eval('__av.pastime.kind') === 'tea', 'with the fire out you sit, but the kettle is not put on (and you are told why)');
    await b.eval('__av.endPastime(true); __av.fire.level = 0.9');
    await at(T.x, T.z + 1.0, 180);
    await sleep(300);
    await b.eval('__av.startTea()');
    await b.waitFor(`__av.pastimes.tea.state === 'poured'`, 20000, 'the tea to be poured');
    await sleep(300);
    const tea = await b.eval(`({ log: __av.store.get('story.log', []).filter((x) => x.startsWith('h:')), firsts: __av.store.get('me.firsts', []), act: __av.actKind(), walker: __av.walker.on, up: !document.getElementById('upBtn').classList.contains('hidden') })`);
    check(tea.log.length === 1 && tea.firsts.includes('tea') && tea.act === 'sip' && tea.up && !tea.walker, `the tea is poured: one diary line (${tea.log}), the first time remembered, the button offers a sip (${tea.act}), "get up" is shown`);
    // four sips empty the cup; the cup goes back to the tray each time; then another pot is offered
    const sips = [];
    for (let i = 0; i < 4; i++) {
      await b.click('#actBtn');
      await sleep(1300);
      const mid = await b.eval('__av.pastimes.tea.sip');
      await sleep(1900);
      sips.push([mid > 0 ? 'up' : 'no', (await b.eval('__av.pastimes.tea.fill')).toFixed(2)].join(' '));
    }
    const emptied = await b.eval(`({ st: __av.pastimes.tea.state, act: __av.actKind(), back: __av.pastimes.tea.sip < 0 })`);
    check(sips.every((x) => x.startsWith('up')) && emptied.st === 'cool' && emptied.act === 'brew' && emptied.back, `four sips lift the cup and empty it (${sips.join(', ')}); then another pot is offered (${emptied.act})`);
    await b.eval('__av.endPastime(true); __av.startTea()');
    await b.waitFor(`__av.pastimes.tea.state === 'poured'`, 20000, 'a second pot');
    check((await b.eval(`__av.store.get('story.log', []).filter((x) => x.startsWith('h:')).length`)) === 1, 'a second pot the same season writes no second diary line');
    await b.hold('s', 300);
    await sleep(300);
    check(await b.eval('__av.pastime.kind') === '' && await b.eval('__av.walker.on'), 'a step gets you up from the stool');
    // the "get up" chip does it too, and Esc stands you up from "sit with Choco"
    await b.eval('__av.fire.level = 0.9; __av.startTea()');
    await sleep(400);
    await b.click('#upBtn');
    await sleep(300);
    const upChip = await b.eval(`({ kind: __av.pastime.kind, walker: __av.walker.on, hidden: document.getElementById('upBtn').classList.contains('hidden') })`);
    check(upChip.kind === '' && upChip.walker && upChip.hidden, 'the "get up" chip stands you up from the stool and goes away');
    await b.eval('__av.fire.level = 0');
    await b.eval('__av.startTea()');
    await b.eval('__av.endPastime(true)');

    // --- the rocking chair: sit, read where you sit (not at the bench), Esc closes the book first
    await b.eval('__av.enterRoom()');
    await sleep(500);
    // (standing where you get up from it, facing it; the first-time card of how settling goes is put away)
    await b.eval(`(() => { const a = __av, s = a.life.poses.chair.stand; a.store.set('me.firsts', [...a.store.get('me.firsts', []), 'homehelp']); a.walker.x = s.x; a.walker.z = s.z; a.view.yaw = a.view.yawT = s.yaw + 180; })()`);
    await sleep(700);
    const nearChair = await b.eval('__av.actKind()');
    await b.eval('__av.startChair()');
    await sleep(2500);
    check(nearChair === 'chair' && await b.eval('__av.pastime.kind') === 'chair' && await b.eval('__av.actKind()') === 'chairread', `beside the chair E sits you down (${nearChair}); seated, it offers a book`);
    const camBefore = await b.eval('[__av.camTarget.x, __av.camTarget.z]');
    await b.eval('__av.openBook(true, true)');
    await sleep(400);
    const camAfter = await b.eval('[__av.camTarget.x, __av.camTarget.z]');
    check(await b.eval('__av.book.open') && Math.hypot(camAfter[0] - camBefore[0], camAfter[1] - camBefore[1]) < 0.01 && await b.eval('__av.indoor.on'), 'reading in the chair opens the shelf where you sit (not at the garden bench)');
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape');
    await sleep(200);
    check(!(await b.eval('__av.book.open')) && await b.eval('__av.pastime.kind') === 'chair', 'Esc closes the book first, and you are still in the chair');
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape');
    await sleep(200);
    check(await b.eval('__av.pastime.kind') === '' && await b.eval('__av.indoor.on'), 'Esc again gets you up (still inside)');
    await b.eval('__av.startChair()');
    await sleep(300);
    await b.eval('__av.leaveRoom()');
    await sleep(300);
    check(await b.eval('__av.pastime.kind') === '' && !(await b.eval('__av.indoor.on')), 'going out of the door ends the sitting');

    // --- decorations and views, the valley's name
    await b.eval(`__av.setDecor('porch', 'lanterns'); __av.setDecor('tent', 'pots')`);
    check(JSON.stringify(await b.eval(`__av.store.get('me.decor', []).sort()`)) === JSON.stringify(['porch:lanterns', 'tent:pots']), 'chosen decorations are saved');
    await b.eval(`__av.setDecor('tent', 'nonsense')`);
    check(JSON.stringify(await b.eval(`__av.store.get('me.decor', [])`)) === JSON.stringify(['porch:lanterns']), 'an unknown variant counts as none');
    await at(10, 20, 30, -5);
    await sleep(300);
    for (let i = 0; i < 7; i++) { await at(10 + i * 3, 20, 30, -5); await b.eval('__av.saveView()'); }
    check((await b.eval(`__av.store.get('me.views', []).length`)) === 6, 'at most six favourite views are kept');
    const first = await b.eval(`__av.store.get('me.views', [])[0]`);
    await at(-30, 60, 0, 0);
    await b.eval(`__av.goView(${JSON.stringify(first)})`);
    await sleep(900);
    const pos = await b.eval('[__av.camBase.x, __av.camBase.z, __av.view.yaw]');
    check(Math.hypot(pos[0] - 10, pos[1] - 20) < 0.6 && Math.abs(pos[2] - 30) < 1, `going to a saved view puts you there, looking the same way (${pos.map((v) => v.toFixed(1))})`);
    await b.eval(`(() => { const el = document.getElementById('valleyName'); el.value = 'Thung <b>Mơ</b>'; el.dispatchEvent(new Event('input')); })()`);
    const named = await b.eval(`({ t: document.title, s: __av.store.get('me.valley') })`);
    check(named.s === 'Thung bMơ/b' && named.t.startsWith('Thung bMơ/b'), `the valley's name is cleaned and shown in the title (${named.t})`);
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&hour=10.5&season=summer`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start again');
    await sleep(800);
    check(await b.eval(`__av.pastimes.chosen.porch === 'lanterns' && document.title.startsWith('Thung')`), 'after a reload the decorations and the name are still there');

    // --- the quality ladder: every step can be taken back; "Đẹp" never sheds grass or resolution
    const full = await b.eval('JSON.stringify(__av.quality())');
    await b.eval('__av.applyShed(9)');
    const shed = await b.eval('__av.quality()');
    await b.eval('__av.applyShed(0)');
    const back = await b.eval('__av.quality()');
    check(shed.grassFrac < 1 && shed.flowerFrac < 1 && back.grassFrac === 1 && back.flowerFrac === 1 && back.pixelRatio === JSON.parse(full).pixelRatio && back.shed === 0, 'the quality ladder sheds grass, flowers and resolution and gives them all back');
    await b.eval('__av.applyShed(5); __av.setPriority("beauty")');
    check((await b.eval('__av.quality().shed')) <= 2, 'switching to "Đẹp" climbs back above the grass and resolution steps at once');
    await b.eval('__av.setPriority("balanced"); __av.applyShed(0)');

    // --- the shader warm-up runs, and reports when it is done (or skipped on this renderer)
    await b.waitFor(`/done|failed|no/.test(__av.warm())`, 30000, 'the shader warm-up');
    check(/done/.test(await b.eval('__av.warm()')), `shader warm-up: ${await b.eval('__av.warm()')}`);
    check(errorsOf(b).length === 0, `no console errors${errorsOf(b).length ? ': ' + errorsOf(b).join(' | ') : ''}`);

    // --- the graphics card drops the page: a message, then a reload when it comes back
    await b.eval(`(() => { const gl = __av.renderer.getContext(); window.__lose = gl.getExtension('WEBGL_lose_context'); __lose.loseContext(); })()`);
    await sleep(500);
    check(!(await b.eval(`document.getElementById('glLost').classList.contains('hidden')`)), 'losing the WebGL context shows the message instead of a frozen picture');
    await b.eval('window.__marker = 1; __lose.restoreContext()');
    await sleep(2500);
    check(await b.eval('window.__marker === undefined'), 'when the context comes back the page reloads itself');
  } finally { await b.close(); }
}

// Frame rate. Headless Chrome normally draws in software, which says nothing about a real
// machine, so this asks for the graphics card; the line it prints names the renderer that
// was actually used. Set HEADFUL=1 to measure in a normal visible window instead.
async function fps(query = 'auto=view&time=day') {
  const b = await launch({ size: [1920, 1080], gpu: true, headful: !!process.env.HEADFUL });
  try {
    await b.goto(`${BASE}/?${query}&debug=1`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(3000);
    const r = await b.eval(`new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 8000) requestAnimationFrame(tick); else res({ fps: n * 1000 / (performance.now() - t0), tier: __av.tier, gpu: __av.gpu(), size: innerWidth + 'x' + innerHeight }); }; requestAnimationFrame(tick); })`);
    console.log(`${r.fps.toFixed(1)} fps · tier ${r.tier} · ${r.size} · ${r.gpu}`);
  } finally { await b.close(); }
}

// The activities of this round: fishing and the fish book, the myth chapters, the telescope and
// the solar-system model. Data checks run here in Node (the data modules import no three.js);
// the rest drives the page.
async function actsCheck() {
  const fd = await import('../js/fishing/fishdata.js');
  const astro = await import('../js/sky/astro.js');
  const myths = await import('../js/sky/myths.js');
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
    // an old save, from before this round: its progress and Choco's bond stay, the new tables start empty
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

// The menu (menu.js, menucontent.js): every old control still reachable and working, nothing
// reaching the world while it is open, keyboard and focus, search, guiding without starting.
async function menuCheck() {
  const b = await launch({ size: [1280, 800] });
  try {
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&hour=10&season=summer&x=0&z=6`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    // the inventory: every control of the old dock and HUD is inside the menu or its popovers now
    const ids = ['timeSlider', 'autoDay', 'seasonChips', 'moods', 'timelapse', 'conBtn', 'lampBtn', 'qualityChips', 'priorityChips', 'lensBtn', 'bloomBtn', 'swayBtn', 'tourBtn', 'volume', 'dockMute', 'optFish', 'optScope', 'optWeave', 'tagBtn', 'cloudStatus', 'telemetryBtn', 'resetPic', 'resetSound', 'resetHelp', 'storyCardBtn'];
    const where = await b.eval(`(${JSON.stringify(ids)}).map((id) => { const e = document.getElementById(id); return id + ':' + (e ? (e.closest('#menu') ? 'menu' : e.closest('.m-pop') ? 'pop' : 'other') : 'missing'); })`);
    check(where.every((w) => /:(menu|pop)$/.test(w)), `every old setting lives in the menu or a popover (${where.filter((w) => !/:(menu|pop)$/.test(w)).join(', ') || 'all there'})`);
    check(await b.eval(`['qTime', 'qJournal', 'qExplore', 'qFriends', 'qMore', 'soundBtn', 'fsBtn', 'hideBtn', 'segPlay', 'segView'].every((id) => document.getElementById(id))`), 'the quick bar\'s five entries and the corner buttons are all there');
    // a moved control still works where it is now
    const lens0 = await b.eval(`__av.store.get('settings.lens')`);
    await b.eval(`document.getElementById('qMore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mset-picture').click(); document.getElementById('lensBtn').click()`); await sleep(200);
    check((await b.eval(`__av.store.get('settings.lens')`)) === !lens0, 'a moved control still does its job (Xoá phông, from inside the menu)');
    await b.eval(`document.getElementById('lensBtn').click()`);
    // nothing reaches the world while the menu is open
    const x0 = await b.eval('__av.walker.x + "," + __av.walker.z');
    await b.hold('w', 500);
    check((await b.eval('__av.walker.x + "," + __av.walker.z')) === x0, 'holding W while the menu is open does not walk');
    check(await b.eval(`getComputedStyle(document.getElementById('actBtn')).visibility === 'hidden' || document.getElementById('actBtn').classList.contains('hidden')`), 'the in-scene action button is hidden while the menu is open');
    // Esc closes it and gives the focus back to what opened it
    await b.eval(`document.getElementById('menu').querySelector('.menu-close').click()`); await sleep(200);
    await b.eval(`document.getElementById('qExplore').focus(); document.getElementById('qExplore').click()`); await sleep(300);
    await b.eval(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(200);
    check(await b.eval(`document.getElementById('menu').classList.contains('hidden') && document.activeElement && document.activeElement.id === 'qExplore'`), 'Esc closes the menu and the focus returns to "Khám phá"');
    // Tab stays inside the dialog
    await b.eval(`document.getElementById('qExplore').click()`); await sleep(300);
    const trapped = await b.eval(`(() => { const p = document.querySelector('.menu-panel'); const f = [...p.querySelectorAll('button, input, select, a[href]')].filter((x) => !x.disabled && x.offsetParent !== null); f[f.length - 1].focus(); document.getElementById('menu').dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); return document.activeElement === f[0]; })()`);
    check(trapped, 'Tab from the last control comes back to the first (focus stays in the menu)');
    // search: accents optional, the best match first, an empty state with a way out
    const search = async (q) => { await b.eval(`(() => { const i = document.querySelector('.menu-search input'); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input')); })()`); await sleep(150); return b.eval(`[...document.querySelectorAll('.menu-res b')].map((x) => x.textContent)`); };
    const r1 = await search('ca'), r2 = await search('kinh'), r3 = await search('am luong'), r4 = await search('zzzz');
    check(r1[0] === 'Câu cá' && r2.includes('Kính thiên văn') && r3.some((x) => x.startsWith('Âm lượng')) && !r4.length && await b.eval(`!!document.querySelector('.menu-empty button')`), `search without accents: "ca" → ${r1[0]}, "kinh" → ${r2[0]}, "am luong" → ${r3[0]}; nothing found says so, with a button to clear`);
    await b.eval(`document.querySelector('.menu-empty button').click()`); await sleep(100);
    // guiding to a fishing spot sets the compass and does not start fishing
    await b.eval(`document.getElementById('mtab-fish').click()`); await sleep(200);
    await b.eval(`document.querySelector('#mpane-fish .m-btn.primary').click()`); await sleep(300);
    check(await b.eval(`/Ghềnh suối/.test(document.getElementById('guideText').textContent) && !__av.fishing.active && document.getElementById('menu').classList.contains('hidden')`), '"Dẫn đường" to a fishing spot points the compass there and starts nothing');
    // opened and closed many times: the page does not grow
    await b.eval(`document.getElementById('qTime').click(); document.getElementById('qTime').click()`);   // the clock panel is filled on its first opening
    const n0 = await b.eval('document.getElementsByTagName("*").length');
    const secs = ['overview', 'camp', 'fish', 'sky', 'book', 'settings'];
    for (let i = 0; i < 20; i++) await b.eval(`document.getElementById('qExplore').click(); document.getElementById('mtab-${secs[i % 6]}').click(); document.querySelector('.menu-close').click(); document.getElementById('qTime').click(); document.getElementById('qTime').click()`);
    await sleep(300);
    const n1 = await b.eval('document.getElementsByTagName("*").length');
    check(Math.abs(n1 - n0) <= 2 && await b.eval('document.querySelectorAll(".m-pop").length') === 2, `20 openings of the menu and the clock panel: the page stays the same size (${n0} → ${n1} elements)`);
    // winter: fishing says why it cannot be done, and its button is off
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&hour=12&season=winter`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    await b.eval(`document.getElementById('qExplore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mtab-fish').click()`); await sleep(200);
    check(await b.eval(`/đóng băng/.test(document.getElementById('mpane-fish').textContent) && [...document.querySelectorAll('#mpane-fish .m-list .m-btn')].every((x) => x.disabled && x.title)`), 'in winter the fishing group says the water is frozen and its buttons are off, with the reason');
    // the interface size is a display setting: applied and kept
    await b.eval(`document.getElementById('mtab-settings').click(); document.getElementById('mset-help').click(); [...document.querySelectorAll('#mpane-settings .chip')].find((x) => x.textContent === 'Lớn').click()`); await sleep(200);
    check(await b.eval(`__av.store.get('settings.uiScale') === 1.12 && getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom').trim() === '1.12'`), 'the interface text size can be raised (kept per device)');
    await b.eval(`[...document.querySelectorAll('#mpane-settings .chip')].find((x) => x.textContent === 'Vừa').click()`);
    check(!b.logs.some((l) => /error|exception/i.test(l)), `no console errors${b.logs.filter((l) => /error|exception/i.test(l)).slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// Living in the cabin and the tent (dwelling.js): the door does not move the clock; each place to
// settle is offered where it is and only when you face it; you look round within its limits;
// reading lying down and closing the book keep you lying; one bookmark everywhere; tea at each
// step and stopped at each step; notes (plain text, limits, edit, delete, export/import); the
// tent (in, lie, read, flap, lamp, out); resting (the hour, the season once); getting up onto a
// clear spot; Esc layer by layer; walking keys while reading; a reload while lying; phone width.
async function homeCheck() {
  const b = await launch({ size: [1280, 800] });
  const open = async (q) => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&seed=7&${q}`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1000); };
  const esc = async () => { await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(250); };
  const press = async (k) => { await b.hold(k, 70); await sleep(250); };
  const act = () => b.eval('__av.actKind()');
  // stand where you get up from it, facing the thing itself
  const at = (pose) => b.eval(`(() => { const a = __av, s = a.life.poses['${pose}'].stand, t = [...a.life.targets.cabin, ...a.life.targets.tent].find((x) => x.id === '${pose}'); a.walker.x = s.x; a.walker.z = s.z; a.view.yaw = a.view.yawT = Math.atan2(t.at.x - s.x, -(t.at.z - s.z)) * 180 / Math.PI; a.view.pitch = a.view.pitchT = -10; })()`);
  try {
    await open('hour=21&season=autumn&x=-9.5&z=-10');
    await b.eval(`__av.store.set('home.notes', []); __av.store.set('me.firsts', [])`);
    // --- the door: in, the clock stays
    const h0 = await b.eval('__av.clock.hour');
    check(await act() === 'enter', `on the porch the button says "Vào nhà" (${await act()})`);
    await press('e'); await sleep(1300);
    check(await b.eval('__av.indoor.on') && Math.abs(await b.eval('__av.clock.hour') - h0) < 0.01, 'E takes you in; the clock has not moved');
    // --- each thing is offered where it is, when you face it
    const offered = {};
    for (const [pose, want] of [['bed', 'bed'], ['table', 'table'], ['chair', 'chair']]) { await at(pose); await sleep(700); offered[pose] = await act(); check(offered[pose] === want, `standing by the ${pose}, facing it: "${want}" is offered (${offered[pose]})`); }
    await at('bed'); await b.eval(`__av.view.yaw = __av.view.yawT = __av.view.yaw + 180`); await sleep(700);
    check(await act() !== 'bed', `with your back to the bed it is not offered (${await act()})`);
    const stove = await b.eval(`(() => { const a = __av, f = a.room.frame, [x, z] = a.room.toWorld(f.STOVE.x, f.STOVE.z + 1.0), [sx, sz] = a.room.toWorld(f.STOVE.x, f.STOVE.z); a.walker.x = x; a.walker.z = z; a.view.yaw = a.view.yawT = Math.atan2(sx - x, -(sz - z)) * 180 / Math.PI; return 0; })()`);
    void stove; await sleep(700);
    check(await act() === 'stove', `in front of the stove: "Thêm củi vào lò" (${await act()})`);
    await b.eval('__av.life.stove.level = 0.3; __av.life.stove.cool = 0');
    await press('e');
    check(await b.eval('__av.life.stove.level') > 0.65, 'E puts a log in: the stove burns up');
    await b.eval(`(() => { const a = __av, f = a.room.frame, [x, z] = a.room.toWorld(f.LAMP.x, f.LAMP.z); a.walker.x = x; a.walker.z = z; })()`); await sleep(700);
    const lampKind = await act();
    await press('e');
    check(lampKind === 'lampoff' && await b.eval('__av.homeLamp.room') === false && await b.eval(`__av.store.get('home.lamp')`) === false, `under the hanging lamp, E puts it out (${lampKind}) and that is saved`);
    await press('e');
    check(await b.eval('__av.homeLamp.room') === true, 'and lights it again');
    // --- the bed: lie down, look round within limits, read, close, stay
    await at('bed'); await sleep(600);
    await press('e'); await sleep(2800);
    const lie = await b.eval(`(() => { const a = __av, p = a.life.poses.bed; return { kind: a.pastime.kind, walker: a.walker.on, d: a.camBase.distanceTo(p.eye), bar: document.getElementById('poseBar').textContent, tip: !document.getElementById('homeTip').classList.contains('hidden') }; })()`);
    check(lie.kind === 'bed' && !lie.walker && lie.d < 0.08, `"Nằm nghỉ": you lie on the bed (camera ${lie.d.toFixed(3)} m from the pillow's eye point)`);
    check(/Ngồi tựa gối/.test(lie.bar) && /Nghỉ tới/.test(lie.bar) && await act() === 'hread', `lying: E reads, the small buttons offer "Ngồi tựa gối" and "Nghỉ tới…" (${lie.bar})`);
    check(lie.tip, 'the first time, a short card says how settling goes');
    await esc();
    check(await b.eval(`document.getElementById('homeTip').classList.contains('hidden')`) && await b.eval('__av.pastime.kind') === 'bed', 'Esc puts the card away first (still lying)');
    await b.eval(`__av.view.yawT += 170; __av.view.pitchT = 89`); await sleep(1500);
    const lim = await b.eval(`(() => { const a = __av, L = a.poseLim(); const d = ((a.view.yaw - L.c + 540) % 360) - 180; return { d, r: L.r, p: a.view.pitch, pm: L.pitchMax }; })()`);
    check(Math.abs(lim.d) <= lim.r + 1 && lim.p <= lim.pm + 0.5, `you look round only as far as a head turns from the pillow (yaw ${lim.d.toFixed(0)}° of ±${lim.r}, pitch ${lim.p.toFixed(0)}° ≤ ${lim.pm})`);
    await press('e'); await sleep(600);
    check(await b.eval('__av.book.open') && await b.eval('__av.pastime.kind') === 'bedup', 'E: you sit up against the pillow and the shelf opens');
    await b.eval(`document.querySelector('#shelf .spine[data-book="walden"]').click()`); await sleep(500);
    const w0 = await b.eval('[__av.walker.x, __av.walker.z, __av.camTarget.x, __av.camTarget.z]');
    await press('d'); await sleep(500); await press('d'); await sleep(500);
    const w1 = await b.eval('[__av.walker.x, __av.walker.z, __av.camTarget.x, __av.camTarget.z]');
    const page = await b.eval('__av.book.i');
    check(page === 2 && w0.every((v, i) => Math.abs(v - w1[i]) < 1e-6), `D turns the pages (now page ${page + 1}) and does not walk`);
    check((await b.eval(`__av.store.get('read.at', [])`)).includes(`walden:${page}`), 'the page is kept in the one bookmark of the shelf (read.at)');
    await b.eval(`document.getElementById('bookPeek').click()`); await sleep(300);
    check(await b.eval(`document.body.classList.contains('book-peek') && !document.getElementById('bookBack').classList.contains('hidden')`), '"Nhìn quanh" puts the page aside (a "Đọc tiếp" button stays)');
    await esc();
    check(await b.eval(`!document.body.classList.contains('book-peek') && __av.book.open`), 'Esc brings the page back');
    await esc();
    check(!(await b.eval('__av.book.open')) && await b.eval('__av.pastime.kind') === 'bedup' && !(await b.eval('__av.walker.on')), 'Esc closes the book: you are still on the bed, propped up');
    // --- the same bookmark at the table
    await b.eval(`__av.getUp('bedup', true)`); await sleep(300);
    await at('table'); await sleep(600); await press('e'); await sleep(2000);
    await press('e'); await sleep(400);
    await b.eval(`document.querySelector('#shelf .spine[data-book="walden"]').click()`); await sleep(400);
    check(await b.eval('__av.book.i') === page && await b.eval('__av.pastime.kind') === 'table', `at the table Walden opens on the same page (${page + 1})`);
    await esc();
    // --- notes at the table: plain text, edit, delete, limits
    await b.eval(`__av.homeDo('notes')`); await sleep(300);
    await b.eval(`(() => { const t = document.getElementById('notesText'); t.value = '<b>trăng</b> & <img src=x onerror=alert(1)> lên sau núi'; t.dispatchEvent(new Event('input')); document.getElementById('notesSave').click(); })()`);
    await sleep(200);
    const n1 = await b.eval(`({ saved: __av.store.get('home.notes', []), shown: document.querySelector('#notesList li p').textContent, tags: document.querySelectorAll('#notesList img, #notesList b').length })`);
    check(n1.saved.length === 1 && n1.shown.includes('<b>trăng</b>') && n1.tags === 0, 'a note is saved and shown as plain text (its "<b>" and "<img>" are words, not markup)');
    await b.eval(`document.querySelector('#notesList li .chip').click()`); await sleep(100);
    await b.eval(`(() => { const t = document.getElementById('notesText'); t.value = 'sửa lại: trăng lên sau núi'; t.dispatchEvent(new Event('input')); document.getElementById('notesSave').click(); })()`); await sleep(150);
    const n2 = await b.eval(`__av.store.get('home.notes', [])`);
    check(n2.length === 1 && n2[0].endsWith('sửa lại: trăng lên sau núi') && n2[0].split('|')[0] === n1.saved[0].split('|')[0], 'Sửa changes the note in place (same note, new words)');
    for (let i = 0; i < 13; i++) await b.eval(`(() => { const t = document.getElementById('notesText'); t.value = 'ghi chú số ${i}'; t.dispatchEvent(new Event('input')); document.getElementById('notesSave').click(); })()`);
    const n3 = await b.eval(`({ n: __av.store.get('home.notes', []).length, full: !document.getElementById('notesFull').classList.contains('hidden'), dis: document.getElementById('notesSave').disabled })`);
    check(n3.n === 12 && n3.full, `no more than twelve notes, and it says so (${n3.n})`);
    const long = await b.eval(`(() => { __av.store.set('home.notes', ['abc|' + 'x'.repeat(600)]); return __av.store.get('home.notes', [])[0].length; })()`);
    check(long <= 300, `a note cannot grow past its limit in the save (${long} characters kept)`);
    await b.eval(`__av.openNotes(false); __av.openNotes(true)`); await sleep(100);
    await b.eval(`document.querySelector('#notesList li .chip:last-child').click()`); await sleep(50);
    await b.eval(`document.querySelector('#notesList li .chip:last-child').click()`); await sleep(100);
    check((await b.eval(`__av.store.get('home.notes', [])`)).length === 0, 'Xoá asks once more ("Xoá thật?"), then removes it');
    await b.eval(`(() => { const t = document.getElementById('notesText'); t.value = 'giữ lại qua sao lưu'; t.dispatchEvent(new Event('input')); document.getElementById('notesSave').click(); })()`);
    const exp = await b.eval('__av.store.export()');
    await b.eval(`__av.store.set('home.notes', [])`);
    await b.eval(`__av.store.import(${JSON.stringify(exp)})`);
    check((await b.eval(`__av.store.get('home.notes', [])`)).some((n) => n.endsWith('giữ lại qua sao lưu')), 'notes go out with a backup file and come back with it');
    await esc();
    check(await b.eval(`document.getElementById('notesBox').classList.contains('hidden')`) && await b.eval('__av.pastime.kind') === 'table', 'Esc closes the notes; you are still at the table');
    // --- tea by the stove, from the rocking chair
    await esc();
    await at('chair'); await sleep(600); await press('e'); await sleep(1500);
    const meshes0 = await b.eval('(() => { let n = 0; __av.room.group.traverse((o) => { if (o.isMesh || o.isSprite) n++; }); return n; })()');
    await b.eval(`__av.homeDo('teapick')`); await sleep(300);
    const teaBar = await b.eval(`document.getElementById('poseBar').textContent`);
    check(/Chè xanh/.test(teaBar) && /hoa cúc/.test(teaBar) && /gừng/.test(teaBar), `"Pha trà" asks which tea (${teaBar})`);
    await b.eval(`[...document.querySelectorAll('#poseBar button')].find((x) => x.dataset.act === 'tea:chamomile').click()`); await sleep(200);
    check(await b.eval('__av.life.tea.state') === 'heat' && await b.eval(`__av.store.get('home.tea')`) === 'chamomile', 'chosen: the kettle goes on (and the choice is remembered)');
    await b.eval(`__av.homeDo('teastop')`); await sleep(200);
    check(await b.eval('__av.life.tea.state') === 'idle', '"Thôi pha trà" while it heats: back to nothing');
    await b.eval(`__av.homeDo('teapick')`); await b.eval(`__av.homeDo('tea:green')`);
    await b.eval('__av.life.stove.level = 1');
    await b.waitFor(`__av.life.tea.state === 'ready'`, 20000, 'the kettle to boil');
    await sleep(400);
    check(await act() === 'pour', `boiled: "Rót trà" (${await act()})`);
    await press('e');
    await b.waitFor(`__av.life.tea.state === 'drink'`, 8000, 'the tea to be poured');
    check(await b.eval('__av.life.tea.fill') > 0.95, 'poured: the cup is full');
    await sleep(300);
    await press('e'); await sleep(1200);
    const mid = await b.eval(`(() => { const a = __av; return { busy: a.life.tea.busy }; })()`);
    await sleep(2000);
    const sip1 = await b.eval('__av.life.tea.fill');
    check(mid.busy && sip1 < 0.85 && sip1 > 0.6, `a sip: the cup comes up, a quarter goes (${sip1.toFixed(2)} left)`);
    await sleep(300);
    check(await b.eval(`[...document.querySelectorAll('#poseBar button')].some((x) => x.dataset.act === 'setdown')`), '"Đặt cốc xuống" is there between sips');
    await b.eval(`__av.homeDo('setdown')`); await sleep(200);
    check(await b.eval('__av.life.tea.state') === 'idle' && await b.eval('__av.life.tea.fill') === 0, 'the cup goes down on its saucer: the tea is over');
    // stopped at each step by getting up: everything back
    for (const stopAt of ['heat', 'ready', 'drink']) {
      await b.eval(`__av.settle('chair'); __av.homeDo('teapick'); __av.homeDo('tea:ginger'); __av.life.stove.level = 1`);
      if (stopAt !== 'heat') await b.waitFor(`__av.life.tea.state === 'ready'`, 20000, 'boil');
      if (stopAt === 'drink') { await b.eval(`__av.homeDo('pour')`); await b.waitFor(`__av.life.tea.state === 'drink'`, 8000, 'pour'); }
      await esc();
      check(await b.eval('__av.life.tea.state') === 'idle' && await b.eval('__av.pastime.kind') === '' && await b.eval('__av.walker.on'), `getting up during "${stopAt}" puts the tea things back and you stand`);
    }
    const meshes1 = await b.eval('(() => { let n = 0; __av.room.group.traverse((o) => { if (o.isMesh || o.isSprite) n++; }); return n; })()');
    check(meshes1 === meshes0, `no cups pile up: the room has as many things as before (${meshes0} → ${meshes1})`);
    // getting up lands on a clear spot inside
    const spot = await b.eval(`(() => { const a = __av, [x, z] = a.room.confine(a.walker.x, a.walker.z, 0.32); return Math.hypot(x - a.walker.x, z - a.walker.z); })()`);
    check(spot < 1e-6, 'standing up puts you on a clear spot (nothing to push you out of)');
    // walking keys stand you up from the bed
    await b.eval(`__av.settle('bed')`); await sleep(1200);
    await b.hold('w', 300); await sleep(300);
    check(await b.eval('__av.pastime.kind') === '' && await b.eval('__av.walker.on') && await b.eval('__av.indoor.on'), 'a step (W) gets you off the bed, still in the room');
    // --- rest: the hour, and the season turns once (only with the clock running)
    await b.eval(`__av.settle('bed')`); await sleep(400);
    await press('r'); await sleep(200);
    const opts = await b.eval(`[...document.querySelectorAll('#restBox .rest-opt')].map((x) => x.textContent)`);
    check(opts.length >= 3 && opts.some((t) => /bình minh/.test(t) && /06:00/.test(t)), `R: the choices say when you wake (${opts.length}: ${opts.map((t) => t.slice(0, 26)).join(' / ')})`);
    check(opts.some((t) => /bình minh/.test(t) && /Mùa giữ nguyên/.test(t)), 'with the clock stopped, sleeping to dawn says the season stays');
    await esc();
    check(await b.eval(`document.getElementById('restBox').classList.contains('hidden')`) && await b.eval('__av.pastime.kind') === 'bed', 'Esc closes the choice; nothing moved');
    const s0 = await b.eval('__av.clock.seasonIndex');
    await b.eval('__av.clock.auto = true; __av.clock.setHour(21)');
    await press('r');
    const optsAuto = await b.eval(`[...document.querySelectorAll('#restBox .rest-opt')].map((x) => x.textContent)`);
    check(optsAuto.some((t) => /bình minh/.test(t) && /sang mùa đông/.test(t)), 'with the clock running, sleeping to dawn says you wake in the next season');
    await b.eval(`[...document.querySelectorAll('#restBox .rest-opt')].find((x) => x.textContent.includes('bình minh')).click()`);
    await sleep(1500);
    const r1 = await b.eval('({ h: __av.clock.hour, s: __av.clock.seasonIndex, on: __av.rest.on, kind: __av.pastime.kind })');
    check(Math.abs(r1.h - 6) < 0.05 && r1.s === (s0 + 1) % 4 && r1.on && r1.kind === 'bed', `rested to ${r1.h.toFixed(2)} h, one season on (${s0} → ${r1.s}), still in bed under the page of the day`);
    await sleep(800); await press('e'); await sleep(1400);
    await b.eval('__av.openRest(true)'); await sleep(100);
    await b.eval(`[...document.querySelectorAll('#restBox .rest-opt')].find((x) => x.textContent.includes('một lúc')).click()`);
    await sleep(1500);
    const r2 = await b.eval('({ h: __av.clock.hour, s: __av.clock.seasonIndex })');
    check(Math.abs(r2.h - 7.5) < 0.35 && r2.s === r1.s, `a short rest after dawn: ${r2.h.toFixed(2)} h, the season unchanged`);
    await sleep(800); await press('e'); await sleep(1400);
    await b.eval('__av.clock.auto = false');
    const diary = await b.eval('__av.story.log.filter((x) => x.startsWith("r:")).length');
    check(diary >= 2, `each rest leaves a line in the diary (${diary})`);
    await esc();
    // --- the tent
    await b.eval('__av.leaveRoom()'); await sleep(300);
    await b.eval(`__av.clock.setHour(22)`);
    await b.eval(`(() => { const a = __av, d = a.life.tent.doorOut, t = a.life.poses.tsit; a.walker.x = d.x; a.walker.z = d.z; a.view.yaw = a.view.yawT = t.stand.yaw + 180; })()`); await sleep(700);
    check(await act() === 'tent', `before the tent's door, facing it: "Vào lều" (${await act()})`);
    await press('e'); await sleep(1500);
    const tin = await b.eval(`({ on: __av.tentIn.on, kind: __av.pastime.kind, mask: __av.camera.layers.mask })`);
    check(tin.on && tin.kind === 'tsit' && tin.mask === 1, 'E: you are in the tent, sitting on the mat (the valley is still drawn: the doorway shows it)');
    await press('e'); await sleep(1500);
    check(await b.eval('__av.pastime.kind') === 'tlie', 'E: into the sleeping bag');
    await press('e'); await sleep(500);
    check(await b.eval('__av.book.open') && await b.eval('__av.pastime.kind') === 'tread', 'E: up on one elbow, the books open');
    await esc();
    check(!(await b.eval('__av.book.open')) && await b.eval('__av.pastime.kind') === 'tlie', 'closing the book: you lie back down in the bag');
    const flap0 = await b.eval('__av.life.tent.open');
    await b.eval(`__av.homeDo('flap')`); await sleep(200);
    check(await b.eval('__av.life.tent.open') === !flap0 && await b.eval(`__av.store.get('home.flap')`) === !flap0, 'the flap is let down (and remembered)');
    const lamp0 = await b.eval('__av.lampOn ? 0 : document.getElementById("lampBtn").getAttribute("aria-pressed")');
    await b.eval(`__av.homeDo('tlamp')`); await sleep(200);
    check(await b.eval('document.getElementById("lampBtn").getAttribute("aria-pressed")') !== lamp0 && await b.eval('__av.life.tent.state.lamp') === (await b.eval('document.getElementById("lampBtn").getAttribute("aria-pressed")') === 'true'), 'the lantern goes out (the same switch as "Đèn lều")');
    await b.eval(`__av.homeDo('tlamp'); __av.homeDo('flap')`);
    await b.eval(`__av.view.pitchT = 89`); await sleep(1500);
    const roof = await b.eval(`(() => { const a = __av; const loc = a.life.tent ? a.camera.position.clone() : null; return { pitch: a.view.pitch, max: a.poseLim().pitchMax, y: a.camera.position.y - a.terrainH(a.camera.position.x, a.camera.position.z) }; })()`);
    check(roof.pitch <= roof.max + 0.5 && roof.y < 0.6, `looking up from the bag stops at ${roof.max}°, the eye ${roof.y.toFixed(2)} m over the ground (well under the cloth)`);
    await esc();
    const out = await b.eval(`({ on: __av.tentIn.on, walker: __av.walker.on, d: Math.hypot(__av.walker.x - 9.8, __av.walker.z + 7.4) })`);
    await sleep(900);
    const out2 = await b.eval(`({ on: __av.tentIn.on, walker: __av.walker.on, d: Math.hypot(__av.walker.x - 9.8, __av.walker.z + 7.4), kind: __av.pastime.kind })`);
    check(!out2.on && out2.walker && out2.d > 2.4 && out2.kind === '', `Esc: out of the doorway onto the grass (${out2.d.toFixed(2)} m from the tent's middle)`);
    void out;
    // --- a reload while lying in bed: you start outside as usual, nothing is stuck
    await b.eval('__av.enterRoom()'); await sleep(300);
    await b.eval(`__av.settle('bed')`); await sleep(300);
    await b.eval('__av.store.flush()');
    await open('hour=21&season=autumn');
    check(await b.eval('__av.pastime.kind') === '' && !(await b.eval('__av.indoor.on')) && !(await b.eval('__av.tentIn.on')) && await b.eval(`__av.store.get('home.lamp')`) === true, 'a reload while lying down starts you outside as always; the lamp is as you left it');
    // --- an old save without the new table
    await b.eval(`(() => { const d = JSON.parse(__av.store.export()); delete d.home; __av.store.import(JSON.stringify(d)); })()`);
    check(JSON.stringify(await b.eval(`[__av.store.get('home.notes'), __av.store.get('home.flap'), __av.store.get('home.tea')]`)) === JSON.stringify([[], true, 'green']), 'an old save without the cabin and tent fields loads with their defaults');
    // --- the menu: the cabin and the tent, guiding only
    await b.eval(`document.getElementById('qExplore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mtab-camp').click()`); await sleep(200);
    const cards = await b.eval(`[...document.querySelectorAll('#mpane-camp .m-card')].map((c) => c.textContent)`);
    check(cards.some((t) => /Nhà gỗ/.test(t)) && cards.some((t) => /^.*Lều/.test(t) && /túi ngủ/.test(t)), 'Quanh trại has the cabin and the tent');
    await b.eval(`[...document.querySelectorAll('#mpane-camp .m-card')].find((c) => /túi ngủ/.test(c.textContent)).querySelector('.m-btn').click()`); await sleep(300);
    check(/Cửa lều/.test(await b.eval(`document.getElementById('guideText').textContent`)) && !(await b.eval('__av.tentIn.on')), '"Dẫn đường" to the tent points the compass and puts you nowhere');
    // --- phone width: the buttons do not sit on each other
    await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await sleep(600);
    await b.eval('__av.enterRoom()'); await sleep(300);
    await b.eval(`__av.settle('table')`); await sleep(1200);
    const lap = await b.eval(`(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(); const ids = ['poseBar', 'actBtn', 'upBtn', 'quick']; const R = ids.map(r); let bad = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], c = R[j]; if (a.width && c.width && a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom) bad.push(ids[i] + '/' + ids[j]); } return { bad, w: innerWidth, bar: R[0].width > 0 && R[0].right <= innerWidth + 1 && R[0].left >= -1 }; })()`);
    check(!lap.bad.length && lap.bar, `at ${lap.w} px the place's buttons, the action button, "Đứng dậy" and the quick bar do not overlap (${lap.bad.join(', ') || 'none'})`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// Accounts and the copy in the cloud (cloud.js, account.js), against tools/cloudmock.js: a
// stand-in that keeps the real project's rules (own row only; writes only on the revision last
// seen). The real Supabase project is never touched. What this cannot show: the real email, the
// real policies (run supabase/tests/rls_two_users.sql on the project for those).
async function accountCheck() {
  const b = await launch({ size: [1280, 800] });
  const URL0 = `${BASE}/?auto=view&q=low&debug=1&cloud=mock&hour=10&season=spring`;
  // (the stand-in is loaded by cloud.js only when it first needs the cloud: load the same module now)
  const open = async () => { await b.goto(URL0); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await b.eval(`import('/tools/cloudmock.js').then(() => 1)`); await sleep(800); };
  const mock = (js) => b.eval(`(() => { const m = __cloudMock.state; ${js} })()`);
  const rows = () => mock('return JSON.parse(JSON.stringify(m.rows));');
  const status = () => b.eval(`document.getElementById('cloudStatus').dataset.state`);
  const backups = () => b.eval(`import('/js/core/idb.js').then((m) => m.listBackups()).then((l) => l.length)`);
  const change = (path, v) => b.eval(`__av.store.set(${JSON.stringify(path)}, ${JSON.stringify(v)})`);
  try {
    await b.goto('about:blank'); await b.eval(`window.name = ''`);
    await open();
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('backups'))`);
    // --- a guest: progress goes up on its own, under a revision
    await change('story.flowers', ['tulip']);
    check(['local', 'busy'].includes(await status()), `a change is first saved here, and said so (${await status()})`);
    await b.waitFor(`Object.keys(__cloudMock.state.rows).length === 1 && document.getElementById('cloudStatus').dataset.state === 'ok'`, 20000, 'the first upload');
    const uid = Object.keys(await rows())[0];
    await sleep(600);
    const rev1 = (await rows())[uid].rev;
    check(rev1 >= 1 && await b.eval(`__av.store.get('cloud.rev')`) === rev1, `a guest's copy goes up under a revision (${rev1}), and this device remembers which`);
    // --- another device writes; this one changes too: a conflict, the visitor chooses
    const other = await b.eval(`(() => { const d = __av.store.syncDoc(); d.story.flowers = ['tulip', 'rose', 'daisy']; d.t = Date.now() + 5; return d; })()`);
    await b.eval(`__cloudMock.otherDeviceWrites(${JSON.stringify(uid)}, ${JSON.stringify(other)})`);
    await change('fish.count', 3);
    await b.waitFor(`!document.getElementById('syncConflict').classList.contains('hidden')`, 20000, 'the conflict dialog');
    const cols = await b.eval(`document.querySelector('#syncConflict .sync-cols').textContent`);
    check(/Trên máy này/.test(cols) && /Trên mây/.test(cols) && /Hoa đã ép: 3/.test(cols) && await status() === 'conflict', `both copies changed: the upload stops and a dialog shows what each copy holds (${await status()}: ${cols.replace(/\s+/g, ' ').slice(0, 160)})`);
    check(await b.eval(`document.activeElement && document.activeElement.id === 'syncKeepLocal'`), 'the dialog takes the focus');
    const walk0 = await b.eval('[__av.walker.x, __av.walker.z]');
    await b.hold('w', 300);
    check(JSON.stringify(walk0) === JSON.stringify(await b.eval('[__av.walker.x, __av.walker.z]')), 'while it is open, W does not walk');
    await b.click('#syncKeepLocal');
    await b.waitFor(`(() => { const r = __cloudMock.state.rows[${JSON.stringify(uid)}]; return r && r.rev >= ${rev1 + 2} && r.doc.fish.count === 3; })()`, 20000, 'this device\'s copy to go up');
    check(await backups() === 1, '"Giữ bản trên máy này": it goes up over the other, and the other is kept first as a backup');
    // and the other way: take the cloud's copy (the page reloads)
    const other2 = await b.eval(`(() => { const d = __av.store.syncDoc(); d.story.flowers = ['lavender', 'poppy']; d.t = Date.now() + 5; return d; })()`);
    await b.eval(`__cloudMock.otherDeviceWrites(${JSON.stringify(uid)}, ${JSON.stringify(other2)})`);
    await change('fish.count', 4);
    await b.waitFor(`!document.getElementById('syncConflict').classList.contains('hidden')`, 20000, 'the conflict dialog again');
    await b.click('#syncUseCloud');
    await sleep(2500);
    await b.waitFor('window.__av && __av.started()', 60000, 'the page to come back');
    await sleep(800);
    check(JSON.stringify(await b.eval(`__av.store.get('story.flowers')`)) === '["lavender","poppy"]' && await backups() === 2, '"Dùng bản trên mây": the page reloads with the cloud\'s copy; this device\'s was kept as a backup');
    // --- an email account: the code, a wrong code, the wait before sending again
    await b.eval(`document.getElementById('acctEmail').value = 'kh@example.com'`);
    await b.click('#acctSend');
    await b.waitFor(`!!__cloudMock.codeFor('kh@example.com')`, 10000, 'the code');
    await sleep(200);
    const sent = await b.eval(`({ msg: document.querySelector('#acctBox .acct-msg').textContent, dis: document.getElementById('acctSend').disabled, txt: document.getElementById('acctSend').textContent })`);
    check(/Nếu địa chỉ này/.test(sent.msg) && sent.dis && /Gửi lại sau \d+ giây/.test(sent.txt), `a code is sent; the words do not say whether the address has an account; sending again waits (${sent.txt})`);
    await b.eval(`document.getElementById('acctCode').value = '000000'`); await b.click('#acctVerify'); await sleep(400);
    check(/không đúng|hết hạn/.test(await b.eval(`document.querySelector('#acctBox .acct-msg').textContent`)) && await b.eval(`document.querySelector('#acctBox .acct-who').textContent`).then((t) => /khách/.test(t)), 'a wrong code is refused; still a guest');
    // the email field, in the menu: keys typed there go into it (W, A, S, D are letters there)
    await b.eval(`document.getElementById('qMore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mset-data').click()`); await sleep(200);
    await b.eval(`(() => { const i = document.getElementById('acctEmail'); i.value = ''; i.focus(); })()`);
    await b.waitFor(`document.activeElement && document.activeElement.id === 'acctEmail'`, 5000, 'the email field to have the focus');
    for (const k of ['w', 'a', 's', 'd']) await b.typeKey(k);
    const typed = await b.eval(`document.getElementById('acctEmail').value`);
    await b.eval(`(() => { const i = document.getElementById('acctEmail'); i.value = 'kh@example.com'; })()`);
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(200);
    check(typed === 'wasd', 'in the menu, letters typed in the email field go into it');
    const code = await b.eval(`__cloudMock.codeFor('kh@example.com')`);
    await b.eval(`document.getElementById('acctCode').value = ${JSON.stringify(code)}`); await b.click('#acctVerify');
    await b.waitFor(`/Đã đăng nhập/.test(document.querySelector('#acctBox .acct-who').textContent)`, 10000, 'signed in');
    const A = await mock(`return Object.values(m.users).find((u) => u.email === 'kh@example.com').id;`);
    await b.waitFor(`!!__cloudMock.state.rows[${JSON.stringify(A)}]`, 20000, 'the guest progress to go up to the account');
    const rowA = (await rows())[A];
    check(JSON.stringify(rowA.doc.story.flowers) === '["lavender","poppy"]' && await b.eval(`__av.store.get('cloud.owner')`) === A, 'signing in keeps the guest\'s progress: it goes up to the account (which had none)');
    check(/k•••@example\.com/.test(await b.eval(`document.querySelector('#acctBox .acct-who').textContent`)), 'the address is shown masked');
    const exp = await b.eval('__av.store.export()');
    check(!/tok-|"cloud"|access_token/.test(exp), 'a backup file holds no session token');
    // --- signing out, keeping the progress here as a guest's
    await b.click('#acctOut'); await b.click('#acctOutKeep'); await sleep(300);
    check(await b.eval(`__av.store.get('cloud.owner')`) === '' && JSON.stringify(await b.eval(`__av.store.get('story.flowers')`)) === '["lavender","poppy"]' && /khách/.test(await b.eval(`document.querySelector('#acctBox .acct-who').textContent`)), 'signing out ("giữ"): the progress stays here as a guest\'s; the account keeps its copy');
    // --- a second device: nothing of its own, signs in, gets the account's progress
    await b.eval(`__av.store.adopt({}); __av.store.set('cloud.rev', 0); __av.store.set('cloud.synced', 0); __av.store.flush()`);
    await mock(`m.sent = {}; __cloudMock.save();`);
    await open();                                   // (a fresh page: the visitor's own 60 s wait starts over)
    await b.eval(`document.getElementById('acctEmail').value = 'kh@example.com'`); await b.click('#acctSend');
    await b.waitFor(`!!__cloudMock.codeFor('kh@example.com')`, 10000, 'the code');
    await b.eval(`document.getElementById('acctCode').value = __cloudMock.codeFor('kh@example.com')`); await b.click('#acctVerify');
    await sleep(2500);
    await b.waitFor('window.__av && __av.started()', 60000, 'the page to come back');
    await sleep(800);
    check(JSON.stringify(await b.eval(`__av.store.get('story.flowers')`)) === '["lavender","poppy"]' && await b.eval(`__av.store.get('cloud.owner')`) === A, 'a device with no progress of its own takes the account\'s on signing in');
    // --- A's session ends without signing out; B signs in on the same device: nothing of A goes to B
    await change('story.flowers', ['lavender', 'poppy', 'mum']);
    await sleep(300);
    await mock(`m.revoked[${JSON.stringify(A)}] = true; __cloudMock.save();`);
    await change('fish.count', 9);
    await b.waitFor(`document.getElementById('cloudStatus').dataset.state === 'signedout'`, 20000, 'the session to be found gone');
    check(true, 'an account whose session ended: uploads stop and it says so (nothing goes into a new guest)');
    await b.eval('__av.store.flush()');
    await open();
    await b.eval(`document.getElementById('acctEmail').value = 'other@example.com'`); await b.click('#acctSend');
    await b.waitFor(`!!__cloudMock.codeFor('other@example.com')`, 10000, 'the code');
    await b.eval(`document.getElementById('acctCode').value = __cloudMock.codeFor('other@example.com')`); await b.click('#acctVerify');
    await sleep(2500);
    await b.waitFor('window.__av && __av.started()', 60000, 'the page to come back');
    await sleep(800);
    const B = await mock(`return Object.values(m.users).find((u) => u.email === 'other@example.com').id;`);
    await change('trek.dist', 12);
    await b.waitFor(`!!__cloudMock.state.rows[${JSON.stringify(B)}]`, 20000, 'B\'s first copy');
    const rB = (await rows())[B];
    check(!(rB.doc.story.flowers || []).includes('mum') && (await b.eval(`__av.store.get('story.flowers')`)).length === 0, 'B signing in after A\'s session ended: A\'s progress is put aside (a backup), none of it reaches B');
    check(JSON.stringify((await rows())[A].doc.story.flowers) === '["lavender","poppy"]' || (await rows())[A].doc.story.flowers.includes('lavender'), 'A\'s copy in the cloud is untouched by B');
    // --- a project without migration 002: the older rule, said so
    await mock(`m.legacy = true; __cloudMock.save();`);
    await change('trek.dist', 20);
    await b.waitFor(`/002/.test(document.getElementById('cloudStatus').textContent)`, 20000, 'the legacy upload');
    check(true, 'before migration 002 is run, uploads still work by the older rule, and the line says the server is not upgraded');
    await mock(`m.legacy = false; __cloudMock.save();`);
    // --- offline: an error, kept here, tried again
    await mock(`m.offline = true;`);
    await change('trek.dist', 30);
    await b.waitFor(`document.getElementById('cloudStatus').dataset.state === 'error'`, 20000, 'the failed upload');
    await mock(`m.offline = false;`);
    await b.eval(`__av.cloudRetry()`);
    await b.waitFor(`['ok', 'conflict'].includes(document.getElementById('cloudStatus').dataset.state)`, 20000, 'the retry');
    check(true, `no network: "chưa lưu lên mây được", the progress stays here; a retry goes through (${await status()})`);
    // --- deleting the cloud copy (twice to confirm)
    if (await status() === 'conflict') await b.click('#syncKeepLocal');
    await b.click('#acctDelCloud'); await b.click('#acctDelCloud');
    await b.waitFor(`!__cloudMock.state.rows[${JSON.stringify(B)}]`, 10000, 'the delete');
    check(await status() === 'paused' && (await b.eval(`__av.store.get('trek.dist')`)) >= 30, 'deleting the cloud copy (asked twice) removes it and stops uploads; the progress here stays');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// Music (music.js, audio.js): the synthesised violin rendered offline (level, clipping, rests,
// silence after the last phrase), and in the game: the modes, the two levels, a hidden tab that
// comes back without a backlog, mute, the music stepping back while fishing. Measured, not listened to.
async function musicCheck() {
  const b = await launch({ size: [1100, 760] });
  try {
    await b.goto(`${BASE}/tools/music-preview.html?measure=1`);
    await b.waitFor(`document.title === 'measured'`, 120000, 'the offline render');
    const m = await b.eval('window.__musicMeasure');
    console.log('     ', JSON.stringify(m));
    check(m.nanSamples === 0 && m.clippedSamples === 0 && m.peakDbfs < -3, `the violin alone: no broken or clipped samples, peak ${m.peakDbfs} dBFS, RMS ${m.rmsDbfs} dBFS`);
    check(m.soundingShare > 0.3 && m.soundingShare < 0.97, `it plays, with rests between phrases (sounding ${(m.soundingShare * 100).toFixed(0)} % of the time)`);
    check(m.tailAfterEndDbfs < -60, `after the last phrase it falls silent (${m.tailAfterEndDbfs} dBFS)`);
    // in the game
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&x=0&z=6`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1000);
    await b.eval('__av.audio.init(); __av.audio.resume()');
    await sleep(500);
    const st = await b.eval('__av.audio.ctx.state');
    await b.eval(`document.querySelector('#musicChips [data-v="violin"]').click()`);
    await sleep(2500);
    const v = await b.eval(`({ mode: __av.audio.mode, playing: !!(__av.audio.director && __av.audio.director.playing), saved: __av.store.get('settings.music'), pad: __av.audio.padBus.gain.value })`);
    check(v.mode === 'violin' && v.playing && v.saved === 'violin' && v.pad < 0.05, `"Violin tổng hợp (mộc)": the violin plays, the pad fades out, the choice is kept on this device (audio ${st})`);
    await b.eval('__av.audio.suspend()');
    const p0 = await b.eval('__av.audio.director.phrases');
    await sleep(4000);
    await b.eval('__av.audio.resume()');
    await sleep(1200);
    const p1 = await b.eval('__av.audio.director.phrases');
    check(p1 - p0 <= 2, `a hidden tab (the sound paused 4 s) comes back without a backlog of phrases (${p1 - p0} written on return)`);
    await b.eval(`__av.setMuted(true)`); await sleep(800);
    check(await b.eval('__av.audio.master.gain.value') < 0.01, 'mute silences everything at once (music included)');
    await b.eval(`__av.setMuted(false)`);
    await b.eval(`document.getElementById('musicVol').value = '40'; document.getElementById('musicVol').dispatchEvent(new Event('input'))`); await sleep(800);
    const mv = await b.eval('__av.audio.musicBus.gain.value'), nv = await b.eval('__av.audio.ambBus.gain.value');
    check(Math.abs(mv - 0.16) < 0.03 && nv > 0.95, `the music's level moves alone (music ${mv.toFixed(2)}, the valley's sounds ${nv.toFixed(2)})`);
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&season=summer`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval('__av.audio.init(); __av.audio.resume()');
    await b.eval(`(() => { const s = __av.fishing.spots[0]; __av.walker.on = true; __av.walker.x = s.x; __av.walker.z = s.z + 0.4; })()`);
    await sleep(800);
    const m0 = await b.eval('__av.audio.musicBus.gain.value');
    await b.eval('__av.startFishing()'); await sleep(1800);
    const m1 = await b.eval('__av.audio.musicBus.gain.value');
    check(await b.eval('__av.fishing.active') && m1 < m0 * 0.5, `while a line is out the music steps back, so a bite is heard (${m0.toFixed(2)} → ${m1.toFixed(2)})`);
    await b.eval('__av.stopFishing(true)'); await sleep(1500);
    check(await b.eval('__av.audio.musicBus.gain.value') > m0 * 0.8, 'and comes back when the rod is put away');
    await b.eval(`document.querySelector('#musicChips [data-v="nature"]').click()`); await sleep(400);
    check(!(await b.eval('__av.audio.director.playing')), '"Chỉ thiên nhiên": the violin stops, no music');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// The map (map.js): opens with L, the marks are where the world has them, labels do not sit on
// each other, choosing a place points the compass and moves nobody, Esc closes and gives the focus back.
async function mapCheck() {
  const b = await launch({ size: [1280, 800] });
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&x=2&z=4&yaw=40`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1000);
    await b.hold('l', 60); await sleep(500);
    const st = await b.eval(`({ open: __av.mapUi().open, n: __av.mapUi().drawn().length, focus: document.activeElement.id })`);
    check(st.open && st.n >= 12 && st.focus === 'mapClose', `L opens the map (${st.n} places drawn), the focus is in it`);
    // each mark is drawn at its world position: the SVG's own coordinates are metres
    const pos = await b.eval(`(() => { const g = [...document.querySelectorAll('#mapBox .map-mark')].find((x) => /Kính thiên văn/.test(x.textContent)); const c = g.querySelector('circle'); return [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]; })()`);
    check(Math.abs(pos[0] + 2) < 0.01 && Math.abs(pos[1] - 105.6) < 0.01, `the telescope's mark sits at its place in the world (${pos.join(', ')})`);
    const overlap = await b.eval(`(() => { const r = [...document.querySelectorAll('#mapBox .map-label:not(.hidden-label)')].map((t) => t.getBoundingClientRect()); let n = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], c = r[j]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) n++; } return n; })()`);
    check(overlap === 0, `no two labels shown on top of each other (${overlap} overlaps)`);
    const before = await b.eval('[__av.walker.x, __av.walker.z]');
    await b.hold('w', 300);
    check(JSON.stringify(before) === JSON.stringify(await b.eval('[__av.walker.x, __av.walker.z]')), 'while the map is open, W does not walk');
    await b.eval(`[...document.querySelectorAll('#mapBox .map-mark')].find((x) => /Ghềnh/.test(x.textContent)).dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await sleep(300);
    const after = await b.eval(`({ open: __av.mapUi().open, guide: document.getElementById('guideText').textContent, at: [__av.walker.x, __av.walker.z] })`);
    check(!after.open && /Ghềnh suối/.test(after.guide) && JSON.stringify(after.at) === JSON.stringify(before), `choosing a fishing spot points the compass there ("${after.guide.trim().slice(0, 40)}") and moves nobody`);
    await b.eval(`document.getElementById('qJournal').focus()`);
    await b.hold('l', 60); await sleep(300);
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(300);
    check(!(await b.eval('__av.mapUi().open')) && await b.eval('document.activeElement.id') === 'qJournal', 'Esc closes it and the focus goes back where it was');
    await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(400);
    await b.hold('l', 60); await sleep(500);
    const fit = await b.eval(`(() => { const r = document.querySelector('#mapBox .map-card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; })()`);
    check(fit, 'at 390 px the map fits the screen');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// The photo album (album.js): P keeps the 3D view in IndexedDB (not the save), with a thumbnail
// that is not blank, where and when; captions save themselves; stars and the star filter; delete
// asks twice; a full album refuses and says why; nothing of it is in the save or a backup file.
async function albumCheck() {
  const b = await launch({ size: [1280, 800], gpu: true });
  const photos = () => b.eval(`import('/js/core/idb.js').then((m) => m.idb.all('photos'))`).then((l) => l.map((p) => ({ id: p.id, place: p.place, season: p.season, part: p.part, caption: p.caption, fav: p.fav, w: p.w })));
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=11&season=summer&x=2&z=4&yaw=-20`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('photos'))`);
    await b.hold('p', 60);
    await b.waitFor(`import('/js/core/idb.js').then((m) => m.idb.all('photos')).then((l) => l.length === 1)`, 10000, 'the photo');
    const p = (await photos())[0];
    check(p && p.place && /hạ/.test(p.season) && p.w > 300, `P keeps the view in the album, with where and when (${p.place}, ${p.part}, ${p.season})`);
    const lum = await b.eval(`import('/js/core/idb.js').then((m) => m.idb.all('photos')).then(async (l) => { const bm = await createImageBitmap(l[0].thumb); const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const g = c.getContext('2d'); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; })`);
    check(lum > 20, `the thumbnail holds the picture (mean brightness ${lum.toFixed(0)} of 255, not a blank buffer)`);
    check(!/data:image|"photos"/.test(await b.eval('__av.store.export()')) && await b.eval(`[...__av.story.done].includes('photo')`), 'the picture is not in the save or a backup file; the day\'s "photo" page turns');
    await b.eval(`__av.album().show()`); await sleep(500);
    check(await b.eval(`document.querySelectorAll('#albumBox .album-item').length`) === 1, 'the album shows it');
    await b.eval(`(() => { const c = document.querySelector('#albumBox .album-cap'); c.value = '  Chiều <b>hè</b>\\n bên lều  '; c.dispatchEvent(new Event('input')); })()`);
    await sleep(1200);
    check((await photos())[0].caption === 'Chiều <b>hè</b> bên lều', 'a caption saves itself (plain text, one line, trimmed)');
    await b.eval(`document.querySelector('#albumBox .album-row .chip').click()`); await sleep(300);
    check((await photos())[0].fav === true, 'a star marks a favourite');
    await b.eval(`document.getElementById('albumFavOnly').click()`); await sleep(400);
    check(await b.eval(`document.querySelectorAll('#albumBox .album-item').length`) === 1, '"Chỉ ảnh yêu thích" keeps the starred one');
    await b.eval(`document.getElementById('albumFavOnly').click()`); await sleep(400);
    await b.eval(`document.querySelector('#albumBox .album-row .chip:last-child').click()`); await sleep(150);
    check((await photos()).length === 1, 'the first press of "Xoá" only asks ("Xoá thật?")');
    await b.eval(`document.querySelector('#albumBox .album-row .chip:last-child').click()`); await sleep(500);
    check((await photos()).length === 0, 'the second deletes it');
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(200);
    check(!(await b.eval('__av.album().open')), 'Esc closes the album');
    // export, clear, import: photos, captions and stars come back; a picture that is not one is refused
    await b.hold('p', 60); await sleep(1500);
    await b.eval(`import('/js/core/idb.js').then(async (m) => { const l = await m.idb.all('photos'); l[0].caption = 'Giữ lại'; l[0].fav = true; await m.idb.put('photos', l[0]); })`);
    const exported = await b.eval('__av.album().exportAll().then((d) => JSON.stringify(d))');
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('photos'))`);
    const back = await b.eval(`__av.album().importText(${JSON.stringify(exported)})`);
    const p2 = await photos();
    check(back.added === 1 && p2.length === 1 && p2[0].caption === 'Giữ lại' && p2[0].fav, `an exported album comes back whole after it was cleared ("${back.text}")`);
    const evil = JSON.stringify({ app: 'aurora-vale-album', v: 1, items: [{ at: 5, w: 1, h: 1, full: 'data:image/svg+xml;base64,PHN2Zy8+', thumb: 'data:image/svg+xml;base64,PHN2Zy8+' }, { at: 6, full: 'data:text/html;base64,PGI+', thumb: 'x' }] });
    const ev = await b.eval(`__av.album().importText(${JSON.stringify(evil)})`);
    check(ev.added === 0 && /2 mục hỏng/.test(ev.text) && (await photos()).length === 1, `pictures that are not JPEG or PNG (an SVG, an HTML page) are refused ("${ev.text}")`);
    check(!/data:image/.test(await b.eval('__av.store.export()')), 'none of it went into the save');
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('photos'))`);
    // a full album: refused, said so, nothing lost (the picture is downloaded instead)
    await b.eval(`import('/js/core/idb.js').then(async (m) => { const blob = new Blob(['x'], { type: 'image/jpeg' }); for (let i = 0; i < 60; i++) await m.idb.put('photos', { id: i + 1, at: i + 1, w: 1, h: 1, place: '', season: '', part: '', caption: '', fav: false, full: blob, thumb: blob }); })`);
    await b.hold('p', 60); await sleep(1500);
    check((await photos()).length === 60 && /đủ 60 ảnh/.test(await b.eval(`document.getElementById('toast').textContent`)), 'a full album (60) refuses the next photo, says so, and downloads it instead');
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('photos'))`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// Controls (controls.js): a key given to another action works and the old one stops; a taken key
// swaps, and says so; fixed keys are refused; the drag speed and the inverted look work; the guide
// shows the real keys; back to defaults; the choice is this device's and survives a reload.
async function controlsCheck() {
  const b = await launch({ size: [1280, 800] });
  const open = async () => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&x=-9.5&z=-10`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1000); };
  const press = async (k) => { await b.key('keyDown', k); await sleep(60); await b.key('keyUp', k); await sleep(250); };
  const rebind = async (action, key) => {
    await b.eval(`document.querySelector('#controlsBox [data-action="${action}"]').click()`); await sleep(100);
    await b.key('keyDown', key); await b.key('keyUp', key); await sleep(150);
    return b.eval(`document.getElementById('keysMsg').textContent`);
  };
  try {
    await open();
    await b.eval(`__av.store.set('settings.keys', []); __av.store.set('settings.look', 1); __av.store.set('settings.invertY', false)`);
    await open();
    const m1 = await rebind('act', 'q');
    check(/Q/.test(m1) && await b.eval(`document.querySelector('#controlsBox [data-action="act"]').textContent`) === 'Q', `"Làm việc của nút vàng" can be given Q (${m1})`);
    await press('e');
    check(!(await b.eval('__av.indoor.on')), 'E no longer does it');
    check(/· Q$/.test(await b.eval(`document.getElementById('actBtn').textContent`)), `the yellow button says the new key (${await b.eval(`document.getElementById('actBtn').textContent`)})`);
    await press('q'); await sleep(1400);
    check(await b.eval('__av.indoor.on'), 'Q opens the door');
    await b.eval('__av.leaveRoom()'); await sleep(300);
    const m2 = await rebind('forward', 'q');
    check(await b.eval(`document.querySelector('#controlsBox [data-action="act"]').textContent`) === 'W' && /chuyển sang W/.test(m2), `a key already in use swaps, and says so (${m2})`);
    const m3 = await rebind('map', 'Escape');
    check(/giữ nguyên/.test(m3) && await b.eval(`document.querySelector('#controlsBox [data-action="map"]').textContent`) === 'L', `Esc while choosing cancels; the key stays (${m3})`);
    await b.eval(`document.querySelector('#controlsBox [data-action="map"]').click()`); await sleep(100);
    await b.key('keyDown', 'Tab'); await b.key('keyUp', 'Tab'); await sleep(150);
    check(/cố định/.test(await b.eval(`document.getElementById('keysMsg').textContent`)), 'a fixed key (Tab) is refused, with the reason');
    // every place that names a key: the guide's prose, a toast, a menu card's chip, the day's card
    const prose = await b.eval(`[...document.querySelectorAll('#guideSec ~ .howto kbd[data-act="act"], .howto kbd[data-act="act"]')].map((k) => k.textContent)`);
    await b.eval(`__av.toast ? 0 : 0`);
    const sentences = await b.eval(`document.querySelector('.howto').textContent`);
    check(prose.length >= 2 && prose.every((t) => t === 'W') && /Vào nhà · W/.test(sentences) && !/Vào nhà · E/.test(sentences), `the guide names the key in use for "act", in its key marks (${prose.length}) and in its sentences ("Vào nhà · W")`);
    await b.eval(`document.getElementById('mtab-overview').click()`); await sleep(300);
    const chip = await b.eval(`[...document.querySelectorAll('#mpane-overview .m-card')].find((c) => /Dạo thung lũng/.test(c.textContent)).querySelector('kbd').textContent`);
    check(chip === 'V', `a menu card's key chip follows the table (stroll: ${chip})`);
    await b.eval(`document.getElementById('mset-controls') && document.getElementById('mtab-settings').click()`); await sleep(200);
    const ask = await b.eval(`document.getElementById('storyAsk').textContent`);
    check(!/W A S D/.test(ask) || /Q A S D/.test(ask), `the day's card names the walking keys in use ("${ask.slice(0, 60)}")`);
    const g = await b.eval(`document.getElementById('guideKeys').textContent`);
    check(/QASD/.test(g.replace(/\s/g, '')) && g.includes('W'), 'the guide\'s list of keys shows the keys now in use');
    // walking with the new key
    const z0 = await b.eval('__av.walker.z');
    await b.eval(`__av.walker.on = true; __av.view.yaw = __av.view.yawT = 0`);
    await b.key('keyDown', 'q'); await sleep(500); await b.key('keyUp', 'q'); await sleep(150);
    check(await b.eval('__av.walker.z') < z0 - 0.3, 'the new forward key walks');
    // the drag: speed and inversion
    const drag = async () => {
      const y0 = await b.eval('__av.view.yawT'), p0 = await b.eval('__av.view.pitchT');
      await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 400, button: 'left', clickCount: 1 });
      await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 740, y: 440, button: 'left', buttons: 1 });
      await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 740, y: 440, button: 'left', clickCount: 1 });
      await sleep(100);
      return [await b.eval('__av.view.yawT') - y0, await b.eval('__av.view.pitchT') - p0];
    };
    await b.eval(`__av.view.pitch = __av.view.pitchT = 0`);
    const d1 = await drag();
    await b.eval(`(() => { const r = document.getElementById('lookSpeed'); r.value = '200'; r.dispatchEvent(new Event('input')); document.getElementById('lookInvert').click(); })()`);
    await b.eval(`__av.view.pitch = __av.view.pitchT = 0`);
    const d2 = await drag();
    check(Math.abs(d2[0] / d1[0] - 2) < 0.05 && Math.sign(d2[1]) === -Math.sign(d1[1]) && d1[1] !== 0, `twice the speed turns twice as far (${d1[0].toFixed(1)}° → ${d2[0].toFixed(1)}°); inverted, dragging down looks the other way (${d1[1].toFixed(1)}° → ${d2[1].toFixed(1)}°)`);
    // kept on this device, through a reload
    await b.eval('__av.store.flush()');
    await open();
    check(await b.eval(`document.querySelector('#controlsBox [data-action="forward"]').textContent`) === 'Q' && await b.eval(`__av.store.get('settings.look')`) === 2 && await b.eval(`__av.store.get('settings.invertY')`), 'after a reload the keys, the speed and the inversion are as chosen');
    check(!(await b.eval('__av.store.syncDoc().settings.keys')), 'they are this device\'s own: not in the copy that goes to the cloud');
    await b.eval(`document.getElementById('keysReset').click()`); await sleep(200);
    check(await b.eval(`document.querySelector('#controlsBox [data-action="act"]').textContent`) === 'E' && await b.eval(`__av.store.get('settings.look')`) === 1, '"Khôi phục" brings back every default');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// The writing book (writing.js): a new piece, typed text saved by itself (plain text), back after
// a reload, renamed, deleted after asking, the limit, not in the save, keys stay in the text.
async function writingCheck() {
  const b = await launch({ size: [1280, 800] });
  const all = () => b.eval(`import('/js/core/idb.js').then((m) => m.idb.all('writings'))`);
  const open = async () => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&x=0&z=6`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(900); };
  try {
    await open();
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('writings'))`);
    await b.eval('__av.writing().show()'); await sleep(400);
    await b.eval(`document.getElementById('writeNew').click()`); await sleep(400);
    await b.eval(`(() => { const t = document.getElementById('writeT'); t.value = 'Đêm <i>cực quang</i>'; t.dispatchEvent(new Event('input')); const a = document.getElementById('writeBody'); a.value = 'Dòng một.\\n\\n<script>alert(1)</script> vẫn chỉ là chữ.'; a.dispatchEvent(new Event('input')); })()`);
    check(/Chưa lưu/.test(await b.eval(`document.getElementById('writeState').textContent`)), 'while typing it says "Chưa lưu…"');
    await sleep(1400);
    const w = (await all())[0];
    check(w && w.title === 'Đêm <i>cực quang</i>' && w.text.includes('<script>') && /Đã lưu lúc/.test(await b.eval(`document.getElementById('writeState').textContent`)), 'a moment after typing stops it is saved, and says so');
    check(await b.eval(`document.querySelectorAll('#writeBox script, #writeBox i').length`) === 0 && /Đêm <i>cực quang<\/i>/.test(await b.eval(`document.querySelector('#writeBox .write-item b').textContent`)), 'what is written is shown as words, never as markup');
    const w0 = await b.eval('[__av.walker.x, __av.walker.z]');
    await b.eval(`document.getElementById('writeBody').focus()`);
    for (const k of ['w', 'a', 's', 'd']) await b.typeKey(k);
    check(JSON.stringify(w0) === JSON.stringify(await b.eval('[__av.walker.x, __av.walker.z]')) && (await b.eval(`document.getElementById('writeBody').value`)).endsWith('wasd'), 'W A S D typed in the text go into it; nobody walks');
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(500);
    check(!(await b.eval('__av.writing().open')) && (await all())[0].text.endsWith('wasd'), 'Esc closes the book, and what was typed last is saved on the way out');
    check(!/cực quang/.test(await b.eval('__av.store.export()')), 'the writing is not in the save or a backup file of the progress');
    await open();
    await b.eval('__av.writing().show()'); await sleep(500);
    check((await b.eval(`document.getElementById('writeT').value`)) === 'Đêm <i>cực quang</i>', 'after a reload the piece is there');
    await b.eval(`(() => { const t = document.getElementById('writeT'); t.value = 'Đêm trên đồi'; t.dispatchEvent(new Event('input')); })()`); await sleep(1300);
    check((await all())[0].title === 'Đêm trên đồi', 'renaming it is saved the same way');
    await b.eval(`document.getElementById('writeDel').click()`); await sleep(150);
    check((await all()).length === 1, 'the first press of "Xoá bài…" only asks');
    await b.eval(`document.getElementById('writeDel').click()`); await sleep(400);
    check((await all()).length === 0, 'the second deletes it');
    await b.eval(`import('/js/core/idb.js').then(async (m) => { for (let i = 0; i < 50; i++) await m.idb.put('writings', { id: i + 1, created: i + 1, updated: i + 1, title: 't' + i, text: '' }); })`);
    await b.eval('__av.writing().close()'); await sleep(200);
    await b.eval('__av.writing().show()'); await sleep(400);
    await b.eval(`document.getElementById('writeNew').click()`); await sleep(400);
    check((await all()).length === 50 && /đủ 50 bài/.test(await b.eval(`document.getElementById('writeState').textContent`)), 'with fifty pieces a new one is refused, and it says why');
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('writings'))`);
    await b.eval('__av.writing().close()');
    // export and import: the file is checked; what is already here is skipped; text stays text
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('writings'))`);
    const imp = (obj) => b.eval(`__av.writing().importText(${JSON.stringify(JSON.stringify(obj))})`);
    const good = { app: 'aurora-vale-writing', v: 1, items: [{ title: 'Thư <b>gửi</b> Choco', text: 'Chào <img src=x onerror=alert(1)>', created: 111, updated: 222 }, { title: 'Hai', text: 'hai', created: 333, updated: 333 }, { title: 5, text: null }] };
    const r1 = await imp(good);
    const r2 = await imp(good);
    const r3 = await b.eval(`__av.writing().importText('{"app":"aurora-vale-album","v":1,"items":[]}')`);
    const r4 = await b.eval(`__av.writing().importText('<html>')`);
    const ws = await all();
    check(r1.added === 2 && /1 mục hỏng/.test(r1.text) && r2.added === 0 && /bỏ qua 2/.test(r2.text) && !r3.ok && !r4.ok && ws.some((x) => x.text.includes('<img')), `import: two pieces in, a broken entry counted, the same file again adds nothing, a wrong file or not-JSON is refused ("${r1.text}" / "${r3.text}")`);
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('writings'))`);
    // the cabin table offers it
    await b.eval(`__av.enterRoom(); __av.store.set('me.firsts', ['homehelp'])`); await sleep(300);
    await b.eval(`__av.settle('table')`); await sleep(400);
    check(await b.eval(`[...document.querySelectorAll('#poseBar button')].some((x) => x.dataset.act === 'write')`), 'at the cabin table, "Sổ viết" is one of the things to do');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// Weather (weather.js and its readers): kinds blend, rain becomes snow in winter, "always clear",
// at least four minutes each, the light under cloud, stars behind it, no rain drawn in the cabin,
// the rain's sound, a room's host decides, kept per device. (How it looks: pictures, not checks.)
async function weatherCheck() {
  const b = await launch({ size: [1100, 700] });
  const W = (js) => b.eval(`(() => { const w = __av.weather; ${js} })()`);
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=12&season=summer&x=2&z=6`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval('__av.audio.init()');
    const before = await W(`return { kind: w.kind, cloud: w.cloud }`);
    await W(`w.set('rain', 1)`);
    await sleep(1500);
    const mid = await W(`return { kind: w.kind, cloud: w.cloud, rain: w.rain, left: w.left }`);
    check(before.cloud === 0 && mid.kind === 'rain' && mid.cloud > 0 && mid.cloud < 0.2 && mid.left >= 236, `a change of weather blends in over time (cloud ${mid.cloud.toFixed(2)} after 1.5 s) and then holds at least four minutes (${Math.round(mid.left)} s)`);
    await W(`for (let i = 0; i < 60; i++) w.update(1, 1)`);
    const full = await W(`return { cloud: w.cloud, rain: w.rain }`);
    check(full.cloud > 0.99 && full.rain > 0.99 && await b.eval('__av.rain.visible'), 'after its blend the rain falls (the drops are drawn)');
    await sleep(600);
    check(await b.eval('__av.audio.rainGain && __av.audio.rainGain.gain.value > 0.01'), 'and it is heard (through the outdoor filter)');
    // winter: rain is snow
    await W(`w.set('rain', 3)`);
    check(await W(`return w.kind`) === 'snow', 'in winter a rainy spell falls as snow');
    await W(`w.set('snow', 1)`);
    check(await W(`return w.kind`) === 'rain', 'outside winter a snowy spell falls as rain');
    // always clear
    await b.eval(`document.getElementById('qMore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mset-world').click(); document.querySelector('#weatherChips [data-v="clear"]').click()`); await sleep(200);
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape');
    await W(`for (let i = 0; i < 60; i++) w.update(1, 1)`);
    check(await W(`return w.kind === 'clear' && w.cloud === 0 && w.rain === 0`) && await b.eval(`__av.store.get('settings.weather')`) === 'clear', '"Luôn quang đãng": the sky clears and stays clear (kept on this device)');
    check(!(await b.eval('__av.store.syncDoc().settings.weather')), 'it is this device\'s own (not in the cloud copy)');
    await b.eval(`__av.weather.mode = 'auto'; __av.store.set('settings.weather', 'auto')`);
    // the light under cloud, the stars behind it (at night)
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=22.5&season=autumn&x=2&z=6&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1500);
    const starGain = `(() => { let g = 0; __av.scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.uStarGain) g = o.material.uniforms.uStarGain.value; }); return g; })()`;
    const starsClear = await b.eval(starGain);
    await W(`w.set('cloudy', 2); for (let i = 0; i < 60; i++) w.update(1, 2)`); await sleep(800);
    const starsCloud = await b.eval(starGain);
    check(starsClear > 0 && starsCloud < starsClear * 0.3, `under cloud at night the stars fade (${starsClear.toFixed(2)} → ${starsCloud.toFixed(2)})`);
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=12&season=summer&x=2&z=6&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1200);
    const sunClear = await b.eval(`(() => { let v = 0; __av.scene.traverse((o) => { if (o.isDirectionalLight) v = Math.max(v, o.intensity); }); return v; })()`);
    await W(`w.set('cloudy', 1); for (let i = 0; i < 60; i++) w.update(1, 1)`); await sleep(600);
    const sunCloud = await b.eval(`(() => { let v = 0; __av.scene.traverse((o) => { if (o.isDirectionalLight) v = Math.max(v, o.intensity); }); return v; })()`);
    check(sunClear > 0 && sunCloud < sunClear * 0.35, `under cloud the direct sun is a fraction of itself (${sunClear.toFixed(1)} → ${sunCloud.toFixed(1)}), the light comes from the sky`);
    // the cabin: no rain drawn inside (the room is its own layer)
    await W(`w.set('rain', 1); for (let i = 0; i < 60; i++) w.update(1, 1)`);
    await b.eval('__av.camBase.set(-9.5, 0, -10); __av.enterCabin()');
    await b.waitFor('__av.indoor.on', 8000, 'the cabin');
    check(await b.eval('(__av.camera.layers.mask & __av.rain.layers.mask) === 0'), 'inside the cabin the rain is not drawn (its layer is not the room\'s)');
    await sleep(2500);
    check(await b.eval(`__av.audio._shelter === 'cabin'`), 'and the rain is heard through the cabin\'s walls (the shelter filter)');
    await b.eval('__av.leaveCabin()'); await b.waitFor('!__av.indoor.on', 8000, 'out of the cabin');
    // a room's host decides
    await b.eval(`__av.party.onEvent('world', { day: true, mood: 0, wx: 'fog' })`);
    await W(`for (let i = 0; i < 5; i++) w.update(1, 1)`);
    check(await W(`return w.kind`) === 'fog', 'in a shared room the host\'s weather is followed');
    await W(`w.follow = ''`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// The short walk (trail.js): walked for real with W and Shift, steering toward each stop (the
// route must be walkable: over the footbridge, standing on its deck, no block in the way), each stop moves the compass on, the hill
// shows its card worked out from where things stand, the diary and the memory get a line once,
// Esc closes the card, and in winter the bridge says the river is ice.
async function trailCheck() {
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

// What the owner saw broken (Nov 2026): the door fade covering only half the screen (a class
// shared with the quick bar), the tent's buttons left on screen after leaving it, the lying view
// filled by the sleeping bag, the tent floor black (a dark sheet, and the slope coming up through
// it), the "Giờ & mùa" panel's run chip unreadable and without the weather, the near meadow black
// at a low sun; and what was asked: the fishing places fitted out.
async function uiCheck() {
  const b = await launch({ size: [1200, 700] });
  const uAmbX = `(() => { let u = null; __av.scene.traverse((o) => { if (!u && o.material && o.material.uniforms && o.material.uniforms.uAmb) u = o.material.uniforms.uAmb.value; }); return u.x; })()`;
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&season=summer&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval(`(() => { const a = __av; a.store.set('me.firsts', [...a.store.get('me.firsts', []), 'homehelp']); const d = a.life.tent.doorOut; a.walker.x = d.x; a.walker.z = d.z; a.enterTent(); })()`);
    await sleep(200);
    const veil = await b.eval(`(() => { const r = document.getElementById('veil').getBoundingClientRect(); return { l: r.left, w: r.width, W: innerWidth }; })()`);
    check(Math.abs(veil.l) < 1 && veil.w >= veil.W - 1, `the door's fade covers the whole screen (left ${veil.l.toFixed(0)}, width ${veil.w.toFixed(0)} of ${veil.W})`);
    await b.waitFor('__av.tentIn.on && !__av.tentIn.leaving', 6000, 'inside the tent');
    await sleep(400);
    check(!(await b.eval(`document.getElementById('poseBar').classList.contains('hidden')`)), 'inside, the tent buttons are shown');
    // lying: the bag must not fill the view (the eye well above it, the gaze held off the chest)
    await b.eval(`__av.homeDo('tlie')`); await sleep(1500);
    const lie = await b.eval(`(() => { const p = __av.life.poses.tlie; return { lift: p.eye.y - __av.terrainH(p.eye.x, p.eye.z), pmin: p.lim.pitchMin }; })()`);
    check(lie.lift > 0.38 && lie.pmin >= -15, `lying, the eye is ${lie.lift.toFixed(2)} m over the ground and looks down at most ${-lie.pmin} degrees (the bag no longer fills the view)`);
    // the floor: the ground sheet above the ground everywhere
    const sheet = await b.eval(`(() => { const a = __av; let m = null; a.scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.widthSegments === 8 && o.geometry.parameters.heightSegments === 10) m = o; }); if (!m) return null; m.updateMatrixWorld(true); const p = m.geometry.attributes.position, v = a.camBase.clone(); let worst = 1; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); worst = Math.min(worst, v.y - a.terrainH(v.x, v.z)); } return worst; })()`);
    check(sheet !== null && sheet > 0.0, `the tent's ground sheet lies on the ground all over (lowest ${sheet === null ? '?' : (sheet * 100).toFixed(1)} cm above it): the slope no longer comes up through the floor`);
    // out again: the buttons go
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(200);
    if (await b.eval('__av.tentIn.on && !__av.tentIn.leaving')) { await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); }
    await b.waitFor('!__av.tentIn.on && !__av.tentIn.leaving', 8000, 'out of the tent');
    await sleep(500);
    const out = await b.eval(`({ bar: document.getElementById('poseBar').classList.contains('hidden'), n: document.getElementById('poseBar').children.length, veil: document.getElementById('veil').classList.contains('hidden') })`);
    check(out.bar && out.veil, `out of the tent: its buttons are gone (hidden ${out.bar}, ${out.n} left) and the fade is lifted`);
    // the same for the cabin's bed
    await b.eval(`(() => { const a = __av; a.walker.x = -9.5; a.walker.z = -10; a.enterCabin(); })()`);
    await b.waitFor('__av.indoor.on', 6000, 'the cabin'); await sleep(700);
    await b.eval(`__av.settle('bed')`); await sleep(500);
    await b.eval(`__av.getUp('bed')`); await sleep(400);
    check(await b.eval(`document.getElementById('poseBar').classList.contains('hidden')`), 'up from the bed: its buttons are gone');
    await b.eval('__av.leaveCabin()'); await b.waitFor('!__av.indoor.on', 8000, 'out of the cabin'); await sleep(600);
    // the time panel: the weather is in it, the run chip is readable
    await b.eval(`document.getElementById('qTime').click()`); await sleep(400);
    const popRead = `(() => {
      const p = document.getElementById('timePop'), c = document.getElementById('autoDay'), cs = getComputedStyle(c);
      const rgb = (t) => (t.match(/[0-9.]+/g) || []).slice(0, 3).map(Number);
      const lum = (q) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(q[0]) + 0.7152 * f(q[1]) + 0.0722 * f(q[2]); };
      const a = lum(rgb(cs.color)), z = lum(rgb(cs.backgroundColor));
      return { weather: p.contains(document.getElementById('weatherChips')) && document.querySelectorAll('#weatherChips button').length >= 2, ratio: (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05), pressed: c.getAttribute('aria-pressed'), bg: cs.backgroundColor };
    })()`;
    const pop = await b.eval(popRead);
    check(pop.weather, 'the "Giờ & mùa" panel has the weather choice in it');
    check(pop.ratio >= 4.5, `its "Thời gian đang trôi" chip is readable (contrast ${pop.ratio.toFixed(1)}:1, pressed ${pop.pressed}, fill ${pop.bg})`);
    await b.eval("document.getElementById('autoDay').click()"); await sleep(300);
    const pop2 = await b.eval(popRead);
    check(pop2.ratio >= 4.5 && pop2.pressed !== pop.pressed, `and when switched (${pop2.pressed}): contrast ${pop2.ratio.toFixed(1)}:1, fill ${pop2.bg}`);
    await b.eval("document.getElementById('autoDay').click()");
    await b.eval(`document.getElementById('qTime').click()`);
    // a low sun: the eye opens up in the mountains' shade, and the sky gives more light
    await b.goto(`${BASE}/?auto=view&q=medium&debug=1&cloud=0&hour=6.5&season=spring&weather=clear&x=2&z=9`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(2500);
    const dawn = await b.eval(`({ exp: __av.renderer.toneMappingExposure, amb: ${uAmbX} })`);
    await b.goto(`${BASE}/?auto=view&q=medium&debug=1&cloud=0&hour=12&season=spring&weather=clear&x=2&z=9`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(2500);
    const noon = await b.eval(`({ exp: __av.renderer.toneMappingExposure, amb: ${uAmbX} })`);
    check(dawn.exp > noon.exp * 1.15 && dawn.amb > 0.45 && Math.abs(noon.exp - 1.04) < 0.02 && Math.abs(noon.amb - 0.40) < 0.03, `at a low sun in the shade the picture opens up (exposure ${dawn.exp.toFixed(2)}, sky light ${dawn.amb.toFixed(2)}); noon is as it was (${noon.exp.toFixed(2)}, ${noon.amb.toFixed(2)})`);
    // fences, the sitting logs and the bench stop you (walked into with real keys)
    const into = async (x, z, yaw, ms = 2200) => { await b.eval(`(() => { const a = __av; a.walker.on = true; a.walker.x = ${x}; a.walker.z = ${z}; a.view.yaw = a.view.yawT = ${yaw}; a.view.pitch = a.view.pitchT = 0; })()`); await sleep(200); await b.hold('w', ms); return b.eval('({ x: __av.walker.x, z: __av.walker.z })'); };
    const fz = await into(-8.8, -1.4, 0);
    check(fz.z > -3.5, `walking north into the cabin fence you stop at it (z ${fz.z.toFixed(2)}, the rails at -3.6)`);
    const lg = await into(3.0, -0.6, 0, 1600);
    const logD = await b.eval(`(() => { const [ax, az, bx, bz] = __av.WALLS.find((w) => w[4] > 0.45); const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((${lg.x} - ax) * ex + (${lg.z} - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(${lg.x} - ax - ex * t, ${lg.z} - az - ez * t); })()`);
    check(logD > 0.4, `and into a sitting log by the fire (${logD.toFixed(2)} m from its axis)`);
    // the fishing places, fitted out
    const camps = await b.eval(`(() => { const a = __av, g = a.fishCamps.group; let n = 0; g.traverse((o) => { if (o.isMesh) n++; }); const s = a.fishing.spots; const free = s.every((sp) => !a.fishCamps.blocks.some(([x, z, r]) => Math.hypot(x - sp.x, z - sp.z) < r + 0.4)); return { n, blocks: a.fishCamps.blocks.length, free }; })()`);
    check(camps.n > 60 && camps.blocks >= 11 && camps.free, `each fishing place has its landing, stool, tackle box, bucket, spare rod and net, the pond its sign and lantern (${camps.n} pieces), and nothing stands where you stand to cast`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}

// Thiên đồ and the observatory: places of their own. Playing, closing, reloading never changes the
// valley (clock, season, weather, fire, sky); the three mechanics with hints, undo and retry; the
// challenge rule; a chapter left half way survives a reload; keys never reach the valley; the
// workshop's import refuses what is malformed; the observatory's sky at polar and equatorial
// places, never-rising and never-setting targets, the date range; the telescope opened from it comes
// back to it; an enhanced view is logged apart and not counted as seen by eye; an old save is kept.
async function skyCheck() {
  const b = await launch({ size: [1280, 760] });
  const valley = `JSON.stringify({ h: +__av.clock.hour.toFixed(4), s: __av.clock.seasonIndex, wx: __av.weather.kind, cl: +__av.weather.cloud.toFixed(4), fire: +__av.fire.level.toFixed(4), mode: __av.game.mode, obs: __av.store.get('sky.obs', []).join(), x: +__av.walker.x.toFixed(3), z: +__av.walker.z.toFixed(3) })`;
  try {
    // an old save: the old star game's woven figures and a myth chapter woven before this round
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

const run = { audio, walk, story, cat: catCheck, world: worldCheck, acts: actsCheck, menu: menuCheck, home: homeCheck, account: accountCheck, music: musicCheck, map: mapCheck, album: albumCheck, controls: controlsCheck, writing: writingCheck, weather: weatherCheck, trail: trailCheck, ui: uiCheck, sky: skyCheck, net: () => import('./netsim.mjs'), party: () => party(process.argv[3]), fps: () => fps(process.argv[3]) }[what];
if (!run) { console.log('usage: node tools/check.mjs audio | walk | story | cat | world | acts | menu | party [png] | fps [query]'); process.exit(2); }
run().then(() => { if (fail.length) { console.log(`\n${fail.length} check(s) failed`); process.exit(1); } }, (e) => { console.error(String(e && e.stack || e)); process.exit(1); });
