// "Hình của bạn", in the shipyard of Thuyền Mây: draw a figure of your own to sew on the sail. Place
// stars on a patch of night, give them a size and a tint, join them, name the figure and write its
// little story. Save, edit, duplicate, delete; export to a file and import one back. Said plainly on
// the page: these are imagined figures, not official constellations. Nothing is sent anywhere.
//
// Kept in the save (store.js, voyage.works): at most MAX_WORKS figures, each a compact JSON string
// { id, n: name, s: story, st: [[x, y, size, tint], ...] (x, y in 0..1000), e: [[a, b], ...], t }.
// Text is plain (textContent only, control characters removed) and capped; an import is checked
// against the same shape and limits, and anything else is refused with the reason. The file's app
// name is still 'aurora-vale-atlas', so files exported from the old star game open here.
const MAX_WORKS = 20, MAX_STARS = 40, MAX_LINES = 60, NAME_MAX = 40, STORY_MAX = 500;
const TINTS = [['#fff6e2', 'Trắng ấm'], ['#ffd98a', 'Vàng'], ['#ffb27a', 'Cam'], ['#b9d2ff', 'Xanh']];
const SIZES = [['Nhỏ', 2.2], ['Vừa', 3.6], ['Sáng', 5.2]];
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls)
    e.className = cls;
  if (text !== undefined)
    e.textContent = text;
  return e;
};
const btn = (text, cls = 'voy-btn') => {
  const b = el('button', cls, text);
  b.type = 'button';
  return b;
};
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').slice(0, max);

/** a work checked against the shape and the limits, or null */
export function validWork(w) {
  if (!w || typeof w !== 'object') return null;
  if (!Array.isArray(w.st) || !Array.isArray(w.e) || w.st.length > MAX_STARS || w.e.length > MAX_LINES) return null;
  const st = [];
  for (const s of w.st) {
    if (!Array.isArray(s) || s.length !== 4 || !s.every(Number.isFinite)) return null;
    st.push([Math.round(Math.min(1000, Math.max(0, s[0]))), Math.round(Math.min(1000, Math.max(0, s[1]))), Math.min(2, Math.max(0, s[2] | 0)), Math.min(3, Math.max(0, s[3] | 0))]);
  }
  const e = [];
  for (const l of w.e) {
    if (!Array.isArray(l) || l.length !== 2 || !l.every(Number.isInteger) || l[0] === l[1] || l.some((i) => i < 0 || i >= st.length)) return null;
    e.push([l[0], l[1]]);
  }
  return { id: clean(w.id, 16) || Date.now().toString(36), n: clean(w.n, NAME_MAX), s: clean(w.s, STORY_MAX), st, e,
    t: Number.isFinite(w.t) ? w.t : Date.now() };
}
export const loadWorks = (store) => store.get('voyage.works', []).map((t) => {
  try {
    return validWork(JSON.parse(t));
  } catch (e) {
    return null;
  }
}).filter(Boolean);
/** the import of a file's text: { works, added, refused } (never more than MAX_WORKS in all) */
export function importWorks(text, have) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { error: 'Tệp không phải JSON.' }; }
  if (!data || data.app !== 'aurora-vale-atlas' || data.v !== 1 || !Array.isArray(data.works))
    return { error: 'Tệp không phải bản xuất các hình vẽ của Aurora Vale.' };
  const out = have.slice();
  let added = 0, refused = 0;
  for (const raw of data.works.slice(0, 200)) {
    const w = validWork(raw);
    if (!w || JSON.stringify(w).length > 3200) {
      refused++;
      continue;
    }
    if (out.some((x) => x.id === w.id)) w.id = (Date.now() + added).toString(36) + 'i';
    if (out.length >= MAX_WORKS) {
      refused++;
      continue;
    }
    out.push(w);
    added++;
  }
  return { works: out, added, refused };
}

