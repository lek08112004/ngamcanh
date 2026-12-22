// Đài thiên văn: a place to learn what you are looking at and why you can see it.
//
// A full-screen layer of its own (DOM and 2D canvases, no WebGL of its own). While it is open the
// valley does not run (main.js returns from its frame early). Its place and time are its own
// (store: obs.*), never the valley's clock, season or sky. The telescope and the solar-system
// model are the existing ones, opened at the observatory's place and moment; closing them brings
// you back here.
//
// One set of calculations for everything (astro.js): positions J2000 precessed to the date (Meeus
// ch. 21), the observer's horizon (GMST, IAU 1982), refraction (Saemundsson), the Moon topocentric
// in altitude; the Sun and Moon by the Astronomical Almanac's low-precision formulae and the planets
// by Standish's table (so dates are limited to 1950-2050). Each screen says where, when and how.
//
// Sections: Bầu trời quan sát (all-sky chart, the targets with filters, altitude through the night,
// tonight's list), Kính (instruments, open the telescope), Sổ quan sát (the log, with notes), Hệ Mặt
// Trời (the model), Chòm sao trong không gian (space3d.js), Bài khám phá (lessons.js).
import { TARGETS, targetById, PLACES, DATE_MIN, DATE_MAX, julian, calendar, nightOf, locateAt, sunAltAt, horizon, moonPos, SKY_NIGHTS } from '../sky/astro.js';
import { TARGET_INFO } from '../sky/skyinfo.js';
import { CONSTELLATIONS } from '../sky/constellations.js';
import { INSTRUMENTS, viewsOf, instrument } from '../sky/telescope.js';
import { MYTH_LINES } from '../sky/myths.js';
import { createSpace3D } from './space3d.js';
import { createLessons } from './lessons.js';

const DEG = Math.PI / 180;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls = 'ob-btn', title) => { const b = el('button', cls, text); b.type = 'button'; if (title) b.title = title; return b; };
const pad2 = (n) => String(n).padStart(2, '0');
const f1 = (x) => x.toFixed(1).replace('.', ',');
const DIRS = ['B', 'BĐB', 'ĐB', 'ĐĐB', 'Đ', 'ĐĐN', 'ĐN', 'NĐN', 'N', 'NTN', 'TN', 'TTN', 'T', 'TTB', 'TB', 'BTB'];
const dirOf = (az) => DIRS[Math.round(az / 22.5) % 16];
const KIND = { moon: 'Mặt Trăng', planet: 'Hành tinh', star: 'Sao', double: 'Sao đôi', quad: 'Sao đôi', cluster: 'Cụm mở', globular: 'Cụm cầu', nebula: 'Tinh vân', galaxy: 'Thiên hà' };
const KINDGROUP = { moon: 'moon', planet: 'planet', star: 'star', double: 'star', quad: 'star', cluster: 'cluster', globular: 'cluster', nebula: 'nebula', galaxy: 'galaxy' };
/** the myth chapters that link to a target (myths.js `obs`) */
export function storiesOf(id) {
  const out = [];
  for (const l of MYTH_LINES) l.chapters.forEach((c, i) => { if ((c.obs || []).includes(id)) out.push({ line: l.id, ch: i, title: `${l.vi} · ${c.title}` }); });
  return out;
}
/** can this instrument show it (dark sky)? the brightest limit and the field */
export function suits(t, inst) {
  const lim = 2 + 5 * Math.log10(inst.D);
  if (t.kind === 'moon' || t.kind === 'planet' || t.kind === 'star') return { ok: true };
  if (t.mag > lim - 1.5) return { ok: false, why: `Quá mờ cho ${inst.vi} (cấp ${f1(t.mag)}).` };
  if (inst.fixed && (t.kind === 'quad' || (t.kind === 'double' && t.sep < 40))) return { ok: false, why: `Ống nhòm 10× không tách được cặp sao này.` };
  if (inst.fixed && (t.kind === 'nebula' && t.size < 5)) return { ok: false, why: 'Quá nhỏ cho ống nhòm 10×.' };
  if (t.kind === 'quad' && 116 / inst.D > 2.2) return { ok: true, partial: 'Kính này tách sát giới hạn: cần trời rất yên.' };
  return { ok: true };
}

