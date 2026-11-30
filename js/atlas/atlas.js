// Thiên đồ — Những câu chuyện giữa các vì sao. The star game, as a place of its own.
//
// It is a full-screen layer with its own star chart (a 2D canvas, no WebGL), opened from the menu.
// While it is open the valley does not run at all (main.js returns from its frame early: no clock,
// no weather, no fire, nothing drawn) and it does not catch up afterwards. Nothing in here touches
// the valley's sky, its aurora, its clock, its weather or its fire, and nothing it draws is ever
// left on the valley's sky: its canvas is its own and is cleared when it closes.
//
// Three parts:
//   - Dệt chòm sao: connect a figure's real lines (find the landmark star, choose, join).
//   - Hành trình thần thoại: three lines of Greek myth (data.js), chapters of one or two steps, each
//     step one of three mechanics: weave, route (find a way star to star within reach), memory
//     (answer a sequence on Lyra's five stars, each shown with its Greek letter, a light and a note).
//   - Xưởng thiên đồ: your own imaginary figures (workshop.js).
// Rules kept: relaxed (no clock, no count) or challenge (fair rules, never a loss of progress);
// three levels of hint; undo and retry; a chapter left half way is saved and picked up after a
// reload; every chapter's tale can be read before it is played; no streaks, no daily rewards.
//
// Saved (store.js): atlas.mode, atlas.sound, atlas.vol, atlas.intro, atlas.done ('w:<cons>'),
// atlas.cur (the chapter in progress, JSON), atlas.works (workshop); chapters played go into
// sky.myth ('line:n', as before), chapters read into sky.read.
import { WEAVES, LINES, lineById, consById, starsOf, EXTRA, LYRA_LETTERS } from './data.js';
import { drawPlate, meander, BRONZE } from './art.js';
import { createWorkshop } from './workshop.js';

const DEG = Math.PI / 180;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls = 'at-btn', title) => { const b = el('button', cls, text); b.type = 'button'; if (title) b.title = title; return b; };
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
/** angular distance in degrees between two (ra hours, dec degrees) */
export function sep(a, b) {
  const d1 = a.dec * DEG, d2 = b.dec * DEG, dr = (a.ra - b.ra) * 15 * DEG;
  return Math.acos(Math.min(1, Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(dr))) / DEG;
}

/* ---------------------------------------------------------------- the steps, as pure rules (tested) */
/** a route step's nodes, and the shortest number of hops (BFS), or -1 */
export function routeGraph(step) {
  const nodes = [];
  for (const k of step.stars) {
    if (consById(k)) nodes.push(...starsOf(k));
    else { const x = EXTRA.find((e) => e.id === k); if (x) nodes.push({ ...x, cons: '' }); }
  }
  const shroud = new Set(step.shroud || []);
  const idx = new Map(nodes.map((n, i) => [n.id, i]));
  const adj = nodes.map((a, i) => nodes.map((b, j) => (i !== j && !shroud.has(a.id) && !shroud.has(b.id) && sep(a, b) <= step.reach ? j : -1)).filter((j) => j >= 0));
  const from = idx.get(step.from), to = idx.get(step.to);
  const dist = nodes.map(() => -1), prev = nodes.map(() => -1);
  dist[from] = 0; const q = [from];
  while (q.length) { const i = q.shift(); for (const j of adj[i]) if (dist[j] < 0) { dist[j] = dist[i] + 1; prev[j] = i; q.push(j); } }
  const path = [];
  if (dist[to] >= 0) for (let i = to; i >= 0; i = prev[i]) path.unshift(i);
  return { nodes, adj, from, to, shroud, best: dist[to], path };
}
/** the sequence of a memory round (deterministic from the seed) */
export function memorySeq(seed, len) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < len; i++) { let k = Math.floor(r() * 5); if (i > 0 && k === out[i - 1]) k = (k + 1 + Math.floor(r() * 4)) % 5; out.push(k); }
  return out;
}

