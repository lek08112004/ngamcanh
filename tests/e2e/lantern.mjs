// "Thả đèn trời" (skylantern.js): refused by day, in the cabin and in the rain, each with its reason; after
// dark the menu's card opens the wish, typing does not walk, the lantern rises and drifts ahead with the
// eyes following it, the others answer; the wish is plain text in the save and in the journal, the diary
// and the memory get one line, twelve wishes at most, and the sky empties again.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function lanternCheck() {
  const b = await launch({ size: [1200, 760] });
  const open = async (q) => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&${q}`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(500); };
  const ask = `(() => { __av.openWish(true); return [document.getElementById('wishBox').classList.contains('hidden'), document.getElementById('toast').textContent]; })()`;
  const card = (label) => `[...document.querySelectorAll('.m-card')].find((c) => /Thả đèn trời/.test(c.textContent) && [...c.querySelectorAll('button')].some((x) => x.textContent.includes('${label}')))`;
  try {
    await open('hour=11&season=summer&weather=clear');
    let r = await b.eval(ask);
    check(r[0] && /còn sáng/.test(r[1]), `by day it is not let go ("${r[1]}")`);
    await b.key('keyDown', 'x'); await b.key('keyUp', 'x'); await sleep(400);
    check(await b.eval(`!!${card('Tua tới đêm')}`), 'the menu offers to run the clock to the night instead');
    await open('hour=22.5&season=summer&weather=rain'); await sleep(300);
    r = await b.eval(ask);
    check(r[0] && /mưa/.test(r[1]), `in the rain neither ("${r[1]}")`);

    await open('hour=22.5&season=summer&weather=clear');
    await b.key('keyDown', 'x'); await b.key('keyUp', 'x'); await sleep(400);
    await b.eval(`[...${card('Thả đèn')}.querySelectorAll('button')].pop().click()`); await sleep(300);
    const at = await b.eval(`[document.activeElement.id, __av.walker.x, __av.walker.z, __av.skyLamps.count]`);
    await b.key('keyDown', 'w'); await sleep(500); await b.key('keyUp', 'w');
    const still = await b.eval(`[__av.walker.x, __av.walker.z]`);
    check(at[0] === 'wishText' && Math.hypot(still[0] - at[1], still[1] - at[2]) < 0.05, 'the wish has the keyboard: W writes, it does not walk');
    await b.eval(`(() => { const t = document.getElementById('wishText'); t.value = 'Mong <b>mẹ</b> khoẻ'; })()`);
    await b.key('keyDown', 'Enter'); await b.key('keyUp', 'Enter'); await sleep(300);
    const a0 = await b.eval(`(() => { const l = __av.skyLamps.mine; return l && [l.y, l.x, l.z, __av.view.pitch]; })()`);
    await sleep(14000);
    const a1 = await b.eval(`(() => { const l = __av.skyLamps.mine; return [l.y, l.x, l.z, __av.view.pitch, __av.skyLamps.count]; })()`);
    check(a0 && a1[0] - a0[0] > 3 && Math.hypot(a1[1] - a0[1], a1[2] - a0[2]) > 3, `it rises and drifts away (${(a1[0] - a0[0]).toFixed(1)} m up, ${Math.hypot(a1[1] - a0[1], a1[2] - a0[2]).toFixed(1)} m off)`);
    check(a1[3] > a0[3] + 5, `your eyes go up with it (${a0[3].toFixed(0)}° to ${a1[3].toFixed(0)}°)`);
    check(a1[4] > 1, `others answer from the valley (${a1[4]} in the air)`);
    await b.waitFor(`__av.store.get('me.firsts', []).includes('lantern')`, 9000, 'the first to be kept');
    const s = await b.eval(`[__av.store.get('me.wishes'), __av.story.log.filter((l) => l.startsWith('i:')), __av.story.done.has('lantern')]`);
    check(s[0].length === 1 && /\|1\|Mong b mẹ \/b khoẻ$/.test(s[0][0]) && s[1].join() === 'i:1' && s[2], `the wish is kept as plain text, one diary line, the day's page turned ("${s[0][0]}")`);
    await b.eval(`__av.openJournal(true, 'mine')`); await sleep(300);
    check(await b.eval(`/Mong b mẹ/.test(document.getElementById('wishList').textContent) && /đèn trời/.test(document.getElementById('memoryList').textContent) && !document.querySelector('#wishList b')`), 'the journal shows the wish and the memory');
    await b.eval(`document.querySelector('#wishList button').click()`);
    check(await b.eval(`__av.store.get('me.wishes').length === 0 && !document.getElementById('wishEmpty').hidden`), 'a wish can be taken out of the journal');
    await b.eval(`(() => { __av.openJournal(false); for (let i = 0; i < 14; i++) { __av.skyLamps.clear(); __av.openWish(true); document.getElementById('wishText').value = 'w' + i; __av.letGo(); } })()`);
    const w = await b.eval(`__av.store.get('me.wishes').map((x) => x.split('|')[2])`);
    check(w.length === 12 && w[11] === 'w13', `twelve wishes at most, the oldest goes (${w[0]} … ${w[11]})`);
    check(await b.eval(`(() => { const l = __av.skyLamps; for (let i = 0; i < 160; i++) l.update(1, 0.2, 0, 800); return l.count === 0 && !l.group.visible && l.mine === null; })()`), 'the sky empties again and nothing is drawn');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
