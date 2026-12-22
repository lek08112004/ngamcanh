// "Sổ viết": your own writing — stories, letters, anything — at the cabin table or from the menu.
// Plain text only (shown through textContent and a textarea, never as HTML). Each piece: a title
// and its text, saved by itself a moment after you stop typing (and when the book is closed or the
// page is hidden), with a line saying whether it is saved. Rename, delete (asked twice), download
// as a .txt file. Kept in this browser's IndexedDB (idb.js, `writings`): not in the save document,
// not in the cloud copy, never sent to anyone in a shared room. At most MAX pieces of LIMIT letters.
import { idb, idbReason } from '../core/idb.js';

export const MAX_WRITINGS = 50;
export const LIMIT = 20000;
const TITLE = 80;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls = 'chip') => { const b = el('button', cls, text); b.type = 'button'; return b; };
const clean = (t, n) => String(t || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, n);
const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const day = (t) => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);

/** ctx: { toast(text), firstTime(id, line) } */
export function createWriting(ctx) {
  const root = el('div', 'write-box hidden');
  root.id = 'writeBox';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'writeTitle');
  const card = el('div', 'glass write-card');
  const head = el('div', 'write-head');
  const title = el('h2', '', 'Sổ viết'); title.id = 'writeTitle';
  const add = btn('+ Bài mới'); add.id = 'writeNew';
  const close = btn('Đóng · Esc'); close.id = 'writeClose';
  const exp = btn('Xuất tất cả'); exp.id = 'writeExport'; exp.title = 'Tải về một tệp chứa mọi bài (để chuyển sang máy khác hoặc giữ lâu dài)';
  const imp = btn('Nhập…'); imp.id = 'writeImport'; imp.title = 'Đưa vào các bài từ một tệp đã xuất';
  const impIn = el('input'); impIn.type = 'file'; impIn.accept = '.json,application/json'; impIn.hidden = true; impIn.id = 'writeImportFile';
  head.append(title, add, exp, imp, impIn, close);
  const list = el('ol', 'write-list');
  const ed = el('div', 'write-ed');
  const tLab = el('label', 'acct-lab', 'Tiêu đề'); tLab.htmlFor = 'writeT';
  const tIn = el('input', 'write-t'); tIn.id = 'writeT'; tIn.type = 'text'; tIn.maxLength = TITLE; tIn.placeholder = 'Chưa đặt tên';
  const area = el('textarea', 'write-area'); area.id = 'writeBody'; area.maxLength = LIMIT; area.placeholder = 'Viết ở đây. Chữ được lưu tự động.'; area.setAttribute('aria-label', 'Nội dung');
  const state = el('p', 'write-state'); state.id = 'writeState'; state.setAttribute('aria-live', 'polite');
  const row = el('div', 'write-row');
  const dl = btn('Tải về .txt'); dl.id = 'writeDl';
  const del = btn('Xoá bài…'); del.id = 'writeDel';
  row.append(state, dl, del);
  ed.append(tLab, tIn, area, row);
  const foot = el('p', 'fineprint', `Chỉ là chữ thuần. Lưu trong bộ nhớ của trình duyệt này: không gửi lên mây, không đi theo file sao lưu tiến trình, không gửi cho người cùng phòng. Tối đa ${MAX_WRITINGS} bài, mỗi bài ${LIMIT.toLocaleString('vi-VN')} ký tự. Tải về .txt để giữ lâu dài.`);
  card.append(head, list, ed, foot);
  root.append(card);
  document.body.append(root);

  let open = false, ret = null, cur = null, timer = 0, dirty = false, saving = null, items = [];

  async function load() {
    try { items = (await idb.all('writings')).sort((a, b) => b.updated - a.updated); } catch (e) { items = []; state.textContent = `Không mở được sổ: ${idbReason(e)}`; }
  }
  function renderList() {
    list.textContent = '';
    if (!items.length) list.append(el('li', 'write-empty', 'Chưa có bài nào.'));
    for (const w of items) {
      const li = el('li');
      const b = btn('', `write-item${cur && cur.id === w.id ? ' on' : ''}`);
      b.append(el('b', '', w.title || 'Chưa đặt tên'), el('span', '', `${day(w.updated)} · ${words(w.text)} chữ`));
      b.addEventListener('click', async () => { await flush(); select(w.id); });
      li.append(b);
      list.append(li);
    }
  }
  function select(id) {
    cur = items.find((w) => w.id === id) || null;
    ed.hidden = !cur;
    if (cur) { tIn.value = cur.title; area.value = cur.text; state.textContent = `Đã lưu lúc ${hhmm(cur.updated)} · ${words(cur.text)} chữ`; }
    renderList();
  }
  async function create() {
    await flush();
    if (items.length >= MAX_WRITINGS) { state.textContent = `Sổ đã đủ ${MAX_WRITINGS} bài. Xoá bớt một bài để viết bài mới.`; return; }
    const now = Date.now();
    const w = { id: now, created: now, updated: now, title: '', text: '' };
    try { await idb.put('writings', w); } catch (e) { state.textContent = `Chưa tạo được bài mới: ${idbReason(e)}`; return; }
    items.unshift(w);
    select(w.id);
    tIn.focus();
    ctx.firstTime('write', 'Trang đầu tiên trong Sổ viết của bạn');
  }
  /** write what is on screen now (if anything changed); resolves when it is on disk */
  function flush() {
    clearTimeout(timer); timer = 0;
    if (!cur || !dirty) return saving || Promise.resolve();
    dirty = false;
    cur.title = clean(tIn.value, TITLE).replace(/\s+/g, ' ').trim();
    cur.text = clean(area.value, LIMIT);
    cur.updated = Date.now();
    const w = { ...cur };
    state.textContent = 'Đang lưu…';
    saving = idb.put('writings', w).then(() => {
      if (cur && cur.id === w.id && !dirty) state.textContent = `Đã lưu lúc ${hhmm(w.updated)} · ${words(w.text)} chữ`;
      items.sort((a, b) => b.updated - a.updated);
      renderList();
    }).catch((e) => {
      dirty = true;                       // what is on screen is still there; it will be tried again
      state.textContent = `Chưa lưu được (${idbReason(e)}). Chữ vẫn còn trên màn hình: tải về .txt để giữ`;
    }).finally(() => { saving = null; });
    return saving;
  }
  const changed = () => { dirty = true; state.textContent = 'Chưa lưu…'; clearTimeout(timer); timer = setTimeout(flush, 800); };
  tIn.addEventListener('input', changed);
  area.addEventListener('input', changed);
  tIn.addEventListener('blur', flush);
  area.addEventListener('blur', flush);
  addEventListener('visibilitychange', () => { if (document.hidden && open) flush(); });
  addEventListener('pagehide', () => { if (open) flush(); });
  add.addEventListener('click', create);
  dl.addEventListener('click', async () => {
    if (!cur) return;
    await flush();
    const blob = new Blob([`${cur.title || 'Chưa đặt tên'}\n\n${cur.text}\n`], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(cur.title || 'bai-viet').replace(/[\\/:*?"<>|]+/g, '').slice(0, 40) || 'bai-viet'}.txt`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  let armed = 0;
  del.addEventListener('click', async () => {
    if (!cur) return;
    if (Date.now() > armed) { armed = Date.now() + 4000; del.textContent = `Xoá "${(cur.title || 'Chưa đặt tên').slice(0, 20)}" thật?`; setTimeout(() => { del.textContent = 'Xoá bài…'; }, 4000); return; }
    armed = 0; del.textContent = 'Xoá bài…';
    const id = cur.id;
    clearTimeout(timer); dirty = false;
    try { await idb.del('writings', id); } catch (e) { state.textContent = `Chưa xoá được: ${idbReason(e)}`; return; }
    items = items.filter((w) => w.id !== id);
    cur = null;
    select(items[0] ? items[0].id : -1);
    ctx.toast('Đã xoá bài viết');
  });
  /* export and import: one JSON file of every piece (plain text), to move to another device or keep */
  exp.addEventListener('click', async () => {
    await flush();
    await load();
    const data = { app: 'aurora-vale-writing', v: 1, exported: new Date().toISOString(), items: items.map(({ title, text, created, updated }) => ({ title, text, created, updated })) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `aurora-vale-so-viet-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    state.textContent = `Đã xuất ${items.length} bài`;
  });
  imp.addEventListener('click', () => impIn.click());
  impIn.addEventListener('change', async () => {
    const f = impIn.files && impIn.files[0];
    impIn.value = '';
    if (!f) return;
    const r = await importText(f.size > 3 * 1024 * 1024 ? null : await f.text());
    state.textContent = r.text;
    await load(); select(cur ? cur.id : items[0] ? items[0].id : -1); state.textContent = r.text;
  });
  close.addEventListener('click', () => api.close());
  root.addEventListener('click', (e) => { if (e.target === root) api.close(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...root.querySelectorAll('button, input, textarea')].filter((x) => x.offsetParent !== null);
    const i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });

  /**
   * take pieces from an exported file (text). Checked: the file's kind and version, each piece's
   * shape and length; pieces already here (same creation time and title) are skipped; no more than
   * MAX_WRITINGS in all. Resolves { ok, added, skipped, text }.
   */
  async function importText(text) {
    if (text === null) return { ok: false, added: 0, text: 'Tệp quá lớn (hơn 3 MB): không phải tệp xuất của Sổ viết' };
    let data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, added: 0, text: 'Tệp này không đọc được (không phải JSON)' }; }
    if (!data || data.app !== 'aurora-vale-writing' || data.v !== 1 || !Array.isArray(data.items)) return { ok: false, added: 0, text: 'Đây không phải tệp xuất của Sổ viết' };
    await load();
    const have = new Set(items.map((w) => `${w.created}|${w.title}`));
    let added = 0, skipped = 0, bad = 0, full = 0;
    let id = Date.now();
    for (const it of data.items.slice(0, 500)) {
      if (!it || typeof it.text !== 'string' || typeof it.title !== 'string') { bad++; continue; }
      const created = Number.isFinite(it.created) ? it.created : id;
      const w = { id: ++id, created, updated: Number.isFinite(it.updated) ? it.updated : created, title: clean(it.title, TITLE).replace(/\s+/g, ' ').trim(), text: clean(it.text, LIMIT) };
      if (have.has(`${w.created}|${w.title}`)) { skipped++; continue; }
      if (items.length + added >= MAX_WRITINGS) { full++; continue; }
      try { await idb.put('writings', w); } catch (e) { return { ok: added > 0, added, text: `Dừng ở bài thứ ${added + 1}: ${idbReason(e)}` }; }
      have.add(`${w.created}|${w.title}`); added++;
    }
    const parts = [`Đã nhập ${added} bài`];
    if (skipped) parts.push(`bỏ qua ${skipped} bài đã có`);
    if (full) parts.push(`${full} bài không vào được vì sổ đã đủ ${MAX_WRITINGS} bài`);
    if (bad) parts.push(`${bad} mục hỏng`);
    return { ok: true, added, text: parts.join(', ') };
  }

  const api = {
    importText,
    get open() { return open; },
    async show() {
      if (open) return;
      open = true; ret = document.activeElement;
      root.classList.remove('hidden');
      document.body.classList.add('dialog-open');
      await load();
      select(items[0] ? items[0].id : -1);
      if (!items.length) state.textContent = '';
      (cur ? area : add).focus();
    },
    async close() {
      if (!open) return;
      await flush();
      open = false;
      root.classList.add('hidden');
      document.body.classList.remove('dialog-open');
      if (ret && document.contains(ret)) ret.focus({ preventScroll: true });
    },
    flush,
  };
  return api;
}