/** the drawing table, built into `root`; onChange after every save */
export function createWorkshop({ root, store, say, onChange }) {
  const save = (list) => {
    store.set('voyage.works', list.slice(0, MAX_WORKS).map((w) => JSON.stringify(w)));
    onChange();
  };
  let works = loadWorks(store);
  let cur = null;                 // the work being edited (a copy)
  let tool = 'star', size = 1, tint = 0, sel = -1, dirty = false;
  const box = el('div', 'ws');
  root.append(box);
  root.prepend(el('p', 'voy-note', 'Hình tưởng tượng của riêng bạn, không phải chòm sao chính thức. Nó nằm trong tiến trình của bạn, không gửi cho ai; muốn chia sẻ thì xuất ra tệp. Hình nào có ít nhất hai sao thì thêu được lên buồm, không tốn dầu.'));

  function list() {
    cur = null;
    box.textContent = '';
    const bar = el('div', 'ws-row');
    const add = btn('Tác phẩm mới', 'voy-btn primary');
    add.disabled = works.length >= MAX_WORKS;
    add.addEventListener('click', () => edit({ id: Date.now().toString(36), n: '', s: '', st: [], e: [], t: Date.now() }));
    const exp = btn('Xuất tất cả');
    exp.disabled = !works.length;
    exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ app: 'aurora-vale-atlas', v: 1, works }, null, 1)], { type: 'application/json' });
      const a = el('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hinh-buom.json';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      say(`Đã xuất ${works.length} tác phẩm ra tệp hinh-buom.json.`);
    });
    const imp = btn('Nhập từ tệp…');
    const file = el('input');
    file.type = 'file';
    file.accept = 'application/json,.json';
    file.className = 'hidden';
    imp.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 200000) {
        say('Tệp quá lớn (hơn 200 kB): không nhập.');
        return;
      }
      const r = importWorks(await f.text(), works);
      if (r.error) {
        say(r.error);
        return;
      }
      works = r.works;
      save(works);
      list();
      say(`Đã nhập ${r.added} tác phẩm${r.refused ? `, bỏ qua ${r.refused} (sai cấu trúc, quá lớn hoặc đã đủ ${MAX_WORKS})` : ''}.`);
    });
    bar.append(add, exp, imp, file);
    box.append(bar, el('p', 'voy-note', `${works.length}/${MAX_WORKS} tác phẩm. Mỗi tác phẩm tối đa ${MAX_STARS} sao, ${MAX_LINES} đường.`));
    const grid = el('div', 'ws-grid');
    for (const w of works) {
      const t = el('div', 'ws-tile');
      const cv = el('canvas');
      cv.width = 220;
      cv.height = 140;
      cv.setAttribute('aria-hidden', 'true');
      paint(cv, w, -1);
      t.append(cv, el('b', '', w.n || '(chưa đặt tên)'), el('small', '', `${w.st.length} sao · ${w.e.length} đường`));
      const row = el('div', 'ws-row');
      const ed = btn('Sửa');
      ed.addEventListener('click', () => edit(JSON.parse(JSON.stringify(w))));
      const dup = btn('Nhân bản');
      dup.disabled = works.length >= MAX_WORKS;
      dup.addEventListener('click', () => {
        const c = { ...JSON.parse(JSON.stringify(w)), id: Date.now().toString(36), n: clean(`${w.n} (bản sao)`, NAME_MAX), t: Date.now() };
        works.push(c);
        save(works);
        list();
        say('Đã nhân bản.');
      });
      const del = btn('Xoá');
      del.addEventListener('click', () => {
        if (del.dataset.sure !== '1') {
          del.dataset.sure = '1';
          del.textContent = 'Bấm lần nữa để xoá';
          setTimeout(() => {
            if (del.isConnected) {
              del.dataset.sure = '';
              del.textContent = 'Xoá';
            }
          }, 3000);
          return;
        }
        works = works.filter((x) => x.id !== w.id);
        save(works);
        list();
        say('Đã xoá.');
      });
      row.append(ed, dup, del);
      t.append(row);
      grid.append(t);
    }
    box.append(grid);
  }

  let cv = null;
  function edit(w) {
    cur = w;
    sel = -1;
    dirty = false;
    box.textContent = '';
    const wrap = el('div', 'ws-edit');
    cv = el('canvas', 'ws-canvas');
    cv.width = 900;
    cv.height = 600;
    cv.tabIndex = 0;
    cv.setAttribute('aria-label', 'Vùng trời của tác phẩm: chạm để đặt sao hoặc chọn hai sao để nối');
    const side = el('div', 'ws-side');
    const toolRow = el('div', 'ws-row');
    toolRow.setAttribute('role', 'group');
    toolRow.setAttribute('aria-label', 'Công cụ');
    const tools = [['star', 'Đặt sao'], ['line', 'Nối'], ['erase', 'Xoá sao / đường']].map(([id, t]) => {
      const b = btn(t, 'voy-btn chip');
      b.addEventListener('click', () => {
        tool = id;
        sel = -1;
        sync();
      });
      toolRow.append(b);
      return [id, b];
    });
    const sizeRow = el('div', 'ws-row');
    sizeRow.setAttribute('aria-label', 'Độ sáng (trang trí)');
    const sizeBtns = SIZES.map(([t], k) => {
      const b = btn(t, 'voy-btn chip');
      b.addEventListener('click', () => {
        size = k;
        if (sel >= 0) {
          cur.st[sel][2] = k;
          dirty = true;
        }
        sync();
      });
      sizeRow.append(b);
      return b;
    });
    const tintRow = el('div', 'ws-row');
    tintRow.setAttribute('aria-label', 'Sắc màu (trang trí)');
    const tintBtns = TINTS.map(([c, t], k) => {
      const b = btn(t, 'voy-btn chip');
      b.style.borderColor = c;
      b.addEventListener('click', () => {
        tint = k;
        if (sel >= 0) {
          cur.st[sel][3] = k;
          dirty = true;
        }
        sync();
      });
      tintRow.append(b);
      return b;
    });
    const nameIn = el('input', 'ws-name');
    nameIn.maxLength = NAME_MAX;
    nameIn.placeholder = 'Tên chòm sao của bạn';
    nameIn.value = cur.n;
    const storyIn = el('textarea', 'ws-story');
    storyIn.maxLength = STORY_MAX;
    storyIn.rows = 5;
    storyIn.placeholder = 'Câu chuyện ngắn của nó (chữ thường, tối đa 500 ký tự)';
    storyIn.value = cur.s;
    nameIn.addEventListener('input', () => {
      cur.n = clean(nameIn.value, NAME_MAX);
      dirty = true;
    });
    storyIn.addEventListener('input', () => {
      cur.s = clean(storyIn.value, STORY_MAX);
      dirty = true;
      count.textContent = `${storyIn.value.length}/${STORY_MAX}`;
    });
    const count = el('small', '', `${cur.s.length}/${STORY_MAX}`);
    const info = el('p', 'voy-note');
    const row = el('div', 'ws-row');
    const sv = btn('Lưu', 'voy-btn primary'), cancel = btn('Về danh sách');
    sv.addEventListener('click', () => {
      const v = validWork(cur);
      if (!v) {
        say('Tác phẩm không hợp lệ.');
        return;
      }
      const i = works.findIndex((x) => x.id === v.id);
      if (i >= 0) works[i] = v; else {
        if (works.length >= MAX_WORKS) {
          say(`Đã đủ ${MAX_WORKS} tác phẩm.`);
          return;
        }
        works.push(v);
      }
      save(works);
      dirty = false;
      say(`Đã lưu "${v.n || 'chưa đặt tên'}".`);
    });
    cancel.addEventListener('click', () => {
      if (dirty && cancel.dataset.sure !== '1') {
        cancel.dataset.sure = '1';
        cancel.textContent = 'Chưa lưu: bấm lần nữa để bỏ';
        return;
      }
      list();
    });
    row.append(sv, cancel);
    side.append(el('span', 'ws-label', 'Công cụ'), toolRow, el('span', 'ws-label', 'Độ sáng (trang trí)'), sizeRow, el('span', 'ws-label', 'Sắc màu (trang trí)'), tintRow, el('span', 'ws-label', 'Tên'), nameIn, el('span', 'ws-label', 'Câu chuyện'), storyIn, count, info, row);
    wrap.append(cv, side);
    box.append(wrap);
    const sync = () => {
      for (const [id, b] of tools) b.setAttribute('aria-pressed', String(id === tool));
      sizeBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === size)));
      tintBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === tint)));
      info.textContent = `${cur.st.length}/${MAX_STARS} sao · ${cur.e.length}/${MAX_LINES} đường. ${tool === 'star' ? 'Chạm vào chỗ trống để đặt sao; chạm vào sao để chọn (đổi cỡ, màu).' : tool === 'line' ? 'Chọn hai sao để nối; chọn lại một đường đã có để gỡ.' : 'Chạm vào sao để xoá nó (và các đường của nó), hoặc gần một đường để xoá đường.'}`;
      paint(cv, cur, sel);
    };
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 1000, y = ((e.clientY - r.top) / r.height) * 1000;
      const near = cur.st.findIndex(([sx, sy]) => Math.hypot((sx - x) * r.width / 1000, (sy - y) * r.height / 1000) < (e.pointerType === 'touch' ? 24 : 14));
      if (tool === 'star') {
        if (near >= 0) {
          sel = near;
          size = cur.st[near][2];
          tint = cur.st[near][3];
        } else if (cur.st.length >= MAX_STARS) say(`Tối đa ${MAX_STARS} sao.`);
        else {
          cur.st.push([Math.round(x), Math.round(y), size, tint]);
          sel = cur.st.length - 1;
          dirty = true;
        }
      } else if (tool === 'line') {
        if (near < 0) { sel = -1; } else if (sel < 0 || sel === near) sel = sel === near ? -1 : near;
        else {
          const k = cur.e.findIndex(([a, b]) => (a === sel && b === near) || (a === near && b === sel));
          if (k >= 0) {
            cur.e.splice(k, 1);
            say('Đã gỡ đường.');
          } else if (cur.e.length >= MAX_LINES) say(`Tối đa ${MAX_LINES} đường.`);
          else {
            cur.e.push([sel, near]);
            say('Đã nối.');
          }
          sel = near;
          dirty = true;
        }
      } else if (tool === 'erase') {
        if (near >= 0) {
          cur.st.splice(near, 1);
          cur.e = cur.e.filter((l) => !l.includes(near)).map(([a, b]) => [a > near ? a - 1 : a, b > near ? b - 1 : b]);
          sel = -1;
          dirty = true;
          say('Đã xoá sao.');
        } else {
          // the nearest line within a few pixels
          let best = -1, bd = 12;
          cur.e.forEach(([a, b], k) => {
            const [ax, ay] = cur.st[a], [bx, by] = cur.st[b];
            const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
            const d = Math.hypot((ax + ex * t - x) * r.width / 1000, (ay + ey * t - y) * r.height / 1000);
            if (d < bd) {
              bd = d;
              best = k;
            }
          });
          if (best >= 0) {
            cur.e.splice(best, 1);
            dirty = true;
            say('Đã xoá đường.');
          }
        }
      }
      sync();
    });
    sync();
  }
  list();
}

