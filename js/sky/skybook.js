// The sky in the journal ("Bầu trời" tab): the observing log (telescope targets) and the myth lines,
// chapter by chapter: a drawn plate (plates.js), "Chuyện kể" and "Bầu trời thật", never mixed, and the
// sources. Everything is open from the start; a chapter opened is marked as read (sky.read).
import { store } from '../core/store.js';
import { MYTH_LINES } from './myths.js';
import { TARGETS, SKY_NIGHTS } from './astro.js';
import { TARGET_INFO, SKY_SOURCES } from './skyinfo.js';
import { consById } from './constellations.js';
import { drawPlate } from './plates.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SEASON = ['xuân', 'hạ', 'thu', 'đông'];

export function createSkyBook({ root, obsSum, mythSum, openScopeGuide }) {
  function markRead(lineId, ch) {
    const key = `${lineId}:${ch}`, r = store.get('sky.read', []);
    if (!r.includes(key)) store.set('sky.read', [...r, key]);
  }

  /* ---------- the journal tab ---------- */
  function render() {
    // the observing log
    const obs = store.get('sky.obs', []), first = store.get('sky.first', []);
    obsSum.textContent = `Những gì bạn đã tận mắt ngắm qua kính thiên văn trên đồi sau trại: ${obs.length}/${TARGETS.length}. Bầu trời trong kính được tính cho một đêm mô phỏng mỗi mùa (${SKY_NIGHTS.map((n) => n.label).join(', ')}) tại 68,4°B 23,6°Đ, gần Enontekiö; trời "trang trí" của thung lũng thì không trùng với nó. Mọi trang đều đọc được ngay.`;
    root.innerHTML = '';
    const ul = el('ul', 'obs-list');
    for (const t of TARGETS) {
      const li = el('li', obs.includes(t.id) ? 'seen' : '');
      const det = el('details');
      const sum = el('summary');
      sum.append(el('b', '', `${obs.includes(t.id) ? '◆' : '◇'} ${t.vi}`), el('small', '', t.group));
      const info = TARGET_INFO[t.id];
      const rec = first.find((x) => x.startsWith(t.id + '|'));
      det.append(sum,
        el('p', '', rec ? `Bạn ngắm lần đầu vào đêm mùa ${SEASON[Number(rec.split('|')[1])]}, khoảng ${rec.split('|')[2]} giờ.` : 'Chưa ngắm. Đến kính trên đồi sau trại khi trời tối.'),
        el('p', '', `Qua kính: ${info.eye}`), el('p', '', info.fact), el('p', 'fb-small', `Cách vẽ trong kính: ${info.draw}`));
      const src = el('ul', 'fb-src');
      for (const [n, u] of info.src) { const l = el('li'); const a = el('a', '', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; l.append(a); src.append(l); }
      det.append(src);
      li.append(det); ul.append(li);
    }
    const go = el('button', 'chip', 'Dẫn tới kính thiên văn'); go.type = 'button'; go.addEventListener('click', openScopeGuide);
    const methods = el('details', 'obs-methods');
    methods.append(el('summary', '', 'Cách tính bầu trời trong kính (và giới hạn của nó)'));
    for (const [n, u] of SKY_SOURCES) { const p = el('p', 'fb-small'); if (u) { const a = el('a', '', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; p.append(a); } else p.textContent = n; methods.append(p); }
    methods.append(el('p', 'fb-small', 'Vị trí sao lấy theo kỷ nguyên J2000, bỏ qua tuế sai (khoảng 0,35° tới năm 2026). Mặt Trăng chính xác khoảng 0,3°, hành tinh vài phút cung. Sao mờ nền, sao trong lòng các cụm, hình tinh vân và hố nhỏ trên Mặt Trăng là minh hoạ. Chân trời trong kính coi như phẳng ở 2° (không tính núi).'));
    root.append(ul, go, methods);

    // the myth lines
    const total = MYTH_LINES.reduce((s, l) => s + l.chapters.length, 0), read = store.get('sky.read', []);
    mythSum.textContent = `Ba tuyến truyện Hy Lạp, mỗi chương đi với một chòm sao: ${read.length}/${total} chương đã đọc. Đường nối các sao là cách người xưa vẽ hình, không phải các sao gần nhau thật.`;
    const box = document.getElementById('mythBook');
    box.innerHTML = '';
    for (const line of MYTH_LINES) {
      const sec = el('section', 'myth-line');
      sec.append(el('h4', '', line.vi), el('p', '', line.lead), el('p', 'fb-small', line.variant));
      const ol = el('ol', 'myth-chapters');
      line.chapters.forEach((c, i) => {
        const key = `${line.id}:${i}`, li = el('li', read.includes(key) ? 'seen' : ''), det = el('details'), sum = el('summary');
        li.id = `myth-${line.id}-${i}`;
        const state = el('small', '', `chòm ${consById(c.cons).name} · ${read.includes(key) ? 'đã đọc' : 'chưa đọc'}`);
        sum.append(el('b', '', `Chương ${i + 1}. ${c.title}`), state);
        const cv = el('canvas', 'myth-fig'); cv.width = 760; cv.height = 300;
        cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Tranh minh hoạ của chương và hình chòm ${consById(c.cons).name}`);
        det.addEventListener('toggle', () => { if (det.open) { drawPlate(cv, c); markRead(line.id, i); li.className = 'seen'; state.textContent = state.textContent.replace('chưa đọc', 'đã đọc'); } });
        det.append(sum, cv, el('h5', '', 'Chuyện kể'), ...c.tale.map((t) => el('p', '', t)), el('h5', '', 'Bầu trời thật'), ...c.sky.map((t) => el('p', '', t)));
        const src = el('ul', 'fb-src');
        for (const [n, u] of c.skysrc) { const l = el('li'); const a = el('a', '', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; l.append(a); src.append(l); }
        det.append(src);
        li.append(det);
        ol.append(li);
      });
      const srcs = el('ul', 'fb-src');
      for (const [n, u] of line.src) { const l = el('li'); const a = el('a', '', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; l.append(a); srcs.append(l); }
      sec.append(ol, el('p', '', line.ending), el('p', 'fb-small', 'Nguồn của chuyện kể (bản dịch tiếng Anh):'), srcs);
      box.append(sec);
    }
  }
  /** open one chapter's page (the tab is already shown) */
  function openChapter(lineId, ch) {
    const li = document.getElementById(`myth-${lineId}-${ch}`); if (!li) return;
    li.querySelector('details').open = true; requestAnimationFrame(() => li.scrollIntoView({ block: 'start' }));
  }
  return { render, openChapter };
}