export function createAtlas({ store, audio, reduced, keyLabel = (a) => a, onOpen = () => {}, onClose = () => {}, openTarget = null, note = () => {} }) {
  const A = {
    open: false, screen: 'home', crumbs: [],
    mode: store.get('atlas.mode', 'relax') === 'challenge' ? 'challenge' : 'relax',
    sound: store.get('atlas.sound', true),
    play: null,                 // the step being played (see startStep)
    t: 0,
  };
  audio.setGameVolume && audio.setGameVolume(store.get('atlas.vol', 0.8));
  const cue = (k, i) => { if (A.sound && A.open) audio.gameCue && audio.gameCue(k, i); };

  /* ---------- the layer ---------- */
  const wrap = el('div', 'atlas hidden'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Thiên đồ, trò chơi riêng');
  const head = el('div', 'at-head');
  const brand = el('div', 'at-brand'); brand.append(el('b', '', 'Thiên đồ'), el('span', '', 'Những câu chuyện giữa các vì sao · trò chơi riêng, bầu trời thung lũng không đổi'));
  const crumbs = el('nav', 'at-crumbs'); crumbs.setAttribute('aria-label', 'Bạn đang ở');
  const tools = el('div', 'at-tools');
  const modeBtn = btn('', 'at-chip', 'Thư giãn: không giới hạn, không đếm. Thử thách: luật chặt hơn, vẫn không mất tiến trình');
  const soundBtn = btn('', 'at-chip', 'Âm thanh của trò chơi (riêng, không ảnh hưởng nhạc thung lũng)');
  const helpBtn = btn('Hướng dẫn', 'at-chip');
  const closeBtn = btn('Đóng · Esc', 'at-chip at-close');
  tools.append(modeBtn, soundBtn, helpBtn, closeBtn);
  head.append(brand, crumbs, tools);
  const main = el('div', 'at-main');
  const live = el('p', 'at-live'); live.setAttribute('aria-live', 'polite');
  wrap.append(head, main, live);
  document.body.append(wrap);
  const say = (t) => { live.textContent = t; };
  const syncTools = () => {
    modeBtn.textContent = A.mode === 'relax' ? 'Chế độ: Thư giãn' : 'Chế độ: Thử thách';
    modeBtn.setAttribute('aria-pressed', String(A.mode === 'challenge'));
    soundBtn.textContent = A.sound ? 'Âm: bật' : 'Âm: tắt';
    soundBtn.setAttribute('aria-pressed', String(A.sound));
  };
  modeBtn.addEventListener('click', () => {
    A.mode = A.mode === 'relax' ? 'challenge' : 'relax'; store.set('atlas.mode', A.mode); syncTools();
    say(A.mode === 'relax' ? 'Thư giãn: không giới hạn thời gian, không đếm nét lạc.' : 'Thử thách: không có hình mờ dẫn đường, nét lạc được đếm, đường đi phải gọn. Không mất tiến trình khi sai.');
    if (A.play) restartStep(true);
  });
  soundBtn.addEventListener('click', () => { A.sound = !A.sound; store.set('atlas.sound', A.sound); syncTools(); });
  helpBtn.addEventListener('click', () => showHelp(true));
  closeBtn.addEventListener('click', () => close());

  /* ---------- progress ---------- */
  const mythDone = () => new Set(store.get('sky.myth', []));
  const weaveDone = () => {
    const s = new Set(store.get('atlas.done', []).filter((x) => x.startsWith('w:')).map((x) => x.slice(2)));
    for (const id of store.get('game.woven', [])) s.add(id);             // woven in the old star game: kept
    return s;
  };
  const chapterOpen = (line, ch) => ch === 0 || mythDone().has(`${line.id}:${ch - 1}`) || mythDone().has(`${line.id}:${ch}`);
  const markRead = (line, ch) => { const r = store.get('sky.read', []); const k = `${line.id}:${ch}`; if (!r.includes(k)) store.set('sky.read', [...r, k]); };
  function saveCur() {
    const p = A.play;
    if (!p) return;
    const st = { k: p.kind, links: p.links, path: p.path, round: p.round, seed: p.seed, slips: p.slips, hints: p.hints };
    store.set('atlas.cur', JSON.stringify({ src: p.src, step: p.stepIdx, st }).slice(0, 1200));
  }
  function readCur() { try { const c = JSON.parse(store.get('atlas.cur', '') || 'null'); return c && c.src ? c : null; } catch (e) { return null; } }
  const curLabel = (c) => {
    if (!c) return '';
    if (c.src.weave) { const d = consById(c.src.weave); return d ? `Dệt chòm ${d.name}` : ''; }
    const l = lineById(c.src.line); return l ? `${l.vi} · chương ${c.src.ch + 1}: ${l.chapters[c.src.ch].title}` : '';
  };

  /* ---------- navigation ---------- */
  function setCrumbs(list) {
    crumbs.textContent = '';
    list.forEach(([label, go], i) => {
      if (i) crumbs.append(el('span', 'at-sep', '›'));
      if (go && i < list.length - 1) { const b = btn(label, 'at-crumb'); b.addEventListener('click', go); crumbs.append(b); }
      else crumbs.append(el('span', 'at-here', label));
    });
    A.crumbs = list;
  }
  function screen(name, build) {
    stopStep();
    A.screen = name;
    main.textContent = '';
    main.className = `at-main at-${name}`;
    build(main);
    const f = main.querySelector('button, [tabindex="0"], input, textarea');
    if (f) f.focus({ preventScroll: true });
  }
  function back() {
    const c = A.crumbs;
    if (c.length > 1 && c[c.length - 2][1]) c[c.length - 2][1]();
    else close();
  }

  /* ---------- home ---------- */
  function home() {
    setCrumbs([['Thiên đồ', null]]);
    screen('home', (m) => {
      const cur = readCur();
      if (cur && curLabel(cur)) {
        const box = el('div', 'at-resume');
        box.append(el('p', '', `Đang chơi dở: ${curLabel(cur)}`));
        const go = btn('Tiếp tục', 'at-btn primary'); go.addEventListener('click', () => resume(cur));
        const drop = btn('Bỏ, bắt đầu khác'); drop.addEventListener('click', () => { store.set('atlas.cur', ''); home(); });
        box.append(go, drop); m.append(box);
      }
      const grid = el('div', 'at-cards');
      const card = (title, text, extra, go) => { const c = el('button', 'at-card'); c.type = 'button'; c.append(el('b', '', title), el('span', '', text), el('small', '', extra)); c.addEventListener('click', go); grid.append(c); };
      const wd = weaveDone();
      card('Dệt chòm sao', 'Tìm sao mốc, chọn hai sao, nối đúng các đường của chòm sao thật.', `${WEAVES.filter((id) => wd.has(id)).length}/${WEAVES.length} chòm đã dệt`, weaves);
      const md = mythDone(); const total = LINES.reduce((a, l) => a + l.chapters.length, 0);
      card('Hành trình thần thoại', 'Ba tuyến chuyện Hy Lạp, mỗi chương một cách chơi: dệt hình, tìm đường, ghi nhớ.', `${[...md].filter((k) => LINES.some((l) => k.startsWith(l.id + ':'))).length}/${total} chương đã chơi`, lines);
      card('Xưởng thiên đồ', 'Đặt sao, nối hình, đặt tên và viết chuyện cho chòm sao tưởng tượng của bạn.', `${store.get('atlas.works', []).length} tác phẩm`, workshopScreen);
      m.append(grid);
      m.append(el('p', 'at-note', 'Đây là một trò chơi riêng với bản đồ sao riêng. Khi bạn chơi, thung lũng tạm dừng; đóng Thiên đồ là trở về đúng chỗ cũ, giờ, mùa, thời tiết, lửa trại và bầu trời không đổi. Điểm, chương đã chơi và tác phẩm của bạn không hiện lên trời thung lũng.'));
    });
    if (!store.get('atlas.intro', false)) showHelp(true);
  }

  function weaves() {
    setCrumbs([['Thiên đồ', home], ['Dệt chòm sao', null]]);
    screen('list', (m) => {
      m.append(el('p', 'at-lead', 'Mỗi chòm là một hình nối các ngôi sao thật. Ở chế độ Thư giãn có hình mờ dẫn đường; ở Thử thách bạn phải tự nhận ra cấu trúc.'));
      const grid = el('div', 'at-grid');
      const wd = weaveDone();
      for (const id of WEAVES) {
        const d = consById(id);
        const b = btn('', 'at-tile');
        b.append(el('b', '', d.name), el('span', '', d.latin), el('small', '', `${d.stars.length} sao · ${d.edges.length} đường${wd.has(id) ? ' · ✓ đã dệt' : ''}`));
        b.addEventListener('click', () => startWeave(id));
        grid.append(b);
      }
      m.append(grid);
    });
  }

  function lines() {
    setCrumbs([['Thiên đồ', home], ['Hành trình', null]]);
    screen('list', (m) => {
      const md = mythDone();
      for (const l of LINES) {
        const box = el('section', 'at-line');
        const cv = el('canvas', 'at-plate-sm'); cv.width = 360; cv.height = 180; cv.setAttribute('aria-hidden', 'true');
        drawPlate(cv, { cons: l.chapters[0].cons, art: l.art }, 1);
        const txt = el('div', 'at-line-txt');
        txt.append(el('h3', '', l.vi), el('p', '', l.lead));
        const n = l.chapters.filter((_, i) => md.has(`${l.id}:${i}`)).length;
        txt.append(el('small', '', `${n}/${l.chapters.length} chương đã chơi`));
        const go = btn('Mở tuyến', 'at-btn primary'); go.addEventListener('click', () => lineScreen(l));
        txt.append(go);
        box.append(cv, txt); m.append(box);
      }
    });
  }

  function lineScreen(l) {
    setCrumbs([['Thiên đồ', home], ['Hành trình', lines], [l.vi, null]]);
    screen('line', (m) => {
      m.append(el('p', 'at-lead', l.lead));
      const list = el('ol', 'at-chapters');
      const md = mythDone(), rd = new Set(store.get('sky.read', []));
      l.chapters.forEach((c, i) => {
        const li = el('li');
        const open = chapterOpen(l, i);
        const st = md.has(`${l.id}:${i}`) ? 'đã chơi' : open ? 'đã mở' : 'chưa mở (chơi xong chương trước)';
        li.append(el('b', '', `${i + 1}. ${c.title}`), el('span', '', `${c.steps.map((s) => ({ weave: 'Dệt hình', route: 'Tìm đường', memory: 'Ghi nhớ' }[s.kind])).join(' + ')} · ${st}${rd.has(`${l.id}:${i}`) ? ' · đã đọc' : ''}`));
        const read = btn('Đọc chuyện'); read.addEventListener('click', () => chapterPage(l, i));
        const play = btn(open ? 'Chơi' : 'Chưa mở', 'at-btn primary'); play.disabled = !open;
        if (!open) play.title = 'Truyện vẫn đọc được; chơi xong chương trước để mở phần chơi';
        play.addEventListener('click', () => startChapter(l, i));
        li.append(read, play); list.append(li);
      });
      m.append(list);
      // the dossier: what the tale follows and what the game makes of it
      const f = l.file, dos = el('details', 'at-dossier');
      dos.append(el('summary', '', 'Hồ sơ tuyến truyện: nguồn, dị bản, phần do trò chơi sáng tạo'));
      dos.append(el('h4', '', 'Theo chuyện kể'), el('p', '', f.follows), el('h4', '', 'Dị bản khác'));
      const ul = el('ul'); for (const v of f.variants) ul.append(el('li', '', v)); dos.append(ul);
      dos.append(el('h4', '', 'Trong trò chơi'), el('p', '', f.game), el('h4', '', 'Thiên văn'), el('p', '', f.sky), el('h4', '', 'Nguồn đã đọc'));
      const sl = el('ul'); for (const [t, u] of f.src) { const li = el('li'); const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; li.append(a); sl.append(li); } dos.append(sl);
      dos.append(el('p', 'at-note', 'Lời kể trong trò chơi là bản kể lại bằng tiếng Việt của Aurora Vale, không phải bản dịch.'));
      m.append(dos);
    });
  }

  /** a chapter's page: the plate, and three tabs kept apart (tale / in the game / sky) */
  function chapterPage(l, i, after) {
    const c = l.chapters[i];
    markRead(l, i);
    setCrumbs([['Thiên đồ', home], ['Hành trình', lines], [l.vi, () => lineScreen(l)], [`Chương ${i + 1}`, null]]);
    screen('chapter', (m) => {
      const cv = el('canvas', 'at-plate'); cv.width = 720; cv.height = 300; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Tranh chương ${c.title}: hình bóng kiểu gốm Hy Lạp và hình chòm sao`);
      m.append(cv);
      let t0 = performance.now();
      const anim = () => { if (!cv.isConnected) return; const t = reduced ? 1 : Math.min(1, (performance.now() - t0) / 1600); drawPlate(cv, c, t); if (t < 1) requestAnimationFrame(anim); };
      anim();
      if (after) m.append(el('p', 'at-done', after));
      m.append(el('h2', '', `${i + 1}. ${c.title}`));
      const tabs = el('div', 'at-tabs'); tabs.setAttribute('role', 'tablist');
      const panel = el('div', 'at-panel'); panel.setAttribute('role', 'tabpanel');
      const T = [['Theo chuyện kể', () => c.tale], ['Trong trò chơi', () => [c.play, 'Đây là cách chuyển thể của trò chơi, không phải chi tiết trong nguồn cổ.']], ['Thiên văn', () => c.sky]];
      const show = (k) => {
        [...tabs.children].forEach((b, j) => { b.setAttribute('aria-selected', String(j === k)); b.tabIndex = j === k ? 0 : -1; });
        panel.textContent = '';
        for (const p of T[k][1]()) panel.append(el('p', '', p));
        if (k === 2 && c.obs && c.obs.length && openTarget) {
          const row = el('div', 'at-row');
          for (const id of c.obs) { const b = btn(`Xem thiên văn liên quan: ${id === 'double' ? 'cụm sao đôi Perseus' : id.toUpperCase()}`); b.addEventListener('click', () => openTarget(id)); row.append(b); }
          panel.append(row);
        }
      };
      T.forEach(([label], k) => { const b = btn(label, 'at-tab'); b.setAttribute('role', 'tab'); b.addEventListener('click', () => show(k)); tabs.append(b); });
      tabs.addEventListener('keydown', (e) => { const cur = [...tabs.children].findIndex((b) => b.getAttribute('aria-selected') === 'true'); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const k = (cur + (e.key === 'ArrowRight' ? 1 : 2)) % 3; show(k); tabs.children[k].focus(); } });
      m.append(tabs, panel); show(0);
      const row = el('div', 'at-row');
      const open = chapterOpen(l, i);
      const play = btn(mythDone().has(`${l.id}:${i}`) ? 'Chơi lại' : 'Chơi chương này', 'at-btn primary'); play.disabled = !open;
      play.addEventListener('click', () => startChapter(l, i));
      row.append(play);
      if (i + 1 < l.chapters.length && chapterOpen(l, i + 1)) { const nx = btn('Chương sau'); nx.addEventListener('click', () => chapterPage(l, i + 1)); row.append(nx); }
      const bk = btn('Về tuyến truyện'); bk.addEventListener('click', () => lineScreen(l)); row.append(bk);
      m.append(row);
    });
  }

  /* ---------- playing a step ---------- */
  // the stage: one canvas, the star chart drawn every frame while a step is played
  let stage = null;
  function playScreen(src, steps, stepIdx, title, saved) {
    const crumbBase = src.weave ? [['Thiên đồ', home], ['Dệt chòm sao', weaves]] : [['Thiên đồ', home], ['Hành trình', lines], [lineById(src.line).vi, () => lineScreen(lineById(src.line))]];
    setCrumbs([...crumbBase, [title, null]]);
    screen('play', (m) => {
      const cv = el('canvas', 'at-stage'); cv.tabIndex = 0; cv.setAttribute('role', 'application');
      cv.setAttribute('aria-label', 'Bản đồ sao của trò chơi. Phím mũi tên: chuyển giữa các sao; Enter hoặc Space: chọn; Backspace: hoàn tác; H: gợi ý');
      const side = el('aside', 'at-side');
      const ttl = el('h2', '', title), rule = el('p', 'at-rule'), status = el('p', 'at-status'), legend = el('p', 'at-legend');
      const row1 = el('div', 'at-row'), row2 = el('div', 'at-row');
      const hint = btn('Gợi ý · H'), undo = btn('Hoàn tác · ⌫'), retry = btn('Làm lại'), replay = btn('Xem lại chuỗi'), pause = btn('Dừng · Esc');
      row1.append(hint, undo, retry, replay); row2.append(pause);
      side.append(ttl, rule, status, row1, row2, legend);
      m.append(cv, side);
      stage = { cv, ctx: cv.getContext('2d'), rule, status, legend, hint, undo, retry, replay, pts: [], dpr: 1 };
      hint.addEventListener('click', () => doHint());
      undo.addEventListener('click', () => doUndo());
      retry.addEventListener('click', () => restartStep());
      replay.addEventListener('click', () => doReplay());
      pause.addEventListener('click', () => back());
      cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left), y = (e.clientY - r.top); const k = hit(x, y, e.pointerType === 'touch' ? 30 : 20); if (k >= 0) { A.play.focus = k; choose(k); } cv.focus({ preventScroll: true }); });
    });
    startStep(src, steps, stepIdx, saved);
  }

  function startWeave(id) {
    const cur = readCur();
    const saved = cur && cur.src.weave === id ? cur.st : null;
    playScreen({ weave: id }, [{ kind: 'weave', cons: id }], 0, `Dệt chòm ${consById(id).name}`, saved);
  }
  function startChapter(l, i, resumeCur) {
    const c = l.chapters[i];
    const cur = resumeCur || readCur();
    const same = cur && cur.src.line === l.id && cur.src.ch === i;
    playScreen({ line: l.id, ch: i }, c.steps, same ? cur.step : 0, `Chương ${i + 1}: ${c.title}`, same ? cur.st : null);
  }
  function resume(cur) {
    if (cur.src.weave) startWeave(cur.src.weave);
    else { const l = lineById(cur.src.line); if (l) startChapter(l, cur.src.ch, cur); }
  }

  /** set up step `stepIdx` of `steps`; `saved` restores a step left half way */
  function startStep(src, steps, stepIdx, saved) {
    const step = steps[stepIdx];
    const p = { src, steps, stepIdx, kind: step.kind, step, slips: 0, hints: 0, focus: -1, sel: -1, msg: '', t: 0, flash: null };
    A.play = p;
    if (step.kind === 'weave') {
      const def = consById(step.cons);
      p.def = def;
      p.stars = starsOf(step.cons);
      p.links = [];
      // the landmark: the brightest star of the figure
      p.land = p.stars.reduce((b, s, i) => (s.mag < p.stars[b].mag ? i : b), 0);
      // a few faint stars round the figure that are not part of it (illustration), to look past
      const r = rng(def.id.charCodeAt(0) * 131 + def.id.charCodeAt(2));
      const ras = p.stars.map((s) => s.ra), decs = p.stars.map((s) => s.dec);
      const span = Math.max(4, Math.max(...decs) - Math.min(...decs)), cra = ras.reduce((a, b) => a + b, 0) / ras.length, cde = decs.reduce((a, b) => a + b, 0) / decs.length;
      p.decoys = [];
      for (let i = 0; i < 40 && p.decoys.length < 5; i++) {
        const d = { ra: cra + (r() - 0.5) * span * 1.3 / 15 / Math.cos(cde * DEG), dec: cde + (r() - 0.5) * span * 1.3, mag: 3.6 + r() * 0.8, name: 'sao nền', decoy: true };
        if (p.stars.every((s) => sep(s, d) > span * 0.12) && p.decoys.every((s) => sep(s, d) > span * 0.12)) p.decoys.push(d);
      }
      p.nodes = [...p.stars, ...p.decoys];
      if (saved && saved.k === 'weave') { p.links = (saved.links || []).filter((e) => e >= 0 && e < def.edges.length); p.slips = saved.slips | 0; p.hints = saved.hints | 0; }
    } else if (step.kind === 'route') {
      const G = routeGraph(step);
      p.G = G; p.nodes = G.nodes; p.path = [G.from];
      if (saved && saved.k === 'route' && Array.isArray(saved.path) && saved.path[0] === G.from && saved.path.every((i, k) => k === 0 || G.adj[saved.path[k - 1]].includes(i))) p.path = saved.path.slice();
      if (saved && saved.k === 'route') { p.slips = saved.slips | 0; p.hints = saved.hints | 0; }
    } else if (step.kind === 'memory') {
      p.stars = starsOf('lyr');
      p.nodes = p.stars;
      p.rounds = step.rounds.map((n) => n + (A.mode === 'challenge' ? 1 : 0));
      p.round = saved && saved.k === 'memory' ? Math.min(saved.round | 0, p.rounds.length - 1) : 0;
      p.seed = saved && saved.k === 'memory' && saved.seed ? saved.seed : (Math.random() * 1e9) | 0;
      p.noReplay = !!step.noReplay && A.mode === 'challenge';
      beginRound();
    }
    layoutStage();
    describeStep();
    saveCur();
  }
  function stopStep() { A.play = null; stage = null; }
  function restartStep(quiet) {
    const p = A.play; if (!p) return;
    startStep(p.src, p.steps, p.stepIdx, null);
    if (!quiet) say('Bắt đầu lại bước này. Không mất gì.');
  }

  /* ---------- the chart ---------- */
  function layoutStage() {
    const s = stage, p = A.play; if (!s || !p) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = s.cv.clientWidth || 800, H = s.cv.clientHeight || 600;
    s.cv.width = Math.round(W * dpr); s.cv.height = Math.round(H * dpr); s.dpr = dpr; s.W = W; s.H = H;
    // gnomonic projection about the mean of the step's stars, east to the left (as the sky is seen)
    const ns = p.nodes;
    const r0 = ns[0].ra, un = (ra) => ra - 24 * Math.round((ra - r0) / 24);
    const ra0 = ns.reduce((a, n) => a + un(n.ra), 0) / ns.length, de0 = ns.reduce((a, n) => a + n.dec, 0) / ns.length;
    const proj = (n) => {
      const a = (un(n.ra) - ra0) * 15 * DEG, d = n.dec * DEG, d0 = de0 * DEG;
      const c = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
      return [-(Math.cos(d) * Math.sin(a)) / c / DEG, (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / c / DEG];
    };
    const xy = ns.map(proj);
    const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]);
    const pad = Math.min(W, H) * 0.12;
    const ex = Math.max(1, Math.max(...xs) - Math.min(...xs)), ey = Math.max(1, Math.max(...ys) - Math.min(...ys));
    const k = Math.min((W - 2 * pad) / ex, (H - 2 * pad) / ey);
    const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
    s.pts = xy.map(([x, y]) => [W / 2 + (x - mx) * k, H / 2 - (y - my) * k]);
    s.pxPerDeg = k;
    s.proj = (n) => { const [x, y] = proj(n); return [W / 2 + (x - mx) * k, H / 2 - (y - my) * k]; };
    // the faint field (illustration): fixed per step
    const rr = rng(Math.round(Math.abs(ra0 * 1000 + de0 * 37)) + 7);
    s.field = Array.from({ length: Math.round(W * H / 9000) }, () => [rr() * W, rr() * H, 0.4 + rr() * 0.9, rr()]);
  }
  const radiusOf = (mag) => Math.max(1.6, 5.6 - mag * 0.95);
  function hit(x, y, r) {
    const s = stage, p = A.play; if (!s || !p) return -1;
    let best = -1, bd = r;
    s.pts.forEach(([px, py], i) => { if (!clickable(i)) return; const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function clickable(i) {
    const p = A.play;
    if (p.kind === 'memory') return p.phase === 'input';
    return true;
  }

  /* ---------- the three mechanics ---------- */
  function choose(i) {
    const p = A.play; if (!p) return;
    if (p.kind === 'weave') chooseWeave(i);
    else if (p.kind === 'route') chooseRoute(i);
    else chooseMemory(i);
  }
  // weave: choose a star, then another; a thread appears if the two are joined in the figure
  function chooseWeave(i) {
    const p = A.play, n = p.nodes[i];
    if (n.decoy) { p.sel = -1; flash(i, 'miss'); slip(`${n.name}: ngôi sao này không thuộc hình ${p.def.name} (sao nền minh hoạ).`); return; }
    if (p.sel < 0 || p.sel === i) { p.sel = p.sel === i ? -1 : i; say(p.sel < 0 ? 'Bỏ chọn.' : `Đã chọn ${n.name}. Chọn một sao nối với nó.`); return; }
    const a = p.sel, b = i;
    const e = p.def.edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
    p.sel = i;
    if (e < 0) { flash(i, 'miss'); slip(`${p.nodes[a].name} và ${n.name} không nối với nhau trong hình.`); return; }
    if (p.links.includes(e)) { say(`${p.nodes[a].name} – ${n.name} đã nối rồi.`); return; }
    p.links.push(e); cue('link', p.links.length);
    flash(i, 'ok');
    say(`Nối ${p.nodes[a].name} – ${n.name}. ${p.links.length}/${p.def.edges.length} đường.`);
    saveCur();
    if (p.links.length === p.def.edges.length) stepDone();
  }
  function slip(text) {
    const p = A.play;
    cue('miss');
    if (A.mode === 'challenge') p.slips++;
    say(text + (A.mode === 'challenge' ? ` Nét lạc: ${p.slips}.` : ''));
    saveCur();
  }
  // route: from the current star, step to a star within reach (not shrouded)
  function chooseRoute(i) {
    const p = A.play, G = p.G, cur = p.path[p.path.length - 1];
    if (i === cur) { say(`Đang ở ${G.nodes[i].name}.`); return; }
    if (G.shroud.has(G.nodes[i].id)) { flash(i, 'miss'); slip(`${G.nodes[i].name} đang bị mây biển che (gạch chéo): không đi qua được.`); return; }
    if (!G.adj[cur].includes(i)) { flash(i, 'miss'); slip(`${G.nodes[i].name} ở ngoài tầm với (${sep(G.nodes[cur], G.nodes[i]).toFixed(1)}° > ${p.step.reach}°).`); return; }
    p.path.push(i); cue('step', p.path.length);
    flash(i, 'ok');
    say(`Tới ${G.nodes[i].name} (${p.path.length - 1} bước).`);
    saveCur();
    if (i === G.to) {
      const hops = p.path.length - 1;
      if (A.mode === 'challenge' && hops > G.best + 1) { say(`Đã tới Alpheratz sau ${hops} bước, nhưng luật Thử thách cần tối đa ${G.best + 1} bước (đường ngắn nhất: ${G.best}). Hoàn tác vài bước hoặc làm lại; không mất gì.`); return; }
      stepDone(hops === G.best ? 'Đường ngắn nhất.' : '');
    }
  }
  // memory: the sequence is shown (light, Greek letter, note), then answered
  function beginRound() {
    const p = A.play;
    p.seq = memorySeq(p.seed + p.round * 7919, p.rounds[p.round]);
    p.input = [];
    p.phase = 'show'; p.showT = -0.6; p.showI = -1;
  }
  function chooseMemory(i) {
    const p = A.play; if (p.phase !== 'input') return;
    const want = p.seq[p.input.length];
    cue('note', i);
    flash(i, i === want ? 'ok' : 'miss');
    if (i !== want) {
      say(`Chưa đúng: nốt thứ ${p.input.length + 1} là ${LYRA_LETTERS[want]} (${p.stars[want].name}). Xem chuỗi lại và thử tiếp; không mất gì.`);
      if (A.mode === 'challenge') p.slips++;
      p.phase = 'wait'; p.waitT = 1.4;
      saveCur();
      return;
    }
    p.input.push(i);
    if (p.input.length === p.seq.length) {
      p.round++;
      if (p.round >= p.rounds.length) { stepDone(); return; }
      say(`Đúng cả ${p.seq.length} nốt. Lượt ${p.round + 1}/${p.rounds.length}.`);
      saveCur();
      p.phase = 'wait'; p.waitT = 1.0; p.next = true;
    }
  }
  function doReplay() {
    const p = A.play; if (!p || p.kind !== 'memory') return;
    if (p.noReplay) { say('Thử thách của chương này: không được "ngoái lại" xem chuỗi. Sai một nốt thì chuỗi tự chiếu lại.'); return; }
    p.input = []; p.phase = 'show'; p.showT = -0.4; p.showI = -1;
  }
  function doUndo() {
    const p = A.play; if (!p) return;
    if (p.kind === 'weave' && p.links.length) { const e = p.links.pop(); const [a, b] = p.def.edges[e]; say(`Gỡ đường ${p.nodes[a].name} – ${p.nodes[b].name}.`); p.sel = -1; }
    else if (p.kind === 'route' && p.path.length > 1) { p.path.pop(); say(`Lùi về ${p.G.nodes[p.path[p.path.length - 1]].name}.`); }
    else if (p.kind === 'memory' && p.input.length && p.phase === 'input') { p.input.pop(); say('Bỏ nốt vừa chọn.'); }
    else say('Không có gì để hoàn tác.');
    saveCur();
  }
  // hints: three levels, each says more; using them is never a loss
  function doHint() {
    const p = A.play; if (!p) return;
    p.hints = Math.min(3, p.hints + 1);
    if (p.kind === 'weave') {
      const lit = new Set(p.links.flatMap((e) => p.def.edges[e]));
      const missing = p.def.edges.map((e, k) => k).filter((k) => !p.links.includes(k));
      const next = missing.find((k) => lit.has(p.def.edges[k][0]) || lit.has(p.def.edges[k][1])) ?? missing[0];
      p.hintEdge = next;
      if (p.hints === 1) say(`Gợi ý 1: sao mốc là ${p.stars[p.land].name}, sáng nhất hình. ${next !== undefined ? `Thử bắt đầu từ ${p.stars[p.def.edges[next][0]].name}.` : ''}`);
      else if (p.hints === 2) say('Gợi ý 2: một đường còn thiếu hiện bằng nét chấm.');
      else say('Gợi ý 3: cả hình hiện bằng nét chấm.');
    } else if (p.kind === 'route') {
      // the shortest way from where you are now
      const G = p.G, cur = p.path[p.path.length - 1];
      const sub = routeGraph({ ...p.step, from: G.nodes[cur].id });
      p.hintPath = sub.path;
      if (p.hints === 1) say(`Gợi ý 1: các sao có vòng nét đứt là sao trong tầm với (${p.step.reach}°). Sao gạch chéo không đi qua được.`);
      else if (p.hints === 2) say(sub.path.length > 1 ? `Gợi ý 2: bước tiếp theo trên một đường ngắn nhất là ${G.nodes[sub.path[1]].name}.` : 'Gợi ý 2: từ đây không còn đường; hãy hoàn tác.');
      else say('Gợi ý 3: một đường ngắn nhất hiện bằng nét chấm.');
    } else {
      if (p.hints === 1) say('Gợi ý 1: mỗi sao có một chữ cái Hy Lạp riêng: ' + p.stars.map((s, k) => `${LYRA_LETTERS[k]} = ${s.name}`).join(', ') + '.');
      else if (p.hints === 2) say('Gợi ý 2: dải ô dưới bản đồ ghi các chữ đã đáp; chữ tiếp theo hiện mờ.');
      else say(`Gợi ý 3: chuỗi lượt này là ${p.seq.map((k) => LYRA_LETTERS[k]).join(' ')}.`);
    }
    saveCur();
  }
  function flash(i, kind) { const p = A.play; if (p) p.flash = { i, kind, t: 0 }; }

  /** a step finished: the next step, or the chapter */
  function stepDone(extra = '') {
    const p = A.play;
    cue('done');
    if (p.stepIdx + 1 < p.steps.length) {
      const src = p.src, steps = p.steps, k = p.stepIdx + 1;
      say(`Xong bước ${p.stepIdx + 1}. ${extra} Sang bước ${k + 1}.`);
      setTimeout(() => { if (A.open && A.play === p) startStep(src, steps, k, null); }, reduced ? 200 : 900);
      return;
    }
    const slips = p.slips, hints = p.hints;
    store.set('atlas.cur', '');
    const summary = `${A.mode === 'challenge' ? `Thử thách · nét lạc ${slips}` : 'Thư giãn'}${hints ? ` · dùng ${hints} gợi ý` : ''}${extra ? ` · ${extra}` : ''}`;
    if (p.src.weave) {
      const id = p.src.weave;
      const d = store.get('atlas.done', []); if (!d.includes(`w:${id}`)) store.set('atlas.done', [...d, `w:${id}`]);
      const gw = store.get('game.woven', []); if (!gw.includes(id)) store.set('game.woven', [...gw, id]);
      finishWeave(id, summary);
    } else {
      const l = lineById(p.src.line), ch = p.src.ch;
      const md = store.get('sky.myth', []); const key = `${l.id}:${ch}`;
      const first = !md.includes(key);
      if (first) { store.set('sky.myth', [...md, key]); note(`y:${l.id}${ch}`); }
      chapterPage(l, ch, `Hoàn thành chương ${ch + 1} (${summary}).${ch + 1 < l.chapters.length ? ' Chương sau đã mở.' : ` ${l.vi}: trọn tuyến.`}`);
    }
  }
  function finishWeave(id, summary) {
    const d = consById(id);
    setCrumbs([['Thiên đồ', home], ['Dệt chòm sao', weaves], [d.name, null]]);
    screen('chapter', (m) => {
      const cv = el('canvas', 'at-plate'); cv.width = 720; cv.height = 300; cv.setAttribute('aria-hidden', 'true');
      m.append(cv); drawPlate(cv, { cons: id, art: { cas: 'throne', cep: 'crown', cet: 'wave', and: 'chain', per: 'sandal', ori: 'bow', sco: 'sting', lyr: 'starlyre' }[id] || 'lyre' }, 1);
      m.append(el('p', 'at-done', `Đã dệt xong chòm ${d.name} (${d.latin}) · ${summary}.`));
      if (d.legend) m.append(el('p', '', d.legend));
      m.append(el('p', 'at-note', 'Hình nối các sao chỉ là cách vẽ: các ngôi sao của một chòm thường ở rất xa nhau trong không gian (xem "Chòm sao trong không gian" ở Đài thiên văn).'));
      const row = el('div', 'at-row');
      const i = WEAVES.indexOf(id);
      if (i + 1 < WEAVES.length) { const nx = btn(`Dệt tiếp: ${consById(WEAVES[i + 1]).name}`, 'at-btn primary'); nx.addEventListener('click', () => startWeave(WEAVES[i + 1])); row.append(nx); }
      const bk = btn('Về danh sách'); bk.addEventListener('click', weaves); row.append(bk);
      m.append(row);
    });
  }

  function describeStep() {
    const s = stage, p = A.play; if (!s || !p) return;
    const ch = A.mode === 'challenge';
    if (p.kind === 'weave') {
      s.rule.textContent = `Chọn một sao rồi chọn sao nối với nó. Nối đủ ${p.def.edges.length} đường của hình ${p.def.name}. ${ch ? 'Thử thách: không có hình mờ dẫn đường; chọn sai được đếm là nét lạc, không mất gì.' : 'Thư giãn: hình mờ dẫn đường hiện sẵn.'}`;
      s.legend.textContent = 'Sao có tên là sao thật của chòm (vị trí J2000). Chấm nhỏ mờ và vài "sao nền" là minh hoạ, không phải danh mục thật.';
    } else if (p.kind === 'route') {
      s.rule.textContent = `Dẫn ánh sáng từ ${p.G.nodes[p.G.from].name} tới ${p.G.nodes[p.G.to].name}: mỗi bước chỉ tới một sao cách sao hiện tại không quá ${p.step.reach}° (vòng tròn nét đứt), không qua sao bị mây biển che (gạch chéo, dấu ✕). ${ch ? `Thử thách: tới nơi trong tối đa ${p.G.best + 1} bước.` : 'Thư giãn: đi bao nhiêu bước cũng được.'} Đường đi này là cách chuyển thể của trò chơi.`;
      s.legend.textContent = 'Vị trí các sao là thật (J2000); "mây biển" và tầm với là luật chơi.';
    } else {
      s.rule.textContent = `Xem các sao của Thiên Cầm sáng lên theo thứ tự (mỗi sao có chữ cái Hy Lạp và một nốt riêng), rồi chọn lại đúng thứ tự. ${p.rounds.length} lượt: ${p.rounds.join(', ')} nốt. ${p.noReplay ? 'Thử thách: không được xem lại.' : 'Có thể xem lại chuỗi bất cứ lúc nào.'}`;
      s.legend.textContent = 'Không cần nghe: chữ cái và ô thứ tự cho biết đủ. Cơ chế ghi nhớ là cách diễn đạt của trò chơi, không phải chi tiết trong nguồn cổ.';
    }
    s.replay.classList.toggle('hidden', p.kind !== 'memory');
    s.replay.disabled = !!p.noReplay;
  }
  function statusText() {
    const p = A.play;
    if (p.kind === 'weave') return `Đã nối ${p.links.length}/${p.def.edges.length} đường${A.mode === 'challenge' ? ` · nét lạc ${p.slips}` : ''}${p.sel >= 0 ? ` · đang chọn: ${p.nodes[p.sel].name}` : ''}`;
    if (p.kind === 'route') { const cur = p.G.nodes[p.path[p.path.length - 1]]; return `Đang ở ${cur.name} · ${p.path.length - 1} bước${A.mode === 'challenge' ? ` (tối đa ${p.G.best + 1})` : ''}`; }
    return `Lượt ${Math.min(p.round + 1, p.rounds.length)}/${p.rounds.length} · ${p.phase === 'show' ? 'đang xem chuỗi' : p.phase === 'input' ? `đáp ${p.input.length}/${p.seq.length}` : '…'}`;
  }

  /* ---------- drawing (only while open) ---------- */
  function draw(dt) {
    const s = stage, p = A.play; if (!s || !p) return;
    if (s.cv.clientWidth !== s.W || s.cv.clientHeight !== s.H) layoutStage();
    const g = s.ctx, W = s.W, H = s.H;
    g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    // the chart: deep indigo, a faint grid of right ascension/declination is not drawn (it is not a real chart's)
    const bg = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#1b2550'); bg.addColorStop(1, '#0b1026');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    meander(g, 10, W - 10, 14, 12, 'rgba(201,161,94,0.35)');
    for (const [x, y, r, tw] of s.field) { g.fillStyle = `rgba(220,225,255,${0.25 + 0.3 * tw})`; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(A.t * 3);
    if (p.flash) { p.flash.t += dt; if (p.flash.t > 0.8) p.flash = null; }
    const P = s.pts;
    const line = (a, b, style, dash, w = 2) => { g.save(); g.strokeStyle = style; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); g.stroke(); g.restore(); };
    if (p.kind === 'weave') {
      const guide = A.mode === 'relax' || p.hints >= 3;
      p.def.edges.forEach(([a, b], e) => {
        if (p.links.includes(e)) line(a, b, '#e9c98a', null, 2.6);
        else if (guide) line(a, b, 'rgba(201,161,94,0.35)', [4, 6], 1.4);
        else if (p.hints >= 2 && e === p.hintEdge) line(a, b, 'rgba(240,214,150,0.75)', [3, 5], 1.6);
      });
    } else if (p.kind === 'route') {
      const G = p.G, cur = p.path[p.path.length - 1];
      // reach circle round the current star
      g.save(); g.strokeStyle = 'rgba(201,161,94,0.45)'; g.setLineDash([5, 7]); g.beginPath(); g.arc(P[cur][0], P[cur][1], p.step.reach * s.pxPerDeg, 0, 6.283); g.stroke(); g.restore();
      for (let k = 1; k < p.path.length; k++) line(p.path[k - 1], p.path[k], '#e9c98a', null, 2.6);
      if (p.hints >= 3 && p.hintPath) for (let k = 1; k < p.hintPath.length; k++) line(p.hintPath[k - 1], p.hintPath[k], 'rgba(240,214,150,0.7)', [3, 5], 1.6);
      // the reachable ones: a dashed ring (shape, not only colour)
      for (const j of G.adj[cur]) { g.save(); g.strokeStyle = 'rgba(236,214,160,0.8)'; g.setLineDash([3, 3]); g.lineWidth = 1.4; g.beginPath(); g.arc(P[j][0], P[j][1], 12, 0, 6.283); g.stroke(); g.restore(); }
      // the shrouded: hatched with a cross
      for (const id of G.shroud) {
        const j = G.nodes.findIndex((n) => n.id === id); if (j < 0) continue;
        const [x, y] = P[j];
        g.save(); g.fillStyle = 'rgba(60,70,100,0.75)'; g.beginPath(); g.arc(x, y, 18, 0, 6.283); g.fill();
        g.strokeStyle = 'rgba(200,210,240,0.55)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 18, 0, 6.283); g.clip();
        for (let o = -18; o < 18; o += 5) { g.beginPath(); g.moveTo(x + o, y - 18); g.lineTo(x + o + 18, y + 18); g.stroke(); }
        g.restore();
        g.fillStyle = '#dfe6ff'; g.font = '600 14px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('✕', x, y + 5);
      }
      // the goal: a ring and a flag shape
      { const [x, y] = P[G.to]; g.save(); g.strokeStyle = '#f2d7a0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 16 + 3 * pulse, 0, 6.283); g.stroke(); g.beginPath(); g.moveTo(x + 16, y - 22); g.lineTo(x + 16, y - 6); g.moveTo(x + 16, y - 22); g.lineTo(x + 28, y - 18); g.lineTo(x + 16, y - 14); g.stroke(); g.restore(); }
    }
    // the stars
    p.nodes.forEach((n, i) => {
      const [x, y] = P[i];
      let r = radiusOf(n.mag);
      const inFig = !n.decoy;
      const halo = g.createRadialGradient(x, y, 0, x, y, r * 4);
      halo.addColorStop(0, inFig ? 'rgba(255,244,214,0.55)' : 'rgba(220,225,255,0.3)'); halo.addColorStop(1, 'rgba(255,244,214,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 4, 0, 6.283); g.fill();
      g.fillStyle = inFig ? '#fff5da' : '#cfd6f2'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      if (p.kind === 'memory') {
        const lit = (p.phase === 'show' && p.showI >= 0 && p.seq[p.showI] === i) || (p.flash && p.flash.i === i);
        g.save(); g.strokeStyle = lit ? '#ffe6a6' : 'rgba(201,161,94,0.5)'; g.lineWidth = lit ? 3 : 1.2;
        g.beginPath(); g.arc(x, y, lit ? 26 + (reduced ? 0 : 4 * pulse) : 20, 0, 6.283); g.stroke(); g.restore();
        g.fillStyle = lit ? '#ffe6a6' : '#d9c79c'; g.font = `600 ${lit ? 22 : 16}px Georgia, serif`; g.textAlign = 'center';
        g.fillText(LYRA_LETTERS[i], x, y - 30);
      } else if (inFig) {
        g.fillStyle = 'rgba(230,214,170,0.78)'; g.font = '12px system-ui, sans-serif'; g.textAlign = 'left';
        const show = p.kind === 'route' || i === p.land || (p.kind === 'weave' && (A.mode === 'relax' || p.hints >= 1));
        if (show) g.fillText(n.name + (p.kind === 'weave' && i === p.land ? ' · sao mốc' : ''), x + r + 6, y - r - 2);
      }
      if (p.sel === i) { g.save(); g.strokeStyle = '#ffe6a6'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 15, 0, 6.283); g.stroke(); g.restore(); }
      if (p.focus === i) { g.save(); g.strokeStyle = '#9fd0ff'; g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeRect(x - 19, y - 19, 38, 38); g.restore(); }
      if (p.kind === 'weave' && p.hints === 1 && i === p.land) { g.save(); g.strokeStyle = 'rgba(255,230,166,0.9)'; g.beginPath(); g.arc(x, y, 22 + 3 * pulse, 0, 6.283); g.stroke(); g.restore(); }
      if (p.flash && p.flash.i === i && p.kind !== 'memory') {
        g.save(); g.strokeStyle = p.flash.kind === 'ok' ? '#bfe8a8' : '#ffb4a0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 18 + 14 * p.flash.t, 0, 6.283); g.stroke();
        g.fillStyle = g.strokeStyle; g.font = '600 15px system-ui'; g.textAlign = 'center'; g.fillText(p.flash.kind === 'ok' ? '✓' : '✕', x, y + 34); g.restore();
      }
    });
    if (p.kind === 'route') { const [x, y] = P[p.path[p.path.length - 1]]; g.save(); g.fillStyle = '#ffe6a6'; g.beginPath(); g.arc(x, y, 6, 0, 6.283); g.fill(); g.restore(); }
    // the memory strip: one cell per note, the answered letters written in
    if (p.kind === 'memory' && p.seq) {
      const n = p.seq.length, cw = 40, x0 = W / 2 - n * cw / 2, y0 = H - 64;
      for (let k = 0; k < n; k++) {
        g.strokeStyle = 'rgba(201,161,94,0.7)'; g.lineWidth = 1.5; g.strokeRect(x0 + k * cw + 4, y0, cw - 8, 40);
        let ch = '';
        if (k < p.input.length) ch = LYRA_LETTERS[p.input[k]];
        else if (p.phase === 'show' && k <= p.showI) ch = LYRA_LETTERS[p.seq[k]];
        else if (p.hints >= 2 && k === p.input.length && p.phase === 'input') ch = LYRA_LETTERS[p.seq[k]];
        g.fillStyle = k < p.input.length ? '#f0dca8' : 'rgba(240,220,168,0.5)'; g.font = '600 20px Georgia, serif'; g.textAlign = 'center';
        if (ch) g.fillText(ch, x0 + k * cw + cw / 2, y0 + 27);
      }
    }
    s.status.textContent = statusText();
    // memory timing
    if (p.kind === 'memory') {
      if (p.phase === 'show') {
        const per = reduced ? 1.1 : 0.85;
        p.showT += dt;
        const k = Math.floor(p.showT / per);
        if (k !== p.showI && k >= 0) { p.showI = k; if (k < p.seq.length) cue('note', p.seq[k]); }
        if (p.showT > per * p.seq.length + 0.3) { p.phase = 'input'; p.showI = -1; say(`Đến lượt bạn: ${p.seq.length} nốt.`); }
      } else if (p.phase === 'wait') {
        p.waitT -= dt;
        if (p.waitT <= 0) { if (p.next) { p.next = false; beginRound(); } else { p.input = []; p.phase = 'show'; p.showT = -0.3; p.showI = -1; } }
      }
    }
  }

  /* ---------- the workshop ---------- */
  let workshop = null;
  function workshopScreen() {
    setCrumbs([['Thiên đồ', home], ['Xưởng thiên đồ', null]]);
    screen('workshop', (m) => { workshop = createWorkshop({ root: m, store, say, reduced }); });
  }

  /* ---------- help ---------- */
  function showHelp(on) {
    const old = wrap.querySelector('.at-help'); if (old) old.remove();
    if (!on) return;
    const box = el('div', 'at-help'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Hướng dẫn Thiên đồ');
    box.append(el('h3', '', 'Thiên đồ: cách chơi'));
    const ul = el('ul');
    for (const t of [
      'Dệt hình: chọn một sao, rồi chọn sao nối với nó. Đường đúng thì sợi chỉ hiện ra.',
      'Tìm đường: từ sao hiện tại, chỉ đi tới sao trong vòng nét đứt; sao gạch chéo không đi được.',
      'Ghi nhớ: các sao sáng theo thứ tự, mỗi sao có chữ cái Hy Lạp; lặp lại đúng thứ tự.',
      'Bàn phím: mũi tên chuyển giữa các sao, Enter hoặc Space để chọn, Backspace hoàn tác, H gợi ý, Esc lùi một bước.',
      'Chạm: chạm vào sao; vùng chạm rộng hơn hình vẽ.',
      'Thư giãn: không giới hạn, có hình mờ dẫn đường. Thử thách: luật chặt hơn; sai không bao giờ làm mất tiến trình.',
      'Chương đang dở được lưu; tải lại trang vẫn tiếp tục được.',
    ]) ul.append(el('li', '', t));
    const ok = btn('Đã hiểu', 'at-btn primary');
    ok.addEventListener('click', () => { store.set('atlas.intro', true); box.remove(); const f = main.querySelector('button, canvas'); if (f) f.focus({ preventScroll: true }); });
    box.append(ul, ok); wrap.append(box); ok.focus({ preventScroll: true });
  }

  /* ---------- keys (main.js hands every key to us while we are open) ---------- */
  function moveFocus(dx, dy) {
    const s = stage, p = A.play; if (!s || !p) return;
    const from = p.focus >= 0 ? s.pts[p.focus] : [s.W / 2, s.H / 2];
    let best = -1, bc = Infinity;
    s.pts.forEach(([x, y], i) => {
      if (i === p.focus || !clickable(i)) return;
      const vx = x - from[0], vy = y - from[1], d = Math.hypot(vx, vy); if (d < 1) return;
      const cosA = (vx * dx + vy * dy) / d; if (cosA < 0.3) return;
      const c = d * (2 - cosA); if (c < bc) { bc = c; best = i; }
    });
    if (best >= 0) { p.focus = best; say(`${p.nodes[best].name}${p.kind === 'memory' ? ` (${LYRA_LETTERS[best]})` : ''}`); }
  }
  function key(e) {
    if (!A.open) return false;
    const k = e.key;
    if (wrap.querySelector('.at-help')) { if (k === 'Escape') { e.preventDefault(); showHelp(false); store.set('atlas.intro', true); } return true; }
    if (k === 'Escape') { e.preventDefault(); back(); return true; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if (typing) return true;
    if (A.play && A.screen === 'play') {
      const p = A.play;
      if (k === 'ArrowLeft') { e.preventDefault(); moveFocus(-1, 0); }
      else if (k === 'ArrowRight') { e.preventDefault(); moveFocus(1, 0); }
      else if (k === 'ArrowUp') { e.preventDefault(); moveFocus(0, -1); }
      else if (k === 'ArrowDown') { e.preventDefault(); moveFocus(0, 1); }
      else if ((k === 'Enter' || k === ' ') && document.activeElement === stage.cv) { e.preventDefault(); if (p.focus >= 0 && clickable(p.focus)) choose(p.focus); }
      else if (k === 'Backspace' || k.toLowerCase() === 'z') { e.preventDefault(); doUndo(); }
      else if (k.toLowerCase() === 'h') { e.preventDefault(); doHint(); }
    }
    return true;                   // nothing reaches the valley while the game is open
  }

  /* ---------- open / close ---------- */
  function open(where) {
    if (A.open) { if (where) route(where); return; }
    A.open = true;
    wrap.classList.remove('hidden');
    document.body.classList.add('atlas-open');
    onOpen();
    syncTools();
    route(where);
  }
  function route(where) {
    if (where && where.startsWith('line:')) { const [, id, ch] = where.split(':'); const l = lineById(id); if (l) { if (ch !== undefined) chapterPage(l, +ch); else lineScreen(l); return; } }
    if (where === 'weave') { weaves(); return; }
    if (where === 'workshop') { workshopScreen(); return; }
    if (where === 'lines') { lines(); return; }
    home();
  }
  function close() {
    if (!A.open) return;
    saveCur();
    stopStep();
    if (workshop) { workshop.dispose(); workshop = null; }
    main.textContent = '';
    A.open = false;
    wrap.classList.add('hidden');
    document.body.classList.remove('atlas-open');
    showHelp(false);
    onClose();
  }

  return {
    get active() { return A.open; },
    get screen() { return A.screen; },
    get play() { return A.play; },
    get mode() { return A.mode; },
    open, close, key,
    update(dt) { if (!A.open) return; A.t += dt; draw(dt); if (workshop) workshop.update(dt); },
    // for tests: choose a node, the state of the step
    choose: (i) => choose(i), hint: doHint, undo: doUndo, replay: doReplay, restart: restartStep,
    setMode: (m) => { A.mode = m === 'challenge' ? 'challenge' : 'relax'; store.set('atlas.mode', A.mode); syncTools(); },
    startWeave, startChapter: (line, ch) => startChapter(lineById(line), ch), chapterPage: (line, ch) => chapterPage(lineById(line), ch),
  };
}