/** draw a work on a canvas (sel: the chosen star) */
function paint(cv, w, sel) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#121a3a');
  bg.addColorStop(1, '#0a0f24');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(201,161,94,0.25)';
  g.lineWidth = 1;
  g.strokeRect(4, 4, W - 8, H - 8);
  const P = ([x, y]) => [x / 1000 * W, y / 1000 * H];
  const k = Math.min(W, H) / 600;
  g.strokeStyle = 'rgba(233,201,138,0.8)';
  g.lineWidth = Math.max(1, 1.8 * k);
  for (const [a, b] of w.e) {
    const [x0, y0] = P(w.st[a]), [x1, y1] = P(w.st[b]);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  w.st.forEach((s, i) => {
    const [x, y] = P(s), r = SIZES[s[2]][1] * k * 1.4, c = TINTS[s[3]][0];
    const h = g.createRadialGradient(x, y, 0, x, y, r * 3.5);
    h.addColorStop(0, c + 'aa');
    h.addColorStop(1, c + '00');
    g.fillStyle = h;
    g.beginPath();
    g.arc(x, y, r * 3.5, 0, 6.283);
    g.fill();
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, 6.283);
    g.fill();
    if (i === sel) {
      g.strokeStyle = '#9fd0ff';
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(x, y, r + 8, 0, 6.283);
      g.stroke();
      g.setLineDash([]);
    }
  });
}
