// Chòm sao trong không gian: a constellation's stars placed at their measured distances, seen first
// from the Earth (the familiar figure) and then from outside (the same stars far apart in depth).
// A 2D canvas with its own small perspective projection: no WebGL, nothing on the valley's sky.
//
// Distances, as read on Wikipedia on 29 Nov 2026 (light years). Where the star's own page gives a
// measured value with its uncertainty, that is used and shown with an error bar; where only the
// list page gives a value (no uncertainty, no reference), it is shown as such. No distance is made up.
import { consById } from '../sky/constellations.js';

const DEG = Math.PI / 180;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const W = (t) => `https://en.wikipedia.org/wiki/${t}`;
// per constellation, in constellations.js's star order: [name, ly, minus, plus, source]
export const DIST = {
  ori: { src: W('List_of_stars_in_Orion'), stars: [
    ['Betelgeuse', 548, 140, 90, 'trang Betelgeuse: 408–548 năm ánh sáng (+90/−49), Joyce và cộng sự 2020; Gaia không đo được vì sao quá sáng'],
    ['Bellatrix', 243, null, null, 'trang danh sách (không ghi sai số)'],
    ['Alnitak', 1260, 180, 180, 'trang Alnitak: 1.260 ± 180, Hummel và cộng sự 2013 (trang danh sách ghi 817)'],
    ['Alnilam', 1250, 26, 26, 'trang Alnilam: 1.250 ± 26, Oplištilová và cộng sự 2025 (trang danh sách ghi 1.342, theo số đo Hipparcos cũ)'],
    ['Mintaka', 1246, 3, 3, 'trang Mintaka: 1.245,9 ± 3,3 cho δ Ori A, Oplištilová và cộng sự 2023 (trang danh sách ghi 916)'],
    ['Saiph', 721, null, null, 'trang danh sách (không ghi sai số)'],
    ['Rigel', 773, null, null, 'trang danh sách (không ghi sai số)'],
  ] },
  uma: { src: W('List_of_stars_in_Ursa_Major'), stars: [
    ['Dubhe', 124, null, null, 'trang danh sách'], ['Merak', 79, null, null, 'trang danh sách'], ['Phecda', 84, null, null, 'trang danh sách'],
    ['Megrez', 81, null, null, 'trang danh sách'], ['Alioth', 81, null, null, 'trang danh sách'], ['Mizar', 83, null, null, 'trang danh sách (Mizar A)'], ['Alkaid', 101, null, null, 'trang danh sách'],
  ] },
  cas: { src: W('List_of_stars_in_Cassiopeia'), stars: [
    ['Schedar', 228, null, null, 'trang danh sách'], ['Caph', 54, null, null, 'trang danh sách'],
    ['γ Cas', 550, 10, 10, 'trang Gamma Cassiopeiae: 550 ± 10, Hipparcos (van Leeuwen 2007) (trang danh sách ghi 613)'],
    ['Ruchbah', 99, null, null, 'trang danh sách'], ['Segin', 442, null, null, 'trang danh sách'],
  ] },
  lyr: { src: W('List_of_stars_in_Lyra'), stars: [
    ['Vega', 25.04, 0.07, 0.07, 'trang Vega: 25,04 ± 0,07'], ['ζ Lyr', 154, null, null, 'trang danh sách (ζ1 Lyr)'], ['Sheliak', 881, null, null, 'trang danh sách'],
    ['Sulafat', 634, null, null, 'trang danh sách'], ['δ Lyr', 898, null, null, 'trang danh sách (δ2 Lyr)'],
  ] },
};
const NAMES = { ori: 'Lạp Hộ (Orion)', uma: 'Bắc Đẩu (Đại Hùng)', cas: 'Thiên Hậu (Cassiopeia)', lyr: 'Thiên Cầm (Lyra)' };
const unit = (ra, dec) => [Math.cos(dec * DEG) * Math.cos(ra * 15 * DEG), Math.cos(dec * DEG) * Math.sin(ra * 15 * DEG), Math.sin(dec * DEG)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** rotate v about the unit axis k by angle a (Rodrigues) */
const rot = (v, k, a) => add(add(mul(v, Math.cos(a)), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - Math.cos(a))));

