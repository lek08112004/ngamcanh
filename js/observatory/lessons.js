// Bài khám phá: six short lessons, each a question, something to move, what you see, a short
// explanation, and a way back to the start. Illustrations on a 2D canvas, said to be diagrams:
// circles for orbits, exaggerated sizes, nothing here predicts a date. Where a number is computed it
// says how (the day-length formula is the usual approximation, good to a few minutes away from the poles).
const DEG = Math.PI / 180;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
/** the Sun's declination on day n of the year (the usual cosine approximation, about 0.5° from the true value) */
export const sunDec = (n) => -23.44 * Math.cos(2 * Math.PI / 365 * (n + 10));
/** hours of daylight at latitude lat on day n (sunrise equation, geometric; 24 or 0 inside the polar circles) */
export function dayLength(lat, n) {
  const x = -Math.tan(lat * DEG) * Math.tan(sunDec(n) * DEG);
  if (x <= -1) return 24; if (x >= 1) return 0;
  return 2 * Math.acos(x) / DEG / 15;
}
const LESSONS = [
  { id: 'day', q: 'Vì sao có ngày và đêm?', how: 'Kéo thanh trượt để Trái Đất quay. Chấm vàng là một nơi ở vĩ độ đã chọn.',
    why: 'Trái Đất tự quay một vòng mỗi ngày. Nửa quay về phía Mặt Trời là ban ngày, nửa kia là ban đêm. Mặt Trời không "đi" quanh ta; chính ta quay qua phía sáng rồi phía tối.' },
  { id: 'season', q: 'Vì sao có mùa?', how: 'Kéo để Trái Đất đi quanh Mặt Trời. Trục nghiêng 23,4° luôn chỉ về cùng một hướng.',
    why: 'Vì trục nghiêng giữ nguyên hướng, nửa năm bán cầu bắc ngả về phía Mặt Trời (nắng chiếu cao hơn, ngày dài hơn: mùa hè), nửa năm ngả ra xa. Khoảng cách tới Mặt Trời thay đổi rất ít và không phải nguyên nhân: Trái Đất gần Mặt Trời nhất vào đầu tháng Một.' },
  { id: 'phase', q: 'Vì sao Mặt Trăng đổi pha?', how: 'Kéo để Mặt Trăng đi quanh Trái Đất. Bên phải là Mặt Trăng như thấy từ Trái Đất.',
    why: 'Mặt Trăng luôn được chiếu sáng một nửa. Pha là phần của nửa sáng ấy quay về phía ta: lúc ở giữa ta và Mặt Trời ta chỉ thấy mặt tối (trăng non), lúc ở phía đối diện ta thấy cả mặt sáng (trăng tròn). Bóng Trái Đất không gây ra pha.' },
  { id: 'eclipse', q: 'Vì sao không phải trăng non nào cũng có nhật thực?', how: 'Kéo để đổi tháng. Hình nhìn ngang: quỹ đạo Mặt Trăng nghiêng khoảng 5,1° so với mặt phẳng quỹ đạo Trái Đất.',
    why: 'Phần lớn các lần trăng non, Mặt Trăng đi qua phía trên hoặc phía dưới đường nối Trái Đất – Mặt Trời, nên bóng của nó không chạm Trái Đất. Chỉ khi trăng non rơi gần một trong hai "nút" (chỗ quỹ đạo cắt mặt phẳng) mới có nhật thực. Đây chỉ là minh hoạ hình học, không dự báo ngày nhật thực.' },
  { id: 'retro', q: 'Vì sao Sao Hoả có lúc như đi lùi?', how: 'Kéo thời gian. Đường thẳng là hướng nhìn từ Trái Đất tới Sao Hoả; dải trên cùng là vị trí biểu kiến của nó trên nền sao.',
    why: 'Trái Đất đi nhanh hơn trên quỹ đạo trong. Khi Trái Đất vượt qua Sao Hoả, hướng nhìn tới Sao Hoả quét ngược lại một lúc, nên trên nền sao nó như vẽ một vòng. Sao Hoả không thật sự đi lùi. Quỹ đạo vẽ là đường tròn, tỷ lệ chu kỳ 1 : 1,88 và bán kính 1 : 1,52.' },
  { id: 'view', q: 'Vì sao từ chỗ khác sẽ thấy chòm sao khác?', how: 'Mở "Chòm sao trong không gian" và xoay góc nhìn.',
    why: 'Các sao của một chòm thường cách ta rất khác nhau: Orion có sao cách khoảng 240 năm ánh sáng và sao cách hơn 1.200 năm ánh sáng. Chúng chỉ nằm cùng hướng khi nhìn từ Trái Đất. Bước sang một bên đủ xa, hình chòm sao tan ra.' },
];

