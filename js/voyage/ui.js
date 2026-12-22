// Everything of Thuyền Mây that is not the 3D picture: the few things shown while sailing, the
// harbour (title and voyages), the shipyard, ông Kim's notebook, the settings, and the pages that
// come up on the way. Real buttons, focus kept inside, one live line for screen readers.
import { REGIONS } from './data.js';
import { PAGES } from './story.js';
import { createWorkshop } from './workshop.js';
import { VIEWS as SIGHTS } from './gaze.js';
import { UPS, UP_COST, DYE_COST, SEW_COST, BELL, FLAME, nodesOf } from './rules.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls)
    e.className = cls;
  if (text !== undefined)
    e.textContent = text;
  return e;
};
const DYES = { plain: ['Nâu vỏ dà', '#8a4a34'], indigo: ['Chàm', '#35508a'], moss: ['Rêu', '#6d7a3a'], wheat: ['Lúa chín', '#dcb56a'],
  plum: ['Mận', '#7e4a76'], night: ['Đêm', '#2c3350'], rose: ['Hồng bến', '#cf7f7f'] };
const UP_TEXT = {
  sail: ['Bắt gió khoẻ hơn: mỗi bậc thêm 8% sức đẩy.'], keel: ['Lấy đà nhanh hơn khi lượn.'], lamp: [`Chứa nhiều lửa hơn: ${FLAME.join(' → ')}.`],
  wings: ['Lướt trên không lâu hơn, mỗi bậc thêm 0,6 giây.'], bell: [`Nghe thấy những thứ đang trốn từ xa hơn: ${BELL.join(' → ')} mét.`],
};