export function createSpace3D({ root, say }) {
  const S = { cid: 'ori', t: 0, spin: 0, log: false, drag: null, tGoal: 0 };
  const box = el('div', 'sp3');
  const bar = el('div', 'ob-filters');
  const sel = el('select', 'ob-select'); sel.setAttribute('aria-label', 'Chòm sao');
  for (const id of Object.keys(DIST)) { const o = el('option', '', NAMES[id]); o.value = id; sel.append(o); }
  const view = el('input'); view.type = 'range'; view.min = '0'; view.max = '100'; view.value = '0'; view.setAttribute('aria-label', 'Từ nhìn từ Trái Đất tới nhìn từ bên ngoài');
  const earth = el('button', 'ob-chip', 'Nhìn từ Trái Đất'), side = el('button', 'ob-chip', 'Nhìn từ bên ngoài'); earth.type = side.type = 'button';
  const logB = el('input'); logB.type = 'checkbox'; logB.setAttribute('aria-label', 'Thang logarit');
  const lab = (t, ...k) => { const w = el('label', 'ob-field'); w.append(el('span', '', t), ...k); return w; };
  bar.append(lab('Chòm', sel), earth, lab('Góc nhìn', view), side, lab('Thang log (nén khoảng cách)', logB));
  const cv = el('canvas', 'sp3-canvas'); cv.width = 900; cv.height = 520; cv.tabIndex = 0; cv.setAttribute('role', 'img');
  const note = el('p', 'ob-note');
  const table = el('table', 'sp3-table');
  box.append(bar, cv, note, table);
  root.append(box);
  sel.addEventListener('change', () => { S.cid = sel.value; S.spin = 0; build(); });
  view.addEventListener('input', () => { S.tGoal = +view.value / 100; });
  earth.addEventListener('click', () => { S.tGoal = 0; view.value = '0'; S.spin = 0; });
  side.addEventListener('click', () => { S.tGoal = 1; view.value = '100'; });
  logB.addEventListener('change', () => { S.log = logB.checked; build(); });
  cv.addEventListener('pointerdown', (e) => { S.drag = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
  cv.addEventListener('pointermove', (e) => { if (!S.drag) return; S.spin += (e.clientX - S.drag[0]) * 0.01; S.tGoal = Math.min(1, Math.max(0, S.tGoal - (e.clientY - S.drag[1]) * 0.004)); view.value = String(Math.round(S.tGoal * 100)); S.drag = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', () => { S.drag = null; });
  cv.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') S.spin -= 0.1; else if (e.key === 'ArrowRight') S.spin += 0.1; else if (e.key === 'ArrowUp') S.tGoal = Math.min(1, S.tGoal + 0.1); else if (e.key === 'ArrowDown') S.tGoal = Math.max(0, S.tGoal - 0.1); else return; e.preventDefault(); view.value = String(Math.round(S.tGoal * 100)); });

  let M = null;
  const scaleD = (d) => (S.log ? 120 * Math.log10(1 + d / 10) : d);
  function build() {
    const def = consById(S.cid), D = DIST[S.cid];
    const stars = def.stars.map(([ra, dec], k) => { const [name, d, lo, hi, src] = D.stars[k]; const u = unit(ra, dec); return { name, d, lo, hi, src, u, p: mul(u, scaleD(d)) }; });
    const c = norm(stars.reduce((a, s) => add(a, s.u), [0, 0, 0]));
    const ds = stars.map((s) => scaleD(s.d)).sort((a, b) => a - b), med = ds[Math.floor(ds.length / 2)];
    const pivot = mul(c, med);
    const pole = [0, 0, 1], axis = norm(cross(c, pole));      // turning about this takes you off the line of sight
    M = { def, stars, c, pivot, axis, far: Math.max(...stars.map((s) => scaleD(s.d))) };
    table.textContent = '';
    const hr = el('tr'); for (const h of ['Sao', 'Khoảng cách (năm ánh sáng)', 'Sai số', 'Nguồn']) hr.append(el('th', '', h)); table.append(hr);
    for (const s of stars) { const tr = el('tr'); tr.append(el('td', '', s.name), el('td', '', s.d.toLocaleString('vi-VN')), el('td', '', s.lo != null ? `−${s.lo.toLocaleString('vi-VN')} / +${s.hi.toLocaleString('vi-VN')}` : 'không ghi'), el('td', '', s.src)); table.append(tr); }
    const span = Math.max(...stars.map((s) => s.d)) / Math.min(...stars.map((s) => s.d));
    note.textContent = `${NAMES[S.cid]}: sao gần nhất và xa nhất của hình chênh nhau khoảng ${span.toFixed(1).replace('.', ',')} lần về khoảng cách. Hình nối chỉ có nghĩa khi nhìn từ Trái Đất; từ chỗ khác các sao không còn xếp thành hình ấy. Nguồn chung: ${D.src}. ${S.log ? 'Đang dùng thang logarit: khoảng cách đã bị nén để nhìn rõ, không đúng tỷ lệ.' : 'Thang tuyến tính: đúng tỷ lệ khoảng cách.'} Đây là mô hình để hiểu, không phải chuyến bay thật tới các sao.`;
    say(`${NAMES[S.cid]}: ${stars.length} sao, từ ${Math.min(...stars.map((s) => s.d))} đến ${Math.max(...stars.map((s) => s.d))} năm ánh sáng.`);
  }
  build();

  function draw() {
    const g = cv.getContext('2d'), Wd = cv.width, H = cv.height;
    g.fillStyle = '#060a14'; g.fillRect(0, 0, Wd, H);
    const { stars, pivot, axis, c } = M;
    // the camera: at the Earth looking at the figure (t = 0), swung round the figure's middle as t grows
    const toEarth = mul(pivot, -1);
    let off = rot(toEarth, axis, S.t * 80 * DEG);
    off = rot(off, c, S.spin);
    const cam = add(pivot, off);
    const fwd = norm(sub(pivot, cam));
    let up0 = Math.abs(dot(fwd, [0, 0, 1])) > 0.95 ? [1, 0, 0] : [0, 0, 1];
    const right = norm(cross(fwd, up0)), up = cross(right, fwd);
    const dist0 = Math.hypot(...off);
    // the field of view: fit the figure as seen from the Earth, then keep it
    const f = Math.min(Wd, H) * 0.5 / Math.tan(14 * DEG) * (S.cid === 'uma' ? 0.6 : S.cid === 'lyr' ? 1.6 : 1);
    const P = (q) => { const v = sub(q, cam), z = dot(v, fwd); if (z <= 1e-6) return null; return [Wd / 2 + f * dot(v, right) / z * (S.t > 0.02 ? Math.min(1, 1 + S.t * 0) : 1), H / 2 - f * dot(v, up) / z, z]; };
    // sight lines from the Earth to each star
    const pe = P([0, 0, 0]);
    g.lineWidth = 1;
    for (const s of stars) {
      const ps = P(s.p);
      if (pe && ps && S.t > 0.05) { g.strokeStyle = 'rgba(140,170,220,0.22)'; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(pe[0], pe[1]); g.lineTo(ps[0], ps[1]); g.stroke(); g.setLineDash([]); }
      // error bars along the line of sight
      if (s.lo != null && S.t > 0.05) {
        const a = P(mul(s.u, scaleD(Math.max(0.01, s.d - s.lo)))), b = P(mul(s.u, scaleD(s.d + s.hi)));
        if (a && b) { g.strokeStyle = 'rgba(255,200,120,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.lineWidth = 1; }
      }
    }
    // the figure's lines: solid from the Earth, dashed once you are elsewhere (it is only a picture from here)
    g.strokeStyle = `rgba(233,201,138,${0.8 - 0.45 * S.t})`; g.lineWidth = 1.6;
    if (S.t > 0.05) g.setLineDash([6, 5]);
    for (const [a, b] of M.def.edges) { const pa = P(stars[a].p), pb = P(stars[b].p); if (pa && pb) { g.beginPath(); g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); g.stroke(); } }
    g.setLineDash([]);
    for (const s of stars) {
      const ps = P(s.p); if (!ps) continue;
      g.fillStyle = '#fff4da'; g.beginPath(); g.arc(ps[0], ps[1], 4, 0, 6.283); g.fill();
      g.fillStyle = '#d9e2f6'; g.font = '12px system-ui'; g.textAlign = 'left';
      g.fillText(`${s.name} · ${s.d.toLocaleString('vi-VN')} ly${s.lo == null ? '' : ` ±`}`, ps[0] + 7, ps[1] - 6);
    }
    if (pe && S.t > 0.05) { g.fillStyle = '#7fc4ff'; g.beginPath(); g.arc(pe[0], pe[1], 5, 0, 6.283); g.fill(); g.fillStyle = '#bfe1ff'; g.fillText('Trái Đất (Mặt Trời)', pe[0] + 8, pe[1] + 4); }
    // a scale bar at the figure's depth
    if (!S.log) {
      const z = Math.max(1, dist0), unitLy = [10, 50, 100, 200, 500, 1000].find((u) => f * u / z > 60) || 1000;
      const px = f * unitLy / z;
      g.strokeStyle = '#c9d6ea'; g.lineWidth = 2; g.beginPath(); g.moveTo(20, H - 24); g.lineTo(20 + px, H - 24); g.stroke();
      g.fillStyle = '#c9d6ea'; g.fillText(`${unitLy} năm ánh sáng (ở độ sâu của hình)`, 24 + px, H - 20);
    } else { g.fillStyle = '#ffcf8a'; g.fillText('Thang logarit: khoảng cách bị nén, không đúng tỷ lệ', 20, H - 20); }
    g.fillStyle = '#9fb0c8'; g.fillText(S.t < 0.05 ? 'Nhìn từ Trái Đất: các sao xếp thành hình quen thuộc' : 'Nhìn từ bên ngoài: vạch cam là khoảng sai số; nét đứt nối tới Trái Đất', 20, 22);
    cv.setAttribute('aria-label', `${NAMES[S.cid]} ${S.t < 0.05 ? 'nhìn từ Trái Đất' : 'nhìn từ bên ngoài'}. Khoảng cách: ${stars.map((s) => `${s.name} ${s.d}`).join(', ')} năm ánh sáng.`);
  }
  return {
    update(dt) { S.t += (S.tGoal - S.t) * Math.min(1, dt * 3); draw(); },
    setObs() {},
    dispose() { box.remove(); },
    state: S,
  };
}
