// The compass strip at the top of the screen and the line under it: where to go next.
// It leads, in this order, to a place chosen on the map or the menu (setGuide), by night to the
// constellation worth finding tonight, else to the nearest landmark not yet found. Walking within a
// landmark's radius records it in the trek log. Split out of main.js: the valley comes in through ctx.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const PPD = 2.2;                                  // pixels per degree on the compass strip
const wrapYaw = (y) => ((y + 180) % 360 + 360) % 360 - 180;

export function createCompass(ctx) {
  const { $, view, camBase, places, trek, saveTrek, audio, toast, uDay, starHint, figures } = ctx;
  const strip = $('compassStrip'), arrow = $('guideArrow'), line = $('guideText');
  const names = ['B', 'ĐB', 'Đ', 'ĐN', 'N', 'TN', 'T', 'TB'];
  for (let deg = -360; deg <= 720; deg += 15) {
    const m = ((deg % 360) + 360) % 360;
    const el = document.createElement('span');
    el.style.left = `${(deg + 360) * PPD}px`;
    if (m % 45 === 0) { el.textContent = names[m / 45]; el.className = m % 90 === 0 ? 'card' : 'inter'; }
    else el.className = 'tick';
    strip.appendChild(el);
  }
  let last = '';
  const guideTo = { name: '', x: 0, z: 0 };
  const _cen = new THREE.Vector3();
  const point = (bearing, heading) => { arrow.style.transform = `rotate(${wrapYaw(bearing - heading).toFixed(0)}deg)`; };

  /** lead to a named place (empty name: stop leading) */
  function setGuide(name, x, z) { guideTo.name = name; guideTo.x = x; guideTo.z = z; last = ''; }

  /** each frame: the strip turns with the view; every eighth frame the guide line is worked out */
  function update({ frames, mode, trail }) {
    const heading = ((view.yaw % 360) + 360) % 360;
    strip.style.transform = `translateX(${(-(heading + 360) * PPD).toFixed(1)}px)`;
    if (frames % 8) return;
    let best = null, bd = 1e9;
    if (trail) trail.update(camBase.x, camBase.z);
    for (const p of places) {
      const d = Math.hypot(p.x - camBase.x, p.z - camBase.z);
      if (mode === 'view' && d < p.r && !trek.found.has(p.id)) {
        trek.found.add(p.id);
        saveTrek();
        audio.node(trek.found.size);
        toast(`Đã tới ${p.name} — ${p.note}`);
      }
      if (!trek.found.has(p.id) && d < bd) { bd = d; best = p; }
    }
    if (trek.dist - trek.saveAt > 60) { trek.saveAt = trek.dist; saveTrek(); }
    let text = 'Bạn đã tới mọi điểm trên bản đồ';
    // by night the guide points at the sky instead: the constellation worth finding tonight
    const cid = uDay.value < 0.15 && mode === 'view' && !guideTo.name ? starHint() : '';
    const gd = guideTo.name ? Math.hypot(guideTo.x - camBase.x, guideTo.z - camBase.z) : 0;
    if (guideTo.name && gd < 3.5) { toast(`Đã tới ${guideTo.name}`); guideTo.name = ''; }
    if (guideTo.name) {
      point(Math.atan2(guideTo.x - camBase.x, -(guideTo.z - camBase.z)) / DEG, heading);
      text = `➜ ${guideTo.name} · ${Math.round(gd)} m`;
    } else if (cid) {
      const c = figures.byId(cid);
      _cen.set(0, 0, 0);
      for (const d of c.dirs) _cen.add(d);
      _cen.normalize();
      point(Math.atan2(_cen.x, -_cen.z) / DEG, heading);
      text = `★ Đêm nay: chòm ${c.def.name} · cao ${Math.round(Math.asin(_cen.y) / DEG)}°`;
    } else if (best) {
      point(Math.atan2(best.x - camBase.x, -(best.z - camBase.z)) / DEG, heading);
      text = `${best.name} · ${Math.round(bd)} m`;
    }
    arrow.style.visibility = best || cid || guideTo.name ? 'visible' : 'hidden';
    if (text !== last) { last = text; line.textContent = text; }
  }

  return { setGuide, guideTo, update };
}
