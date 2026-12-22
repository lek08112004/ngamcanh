// Tuỳ chỉnh → Điều khiển: how dragging turns the view, and every key, changeable (core/controls.js).
// Also the guide's list of keys (#guideKeys) and every key named in the guide and the cards
// (kbd[data-act], and sentences such as "bấm E"), drawn from the same table so they always show the
// keys in use. Moved out of main.js; it owns its own nodes and asks main.js for nothing but two
// callbacks.
//
//   const ctl = createControlsUI({ onKeysChanged, afterSync });
//   ctl.box                 the panel, for the menu's "controls" host
//   ctl.syncKbd()           re-say every key in the guide and the cards
import { ACTIONS, keyOf, keyName, bind, resetKeys, label as actionLabel, look, withKeys } from '../core/controls.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/**
 * onKeysChanged(): a key was rebound or the keys were reset (main.js redraws its buttons' key hints)
 * afterSync(): after the guide's sentences were re-said (main.js redraws the story card)
 */
export function createControlsUI({ onKeysChanged = () => {}, afterSync = () => {} } = {}) {
  const box = el('div', 'm-keys');
  box.id = 'controlsBox';
  let rebinding = '';
  const msg = () => document.getElementById('keysMsg');

  function render() {
    box.textContent = '';
    const lookRow = el('div', 'dock-row');
    const lab = el('label', 'label', 'Độ nhạy khi kéo'); lab.htmlFor = 'lookSpeed';
    const r = el('input'); r.type = 'range'; r.id = 'lookSpeed'; r.min = '40'; r.max = '250'; r.value = String(Math.round(look.speed * 100));
    r.setAttribute('aria-valuetext', `${r.value} %`);
    r.addEventListener('input', () => { look.speed = Number(r.value) / 100; r.setAttribute('aria-valuetext', `${r.value} %`); });
    const inv = el('button', 'chip'); inv.type = 'button'; inv.id = 'lookInvert';
    const syncInv = () => { inv.setAttribute('aria-pressed', String(look.invert)); inv.textContent = look.invert ? 'Đảo trục dọc: bật' : 'Đảo trục dọc: tắt'; };
    inv.addEventListener('click', () => { look.invert = !look.invert; syncInv(); });
    syncInv();
    lookRow.append(lab, r, inv);
    const note = el('p', 'fineprint'); note.id = 'keysMsg'; note.setAttribute('aria-live', 'polite');
    const table = el('dl', 'keys-table');
    for (const [a] of ACTIONS) {
      const dt = el('dt');
      const b = el('button', 'chip key-chip', rebinding === a ? 'Bấm phím mới…' : keyName(keyOf(a)));
      b.type = 'button'; b.dataset.action = a;
      b.setAttribute('aria-label', `${actionLabel(a)}: phím ${keyName(keyOf(a))}. Bấm để đổi`);
      if (rebinding === a) { b.classList.add('listening'); b.setAttribute('aria-live', 'polite'); }
      b.addEventListener('click', () => { rebinding = rebinding === a ? '' : a; render(); focusKey(a); });
      dt.append(b);
      table.append(dt, el('dd', '', actionLabel(a)));
    }
    const fixed = el('p', 'fineprint', 'Cố định: Esc đóng lớp trên cùng (bảng, sách, đứng dậy); phím mũi tên đi bộ và lật trang; 1–6 sáu việc với Choco (lúc khác 1–5 đổi sắc trời); ? mở Hướng dẫn. Kéo chuột hoặc vuốt để nhìn quanh, cuộn hoặc chụm hai ngón để phóng to. Trong kính thiên văn và Đài mô phỏng, phím của chúng là cố định.');
    const reset = el('button', 'chip', '↺ Khôi phục phím và độ nhạy mặc định'); reset.type = 'button'; reset.id = 'keysReset';
    reset.addEventListener('click', () => {
      resetKeys(); look.speed = 1; look.invert = false; rebinding = '';
      render(); renderGuideKeys(); syncKbd(); onKeysChanged();
      msg().textContent = 'Đã về mặc định';
    });
    box.append(lookRow, note, table, fixed, reset);
  }
  const focusKey = (a) => { const b = box.querySelector(`[data-action="${a}"]`); if (b) b.focus(); };

  // while a key is being chosen, the next key press is taken here and nowhere else (Esc cancels)
  addEventListener('keydown', (e) => {
    if (!rebinding) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const a = rebinding;
    rebinding = '';
    const key = e.key.toLowerCase();
    const r = key === 'escape' ? { ok: false, text: 'Đã thôi, phím giữ nguyên' } : bind(a, key);
    onKeysChanged();
    render(); renderGuideKeys(); syncKbd();
    msg().textContent = r.text;
    focusKey(a);
  }, { capture: true });

  /** the guide's list of keys (Sổ tay → Hướng dẫn), from the same table */
  function renderGuideKeys() {
    const dl = document.getElementById('guideKeys');
    if (!dl) return;
    dl.textContent = '';
    const row = (k, text) => { const dt = el('dt'); for (const part of k) dt.append(el('kbd', '', part), ' '); dl.append(dt, el('dd', '', text)); };
    row([keyName(keyOf('forward')), keyName(keyOf('left')), keyName(keyOf('back')), keyName(keyOf('right'))], `đi bộ (hoặc phím mũi tên); giữ ${keyName(keyOf('run'))} để chạy`);
    for (const [a, text] of ACTIONS) if (!['forward', 'back', 'left', 'right', 'run'].includes(a)) row([keyName(keyOf(a))], text);
    row(['Esc'], 'đóng lớp trên cùng: bảng, sách, đứng dậy, ra khỏi nhà hay lều');
    row(['1', '6'], 'sáu việc với Choco khi menu của nó đang mở (lúc khác 1–5 đổi sắc trời)');
    row(['?'], 'mở hướng dẫn này');
  }

  /** every key named in the guide and the cards (index.html marks them data-act) shows the key in use */
  const written = new Map();     // each sentence of the guide as written (with the default keys)
  function syncKbd() {
    for (const kb of document.querySelectorAll('kbd[data-act]')) kb.textContent = keyName(keyOf(kb.dataset.act));
    for (const root of document.querySelectorAll('.howto, #homeTip')) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.parentElement && n.parentElement.closest('kbd, #guideKeys')) continue;
        if (!written.has(n)) written.set(n, n.nodeValue);
        const t = withKeys(written.get(n));
        if (n.nodeValue !== t) n.nodeValue = t;
      }
    }
    afterSync();
  }

  render();
  renderGuideKeys();
  syncKbd();
  return { box, syncKbd, renderGuideKeys };
}
