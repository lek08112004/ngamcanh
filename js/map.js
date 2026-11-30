// The map of the valley (key L, or the menu): an SVG drawn from the world's own coordinates, so
// it cannot drift from the land. North (−z) is up, one unit is one metre.
//  - water from streamX/streamW (world.js), the same functions the ground shader and fishing use;
//  - the cabin, the tent, the fire, the garden and the flower walk, the bench, the tea stool, the
//    fishing spots, the telescope, and the valley's landmarks (found or not yet: trek.found);
//  - you: a small arrow where you stand, turned the way you look (only while the map is open);
//  - filters by kind, two views (the whole valley / round the camp), labels that would overlap
//    are left off (they still show on hover and focus);
//  - choosing a place points the compass at it (setGuide) and closes the map. It never moves you.
// Nothing here runs while the map is closed.
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.append(e);
  return e;
};
const VIEWS = {
  valley: { x0: -70, x1: 135, z0: -140, z1: 122, name: 'Toàn thung lũng' },
  camp: { x0: -32, x1: 52, z0: -42, z1: 34, name: 'Quanh trại' },
};
const KINDS = [
  ['place', 'Nơi chốn'], ['do', 'Việc để làm'], ['home', 'Nhà và lều'],
];

/**
 * ctx: { streamX, streamW, cabin: {x,z,yaw}, tent: {x,z,yaw}, fire: {x,z}, garden: {x,z,hx,hz},
 *        walk: [[x,z],[x,z]], marks: () => [{ id, name, x, z, kind, note, found }],
 *        player: () => ({ x, z, yaw, where }), guide(name, x, z), toast(text) }
 */