export function createObservatory({ store, scope, orrery, toast, onOpen = () => {}, onClose = () => {}, openStory = null }) {
  const O = { open: false, sec: 'sky', expanded: '', cache: null, token: 0, hidden: false };
  const st = {
    get place() { return store.get('obs.place', 'vale'); },
    get obs() { return { lat: store.get('obs.lat', 68.4), lon: store.get('obs.lon', 23.6), tz: store.get('obs.tz', 2), name: placeName() } },
    get jd() { const j = store.get('obs.jd', 0); return j >= DATE_MIN && j <= DATE_MAX ? j : julian(2026, 10, 25, 22 - 2); },
    get equip() { return instrument(store.get('obs.equip', 'r90')).id; },
  };
  function placeName() { const p = PLACES.find((x) => x.id === store.get('obs.place', 'vale')); return p ? p.name : `Toạ độ tự nhập (${f1(store.get('obs.lat', 68.4))}°, ${f1(store.get('obs.lon', 23.6))}°)`; }
  /** the local civil date and time of a jd at the place (fixed offset: no summer time) */
  function local(jd) { const c = calendar(jd + st.obs.tz / 24 + 0.5 / 86400); return { ...c, hh: Math.floor(c.h), mm: Math.floor((c.h % 1) * 60) }; }   // half a second on: 18:59:59.99 reads 19:00, never 18:60
  const stamp = (jd) => { const l = local(jd); return `${pad2(l.d)}/${pad2(l.m)}/${l.y} ${pad2(l.hh)}:${pad2(l.mm)}`; };
  const hm = (jd) => { const l = local(jd); return `${pad2(l.hh)}:${pad2(l.mm)}`; };
  const utc = (jd) => { const c = calendar(jd + 0.5 / 86400); return `${pad2(c.d)}/${pad2(c.m)}/${c.y} ${pad2(Math.floor(c.h))}:${pad2(Math.floor((c.h % 1) * 60))} UTC`; };

  /* ---------- the layer ---------- */
  const wrap = el('div', 'obsv hidden'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Đài thiên văn');
  const head = el('div', 'ob-head');
  const title = el('div', 'ob-title'); title.append(el('b', '', 'Đài thiên văn'), el('span', 'ob-mode'));
  const close = btn('Đóng · Esc', 'ob-btn ob-close'); close.addEventListener('click', () => api.close());
  head.append(title, close);
  // the context bar: where, when, how
  const ctxBar = el('div', 'ob-ctx');
  const placeSel = el('select', 'ob-select'); placeSel.setAttribute('aria-label', 'Địa điểm quan sát');
  for (const p of PLACES) { const o = el('option', '', p.name); o.value = p.id; placeSel.append(o); }
  { const o = el('option', '', 'Nhập toạ độ…'); o.value = 'custom'; placeSel.append(o); }
  const latIn = el('input', 'ob-num'), lonIn = el('input', 'ob-num'), tzIn = el('input', 'ob-num');
  latIn.type = lonIn.type = tzIn.type = 'number'; latIn.step = lonIn.step = '0.01'; tzIn.step = '0.5';
  latIn.min = '-90'; latIn.max = '90'; lonIn.min = '-180'; lonIn.max = '180'; tzIn.min = '-12'; tzIn.max = '14';
  latIn.setAttribute('aria-label', 'Vĩ độ (độ, Bắc dương)'); lonIn.setAttribute('aria-label', 'Kinh độ (độ, Đông dương)'); tzIn.setAttribute('aria-label', 'Múi giờ (giờ so với UTC)');
  const dateIn = el('input', 'ob-date'); dateIn.type = 'date'; dateIn.min = '1950-01-01'; dateIn.max = '2050-12-31'; dateIn.setAttribute('aria-label', 'Ngày (giờ địa phương)');
  const timeIn = el('input', 'ob-time'); timeIn.type = 'time'; timeIn.setAttribute('aria-label', 'Giờ địa phương');
  const minus = btn('−1 giờ', 'ob-chip'), plus = btn('+1 giờ', 'ob-chip'), nightBtn = btn('Đêm mùa của thung lũng', 'ob-chip', 'Đặt ngày giờ bằng đêm đại diện của mùa hiện tại ở thung lũng (không đổi gì ở thung lũng)');
  const ctxLine = el('p', 'ob-ctxline');
  const L = (t, ...k) => { const w = el('label', 'ob-field'); w.append(el('span', '', t), ...k); return w; };
  ctxBar.append(L('Địa điểm', placeSel), L('Vĩ độ', latIn), L('Kinh độ', lonIn), L('UTC+', tzIn), L('Ngày', dateIn), L('Giờ', timeIn), minus, plus, nightBtn, ctxLine);
  const tabs = el('div', 'ob-tabs'); tabs.setAttribute('role', 'tablist');
  const SECS = [['sky', 'Bầu trời quan sát', 'Dữ liệu tính toán'], ['scope', 'Kính', 'Kính mô phỏng'], ['log', 'Sổ quan sát', 'Ghi chép của bạn'], ['system', 'Hệ Mặt Trời', 'Mô hình không gian'], ['space', 'Chòm sao trong không gian', 'Mô hình không gian'], ['lessons', 'Bài khám phá', 'Minh hoạ khoa học']];
  const tabBtns = SECS.map(([id, label]) => { const b = btn(label, 'ob-tab'); b.setAttribute('role', 'tab'); b.dataset.sec = id; b.addEventListener('click', () => show(id)); tabs.append(b); return b; });
  tabs.addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const i = SECS.findIndex(([id]) => id === O.sec); const k = (i + (e.key === 'ArrowRight' ? 1 : SECS.length - 1)) % SECS.length; show(SECS[k][0]); tabBtns[k].focus(); });
  const body = el('div', 'ob-body');
  const live = el('p', 'ob-live'); live.setAttribute('aria-live', 'polite');
  wrap.append(head, ctxBar, tabs, body, live);
  document.body.append(wrap);
  const say = (t) => { live.textContent = t; };

  /* ---------- context: place and time ---------- */
  function syncCtx() {
    const pid = st.place;
    placeSel.value = PLACES.some((p) => p.id === pid) ? pid : 'custom';
    latIn.value = String(store.get('obs.lat', 68.4)); lonIn.value = String(store.get('obs.lon', 23.6)); tzIn.value = String(store.get('obs.tz', 2));
    const custom = placeSel.value === 'custom';
    for (const i of [latIn, lonIn, tzIn]) i.disabled = !custom;
    const l = local(st.jd);
    dateIn.value = `${l.y}-${pad2(l.m)}-${pad2(l.d)}`; timeIn.value = `${pad2(l.hh)}:${pad2(l.mm)}`;
    const o = st.obs;
    ctxLine.textContent = `${o.name} · ${f1(Math.abs(o.lat))}°${o.lat >= 0 ? 'B' : 'N'} ${f1(Math.abs(o.lon))}°${o.lon >= 0 ? 'Đ' : 'T'} · ${stamp(st.jd)} giờ địa phương (UTC${o.tz >= 0 ? '+' : ''}${o.tz}, không tính giờ mùa hè) = ${utc(st.jd)}. Cách tính: toạ độ J2000 + tuế sai (Meeus 21), khúc xạ (Saemundsson), Mặt Trời/Mặt Trăng theo Astronomical Almanac (độ chính xác thấp), hành tinh theo Standish; hợp lệ 1950–2050. Không phải lịch thiên văn chính xác tuyệt đối.`;
    title.querySelector('.ob-mode').textContent = SECS.find(([id]) => id === O.sec)[2];
  }
  function setJd(jd) {
    if (!(jd >= DATE_MIN && jd <= DATE_MAX)) { say('Chỉ hỗ trợ từ 1950 đến 2050 (giới hạn của công thức Mặt Trời, Mặt Trăng và hành tinh).'); syncCtx(); return; }
    store.set('obs.jd', jd); O.cache = null; syncCtx(); render();
  }
  placeSel.addEventListener('change', () => {
    const p = PLACES.find((x) => x.id === placeSel.value);
    const keepLocal = local(st.jd);
    if (p) { store.set('obs.place', p.id); store.set('obs.lat', p.lat); store.set('obs.lon', p.lon); store.set('obs.tz', p.tz); }
    else store.set('obs.place', 'custom');
    // keep the same local clock time at the new place
    setJd(julian(keepLocal.y, keepLocal.m, keepLocal.d, keepLocal.h - st.obs.tz));
  });
  const numIn = (inp, key, lo, hi) => inp.addEventListener('change', () => {
    const v = parseFloat(inp.value);
    if (!Number.isFinite(v) || v < lo || v > hi) { say(`Giá trị phải trong khoảng ${lo} đến ${hi}.`); syncCtx(); return; }
    store.set(key, v); store.set('obs.place', 'custom'); O.cache = null; syncCtx(); render();
  });
  numIn(latIn, 'obs.lat', -90, 90); numIn(lonIn, 'obs.lon', -180, 180); numIn(tzIn, 'obs.tz', -12, 14);
  const fromInputs = () => {
    const [y, m, d] = dateIn.value.split('-').map(Number), [hh, mi] = (timeIn.value || '22:00').split(':').map(Number);
    if (!y || !m || !d) return;
    setJd(julian(y, m, d, hh + mi / 60 - st.obs.tz));
  };
  dateIn.addEventListener('change', fromInputs); timeIn.addEventListener('change', fromInputs);
  minus.addEventListener('click', () => setJd(st.jd - 1 / 24)); plus.addEventListener('click', () => setJd(st.jd + 1 / 24));
  nightBtn.addEventListener('click', () => { const n = SKY_NIGHTS[O.season || 0]; store.set('obs.place', 'vale'); store.set('obs.lat', 68.4); store.set('obs.lon', 23.6); store.set('obs.tz', n.tz); setJd(julian(n.y, n.m, n.d, 22 - n.tz)); });

  /* ---------- the night's computations (cached per place and date) ---------- */
  function night() {
    const o = st.obs, l = local(st.jd);
    // local noon of the evening's date (before noon: the previous evening's night)
    let { y, m, d } = l;
    if (l.h < 12) { const c = calendar(julian(y, m, d, 12) - 1); y = c.y; m = c.m; d = c.d; }
    const jd0 = julian(y, m, d, 12 - o.tz);
    const key = `${jd0.toFixed(4)}|${o.lat}|${o.lon}`;
    if (O.cache && O.cache.key === key) return O.cache;
    const rows = TARGETS.map((t) => ({ t, n: nightOf(t, jd0, o, 10) }));
    const sun = rows[0].n.samples.map((s) => s.sun);
    O.cache = { key, jd0, rows, sunMin: Math.min(...sun), sunMax: Math.max(...sun), date: `${pad2(d)}/${pad2(m)}/${y}` };
    return O.cache;
  }
  function nowOf(t) { return locateAt(t, st.jd, st.obs); }
  function reasonNot(t, n, now) {
    const sa = sunAltAt(st.jd, st.obs);
    if (n.status === 'never') return `Không mọc trong đêm này ở vĩ độ ${f1(st.obs.lat)}°${t.dec !== undefined && Math.abs(st.obs.lat - t.dec) > 90 ? ' (không bao giờ mọc ở vĩ độ này)' : ''}.`;
    if (now.alt <= 0) return `Đang ở dưới chân trời hình học (${f1(now.alt)}°)${n.rise ? `; mọc lúc ${hm(n.rise)}` : ''}. Chưa tính núi che.`;
    if (sa > -0.8) return 'Trời đang sáng (Mặt Trời trên chân trời).';
    if (sa > n.needSun) return `Trời chưa đủ tối cho vật này: Mặt Trời ở ${f1(sa)}°, cần dưới ${n.needSun}°.`;
    const m = moonPos(st.jd), mh = horizon(m.ra, m.dec, st.jd, st.obs, false);
    if ((t.kind === 'galaxy' || t.kind === 'nebula') && mh.alt > 0 && m.illum > 0.5) return `Trăng sáng (${Math.round(m.illum * 100)}%) đang trên trời: vật mờ rất khó thấy.`;
    return '';
  }

  /* ---------- sections ---------- */
  function show(sec) {
    O.sec = sec;
    tabBtns.forEach((b) => { const on = b.dataset.sec === sec; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    syncCtx(); render();
  }
  let space = null, lessons = null;
  function render() {
    if (space && O.sec !== 'space') { space.dispose(); space = null; }
    if (lessons && O.sec !== 'lessons') { lessons.dispose(); lessons = null; }
    if (O.sec === 'space' && space) { space.setObs(st.obs); return; }
    if (O.sec === 'lessons' && lessons) return;
    body.textContent = '';
    body.className = `ob-body ob-${O.sec}`;
    ({ sky: renderSky, scope: renderScope, log: renderLog, system: renderSystem, space: renderSpace, lessons: renderLessons })[O.sec]();
  }

  // -- Bầu trời quan sát
  const filt = { kind: 'all', up: false, min: 0, fits: false, seen: 'all', dark: false };
  function renderSky() {
    const N = night();
    const sa = sunAltAt(st.jd, st.obs);
    const dark = N.sunMin < -12 ? `Trời tối (Mặt Trời dưới −12°) trong đêm ${N.date}.` : N.sunMin < -6 ? `Đêm ${N.date} chỉ có hoàng hôn hàng hải: Mặt Trời thấp nhất ${f1(N.sunMin)}°. Vật mờ khó thấy.` : N.sunMin < 0 ? `Đêm ${N.date} không có đêm tối: Mặt Trời chỉ xuống tới ${f1(N.sunMin)}° (đêm trắng).` : `Đêm ${N.date}: Mặt Trời không lặn (ngày địa cực).`;
    const polar = N.sunMax < -0.8 ? ` Mặt Trời không mọc cả ngày (đêm địa cực).` : '';
    body.append(el('p', 'ob-note', `${dark}${polar} Bây giờ: Mặt Trời ${f1(sa)}°.`));
    // the all-sky chart
    const chart = el('canvas', 'ob-allsky'); chart.width = 520; chart.height = 520; chart.setAttribute('role', 'img');
    const wrapC = el('div', 'ob-skywrap'); wrapC.append(chart);
    const lg = el('p', 'ob-note', 'Bản đồ toàn trời lúc này: tâm là thiên đỉnh, vòng ngoài là chân trời hình học (núi không được tính). Bắc ở trên, Đông bên trái như khi nằm ngửa nhìn trời. Sao của bảy chòm là thật (J2000 + tuế sai); mục tiêu đánh dấu bằng hình theo loại.');
    wrapC.append(lg);
    body.append(wrapC);
    drawAllSky(chart);
    // filters
    const fb = el('div', 'ob-filters');
    const sel = (label, val, opts, on) => { const s = el('select', 'ob-select'); for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = val; s.addEventListener('change', () => on(s.value)); return L(label, s); };
    fb.append(sel('Loại', filt.kind, [['all', 'Tất cả'], ['moon', 'Mặt Trăng'], ['planet', 'Hành tinh'], ['star', 'Sao, sao đôi'], ['cluster', 'Cụm sao'], ['nebula', 'Tinh vân'], ['galaxy', 'Thiên hà']], (v) => { filt.kind = v; renderSky2(); }));
    const up = el('input'); up.type = 'checkbox'; up.checked = filt.up; up.addEventListener('change', () => { filt.up = up.checked; renderSky2(); }); fb.append(L('Đang trên chân trời', up));
    const mi = el('input'); mi.type = 'range'; mi.min = '0'; mi.max = '60'; mi.step = '5'; mi.value = String(filt.min); const mo = el('span', '', `${filt.min}°`);
    mi.addEventListener('input', () => { filt.min = +mi.value; mo.textContent = `${filt.min}°`; renderSky2(); }); fb.append(L('Cao ít nhất (lúc tốt nhất)', mi, mo));
    const fit = el('input'); fit.type = 'checkbox'; fit.checked = filt.fits; fit.addEventListener('change', () => { filt.fits = fit.checked; renderSky2(); }); fb.append(L(`Hợp với ${instrument(st.equip).vi}`, fit));
    fb.append(sel('Sổ quan sát', filt.seen, [['all', 'Tất cả'], ['yes', 'Đã quan sát'], ['no', 'Chưa quan sát']], (v) => { filt.seen = v; renderSky2(); }));
    const dk = el('input'); dk.type = 'checkbox'; dk.checked = filt.dark; dk.addEventListener('change', () => { filt.dark = dk.checked; renderSky2(); }); fb.append(L('Có lúc đủ tối để xem', dk));
    body.append(fb);
    const list = el('div', 'ob-list'); list.id = 'obList';
    const plan = el('section', 'ob-plan'); plan.id = 'obPlan';
    body.append(list, plan);
    renderSky2();
  }
  function renderSky2() {
    const list = body.querySelector('#obList'), plan = body.querySelector('#obPlan'); if (!list) return;
    const N = night(), seen = new Set(store.get('sky.obs', [])), inst = instrument(st.equip), planIds = store.get('obs.plan', []);
    list.textContent = '';
    let shown = 0;
    for (const { t, n } of N.rows) {
      if (filt.kind !== 'all' && KINDGROUP[t.kind] !== filt.kind) continue;
      const now = nowOf(t);
      if (filt.up && now.alt <= 0) continue;
      const peak = n.best ? n.best.alt : n.transit.alt;
      if (peak < filt.min) continue;
      if (filt.fits && !suits(t, inst).ok) continue;
      if (filt.seen === 'yes' && !seen.has(t.id)) continue;
      if (filt.seen === 'no' && seen.has(t.id)) continue;
      if (filt.dark && !n.best) continue;
      shown++;
      const row = el('div', 'ob-row');
      const top = el('div', 'ob-rowtop');
      const name = btn(t.vi, 'ob-name'); name.setAttribute('aria-expanded', String(O.expanded === t.id));
      name.addEventListener('click', () => { O.expanded = O.expanded === t.id ? '' : t.id; renderSky2(); });
      const status = n.status === 'never' ? 'Không mọc' : n.status === 'always' ? 'Không lặn' : now.alt > 0 ? 'Trên trời' : 'Dưới chân trời';
      const badge = el('span', `ob-badge b-${n.status === 'never' ? 'never' : now.alt > 0 ? 'up' : 'down'}`, status);
      const nowTxt = el('span', 'ob-now', now.alt > 0 ? `${f1(now.alt)}° · ${dirOf(now.az)} (${Math.round(now.az)}°)` : `${f1(now.alt)}°`);
      const best = el('span', 'ob-best', n.best ? `Tốt nhất ${hm(n.best.jd)} · ${f1(n.best.alt)}°` : n.status === 'never' ? '—' : 'Không có lúc đủ tối');
      const chk = el('input'); chk.type = 'checkbox'; chk.checked = planIds.includes(t.id); chk.setAttribute('aria-label', `Thêm ${t.vi} vào danh sách tối nay`);
      chk.addEventListener('change', () => { const p = store.get('obs.plan', []).filter((x) => x !== t.id); if (chk.checked) p.push(t.id); store.set('obs.plan', p.slice(0, 12)); renderPlan(plan); });
      top.append(chk, name, el('span', 'ob-kind', KIND[t.kind]), badge, nowTxt, best, seen.has(t.id) ? el('span', 'ob-seen', '✓ đã quan sát') : el('span'));
      row.append(top);
      const why = reasonNot(t, n, now);
      if (why) row.append(el('p', 'ob-why', why));
      if (O.expanded === t.id) row.append(details(t, n, now));
      list.append(row);
    }
    if (!shown) list.append(el('p', 'ob-note', 'Không có mục tiêu nào khớp bộ lọc. Thử bỏ bớt điều kiện.'));
    renderPlan(plan);
  }
  function details(t, n, now) {
    const box = el('div', 'ob-detail');
    const cv = el('canvas', 'ob-chart'); cv.width = 640; cv.height = 200;
    cv.setAttribute('role', 'img');
    const ev = n.status === 'never' ? 'Không mọc trong đêm này.' : n.status === 'always' ? 'Ở trên chân trời suốt đêm (không lặn).' : `${n.rise ? `Mọc ${hm(n.rise)}` : ''}${n.rise && n.set ? ' · ' : ''}${n.set ? `Lặn ${hm(n.set)}` : ''}`;
    cv.setAttribute('aria-label', `Độ cao của ${t.vi} trong đêm. ${ev} Cao nhất ${f1(n.transit.alt)}° lúc ${hm(n.transit.jd)}.`);
    drawChart(cv, n);
    box.append(cv, el('p', 'ob-note', `${ev} Cao nhất ${f1(n.transit.alt)}° lúc ${hm(n.transit.jd)} (giờ địa phương). ${n.best ? `Lúc tốt nhất khi trời đủ tối (Mặt Trời dưới ${n.needSun}°): ${hm(n.best.jd)}, cao ${f1(n.best.alt)}°.` : 'Không có lúc nào vừa trên chân trời vừa đủ tối.'}`));
    const info = TARGET_INFO[t.id];
    if (info) {
      box.append(el('p', '', `Qua kính: ${info.eye}`), el('p', '', info.fact), el('p', 'ob-small', `Mức minh hoạ: ${info.draw}`));
      const src = el('p', 'ob-small', 'Nguồn: ');
      info.src.forEach(([nm, u], i) => { if (i) src.append('; '); if (u) { const a = el('a', '', nm); a.href = u; a.target = '_blank'; a.rel = 'noopener'; src.append(a); } else src.append(nm); });
      box.append(src);
    }
    const facts = [];
    if (t.size) facts.push(`kích thước biểu kiến ${f1(t.size)}′${t.size2 ? ` × ${f1(t.size2)}′` : ''}`);
    if (t.mag !== undefined) facts.push(`cấp sao ${f1(t.mag)}`);
    if (t.ra !== undefined) facts.push(`RA ${f1(t.ra)} h, Dec ${f1(t.dec)}° (J2000)`);
    if (facts.length) box.append(el('p', 'ob-small', facts.join(' · ')));
    const s = suits(t, instrument(st.equip));
    box.append(el('p', 'ob-small', s.ok ? `Hợp với ${instrument(st.equip).vi}.${s.partial ? ' ' + s.partial : ''}` : s.why));
    const row = el('div', 'ob-row2');
    const go = btn('Dẫn kính tới (kính mô phỏng)', 'ob-btn primary');
    const can = now.alt >= 2;
    go.disabled = !can;
    go.title = can ? '' : 'Đang dưới chân trời hình học: kính không chĩa xuống đất';
    go.addEventListener('click', () => openScope(t.id));
    row.append(go);
    if (!can) row.append(el('span', 'ob-small', 'Chưa dẫn kính được: mục tiêu ở dưới chân trời hình học (núi chưa được tính).'));
    for (const s2 of storiesOf(t.id)) { const b = btn(`Đọc chuyện kể liên quan: ${s2.title}`); b.addEventListener('click', () => openStory && openStory(s2.line, s2.ch)); row.append(b); }
    box.append(row);
    return box;
  }
  function renderPlan(plan) {
    plan.textContent = '';
    const ids = store.get('obs.plan', []);
    plan.append(el('h3', '', 'Danh sách tối nay'), el('p', 'ob-note', 'Chọn vài mục tiêu (ô vuông trong danh sách). Thứ tự gợi ý theo lúc nhìn thấy tốt nhất. Không bắt buộc, không tính điểm.'));
    if (!ids.length) { plan.append(el('p', 'ob-small', 'Chưa chọn mục tiêu nào.')); return; }
    const N = night();
    const rows = ids.map((id) => N.rows.find((r) => r.t.id === id)).filter(Boolean)
      .sort((a, b) => (a.n.best ? a.n.best.jd : 1e9) - (b.n.best ? b.n.best.jd : 1e9));
    const ol = el('ol', 'ob-planlist');
    for (const { t, n } of rows) ol.append(el('li', '', `${n.best ? hm(n.best.jd) : '—'} · ${t.vi}${n.best ? ` (cao ${f1(n.best.alt)}°, hướng ${dirOf(n.best.az)})` : ' · không có lúc đủ tối đêm này'}`));
    plan.append(ol);
  }
  /** altitude through the night: night-blue bands by the Sun's depth, the horizon line, the target's curve */
  function drawChart(cv, n) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, padL = 34, padB = 24, top = 10;
    g.fillStyle = '#0e1626'; g.fillRect(0, 0, W, H);
    const S = n.samples, x = (i) => padL + (W - padL - 8) * i / (S.length - 1);
    const yA = (a) => top + (H - top - padB) * (1 - (a + 10) / 100);
    S.forEach((s, i) => {
      if (i === S.length - 1) return;
      const sun = s.sun;
      g.fillStyle = sun > -0.8 ? '#3a5a80' : sun > -6 ? '#26405e' : sun > -12 ? '#182a44' : sun > -18 ? '#111d33' : '#0a1222';
      g.fillRect(x(i), top, x(i + 1) - x(i) + 0.5, H - top - padB);
    });
    g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 1;
    for (const a of [0, 30, 60, 90]) { g.beginPath(); g.moveTo(padL, yA(a)); g.lineTo(W - 8, yA(a)); g.stroke(); g.fillStyle = '#9fb0c8'; g.font = '11px system-ui'; g.fillText(`${a}°`, 4, yA(a) + 4); }
    g.strokeStyle = '#8fa4bd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(padL, yA(0)); g.lineTo(W - 8, yA(0)); g.stroke();
    g.strokeStyle = '#ffd98a'; g.lineWidth = 2.2; g.beginPath();
    S.forEach((s, i) => { const y = yA(Math.max(-10, s.alt)); if (i) g.lineTo(x(i), y); else g.moveTo(x(i), y); });
    g.stroke();
    if (n.best) { const i = S.findIndex((s) => s.jd === n.best.jd); g.fillStyle = '#ffe9b3'; g.beginPath(); g.arc(x(i), yA(n.best.alt), 4, 0, 6.283); g.fill(); }
    // "now"
    const iNow = Math.round((st.jd - S[0].jd) * 1440 / 10);
    if (iNow >= 0 && iNow < S.length) { g.strokeStyle = '#9fd0ff'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x(iNow), top); g.lineTo(x(iNow), H - padB); g.stroke(); g.setLineDash([]); }
    g.fillStyle = '#9fb0c8'; g.font = '11px system-ui';
    for (let k = 0; k <= 24; k += 3) { const i = Math.round(k * 6); if (i < S.length) g.fillText(hm(S[i].jd), x(i) - 14, H - 6); }
    g.fillText('Nền: trời sáng → hoàng hôn dân sự → hàng hải → thiên văn → đêm tối · vạch vàng: độ cao · nét xanh: lúc đang xem', padL + 4, top + 12);
  }
  /** the whole sky now: zenith at the centre, horizon at the rim (north up, east left) */
  function drawAllSky(cv) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = W * 0.46;
    const sa = sunAltAt(st.jd, st.obs);
    g.fillStyle = '#05080f'; g.fillRect(0, 0, W, H);
    g.fillStyle = sa > -0.8 ? '#35577f' : sa > -6 ? '#1e3554' : sa > -12 ? '#132440' : '#081022';
    g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
    const P = (alt, az) => { const r = R * (90 - alt) / 90; return [cx - r * Math.sin(az * DEG), cy - r * Math.cos(az * DEG)]; };
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    for (const a of [30, 60]) { g.beginPath(); g.arc(cx, cy, R * (90 - a) / 90, 0, 6.283); g.stroke(); }
    g.fillStyle = '#c7d3e6'; g.font = '600 14px system-ui'; g.textAlign = 'center';
    for (const [lab, az] of [['B', 0], ['Đ', 90], ['N', 180], ['T', 270]]) { const [x, y] = P(-6, az); g.fillText(lab, x, y + 5); }
    for (const c of CONSTELLATIONS) {
      const pts = c.stars.map(([ra, dec]) => horizon(ra, dec, st.jd, st.obs, true));
      g.strokeStyle = 'rgba(160,185,220,0.35)'; g.lineWidth = 1;
      for (const [a, b] of c.edges) { if (pts[a].alt < 0 || pts[b].alt < 0) continue; const [x0, y0] = P(pts[a].alt, pts[a].az), [x1, y1] = P(pts[b].alt, pts[b].az); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      g.fillStyle = '#e7ecf8'; for (const q of pts) if (q.alt > 0) { const [x, y] = P(q.alt, q.az); g.beginPath(); g.arc(x, y, 1.8, 0, 6.283); g.fill(); }
      const vis = pts.filter((q) => q.alt > 0); if (vis.length > c.stars.length / 2) { const [x, y] = P(vis[0].alt, vis[0].az); g.fillStyle = 'rgba(200,215,240,0.6)'; g.font = '11px system-ui'; g.fillText(c.name, x, y - 8); }
    }
    for (const t of TARGETS) {
      const L2 = locateAt(t, st.jd, st.obs); if (L2.alt < 0) continue;
      const [x, y] = P(L2.alt, L2.az);
      g.strokeStyle = '#ffd98a'; g.fillStyle = '#ffd98a'; g.lineWidth = 1.5;
      const k = KINDGROUP[t.kind];
      g.beginPath();
      if (k === 'moon') { g.arc(x, y, 7, 0, 6.283); g.fill(); }
      else if (k === 'planet') { g.arc(x, y, 4.5, 0, 6.283); g.fill(); }
      else if (k === 'galaxy') { g.ellipse(x, y, 7, 3.5, 0.5, 0, 6.283); g.stroke(); }
      else if (k === 'nebula') { g.rect(x - 4, y - 4, 8, 8); g.stroke(); }
      else if (k === 'cluster') { g.arc(x, y, 5, 0, 6.283); g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); }
      else { g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.stroke(); }
      if (t.id === O.expanded || k === 'moon' || k === 'planet') { g.fillStyle = '#ffe9b3'; g.font = '11px system-ui'; g.fillText(t.vi.split(' (')[0], x, y - 10); }
    }
    cv.setAttribute('aria-label', `Bản đồ toàn trời ${stamp(st.jd)}: ${TARGETS.filter((t) => locateAt(t, st.jd, st.obs).alt > 0).length} mục tiêu đang trên chân trời. Ký hiệu: tròn đặc Mặt Trăng và hành tinh, chữ thập sao, vòng nét đứt cụm sao, vuông tinh vân, bầu dục thiên hà.`);
  }

  // -- Kính
  function renderScope() {
    body.append(el('p', 'ob-note', 'Kính mô phỏng nhìn bầu trời ở địa điểm và thời điểm của Đài thiên văn (thanh phía trên). Đây là mô phỏng có kiểm soát, không phải dự đoán chính xác mắt người thấy qua mọi kính ngoài đời. Không bao giờ có chế độ nhìn Mặt Trời.'));
    const grid = el('div', 'ob-insts');
    for (const inst of INSTRUMENTS) {
      const v = viewsOf(inst);
      const card = el('label', 'ob-inst');
      const r = el('input'); r.type = 'radio'; r.name = 'obInst'; r.value = inst.id; r.checked = st.equip === inst.id;
      r.addEventListener('change', () => { store.set('obs.equip', inst.id); say(`Chọn ${inst.vi}.`); });
      const specs = v.map((e) => `${e.label}${e.id === 'finder' || e.id === 'bino' ? '' : ` → ${e.mag}×`}, trường nhìn thật ${f1(e.fov)}°`).join('; ');
      card.append(r, el('b', '', inst.vi), el('span', '', inst.purpose), el('small', '', `Khẩu độ ${inst.D} mm${inst.F ? `, tiêu cự ${inst.F} mm` : ''}. Sao mờ nhất ~cấp ${f1(v[v.length - 1].lim)}, giới hạn tách ${f1(v[v.length - 1].res)}″. ${specs}.`));
      grid.append(card);
    }
    body.append(grid);
    const sel = el('select', 'ob-select'); sel.setAttribute('aria-label', 'Mục tiêu');
    for (const t of TARGETS) { const o = el('option', '', `${t.vi} · ${f1(nowOf(t).alt)}°`); o.value = t.id; sel.append(o); }
    sel.value = O.expanded || 'moon';
    const go = btn('Nhìn qua kính mô phỏng', 'ob-btn primary');
    go.addEventListener('click', () => openScope(sel.value));
    body.append(L('Mục tiêu', sel), go, el('p', 'ob-small', 'Ở kính: kéo hoặc mũi tên để quay ống, 1–4 đổi thị kính, Q/E lấy nét, thanh "Không khí" đổi độ ổn định (seeing). "Minh hoạ tăng cường" được ghi riêng, không tính là đã nhìn bằng mắt.'));
  }
  function openScope(id) {
    const t = targetById(id), now = nowOf(t);
    if (now.alt < 2) { say(`${t.vi} đang ở dưới chân trời hình học (${f1(now.alt)}°): không dẫn kính được lúc này.`); return; }
    O.hidden = true;
    api.close(true);
    scope.enterSim({ jd: st.jd, obs: st.obs, equip: st.equip, target: id, label: `${st.obs.name}, ${stamp(st.jd)}`, onExit: () => { O.hidden = false; api.open(O.sec); } });
  }

  // -- Sổ quan sát
  function renderLog() {
    const log = store.get('obs.log', []), old = store.get('sky.obs', []);
    body.append(el('p', 'ob-note', 'Mỗi lần một mục tiêu nằm giữa thị trường, đã lấy nét, đủ tối trong 2 giây, kính ghi một dòng: ngày giờ và nơi mô phỏng, thiết bị, thị kính, chế độ. Mở hồ sơ không được tính là đã quan sát. Dòng "minh hoạ tăng cường" không tính là đã nhìn bằng mắt.'));
    if (!log.length && !old.length) { body.append(el('p', 'ob-small', 'Sổ còn trống.')); return; }
    const by = new Map();
    log.forEach((line, idx) => { const id = line.split('|')[0]; if (!by.has(id)) by.set(id, []); by.get(id).push([line, idx]); });
    const ul = el('div', 'ob-loglist');
    for (const [id, items] of by) {
      const t = targetById(id); if (!t) continue;
      const sec = el('section', 'ob-logitem');
      const dates = items.map(([l]) => l.split('|')[1]).sort();
      sec.append(el('h3', '', t.vi), el('p', 'ob-small', `Lần đầu ${dates[0].replace('T', ' ')} UTC · gần nhất ${dates[dates.length - 1].replace('T', ' ')} UTC · ${items.length} lần ghi${old.includes(id) ? ' · đã nhìn bằng mắt' : ''}`));
      for (const [line, idx] of items) {
        const [, iso, ll, eq, ep, mode, note = ''] = line.split('|');
        const row = el('div', 'ob-logrow');
        row.append(el('span', '', `${iso.replace('T', ' ')} UTC · ${ll} · ${instrument(eq).vi} · ${ep === 'finder' ? 'kính tìm' : ep === 'bino' ? 'ống nhòm' : `thị kính ${ep} mm`} · ${mode === 'enh' ? 'minh hoạ tăng cường' : 'nhìn bằng mắt'}`));
        const ni = el('input', 'ob-noteinput'); ni.maxLength = 200; ni.value = note; ni.placeholder = 'Ghi chú của bạn (chữ thường)'; ni.setAttribute('aria-label', `Ghi chú cho ${t.vi} ${iso}`);
        ni.addEventListener('change', () => {
          const clean = ni.value.replace(/[\u0000-\u001f\u007f|<>]/g, ' ').slice(0, 200);
          const cur = store.get('obs.log', []); const f = cur[idx]; if (!f || f.split('|')[0] !== id) return;
          const parts = f.split('|'); parts[6] = clean; cur[idx] = parts.slice(0, 7).join('|'); store.set('obs.log', cur); say('Đã lưu ghi chú.');
        });
        row.append(ni); sec.append(row);
      }
      ul.append(sec);
    }
    const legacy = old.filter((id) => !by.has(id));
    if (legacy.length) { const sec = el('section', 'ob-logitem'); sec.append(el('h3', '', 'Ghi từ trước khi có sổ chi tiết'), el('p', 'ob-small', legacy.map((id) => (targetById(id) || { vi: id }).vi).join(', '))); ul.append(sec); }
    body.append(ul);
  }

  // -- Hệ Mặt Trời
  function renderSystem() {
    body.append(el('p', 'ob-note', 'Mô hình Mặt Trời, tám hành tinh, Trái Đất (trục nghiêng) và Mặt Trăng, bắt đầu ở thời điểm của Đài thiên văn. Quỹ đạo là quỹ đạo Kepler theo tham số Standish, không phải mô phỏng N-body. Có hai chế độ: "Dễ quan sát" (phóng to kích thước, nén khoảng cách, có ghi) và "Tỷ lệ thực". Bề mặt Trái Đất là minh hoạ, không phải bản đồ thật.'));
    const go = btn('Mở mô hình Hệ Mặt Trời', 'ob-btn primary');
    go.addEventListener('click', () => { O.hidden = true; api.close(true); orrery.openAt(st.jd, () => { O.hidden = false; api.open('system'); }); });
    body.append(go);
  }
  function renderSpace() { space = createSpace3D({ root: body, obs: st.obs, say }); }
  function renderLessons() { lessons = createLessons({ root: body, say, openSpace: () => show('space') }); }

  /* ---------- api ---------- */
  const api = {
    get active() { return O.open; },
    get section() { return O.sec; },
    open(sec = 'sky', target, season = 0) {
      if (typeof season === 'number') O.season = season;
      if (!O.open) { O.open = true; wrap.classList.remove('hidden'); document.body.classList.add('obsv-open'); onOpen(); }
      if (target) { O.expanded = target; const t = targetById(target); if (t) { filt.kind = 'all'; filt.up = false; filt.min = 0; filt.fits = false; filt.seen = 'all'; filt.dark = false; } }
      show(sec);
      setTimeout(() => { const b = tabBtns.find((x) => x.dataset.sec === O.sec); if (b) b.focus({ preventScroll: true }); }, 30);
    },
    close(handOff) {
      if (!O.open) return;
      if (space) { space.dispose(); space = null; }
      if (lessons) { lessons.dispose(); lessons = null; }
      body.textContent = '';
      O.open = false; wrap.classList.add('hidden'); document.body.classList.remove('obsv-open');
      onClose(!!handOff);
    },
    key(e) {
      if (!O.open) return false;
      if (e.key === 'Escape') { e.preventDefault(); api.close(); return true; }
      return true;                    // nothing reaches the valley while the observatory is open
    },
    update(dt) { if (!O.open) return; if (space) space.update(dt); if (lessons) lessons.update(dt); },
    // tests
    night: () => night(), setJd, reasonNot: (id) => { const r = night().rows.find((x) => x.t.id === id); return reasonNot(r.t, r.n, nowOf(r.t)); },
  };
  return api;
}
