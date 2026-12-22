// The valley as yours and the quiet things to do: the save (old saves, display settings, the
// separate reset), tea by the fire, the rocking chair, decorations, favourite views, the valley's
// name; and the picture's plumbing: the quality ladder, the lens pass left out when its aperture
// is shut, the shader warm-up, and what happens when the graphics card drops the page.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function worldCheck() {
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
