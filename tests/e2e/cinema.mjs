// "Phim" (js/cinema/, js/app/screening.js): the menu shows the films; one runs with the screen to itself,
// changes hour, season and weather, cuts from shot to shot with a dissolve, and gives everything back
// exactly (place, gaze, clock, season, weather, fire, the animals, the save); keys belong to it; Esc ends
// it, from inside the cabin too; the opening plays once; recording makes a real video file; the frame
// pacer keeps to a whole divisor of the screen's rate.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

const STATE = `(() => { const a = __av, r = (v) => Math.round(v * 1000) / 1000; return JSON.stringify([a.camTarget.toArray().map(r), r(a.view.yawT), r(a.view.pitchT), a.clock.auto, a.clock.seasonIndex, a.clock.weights, a.weather.kind, a.weather.mode, a.walker.on, r(a.walker.x), r(a.walker.z), a.cat.inside, r(a.fire.level * 10) / 10 | 0]); })()`;

export default async function cinema() {
  const b = await launch({ size: [1200, 720] });
  const tap = async (k) => { await b.key('keyDown', k); await b.key('keyUp', k); };
  const open = async (q) => { await b.goto(`${BASE}/?q=low&cloud=0&debug=1&${q}`); await b.waitFor('!!window.__av', 60000, 'the page'); await sleep(500); };
  try {
    await open('auto=view&hour=10.5&season=summer&weather=clear');
    await tap('x'); await sleep(400);
    check(await b.eval(`[...document.querySelectorAll('.m-card')].some((c) => /Phim ngắn/.test(c.textContent))`), 'the menu has a card for the films');
    await b.eval(`[...document.querySelectorAll('.m-card')].find((c) => /Phim ngắn/.test(c.textContent)).querySelector('button.primary').focus()`);
    await tap('Escape'); await sleep(300);
    const before = await b.eval(STATE), saved = await b.eval(`JSON.stringify([__av.store.get('settings.season'), __av.store.get('sky.obs'), __av.story.log.length])`);

    await b.eval(`__av.film.play('year')`);
    await b.waitFor('__av.film.active', 5000, 'the film to start');
    await sleep(1300);
    let r = await b.eval(`[document.body.classList.contains('cinema'), getComputedStyle(document.getElementById('hud')).opacity, __av.clock.seasonIndex, document.querySelector('.cine-title h2').textContent, document.querySelector('.cine-bar.low').offsetHeight]`);
    check(r[0] && r[1] === '0' && r[2] === 0 && r[3] === 'Bốn mùa' && r[4] > 40, `it has the screen to itself: spring, a title, bars of ${r[4]} px`);
    const p0 = await b.eval('__av.camera.position.toArray()');
    await tap('w'); await sleep(900);
    const p1 = await b.eval('__av.camera.position.toArray()');
    check(Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > 0.05, 'the camera moves by itself');
    await b.eval(`__av.film.director.t = 99`); await sleep(250);
    r = await b.eval(`[__av.film.director.i, __av.clock.seasonIndex, Number(document.querySelector('.cine-still').style.opacity)]`);
    check(r[0] === 1 && r[1] === 1 && r[2] > 0.3, `a cut to summer, dissolving (${r[2]})`);
    await sleep(1800);
    check(await b.eval(`Number(document.querySelector('.cine-still').style.opacity) === 0 && document.querySelector('.cine-say').classList.contains('on')`), 'the dissolve ends and the line is shown');
    for (let i = 0; i < 2; i++) { await b.eval(`__av.film.director.next()`); await sleep(300); }
    r = await b.eval(`[__av.clock.seasonIndex, __av.weather.kind, __av.weather.snow]`);
    check(r[0] === 3 && r[1] === 'snow' && r[2] === 1, 'winter comes with its snow at once');
    await tap(' '); await sleep(200);
    const t0 = await b.eval('__av.film.director.t'); await sleep(500);
    check(await b.eval('__av.film.director.paused') && await b.eval('__av.film.director.t') === t0, 'Space holds it');
    await tap(' ');
    await tap('Escape'); await sleep(300);
    check(!await b.eval('__av.film.active') && await b.eval(STATE) === before, 'Esc ends it and everything is as it was');
    check(await b.eval(`JSON.stringify([__av.store.get('settings.season'), __av.store.get('sky.obs'), __av.story.log.length])`) === saved, 'nothing of it went into the save');

    await b.eval(`__av.cat.place(-4, 3, 0.5, 'sit', 99)`);
    await b.eval(`__av.film.play('day')`); await sleep(500);
    for (let i = 0; i < 3; i++) { await b.eval(`__av.film.director.next()`); await sleep(250); }
    r = await b.eval(`[__av.cat.x, __av.cat.z, Math.hypot(__av.camera.position.x - __av.cat.x, __av.camera.position.z - __av.cat.z)]`);
    check(Math.abs(r[0] - 15.55) < 0.5 && r[2] < 2, `Choco stands on its mark, the camera ${r[2].toFixed(1)} m away`);
    for (let i = 0; i < 12 && await b.eval('__av.film.director.i') < 10; i++) { await b.eval(`__av.film.director.next()`); await sleep(200); }
    await b.eval(`__av.film.director.t = 99`); await sleep(400);
    check(/thung lũng vẫn ở đây/.test(await b.eval(`document.querySelector('.cine-title').textContent`)), 'the last shot is followed by its closing words');
    await b.waitFor('!__av.film.active', 12000, 'the film to end by itself');
    r = await b.eval(`[__av.cat.x, __av.cat.z, __av.cat.scripted, __av.store.get('me.firsts').includes('film')]`);
    check(Math.hypot(r[0] + 4, r[1] - 3) < 1.5 && !r[2] && r[3], 'Choco is back where it was, and the first film is a memory');

    await b.eval(`__av.enterRoom()`); await sleep(400);
    await b.eval(`__av.film.play('night')`); await sleep(500);
    check(await b.eval('__av.film.active && !__av.indoor.on'), 'from inside the cabin it starts outdoors');
    await tap('Escape'); await sleep(300);

    const type = await b.eval(`(async () => { const m = await import('/js/cinema/cinema.js'); return m.videoType(); })()`);
    if (type) {
      await b.eval(`(() => { window.__file = null; const c = URL.createObjectURL; URL.createObjectURL = (o) => { window.__file = [o.size, o.type]; return c.call(URL, o); }; HTMLAnchorElement.prototype.click = function () { window.__name = this.download; }; })()`);
      await b.eval(`__av.film.play('night', true)`); await sleep(2500);
      check(await b.eval(`__av.film.director.recording() && !document.querySelector('.cine-rec').classList.contains('hidden')`), 'recording is shown');
      await b.eval(`(() => { const d = __av.film.director; d.film.shots.length && (window.__n = d.film.shots.length); })()`);
      for (let i = 0; i < 6; i++) { await b.eval(`__av.film.director.next()`); await sleep(350); }
      await b.waitFor('window.__file', 15000, 'the video file');
      const f = await b.eval('[...window.__file, window.__name]');
      check(f[0] > 50000 && /^video\//.test(f[1]) && /^aurora-vale-night\./.test(f[2]), `a video file: ${f[2]}, ${(f[0] / 1024).toFixed(0)} kB`);
    } else console.log('      this browser cannot record a canvas; the button is not offered');

    await open('hour=10&season=summer');
    await b.eval(`document.getElementById('btnView').click()`);
    await b.waitFor('__av.film.active', 5000, 'the opening');
    await sleep(500);
    const high = await b.eval('__av.camera.position.y');
    await b.waitFor('!__av.film.active', 14000, 'the opening to land');
    const low = await b.eval('[__av.camera.position.y, __av.camTarget.y]');
    check(high > low[0] + 5 && Math.abs(low[0] - low[1]) < 0.5, `the first entry comes down from above (${high.toFixed(1)} to ${low[0].toFixed(1)} m)`);
    await open('hour=10&season=summer');
    await b.eval(`document.getElementById('btnView').click()`); await sleep(700);
    check(!await b.eval('__av.film.active'), 'and only the first time');

    r = await b.eval(`(async () => { const { createPacer } = await import('/js/app/pacer.js'); const run = (hz, calm) => { const p = createPacer(calm); let n = 0; for (let i = 0; i < hz * 4; i++) if (p.due(1000 + i * 1000 / hz) && i >= hz * 3) n++; return n; }; return [run(60, true), run(144, true), run(240, true), run(144, false)]; })()`);
    check(r[0] === 60 && r[1] === 72 && r[2] === 60 && r[3] === 144, `frames drawn a second on 60, 144, 240 Hz screens: ${r.slice(0, 3).join(', ')}; with "Tối đa" on 144 Hz: ${r[3]}`);
    check(errorsOf(b).length === 0, `no console error ${errorsOf(b).slice(0, 2).join(' | ')}`);
  } finally { await b.close(); }
}
