// The photo album (album.js): P keeps the 3D view in IndexedDB (not the save), with a thumbnail
// that is not blank, where and when; captions save themselves; stars and the star filter; delete
// asks twice; a full album refuses and says why; nothing of it is in the save or a backup file.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function albumCheck() {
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