export function createMap(ctx) {
  const root = document.createElement('div');
  root.id = 'mapBox';
  root.className = 'map-box hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'mapTitle');
  const card = document.createElement('div');
  card.className = 'glass map-card';
  const head = document.createElement('div');
  head.className = 'map-head';
  const title = document.createElement('h2');
  title.id = 'mapTitle';
  title.textContent = 'Bản đồ thung lũng';
  const close = document.createElement('button');
  close.type = 'button'; close.className = 'chip'; close.id = 'mapClose'; close.textContent = 'Đóng · Esc';
  const viewBar = document.createElement('div');
  viewBar.className = 'map-chips'; viewBar.setAttribute('role', 'group'); viewBar.setAttribute('aria-label', 'Phạm vi bản đồ');
  const filterBar = document.createElement('div');
  filterBar.className = 'map-chips'; filterBar.setAttribute('role', 'group'); filterBar.setAttribute('aria-label', 'Hiện những gì');
  head.append(title, viewBar, filterBar, close);
  const stage = document.createElement('div');
  stage.className = 'map-stage';
  const info = document.createElement('p');
  info.className = 'map-info';
  info.setAttribute('aria-live', 'polite');
  card.append(head, stage, info);
  root.append(card);
  document.body.append(root);

  let view = 'valley', open = false, timer = 0, ret = null;
  const show = { place: true, do: true, home: true };
  let me = null, svgEl = null, markEls = [];

  const chip = (bar, label, pressed, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = label;
    b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', fn);
    bar.append(b);
    return b;
  };
  for (const [id, v] of Object.entries(VIEWS)) chip(viewBar, v.name, id === view, () => { view = id; for (const c of viewBar.children) c.setAttribute('aria-pressed', String(c.textContent === v.name)); draw(); });
  for (const [k, label] of KINDS) {
    const b = chip(filterBar, label, true, () => { show[k] = !show[k]; b.setAttribute('aria-pressed', String(show[k])); draw(); });
  }

  /* ---- drawing (once per open, per view or filter change) ---- */
  function draw() {
    const V = VIEWS[view];
    stage.textContent = '';
    svgEl = svg('svg', { viewBox: `${V.x0} ${V.z0} ${V.x1 - V.x0} ${V.z1 - V.z0}`, class: 'map-svg', role: 'img', 'aria-label': `Bản đồ, ${V.name.toLowerCase()}` });
    stage.append(svgEl);
    const k = (V.x1 - V.x0) / 200;                 // a "map pixel" in metres, for strokes and text
    svg('rect', { x: V.x0, y: V.z0, width: V.x1 - V.x0, height: V.z1 - V.z0, class: 'map-land' }, svgEl);
    // the stream and the pond: the band between its two banks
    const left = [], right = [];
    for (let z = -200; z <= -30; z += 2) { const x = ctx.streamX(z), w = ctx.streamW(z); left.push(`${(x - w).toFixed(1)},${z}`); right.unshift(`${(x + w).toFixed(1)},${z}`); }
    svg('polygon', { points: [...left, ...right].join(' '), class: 'map-water' }, svgEl);
    // the garden, its walk from the camp, the flower beds' slope in front of the camp
    const G = ctx.garden;
    svg('rect', { x: G.x - G.hx, y: G.z - G.hz, width: G.hx * 2, height: G.hz * 2, rx: 3, class: 'map-garden' }, svgEl);
    svg('line', { x1: ctx.walk[0][0], y1: ctx.walk[0][1], x2: ctx.walk[1][0], y2: ctx.walk[1][1], class: 'map-path', 'stroke-width': 1.6 * k }, svgEl);
    // the short walk to the east hill (trail.js), dashed
    if (ctx.trail) svg('polyline', { points: ctx.trail().map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' '), class: 'map-trail', 'stroke-width': 1.2 * k, 'stroke-dasharray': `${3 * k} ${2.2 * k}` }, svgEl);
    // the cabin and the tent, turned as they stand
    const box = (o, w, d, cls) => { const g = svg('g', { transform: `translate(${o.x} ${o.z}) rotate(${(-o.yaw * 180 / Math.PI).toFixed(1)})` }, svgEl); svg('rect', { x: -w / 2, y: -d / 2, width: w, height: d, class: cls, 'stroke-width': 0.6 * k }, g); };
    if (show.home) { box(ctx.cabin, 5.2, 7.2, 'map-cabin'); box(ctx.tent, 3.2, 3.9, 'map-tent'); }
    svg('circle', { cx: ctx.fire.x, cy: ctx.fire.z, r: 1.2 * k + 0.6, class: 'map-fire' }, svgEl);
    // the marks: a dot and a label each; labels that would sit on another are left off (they show on focus)
    markEls = [];
    const taken = [];
    const marks = ctx.marks().filter((m) => show[m.kind] && m.x >= V.x0 && m.x <= V.x1 && m.z >= V.z0 && m.z <= V.z1);
    marks.sort((a, b) => (b.found ? 1 : 0) - (a.found ? 1 : 0));
    for (const m of marks) {
      const g = svg('g', { class: `map-mark kind-${m.kind}${m.found === false ? ' unfound' : ''}`, tabindex: 0, role: 'button', 'aria-label': `${m.name}${m.found === false ? ', chưa tới' : ''}. Bấm để la bàn dẫn đường` }, svgEl);
      svg('circle', { cx: m.x, cy: m.z, r: 2.4 * k, 'stroke-width': 0.5 * k }, g);
      if (m.found === false) svg('text', { x: m.x, y: m.z + 1.1 * k, 'font-size': 3 * k, 'text-anchor': 'middle', class: 'map-q' }, g).textContent = '?';
      const w = m.name.length * 1.95 * k, h = 4.2 * k, lx = m.x + 3.4 * k, ly = m.z + 1.3 * k;
      const clash = taken.some((t) => lx < t[2] && t[0] < lx + w && ly - h < t[3] && t[1] < ly);
      const label = svg('text', { x: lx, y: ly, 'font-size': 3.6 * k, class: `map-label${clash ? ' hidden-label' : ''}` }, g);
      label.textContent = m.name;
      if (!clash) taken.push([lx, ly - h, lx + w, ly]);
      const pick = () => { ctx.guide(m.name, m.x, m.z); api.close(); ctx.toast(`La bàn chỉ tới ${m.name}. Cứ đi theo kim`); };
      g.addEventListener('click', pick);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      g.addEventListener('focus', () => { info.textContent = `${m.name}${m.found === false ? ' (chưa tới)' : ''} · ${m.note || ''}`; });
      g.addEventListener('mouseenter', () => { info.textContent = `${m.name}${m.found === false ? ' (chưa tới)' : ''} · ${m.note || ''}`; });
      markEls.push(g);
    }
    // north, and the scale
    const sx = V.x0 + 6 * k, sy = V.z1 - 8 * k;
    svg('line', { x1: sx, y1: sy, x2: sx + 20, y2: sy, class: 'map-scale', 'stroke-width': 0.8 * k }, svgEl);
    svg('text', { x: sx, y: sy - 2 * k, 'font-size': 3.4 * k, class: 'map-label' }, svgEl).textContent = '20 m';
    svg('text', { x: V.x1 - 8 * k, y: V.z0 + 9 * k, 'font-size': 5 * k, class: 'map-north', 'text-anchor': 'middle' }, svgEl).textContent = 'B';
    // you
    me = svg('g', { class: 'map-me' }, svgEl);
    svg('path', { d: `M 0 ${-4 * k} L ${2.6 * k} ${3 * k} L 0 ${1.6 * k} L ${-2.6 * k} ${3 * k} Z`, 'stroke-width': 0.5 * k }, me);
    tick();
  }
  function tick() {
    if (!open || !me) return;
    const p = ctx.player();
    me.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.z.toFixed(2)}) rotate(${p.yaw.toFixed(1)})`);
    if (!info.textContent || info.dataset.auto === '1') { info.textContent = p.where ? `Bạn đang ở ${p.where}` : 'Mũi tên là chỗ bạn đứng, quay theo hướng bạn nhìn'; info.dataset.auto = '1'; }
    timer = setTimeout(tick, 250);
  }
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...root.querySelectorAll('button, [tabindex="0"]')].filter((x) => !x.classList.contains('hidden'));
    const i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });
  close.addEventListener('click', () => api.close());
  root.addEventListener('click', (e) => { if (e.target === root) api.close(); });

  const api = {
    get open() { return open; },
    show() {
      if (open) return;
      open = true; ret = document.activeElement;
      root.classList.remove('hidden');
      document.body.classList.add('map-open', 'dialog-open');
      info.textContent = ''; info.dataset.auto = '1';
      draw();
      close.focus();
    },
    close() {
      if (!open) return;
      open = false;
      clearTimeout(timer); timer = 0;
      root.classList.add('hidden');
      document.body.classList.remove('map-open', 'dialog-open');
      stage.textContent = ''; svgEl = null; me = null; markEls = [];
      if (ret && document.contains(ret)) ret.focus({ preventScroll: true });
    },
    toggle() { if (open) api.close(); else api.show(); },
    /** (tests) the marks drawn now, and whether their labels are shown */
    drawn: () => markEls.map((g) => ({ name: g.querySelector('.map-label').textContent, label: !g.querySelector('.map-label').classList.contains('hidden-label') })),
  };
  return api;
}
