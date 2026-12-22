// Living in the cabin and the tent (dwelling.js): the door does not move the clock; each place to
// settle is offered where it is and only when you face it; you look round within its limits;
// reading lying down and closing the book keep you lying; one bookmark everywhere; tea at each
// step and stopped at each step; notes (plain text, limits, edit, delete, export/import); the
// tent (in, lie, read, flap, lamp, out); resting (the hour, the season once); getting up onto a
// clear spot; Esc layer by layer; walking keys while reading; a reload while lying; phone width.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function homeCheck() {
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