export function createLessons({ root, say, openSpace }) {
  const S = { id: 'day', v: 0, lat: 21, t: 0 };
  const box = el('div', 'lsn');
  const nav = el('div', 'ob-filters');
  const sel = el('select', 'ob-select'); sel.setAttribute('aria-label', 'Bài');
  LESSONS.forEach((l, i) => { const o = el('option', '', `${i + 1}. ${l.q}`); o.value = l.id; sel.append(o); });
  nav.append(sel);
  const q = el('h3', ''), how = el('p', 'ob-small');
  const cv = el('canvas', 'lsn-canvas'); cv.width = 860; cv.height = 420; cv.setAttribute('role', 'img');
  const ctl = el('div', 'ob-filters');
  const slider = el('input'); slider.type = 'range'; slider.min = '0'; slider.max = '1000'; slider.value = '0'; slider.setAttribute('aria-label', 'Thao tác của bài');
  const latSel = el('select', 'ob-select'); latSel.setAttribute('aria-label', 'Vĩ độ');
  for (const [v, t] of [[68.4, 'Thung lũng 68,4°B'], [21, 'Hà Nội 21°B'], [0, 'Xích đạo'], [-34, 'Sydney 34°N']]) { const o = el('option', '', t); o.value = String(v); latSel.append(o); }
  latSel.value = String(S.lat);            // what the box shows is what is computed
  const reset = el('button', 'ob-chip', 'Về trạng thái đầu'); reset.type = 'button';
  const go3d = el('button', 'ob-btn primary', 'Mở Chòm sao trong không gian'); go3d.type = 'button';
  const result = el('p', 'lsn-result'); result.setAttribute('aria-live', 'polite');
  const why = el('details', 'lsn-why'); why.append(el('summary', '', 'Vì sao?'), el('p'));
  ctl.append(slider, latSel, reset, go3d);
  box.append(nav, q, how, cv, ctl, result, why);
  root.append(box);
  const lab = () => LESSONS.find((l) => l.id === S.id);
  function setLesson(id) {
    S.id = id; S.v = 0; slider.value = '0';
    const L = lab();
    q.textContent = L.q; how.textContent = L.how; why.querySelector('p').textContent = L.why; why.open = false;
    latSel.classList.toggle('hidden', !(id === 'day' || id === 'season'));
    slider.classList.toggle('hidden', id === 'view');
    go3d.classList.toggle('hidden', id !== 'view');
    draw();
  }
  sel.addEventListener('change', () => setLesson(sel.value));
  slider.addEventListener('input', () => { S.v = +slider.value / 1000; draw(); });
  latSel.addEventListener('change', () => { S.lat = +latSel.value; draw(); });
  reset.addEventListener('click', () => { setLesson(S.id); say('Đã về trạng thái đầu.'); });
  go3d.addEventListener('click', () => openSpace());

  function draw() {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.fillStyle = '#0a0f1c'; g.fillRect(0, 0, W, H);
    g.font = '13px system-ui'; g.textAlign = 'left';
    const sun = (x, y, r) => { const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.2); gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.45, '#ffcf6a'); gr.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.2, 0, 6.283); g.fill(); };
    const label = (t, x, y, c = '#cfd9ea') => { g.fillStyle = c; g.fillText(t, x, y); };
    let res = '';
    if (S.id === 'day') {
      // seen from above the North Pole, the Sun far to the left
      sun(-40, H / 2, 90);
      const cx = W * 0.58, cy = H / 2, R = 150;
      g.fillStyle = '#163a5e'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, Math.PI / 2); g.fill();     // the night half, away from the Sun
      const a = S.v * 2 * Math.PI - Math.PI;                    // the place's angle (counter-clockwise from the Sun's side)
      const rr = R * Math.cos(S.lat * DEG);
      const px = cx - rr * Math.cos(a), py = cy - rr * Math.sin(a);
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(cx, cy, rr, 0, 6.283); g.stroke();
      g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(px, py, 7, 0, 6.283); g.fill();
      const h = ((S.v * 24) + 12) % 24;
      const dayside = Math.cos(a) > 0;
      res = `Giờ mặt trời tại nơi đó khoảng ${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}: ${dayside ? 'phía ngày' : 'phía đêm'}.`;
      label('Nhìn từ trên cực Bắc (minh hoạ, không theo tỷ lệ). Mặt Trời ở bên trái.', 16, 22);
    } else if (S.id === 'season') {
      const cx = W * 0.38, cy = H / 2, R = 150;
      sun(cx, cy, 26);
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(cx, cy, R, R * 0.55, 0, 0, 6.283); g.stroke();
      const ang = S.v * 2 * Math.PI, ex = cx + R * Math.cos(ang), ey = cy + R * 0.55 * Math.sin(ang);
      g.fillStyle = '#2f6fa8'; g.beginPath(); g.arc(ex, ey, 16, 0, 6.283); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(ex - 22 * Math.sin(23.44 * DEG), ey + 22 * Math.cos(23.44 * DEG)); g.lineTo(ex + 22 * Math.sin(23.44 * DEG), ey - 22 * Math.cos(23.44 * DEG)); g.stroke(); g.lineWidth = 1;
      // which day: the angle 0 (right) is put at the June solstice
      const n = Math.round((172 + S.v * 365) % 365);
      const dec = sunDec(n), dl = dayLength(S.lat, n), noon = 90 - Math.abs(S.lat - dec);
      const d = new Date(Date.UTC(2026, 0, 1 + n));
      res = `Ngày ${d.getUTCDate()}/${d.getUTCMonth() + 1}: Mặt Trời ở xích vĩ ${dec.toFixed(1).replace('.', ',')}°. Ở ${latSel.options[latSel.selectedIndex].text}: buổi trưa cao ${Math.max(0, noon).toFixed(0)}°, ngày dài ${dl === 24 ? '24 giờ (mặt trời nửa đêm)' : dl === 0 ? '0 giờ (đêm địa cực)' : `${dl.toFixed(1).replace('.', ',')} giờ`}.`;
      // the inset: the noon Sun's height over the horizon
      const ix = W * 0.78, iy = H * 0.72;
      g.strokeStyle = '#8fa4bd'; g.beginPath(); g.moveTo(ix - 90, iy); g.lineTo(ix + 90, iy); g.stroke();
      const sa = Math.max(0, noon) * DEG;
      g.strokeStyle = '#ffd98a'; g.beginPath(); g.moveTo(ix, iy); g.lineTo(ix - 80 * Math.cos(sa), iy - 80 * Math.sin(sa)); g.stroke();
      sun(ix - 80 * Math.cos(sa), iy - 80 * Math.sin(sa), 6);
      label('Mặt Trời lúc trưa', ix - 60, iy + 22);
      label('Ngày dài tính bằng công thức gần đúng (xích vĩ Mặt Trời dạng cosin), sai vài phút; khúc xạ không tính.', 16, H - 14, '#9fb0c8');
    } else if (S.id === 'phase') {
      const cx = W * 0.36, cy = H / 2, R = 130;
      sun(-30, cy, 70);
      g.fillStyle = '#2f6fa8'; g.beginPath(); g.arc(cx, cy, 22, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
      const a = S.v * 2 * Math.PI + Math.PI;                    // start at new moon (between the Earth and the Sun)
      const mx = cx + R * Math.cos(a), my = cy - R * Math.sin(a);
      g.fillStyle = '#d9d4c6'; g.beginPath(); g.arc(mx, my, 14, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.7)'; g.beginPath(); g.arc(mx, my, 14, -Math.PI / 2, Math.PI / 2); g.fill();     // its night half, away from the Sun
      // as seen from the Earth: elongation e = angle from the Sun; lit fraction (1 - cos e) / 2
      const e = ((a - Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const k = (1 - Math.cos(e)) / 2, ix = W * 0.8, iy = cy, r = 80;
      g.fillStyle = '#20232b'; g.beginPath(); g.arc(ix, iy, r, 0, 6.283); g.fill();
      const waxing = e < Math.PI, c = Math.cos(e);
      g.fillStyle = '#ece6d4'; g.beginPath();
      // the lit limb faces the Sun's side: right while waxing (as seen from the northern hemisphere)
      if (waxing) { g.arc(ix, iy, r, -Math.PI / 2, Math.PI / 2); g.ellipse(ix, iy, Math.abs(c) * r, r, 0, Math.PI / 2, -Math.PI / 2, c < 0); }
      else { g.arc(ix, iy, r, Math.PI / 2, -Math.PI / 2); g.ellipse(ix, iy, Math.abs(c) * r, r, 0, -Math.PI / 2, Math.PI / 2, c < 0); }
      g.fill();
      // named by the lit fraction: a quarter is only near 50 %, not a quarter of the month either side
      const name = k < 0.03 ? 'Trăng non' : k > 0.97 ? 'Trăng tròn' : Math.abs(k - 0.5) <= 0.06 ? (waxing ? 'Bán nguyệt đầu tháng' : 'Bán nguyệt cuối tháng')
        : k < 0.5 ? (waxing ? 'Trăng lưỡi liềm đầu tháng' : 'Trăng lưỡi liềm cuối tháng') : (waxing ? 'Trăng khuyết đầu tháng' : 'Trăng khuyết cuối tháng');
      res = `${name} · phần sáng nhìn thấy khoảng ${Math.round(k * 100)}%.`;
      label('Nhìn từ trên cực Bắc (minh hoạ)', 16, 22); label('Như thấy từ Trái Đất (bán cầu bắc)', ix - 110, iy + r + 24);
    } else if (S.id === 'eclipse') {
      // side view: the Earth's orbital plane is the horizontal line; the Moon's orbit tilted 5.1° (exaggerated ×3 to be seen)
      const cy = H / 2;
      sun(40, cy, 40);
      const ex = W * 0.7;
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(60, cy); g.lineTo(W - 20, cy); g.stroke();
      g.fillStyle = '#2f6fa8'; g.beginPath(); g.arc(ex, cy, 18, 0, 6.283); g.fill();
      // which new moon: the node line turns round the year (one new moon a month, 12 shown across the slider)
      const month = Math.floor(S.v * 12.999), node = month * (2 * Math.PI / 12) * (12 / 11.4);   // illustration: nodes reached about twice a year
      const tilt = 5.1 * 3 * DEG * Math.sin(node + 0.6);
      const mx = ex - 90, my = cy - 90 * Math.tan(tilt) * 4;
      g.strokeStyle = 'rgba(220,210,180,0.4)'; g.beginPath(); g.moveTo(ex - 120, cy - 120 * Math.tan(tilt) * 4); g.lineTo(ex + 120, cy + 120 * Math.tan(tilt) * 4); g.stroke();
      g.fillStyle = '#d9d4c6'; g.beginPath(); g.arc(mx, my, 7, 0, 6.283); g.fill();
      const hit = Math.abs(my - cy) < 18;
      // the Moon's shadow cone toward the Earth
      g.fillStyle = hit ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(mx, my - 7); g.lineTo(mx + 95, my + (cy - my) * 0 - 1); g.lineTo(mx, my + 7); g.fill();
      res = `Trăng non thứ ${month + 1}: Mặt Trăng ${hit ? 'ở gần mặt phẳng quỹ đạo: bóng chạm Trái Đất (có thể có nhật thực)' : `đi qua ${my < cy ? 'phía trên' : 'phía dưới'} đường nối Trái Đất – Mặt Trời: không có nhật thực`}.`;
      label('Nhìn ngang (minh hoạ hình học; độ nghiêng phóng to 3 lần, khoảng cách không theo tỷ lệ). Không dự báo ngày.', 16, 22);
    } else if (S.id === 'retro') {
      // left: the two orbits from above; right: Mars' direction against the stars, time going down
      const cx = W * 0.25, cy = H * 0.54, rE = 90, rM = 137, TMAX = 0.55;      // about seven months round one opposition (Earth passes Mars near t = 0.27)
      sun(cx, cy, 14);
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(cx, cy, rE, 0, 6.283); g.stroke(); g.beginPath(); g.arc(cx, cy, rM, 0, 6.283); g.stroke();
      const pos = (t) => { const aE = t * 2 * Math.PI, aM = t * 2 * Math.PI / 1.88 + 0.8; return [[cx + rE * Math.cos(aE), cy - rE * Math.sin(aE)], [cx + rM * Math.cos(aM), cy - rM * Math.sin(aM)]]; };
      // the whole path, unwrapped (no jump at 360°), so the scale does not change as the slider moves
      const all = []; let prev = null, unw = 0;
      for (let t = 0; t <= TMAX + 1e-9; t += 0.004) { const [E, M] = pos(t); const a = Math.atan2(-(M[1] - E[1]), M[0] - E[0]); if (prev !== null) { let d = a - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; unw += d; } prev = a; all.push({ t, u: unw }); }
      const lo = Math.min(...all.map((p) => p.u)), hi = Math.max(...all.map((p) => p.u));
      const T = S.v * TMAX;
      const [E, M] = pos(T);
      g.fillStyle = '#2f6fa8'; g.beginPath(); g.arc(E[0], E[1], 7, 0, 6.283); g.fill();
      g.fillStyle = '#c8653a'; g.beginPath(); g.arc(M[0], M[1], 6, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(255,200,150,0.6)'; g.beginPath(); g.moveTo(E[0], E[1]); g.lineTo(E[0] + (M[0] - E[0]) * 2.2, E[1] + (M[1] - E[1]) * 2.2); g.stroke();
      label('Trái Đất (xanh), Sao Hoả (cam), nhìn từ trên', 16, 22);
      const x0 = W * 0.56, x1 = W - 30, y0 = 50, y1 = H - 40;
      g.fillStyle = '#0f1830'; g.fillRect(x0 - 10, y0 - 12, x1 - x0 + 20, y1 - y0 + 24);
      const X = (u) => x0 + (u - lo) / (hi - lo) * (x1 - x0), Y = (t) => y0 + t / TMAX * (y1 - y0);
      // the path still to come, faint; the path so far, bright; going backwards drawn thick and dashed
      g.strokeStyle = 'rgba(255,178,122,0.22)'; g.lineWidth = 1; g.beginPath(); all.forEach((p, i) => (i ? g.lineTo(X(p.u), Y(p.t)) : g.moveTo(X(p.u), Y(p.t)))); g.stroke();
      let back = false;
      for (let i = 1; i < all.length && all[i].t <= T; i++) {
        const b = all[i].u < all[i - 1].u; back = b;
        g.strokeStyle = '#ffb27a'; g.lineWidth = b ? 3.5 : 2; g.setLineDash(b ? [5, 3] : []);
        g.beginPath(); g.moveTo(X(all[i - 1].u), Y(all[i - 1].t)); g.lineTo(X(all[i].u), Y(all[i].t)); g.stroke();
      }
      g.setLineDash([]); g.lineWidth = 1;
      const cur = all.reduce((best, p) => (Math.abs(p.t - T) < Math.abs(best.t - T) ? p : best), all[0]);
      g.fillStyle = '#c8653a'; g.beginPath(); g.arc(X(cur.u), Y(cur.t), 5, 0, 6.283); g.fill();
      label('Hướng của Sao Hoả trên nền sao', x0, y0 - 20);
      label('chiều đi thuận →', x1 - 104, y1 + 22, '#9fb0c8');
      label('thời gian ↓ (đoạn đứt nét, dày: đi lùi)', x0, y1 + 22, '#9fb0c8');
      res = T > 0 && back ? 'Lúc này Sao Hoả đang đi lùi (nghịch hành biểu kiến) trên nền sao.' : 'Sao Hoả đang đi thuận trên nền sao.';
    } else {
      label('Bài này dùng mô hình "Chòm sao trong không gian".', 16, 40);
      res = 'Bấm nút bên dưới để mở mô hình 3D.';
    }
    result.textContent = res;
    cv.setAttribute('aria-label', `${lab().q} ${res}`);
  }
  setLesson('day');
  return { update() {}, dispose() { box.remove(); }, select: setLesson, state: S, result: () => result.textContent };
}