export function createUI({ P, store, figures, act, calm }) {
  const root = el('div', 'voy hidden');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Thuyền Mây');
  const live = el('p', 'voy-live');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  const veil = el('div', 'voy-veil');
  const veilText = el('p', '', 'Đang thả neo…');
  veil.append(veilText);
  /* sailing */
  const hud = el('div', 'voy-hud');
  const place = el('div', 'voy-place'), pName = el('b'), pGoal = el('span');
  place.append(pName, pGoal);
  const arc = el('div', 'voy-arc');
  arc.setAttribute('aria-hidden', 'true');
  const flame = el('div', 'voy-flame');
  const fRing = el('i'), fNum = el('span');
  flame.append(fRing, fNum);
  flame.setAttribute('role', 'img');
  const speed = el('div', 'voy-speed'), sNum = el('b'), sBar = el('i');
  speed.append(sNum, el('span', '', 'm/s'), sBar);
  const say = el('p', 'voy-say'), prompt = el('button', 'voy-prompt hidden');
  prompt.type = 'button';
  const bMenu = el('button', 'voy-round', '☰');
  bMenu.type = 'button';
  bMenu.setAttribute('aria-label', 'Tạm dừng và mở bến thuyền (Esc)');
  const bGaze = el('button', 'voy-round voy-look', 'Ngắm');
  bGaze.type = 'button';
  bGaze.setAttribute('aria-label', 'Dừng lại ngắm cảnh (V)');
  const touch = el('div', 'voy-touch'), stick = el('div', 'voy-stick'), knob = el('i'),
    bCarve = el('button', 'voy-big', 'Lượn'), bBell = el('button', 'voy-round', '🔔');
  stick.append(knob);
  bCarve.type = bBell.type = 'button';
  bBell.setAttribute('aria-label', 'Rung chuông (R)');
  touch.append(stick, bCarve, bBell);
  hud.append(place, arc, flame, speed, say, prompt, bMenu, bGaze, touch);
  /* panels */
  const panel = el('div', 'voy-panel hidden'), head = el('div', 'voy-head'), body = el('div', 'voy-body'),
    foot = el('div', 'voy-foot');
  panel.append(head, body, foot);
  /* looking round: drag, wheel or pinch on the picture; a bar that steps back when nothing is touched */
  const look = el('div', 'voy-gaze hidden'), gHead = el('div', 'voy-gaze-head'), gName = el('b'), gLine = el('p'), gSay = el('p', 'voy-say'),
    gBar = el('div', 'voy-gaze-bar'), gViews = el('div', 'voy-seg'), flashed = el('div', 'voy-flash');
  look.tabIndex = -1;
  gHead.append(gName, gLine);
  gViews.setAttribute('role', 'group');
  gViews.setAttribute('aria-label', 'Góc nhìn');
  look.append(gHead, gSay, gBar, flashed);
  root.append(hud, look, panel, veil, live);
  document.body.append(root);
  const btn = (text, f, cls = 'voy-btn') => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', f);
    return b;
  };
  const lines = (box, text) => { for (const t of text.split('\n\n')) box.append(el('p', '', t)); };
  let tab = 'voyages', sayT = 0, marks = [], back = null;

  for (const [id, t] of SIGHTS) {
    const b = btn(t, () => act.gazeView(id));
    b.dataset.view = id;
    gViews.append(b);
  }
  const gDark = btn('Trời đêm', () => act.gazeDark()), gGo = btn('', () => act.gazeEnd(), 'voy-btn primary');
  gBar.append(gViews, gDark, btn('Chụp ảnh', () => act.photo()), btn('Ẩn nút', () => bare(true)), gGo);
  let rest = 0;
  const fingers = new Map();
  function wake() {
    look.classList.remove('rest');
    clearTimeout(rest);
    rest = setTimeout(() => look.classList.add('rest'), 6000);
  }
  function bare(on) {
    look.classList.toggle('bare', on);
    if (on) look.focus({ preventScroll: true });
  }
  look.addEventListener('pointermove', (e) => {
    wake();
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (fingers.size === 1) act.gazeTurn(-dx * 0.005, dy * 0.004);
    else {
      const o = [...fingers.values()].find((v) => v !== f), was = Math.hypot(f.x - o.x, f.y - o.y), is = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (was > 10 && is > 10) act.gazeZoom(Math.log(was / is));
    }
    f.moved += Math.abs(dx) + Math.abs(dy);
    f.x = e.clientX;
    f.y = e.clientY;
  });
  look.addEventListener('pointerdown', (e) => {
    wake();
    if (e.target.closest('button')) return;
    look.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
  });
  for (const n of ['pointerup', 'pointercancel'])
    look.addEventListener(n, (e) => {
      const f = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      if (f && f.moved < 6 && look.classList.contains('bare')) bare(false);           // a tap brings the buttons back
    });
  look.addEventListener('wheel', (e) => act.gazeZoom(e.deltaY * 0.0012), { passive: true });
  look.addEventListener('keydown', wake);

  function tabs() {
    const bar = el('nav', 'voy-tabs');
    bar.setAttribute('aria-label', 'Bến thuyền');
    for (const [id, t] of [['voyages', 'Hải trình'], ['yard', 'Xưởng thuyền'], ['draw', 'Vẽ hình thêu'], ['book', 'Sổ của ông Kim'], ['how', 'Cách chơi'], ['set', 'Cài đặt']]) {
      const b = btn(t, () => {
        tab = id;
        harbour();
        panel.querySelector('.voy-tabs [aria-current]').focus();
      }, 'voy-tab');
      if (id === tab)
        b.setAttribute('aria-current', 'page');
      bar.append(b);
    }
    return bar;
  }
  /** a small chart of a region: stones, lamps, lines */
  function chart(R, S) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), N = nodesOf(R),
      xs = N.map((n) => n.x), zs = N.map((n) => n.z), x0 = Math.min(...xs) - 90, x1 = Math.max(...xs) + 90,
      z0 = Math.min(...zs) - 90, z1 = Math.max(...zs) + 90;
    s.setAttribute('viewBox', `${x0} ${z0} ${x1 - x0} ${z1 - z0}`);
    s.setAttribute('class', 'voy-chart');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', `Hải đồ ${R.name}: ${S.lit.size} trên ${R.lamps.length + 1} đèn đang sáng`);
    const put = (t, a) => {
        const e = document.createElementNS(NS, t);
        for (const k in a)
          e.setAttribute(k, a[k]);
        s.append(e);
      }, at = (id) => N.find((n) => n.id === id);
    for (const r of R.rocks) put('circle', { cx: r.x, cy: r.z, r: r.r, class: 'c-rock' });
    for (const k of S.links) {
      const [a, b] = k.split('-').map(at);
      put('line', { x1: a.x, y1: a.z, x2: b.x, y2: b.z, class: 'c-line' });
    }
    for (const n of N)
      put('circle', { cx: n.x, cy: n.z, r: n.id === 'great' ? 26 : 14, class: n.id === 'dock' || S.lit.has(n.id) ? 'c-lit' : 'c-dark' });
    return s;
  }
  const VIEWS = {
    voyages() {
      const c = P.counts(), grid = el('div', 'voy-regions');
      REGIONS.forEach((R, i) => {
        const open = P.open(i), S = R.last ? null : P.region(R.id), b = btn('', () => act.sail(i), 'voy-region');
        b.disabled = !open;
        const h = `linear-gradient(180deg, rgb(${R.sky.zen.map((v) => Math.round(255 * Math.min(1, Math.sqrt(v)))).join(',')}), rgb(${R.sky.hor.map((v) => Math.round(255 * Math.min(1, Math.sqrt(v) * 0.92))).join(',')}))`;
        b.style.backgroundImage = h;
        const t = el('span', 'voy-rtext');
        t.append(el('b', '', R.name), el('span', '', open ? R.line : R.last ? 'Mở khi cả sáu ngọn đèn lớn đều sáng.' : `Mở khi thắp được ngọn đèn lớn ở ${REGIONS[i - 1].name}.`));
        if (S && open) {
          t.append(el('small', '', `Đèn ${S.lit.size}/${R.lamps.length + 1} · Vòng sáng ${S.rings.size}/${R.ringCount} · Giỏ trôi ${S.crates.size}/${R.crates.length} · Trang sổ ${S.pages.size}/3`));
          b.append(chart(R, S));
        } else if (R.last && P.done)
          t.append(el('small', '', 'Đã tới ngọn hải đăng đầu tiên.'));
        b.append(t);
        grid.append(b);
      });
      body.append(el('p', 'voy-sum', `${c.great}/6 đèn lớn · ${c.lamps} ngọn đang sáng · ${c.left} giọt dầu sao trong kho`), grid);
    },
    yard() {
      const c = P.counts(), u = P.ups(), up = el('div', 'voy-list');
      body.append(el('p', 'voy-sum', `Dầu sao: còn ${c.left} trên ${c.earned} giọt đã gom. Vòng sáng và giỏ trôi cho 1 giọt, đèn lớn cho 3. Gom đủ thì mua được hết, không sợ chọn nhầm.`));
      const redo = (id) => {
        harbour();
        const f = panel.querySelector(`[data-id="${id}"]`);
        if (f) f.focus();
      };
      for (const k in UPS) {
        const row = el('div', 'voy-row'), cost = UP_COST[u[k]], t = el('div');
        t.append(el('b', '', `${UPS[k]} · bậc ${u[k]}/3`), el('span', '', UP_TEXT[k][0]));
        const b = btn(cost === undefined ? 'Đã đủ' : `Nâng · ${cost} giọt`, () => {
          if (P.buyUp(k))
            act.refit();
          redo(`up-${k}`);
        });
        b.dataset.id = `up-${k}`;
        b.disabled = cost === undefined || c.left < cost;
        row.append(t, b);
        up.append(row);
      }
      const dy = el('div', 'voy-swatches');
      const own = P.dyes();
      for (const d in DYES) {
        const has = own.includes(d), b = btn(has ? DYES[d][0] : `${DYES[d][0]} · ${DYE_COST}`, () => {
          if (P.buyDye(d, DYE_COST))
            act.refit();
          redo(`dye-${d}`);
        }, 'voy-swatch');
        b.dataset.id = `dye-${d}`;
        b.style.setProperty('--dye', DYES[d][1]);
        b.setAttribute('aria-pressed', String(P.dye === d));
        b.disabled = !has && c.left < DYE_COST;
        dy.append(b);
      }
      const sw = el('div', 'voy-swatches'), have = P.sewn(), wear = P.wear();
      for (const f of figures) {
        const has = have.has(f.id), on = wear.includes(f.id),
          b = btn(has ? f.name : `${f.name} · ${SEW_COST}`, () => {
            if (!has)
              P.sew(f.id, SEW_COST) && act.woven(f.id);
            else P.setWear(on ? wear.filter((x) => x !== f.id) : [...wear, f.id].slice(-16));
            act.refit();
            redo(`sew-${f.id}`);
          }, 'voy-swatch sew');
        b.dataset.id = `sew-${f.id}`;
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !has && c.left < SEW_COST;
        sw.append(b);
      }
      body.append(up, el('h3', '', 'Màu buồm'), dy, el('h3', '', 'Chòm sao thêu trên buồm'), el('p', 'voy-note', 'Chòm đã dệt trong trò dệt sao trước đây và hình bạn tự vẽ đều có sẵn. Chòm nào thêu lên buồm thì Sổ tay cũng mở chuyện của chòm đó.'), sw);
    },
    draw() {
      const box = el('section'), note = el('p', 'voy-sum');
      note.setAttribute('role', 'status');
      box.append(note);
      body.append(box);
      createWorkshop({ root: box, store, say: (t) => {
        note.textContent = t;
      }, onChange: act.drawn });
    },
    book() {
      let n = 0;
      for (const R of REGIONS) {
        if (R.last)
          continue;
        const S = P.region(R.id), sec = el('section');
        sec.append(el('h3', '', R.name));
        PAGES[R.id].forEach(([t, text], i) => {
          if (!S.pages.has(i)) {
            sec.append(el('p', 'voy-missing', i === 2 ? 'Một trang nằm trong ngọn đèn lớn.' : 'Một trang còn trôi trên mây, trong chiếc đèn giấy.'));
            return;
          }
          n++;
          const d = el('details');
          d.append(el('summary', '', t));
          lines(d, text);
          sec.append(d);
        });
        body.append(sec);
      }
      body.prepend(el('p', 'voy-sum', `Đã nhặt được ${n} trên 18 trang.`));
      if (P.done) body.append(btn('Đọc lại trang cuối', () => act.ending()));
    },
    how() {
      const dl = el('dl', 'voy-keys');
      for (const [k, t] of [['A D hoặc ← →', 'bẻ lái. Chuột: giữ nút trái, thuyền quay về phía con trỏ'], ['Space (giữ rồi thả)', 'lượn: vừa giữ vừa bẻ lái để nén đà, thả ra để vọt tới. Nén đủ thì thuyền nhảy lên; giữ Space trên không để lướt'], ['E', 'thắp đèn khi tới gần, hoặc lái một vòng quanh đèn'], ['Giữ E', 'tắt một ngọn đèn đã sáng để nối lại theo thứ tự khác'], ['R', 'rung chuông: đèn, giỏ và trang sổ ở gần sẽ hiện hướng'], ['W S', 'thả và thu buồm (chỉ cần ở nhịp Thuỷ thủ)'], ['Kéo chuột phải', 'nhìn quanh'], ['V', 'dừng lại ngắm cảnh: trời chuyển đêm, kéo để xoay, lăn chuột để tới gần, P để chụp ảnh'], ['H', 'ẩn giao diện'], ['Esc', 'về bến thuyền']])
        dl.append(el('dt', '', k), el('dd', '', t));
      body.append(dl);
      lines(body, 'Mỗi ngọn đèn vừa thắp tự nối với tối đa ba ngọn đang sáng gần nhất, nếu không bị cột đá cao chắn và không cắt ngang đường sáng đã có. Vì vậy thứ tự thắp quan trọng.\n\nBa ngọn đèn nối đủ với nhau thành một vòng sáng, cho một giọt dầu sao. Chuỗi đèn nối từ bến tới gần đèn lớn thì đèn lớn thắp được, và vùng kế tiếp mở ra.\n\nĐi dọc một đường sáng thì gió luôn xuôi. Hết lửa trong đèn mũi: ghé gần một ngọn đèn đang sáng để lấy lại. Không có gì để mất, không có cách nào để thua.');
    },
    set() {
      const seg = (label, opts, cur, f) => {
        const r = el('div', 'voy-row'), g = el('div', 'voy-seg');
        g.setAttribute('role', 'group');
        g.setAttribute('aria-label', label);
        for (const [v, t] of opts) {
          const b = btn(t, () => {
            f(v);
            harbour();
          });
          b.setAttribute('aria-pressed', String(v === cur));
          g.append(b);
        }
        const t = el('div');
        t.append(el('b', '', label));
        r.append(t, g);
        body.append(r);
      };
      seg('Nhịp chơi', [['relax', 'Thư thả'], ['sailor', 'Thuỷ thủ']], P.get('mode', 'relax'), (v) => {
        P.set('mode', v);
        act.settings();
      });
      body.append(el('p', 'voy-note', 'Thư thả: buồm tự chỉnh, đèn mũi không hao. Thuỷ thủ: tự chỉnh buồm bằng W S, đèn mũi hao dần, đèn đôi giữ lửa ngắn hơn. Đổi lúc nào cũng được, cốt truyện như nhau.'));
      seg('Âm thanh', [[true, 'Bật'], [false, 'Tắt']], P.get('sound', true), (v) => {
        P.set('sound', v);
        act.settings();
      });
      const r = el('div', 'voy-row'), t = el('label'), i = el('input');
      t.append(el('b', '', 'Âm lượng'));
      i.type = 'range';
      i.min = '0';
      i.max = '1';
      i.step = '0.05';
      i.value = String(P.get('vol', 0.8));
      i.addEventListener('input', () => {
        P.set('vol', Number(i.value));
        act.settings();
      });
      t.append(i);
      r.append(t);
      body.append(r);
      seg('Chuyển động', [[false, 'Đầy đủ'], [true, 'Nhẹ']], P.get('calm', false) || calm, (v) => {
        P.set('calm', v);
        act.settings();
      });
      body.append(el('p', 'voy-note', 'Nhẹ: khung hình không nghiêng theo thuyền, góc nhìn không mở rộng khi đi nhanh, sóng mây thấp hơn.'));
    },
  };
  function harbour(where) {
    if (where)
      tab = where;
    hud.classList.add('off');
    panel.className = 'voy-panel harbour';
    head.replaceChildren();
    body.replaceChildren();
    foot.replaceChildren();
    const t = el('div', 'voy-title');
    t.append(el('h1', '', 'Thuyền Mây'), el('p', '', 'Đi tìm những cuốn sổ thất lạc của ông Kim'));
    head.append(t, tabs());
    VIEWS[tab]();
    foot.append(btn(act.sailing() ? 'Lái tiếp' : P.get('intro', false) ? `Ra khơi: ${REGIONS[P.here].name}` : 'Ra khơi', () => act.resume(), 'voy-btn primary'), btn('Về thung lũng', () => act.leave()));
  }
  /** a page that comes up on the way: title, text, what its button does */
  function page(title, text, label, then, cls = '') {
    hud.classList.add('off');
    panel.className = `voy-panel paper ${cls}`;
    head.replaceChildren(el('h2', '', title));
    body.replaceChildren();
    foot.replaceChildren();
    lines(body, text);
    body.scrollTop = 0;
    back = then;
    const b = btn(label, () => {
      const f = back;
      back = null;
      f();
    }, 'voy-btn primary');
    foot.append(b);
    b.focus({ preventScroll: true });
  }
  root.addEventListener('keydown', (e) => {
    const box = panel.classList.contains('hidden') ? look : panel;
    if (e.key !== 'Tab' || box.classList.contains('hidden')) return;
    const f = [...box.querySelectorAll('button:not(:disabled), input, textarea, canvas[tabindex], summary')].filter((x) => x.offsetParent);
    if (!f.length)
      return;
    const i = f.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
    e.preventDefault();
    f[n].focus();
  });
  prompt.addEventListener('click', () => act.use());
  bGaze.addEventListener('click', () => act.gaze());
  bMenu.addEventListener('click', () => act.pause());
  bBell.addEventListener('click', () => act.bell());
  const press = (on) => (e) => {
    e.preventDefault();
    act.carve(on);
  };
  bCarve.addEventListener('pointerdown', (e) => {
    bCarve.setPointerCapture(e.pointerId);
    press(true)(e);
  });
  for (const n of ['pointerup', 'pointercancel'])
    bCarve.addEventListener(n, press(false));
  return {
    root, stick, knob, hud, harbour, page,
    get panelOpen() { return !panel.classList.contains('hidden'); }, get back() { return back; }, set back(v) { back = v; },
    show(on) {
      root.classList.toggle('hidden', !on);
      document.body.classList.toggle('voyaging', on);
    },
    veil(on, text) {
      if (text) veilText.textContent = text;
      veil.classList.toggle('on', on);
    },
    sail() {
      panel.classList.add('hidden');
      hud.classList.remove('off');
      if (document.activeElement && panel.contains(document.activeElement))
        document.activeElement.blur();
    },
    /** look round: { name, line, label, night } opens it, null closes it */
    gaze(o) {
      look.classList.toggle('hidden', !o);
      clearTimeout(rest);
      fingers.clear();
      if (!o) return;
      hud.classList.add('off');
      gSay.classList.remove('on');
      gName.textContent = o.name;
      gLine.textContent = live.textContent = o.line;
      gGo.textContent = o.label;
      gDark.classList.toggle('hidden', !o.night);
      bare(false);
      wake();
      look.focus({ preventScroll: true });            // not a button: a key still held from sailing would press it
    },
    /** every frame: which view, night or not (the page is touched only when that changes) */
    gazeState(view, dark) {
      if (gViews.dataset.on === view && gDark.getAttribute('aria-pressed') === String(dark)) return;
      gViews.dataset.on = view;
      for (const b of gViews.children) b.setAttribute('aria-pressed', String(b.dataset.view === view));
      gDark.setAttribute('aria-pressed', String(dark));
    },
    gazeBare() { bare(!look.classList.contains('bare')); },
    gazeSay(text) {
      gSay.textContent = live.textContent = text;
      gSay.classList.add('on');
      setTimeout(() => gSay.classList.remove('on'), 4500);
    },
    flash() {
      flashed.classList.remove('go');
      void flashed.offsetWidth;
      flashed.classList.add('go');
    },
    place(name, goal) {
      if (pName.textContent !== name) pName.textContent = name;
      if (pGoal.textContent !== goal) pGoal.textContent = goal;
    },
    say(text, secs = 5) {
      say.textContent = text;
      say.classList.add('on');
      live.textContent = text;
      sayT = secs;
    },
    prompt(text) {
      prompt.classList.toggle('hidden', !text);
      if (text && prompt.textContent !== text) prompt.textContent = text;
    },
    /** each frame: numbers and the marks along the top; marks = [{ id, bearing (rad from the bow), kind, label }] */
    frame(dt, b, flameNow, flameMax, list) {
      if (sayT > 0 && (sayT -= dt) <= 0) say.classList.remove('on');
      const k = Math.round(flameNow), pc = Math.round(flameNow / flameMax * 100);
      if (fNum.textContent !== String(k)) {
        fNum.textContent = String(k);
        flame.setAttribute('aria-label', `Lửa trong đèn mũi: ${k} trên ${flameMax}`);
      }
      fRing.style.setProperty('--k', `${pc}%`);
      flame.classList.toggle('low', flameNow < 20);
      const s = String(Math.round(b.u));
      if (sNum.textContent !== s)
        sNum.textContent = s;
      sBar.style.transform = `scaleX(${b.charge.toFixed(3)})`;
      bCarve.textContent = b.air > 0 ? 'Lướt' : 'Lượn';
      while (marks.length < list.length) {
        const m = el('span');
        arc.append(m);
        marks.push(m);
      }
      const at = (t) => Math.max(-1, Math.min(1, t.bearing / 1.35));
      marks.forEach((m, i) => {
        const t = list[i];
        m.style.display = t ? '' : 'none';
        if (!t)
          return;
        const x = at(t), gap = Math.min(9, ...list.slice(0, i).map((o) => Math.abs(at(o) - x)));   // two marks in one direction: only the nearer says how far
        m.className = `m-${t.kind}${Math.abs(t.bearing) > 1.35 ? ' far' : ''}`;
        m.style.left = `${50 + x * 48}%`;
        const text = gap < 0.16 ? '' : gap < 0.28 ? t.label.slice(0, 1) : t.label;
        if (m.textContent !== text)
          m.textContent = text;
      });
    },
  };
}
