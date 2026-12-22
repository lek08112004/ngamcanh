// The writing book (writing.js): a new piece, typed text saved by itself (plain text), back after
// a reload, renamed, deleted after asking, the limit, not in the save, keys stay in the text.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function writingCheck() {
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
