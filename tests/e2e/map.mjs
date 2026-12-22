// The map (map.js): opens with L, the marks are where the world has them, labels do not sit on
// each other, choosing a place points the compass and moves nobody, Esc closes and gives the focus back.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function mapCheck() {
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
