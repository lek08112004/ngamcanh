// The photo album: pictures taken in the valley (P, or "Chụp ảnh"), kept in this browser's
// IndexedDB (idb.js, store `photos`), never in the save document and never uploaded anywhere.
// Each photo: the picture (JPEG), a small thumbnail, when, the season and the part of the day,
// the place, a caption you write (plain text), a star. The album can show only the starred ones,
// download a picture, delete one (asked twice). At most MAX photos; if the browser's storage is
// nearly full the album says so instead of failing quietly.
//
// The picture is the 3D view only: the interface (buttons, cards, the name over Choco) is HTML on
// top of it and is never in a photo.
import { idb, usage, idbReason } from '../core/idb.js';

export const MAX_PHOTOS = 60;
const CAPTION = 140;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls = 'chip') => { const b = el('button', cls, text); b.type = 'button'; return b; };
const toBlob = (canvas, type, q) => new Promise((res) => canvas.toBlob((b) => res(b), type, q));
const cleanCaption = (t) => String(t || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CAPTION);
const when = (t) => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** ctx: { toast(text), reason: () => ({ season, part, place }) } */
export function createAlbum(ctx) {
  /**
   * Keep what the 3D canvas shows now. Resolves { ok, id?, text }. Called right after a frame
   * was drawn (the drawing buffer is not kept, so later it would be blank). `where`: { season, part, place }.
   */
  async function capture(canvas, where = ctx.reason()) {
    let full, thumb;
    try {
      // both copies are taken now, before anything waits: the drawing buffer is gone after this task
      const t = document.createElement('canvas');
      const k = 320 / canvas.width;
      t.width = 320; t.height = Math.max(1, Math.round(canvas.height * k));
      t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
      const pf = toBlob(canvas, 'image/jpeg', 0.9), pt = toBlob(t, 'image/jpeg', 0.8);
      [full, thumb] = await Promise.all([pf, pt]);
    } catch (e) { return { ok: false, text: 'Không chụp được khung hình này' }; }
    if (!full || !thumb) return { ok: false, text: 'Không chụp được khung hình này' };
    try {
      const all = await idb.all('photos');
      if (all.length >= MAX_PHOTOS) return { ok: false, full, text: `Album đã đủ ${MAX_PHOTOS} ảnh. Xoá bớt vài ảnh để chụp thêm (ảnh này được tải về máy thay vì vào album)` };
      const u = await usage();
      if (u && u.quota && u.used + full.size * 2 > u.quota * 0.9) return { ok: false, full, text: 'Bộ nhớ của trình duyệt gần đầy, ảnh được tải về máy thay vì vào album' };
      const at = Date.now();
      await idb.put('photos', { id: at, at, w: canvas.width, h: canvas.height, season: where.season, part: where.part, place: where.place, caption: '', fav: false, full, thumb });
      return { ok: true, id: at, text: `Đã cất vào album (${all.length + 1}/${MAX_PHOTOS}) · mở trong Sổ tay → Album ảnh` };
    } catch (e) {
      return { ok: false, full, text: `Không cất được vào album (${idbReason(e)}), ảnh được tải về máy` };
    }
  }

  /* ---- the album dialog ---- */
  const root = el('div', 'album-box hidden');
  root.id = 'albumBox';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'albumTitle');
  const card = el('div', 'glass album-card');
  const head = el('div', 'album-head');
  const title = el('h2', '', 'Album ảnh'); title.id = 'albumTitle';
  const favOnly = btn('Chỉ ảnh yêu thích'); favOnly.setAttribute('aria-pressed', 'false'); favOnly.id = 'albumFavOnly';
  const close = btn('Đóng · Esc'); close.id = 'albumClose';
  const exp = btn('Xuất album'); exp.id = 'albumExport'; exp.title = 'Tải về một tệp chứa mọi ảnh, chú thích và dấu yêu thích';
  const imp = btn('Nhập…'); imp.id = 'albumImport';
  const impIn = el('input'); impIn.type = 'file'; impIn.accept = '.json,application/json'; impIn.hidden = true; impIn.id = 'albumImportFile';
  head.append(title, favOnly, exp, imp, impIn, close);
  const grid = el('ol', 'album-grid');
  const foot = el('p', 'fineprint album-foot');
  card.append(head, grid, foot);
  root.append(card);
  document.body.append(root);
  let open = false, urls = [], ret = null, onlyFav = false;

  function release() { for (const u of urls) URL.revokeObjectURL(u); urls = []; }
  async function render() {
    release();
    grid.textContent = '';
    let list = [];
    try { list = (await idb.all('photos')).sort((a, b) => b.at - a.at); } catch (e) { grid.append(el('li', 'album-empty', `Không mở được album: ${idbReason(e)}`)); return; }
    const shown = onlyFav ? list.filter((p) => p.fav) : list;
    if (!shown.length) grid.append(el('li', 'album-empty', onlyFav ? 'Chưa có ảnh nào được đánh dấu yêu thích.' : 'Album còn trống. Bấm P (hoặc Chụp ảnh) để cất khung hình đang thấy vào đây.'));
    for (const p of shown) {
      const li = el('li', 'album-item');
      li.dataset.id = String(p.id);
      const img = el('img');
      const u = URL.createObjectURL(p.thumb); urls.push(u);
      img.src = u; img.alt = p.caption || `Ảnh chụp ${p.place}, ${p.part}, ${p.season}`;
      img.width = 320; img.height = Math.round(320 * p.h / p.w);
      const meta = el('p', 'album-meta', `${when(p.at)} · ${p.place} · ${p.part}, ${p.season}`);
      const cap = el('input', 'album-cap');
      cap.type = 'text'; cap.maxLength = CAPTION; cap.placeholder = 'Viết chú thích…'; cap.value = p.caption || '';
      cap.setAttribute('aria-label', 'Chú thích ảnh');
      let tm = 0;
      const saveCap = async () => { clearTimeout(tm); const c = cleanCaption(cap.value); if (c === (p.caption || '')) return; p.caption = c; try { await idb.put('photos', p); cap.dataset.saved = '1'; } catch (e) { ctx.toast(`Chưa lưu được chú thích: ${idbReason(e)}`); } };
      cap.addEventListener('input', () => { cap.dataset.saved = ''; clearTimeout(tm); tm = setTimeout(saveCap, 700); });
      cap.addEventListener('blur', saveCap);
      const row = el('div', 'album-row');
      const star = btn(p.fav ? '★ Yêu thích' : '☆ Yêu thích');
      star.setAttribute('aria-pressed', String(!!p.fav));
      star.addEventListener('click', async () => { p.fav = !p.fav; try { await idb.put('photos', p); } catch (e) { ctx.toast(idbReason(e)); } star.textContent = p.fav ? '★ Yêu thích' : '☆ Yêu thích'; star.setAttribute('aria-pressed', String(p.fav)); if (onlyFav && !p.fav) render(); });
      const dl = btn('Tải về');
      dl.addEventListener('click', () => download(p.full, `aurora-vale-${p.at}.jpg`));
      const del = btn('Xoá');
      let armed = 0;
      del.addEventListener('click', async () => {
        if (Date.now() > armed) { armed = Date.now() + 4000; del.textContent = 'Xoá thật?'; setTimeout(() => { del.textContent = 'Xoá'; }, 4000); return; }
        try { await idb.del('photos', p.id); } catch (e) { ctx.toast(`Chưa xoá được: ${idbReason(e)}`); return; }
        render();
      });
      row.append(star, dl, del);
      li.append(img, meta, cap, row);
      grid.append(li);
    }
    const uu = await usage();
    foot.textContent = `${list.length}/${MAX_PHOTOS} ảnh · lưu trong bộ nhớ của trình duyệt này, không gửi lên mây và không đi theo file sao lưu tiến trình.${uu && uu.quota ? ` Trang đang dùng khoảng ${(uu.used / 1048576).toFixed(1)} MB.` : ''} Xoá dữ liệu trang web của trình duyệt sẽ xoá cả album; tải ảnh về để giữ lâu dài.`;
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /* export and import: one file with every photo (as data inside the file, for download only; it is
     never put in the save or in localStorage), its caption and star */
  const b64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  async function exportAll() {
    const list = (await idb.all('photos')).sort((a, b) => a.at - b.at);
    const items = [];
    for (const p of list) items.push({ at: p.at, w: p.w, h: p.h, season: p.season, part: p.part, place: p.place, caption: p.caption, fav: !!p.fav, full: await b64(p.full), thumb: await b64(p.thumb) });
    return { app: 'aurora-vale-album', v: 1, exported: new Date().toISOString(), items };
  }
  /**
   * take photos from an exported file (text). Checked: kind and version; each picture a JPEG or PNG
   * data URL under 5 MB; captions cleaned; photos already here (same time) skipped; at most
   * MAX_PHOTOS in all; stops (and says so) when the browser's storage runs short.
   */
  async function importText(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, added: 0, text: 'Tệp này không đọc được (không phải JSON)' }; }
    if (!data || data.app !== 'aurora-vale-album' || data.v !== 1 || !Array.isArray(data.items)) return { ok: false, added: 0, text: 'Đây không phải tệp xuất của Album ảnh' };
    let have = [];
    try { have = await idb.all('photos'); } catch (e) { return { ok: false, added: 0, text: `Không mở được album: ${idbReason(e)}` }; }
    const times = new Set(have.map((p) => p.at));
    let added = 0, skipped = 0, bad = 0, full = 0;
    const toBlobUrl = async (u) => { if (typeof u !== 'string' || !/^data:image\/(jpeg|png);base64,/.test(u) || u.length > 5 * 1024 * 1024 * 1.4) return null; const r = await fetch(u); const bl = await r.blob(); return bl.size > 0 && bl.size <= 5 * 1024 * 1024 ? bl : null; };
    for (const it of data.items.slice(0, 200)) {
      if (!it || !Number.isFinite(it.at)) { bad++; continue; }
      if (times.has(it.at)) { skipped++; continue; }
      if (have.length + added >= MAX_PHOTOS) { full++; continue; }
      const fullB = await toBlobUrl(it.full), thumbB = await toBlobUrl(it.thumb);
      if (!fullB || !thumbB) { bad++; continue; }
      const u = await usage();
      if (u && u.quota && u.used + fullB.size * 2 > u.quota * 0.9) return { ok: added > 0, added, text: `Dừng sau ${added} ảnh: bộ nhớ của trình duyệt gần đầy` };
      const rec = { id: it.at, at: it.at, w: Math.max(1, Math.min(10000, Number(it.w) || 1)), h: Math.max(1, Math.min(10000, Number(it.h) || 1)), season: cleanCaption(it.season).slice(0, 20), part: cleanCaption(it.part).slice(0, 20), place: cleanCaption(it.place).slice(0, 40), caption: cleanCaption(it.caption), fav: !!it.fav, full: fullB, thumb: thumbB };
      try { await idb.put('photos', rec); } catch (e) { return { ok: added > 0, added, text: `Dừng sau ${added} ảnh: ${idbReason(e)}` }; }
      times.add(it.at); added++;
    }
    const parts = [`Đã nhập ${added} ảnh`];
    if (skipped) parts.push(`bỏ qua ${skipped} ảnh đã có`);
    if (full) parts.push(`${full} ảnh không vào được vì album đã đủ ${MAX_PHOTOS}`);
    if (bad) parts.push(`${bad} mục hỏng hoặc không phải ảnh`);
    return { ok: true, added, text: parts.join(', ') };
  }
  exp.addEventListener('click', async () => {
    exp.disabled = true; foot.textContent = 'Đang gói ảnh…';
    try {
      const data = await exportAll();
      download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `aurora-vale-album-${new Date().toISOString().slice(0, 10)}.json`);
      foot.textContent = `Đã xuất ${data.items.length} ảnh vào một tệp. Giữ tệp này để chuyển album sang máy khác.`;
    } catch (e) { foot.textContent = `Chưa xuất được: ${idbReason(e)}`; }
    exp.disabled = false;
  });
  imp.addEventListener('click', () => impIn.click());
  impIn.addEventListener('change', async () => {
    const f = impIn.files && impIn.files[0];
    impIn.value = '';
    if (!f) return;
    if (f.size > 300 * 1024 * 1024) { ctx.toast('Tệp quá lớn để là một album xuất từ đây'); return; }
    const r = await importText(await f.text());
    await render();
    foot.textContent = r.text;
    ctx.toast(r.text);
  });
  favOnly.addEventListener('click', () => { onlyFav = !onlyFav; favOnly.setAttribute('aria-pressed', String(onlyFav)); render(); });
  close.addEventListener('click', () => api.close());
  root.addEventListener('click', (e) => { if (e.target === root) api.close(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...root.querySelectorAll('button, input')];
    const i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });

  const api = {
    capture, download, exportAll, importText,
    get open() { return open; },
    async show() { if (open) return; open = true; ret = document.activeElement; root.classList.remove('hidden'); document.body.classList.add('dialog-open'); close.focus(); await render(); },
    close() {
      if (!open) return;
      open = false;
      for (const c of grid.querySelectorAll('.album-cap')) c.blur();
      root.classList.add('hidden');
      document.body.classList.remove('dialog-open');
      grid.textContent = '';
      release();
      if (ret && document.contains(ret)) ret.focus({ preventScroll: true });
    },
  };
  return api;
}
