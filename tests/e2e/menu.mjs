// The menu (menu.js, menucontent.js): every old control still reachable and working, nothing
// reaching the world while it is open, keyboard and focus, search, guiding without starting.
import { BASE, check, launch, sleep } from '../lib/harness.mjs';

export default async function menuCheck() {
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
    // winter: fishing goes on through the ice, except over the riffle
    await b.goto(`${BASE}/?auto=view&debug=1&cloud=0&hour=12&season=winter`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    await b.eval(`document.getElementById('qExplore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mtab-fish').click()`); await sleep(200);
    check(await b.eval(`/lỗ băng/.test(document.getElementById('mpane-fish').textContent) && [...document.querySelectorAll('#mpane-fish .m-list .m-btn')].map((x) => (x.disabled && x.title ? 'off' : 'on')).join() === 'off,on,on'`), 'in winter the fishing group offers the ice at the pool and the pond; the riffle is off, with the reason');
    // the interface size is a display setting: applied and kept
    await b.eval(`document.getElementById('mtab-settings').click(); document.getElementById('mset-help').click(); [...document.querySelectorAll('#mpane-settings .chip')].find((x) => x.textContent === 'Lớn').click()`); await sleep(200);
    check(await b.eval(`__av.store.get('settings.uiScale') === 1.12 && getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom').trim() === '1.12'`), 'the interface text size can be raised (kept per device)');
    await b.eval(`[...document.querySelectorAll('#mpane-settings .chip')].find((x) => x.textContent === 'Vừa').click()`);
    check(!b.logs.some((l) => /error|exception/i.test(l)), `no console errors${b.logs.filter((l) => /error|exception/i.test(l)).slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
