// The day's thread: pages turn when you really do the thing.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function story() {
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
    // seven books, plus the private books when private/ is present on this machine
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
