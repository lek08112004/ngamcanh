// Thuyền Mây: the game itself. Sail a small boat over a sea of clouds, carry fire from lamp to lamp,
// join them into lines and rings, light six great lamps, then follow the last current to the first
// lighthouse. This file ties the parts together: what is lit and what that does, the boat's step,
// the camera, input, and the doors in and out. The valley does not run while it is open
// (js/app/skyplaces.js). Nothing here can be lost and nothing can fail for good.
import * as THREE from 'three';
import { createView } from './view.js';
import { buildWorld } from './world.js';
import { createBoat } from './boat.js';
import { newBoat, stepBoat, cloudH, bakeTile } from './sail.js';
import { REGIONS } from './data.js';
import { joins, ringsOf, greatReady, key as link, nodesOf, FLAME, BELL } from './rules.js';
import { createProgress } from './progress.js';
import { createSound } from './sound.js';
import { createUI } from './ui.js';
import { fillFigures } from './figures.js';
import { paint } from './light.js';
import { createGaze } from './gaze.js';
import { OPENING, PAGES, LAST, ENDING, GREAT_LINE } from './story.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const STEP = 1 / 60, NEAR = 27, TWIN = { relax: 110, sailor: 65 };

export function createVoyage({ renderer, tier, store, audio, reduced, translate, note, onLamp, onWoven, onDone, onPhoto, onClose }) {
  const figures = fillFigures(store), P = createProgress(store, figures), sound = createSound(audio);
  let V = null, W = null, B = null, R = null, S = null, ri = 0, active = false, busy = false, mode = 'harbour';     // harbour | sail | gaze | page | end
  let b = newBoat(0, 0), prev = { x: 0, y: 0, z: 0 }, acc = 0, t = 0, flame = 100, turned = {}, seen = {},
    motes = [], twin = null, circle = null, lastPos = 0, ended = false, wayAt = 0, saidLast = 0, dawn = 0;
  let bellT = 9, bellLeft = 0, hold = 0, held = false, lampArt = {}, whaleT = 26, whaleP = null, sparks = [],
    orbit = 0, roll = 0, trail = 0, posT = 0;
  let after = null, shoot = false;                 // what follows the looking; a photo is wanted of the next picture
  const cam = { yaw: 0, x: 0, y: 8, z: 20, look: 0, tilt: 0, fov: 56, lx: 0, ly: 0, lz: 0, cut: true };
  const keys = new Set(), mouse = { steer: null, look: null, stick: null, carve: false },
    calm = () => reduced || P.get('calm', false), relaxed = () => P.get('mode', 'relax') !== 'sailor', gaze = createGaze({ calm });

  const ui = createUI({
    P, store, figures, calm: reduced,
    act: {
      sail: (i) => {
        if (i === ri && S && mode !== 'end')
          resume();
        else go(i);
      }, resume, leave: () => close(), pause, use, bell, carve: (on) => {
        mouse.carve = on;
      }, ending, sailing: () => S !== null && started,
      refit, drawn: () => {
        fillFigures(store, figures);
        refit();
      }, settings: () => {
        sound.volume(P.get('vol', 0.8), P.get('sound', true));
      }, woven: (id) => onWoven(id),
      gaze: () => lookRound(), gazeEnd: endGaze, gazeTurn: gaze.turn, gazeZoom: gaze.zoom, gazeView: gaze.look, gazeDark: () => {
        gaze.dark = !gaze.dark;
      }, photo: () => {
        shoot = true;
      },
    },
  });
  let started = false;
  const ups = () => P.ups(), flameMax = () => FLAME[ups().lamp];
  function refit() {
    if (!B)
      return;
    const wear = P.wear();
    B.dress(P.dye, figures.filter((f) => wear.includes(f.id)));
    flame = Math.min(flameMax(), Math.max(flame, relaxed() ? flameMax() : 0));
  }

  /* ---------- opening a region ---------- */
  function load(i) {
    if (W) {
      V.scene.remove(W.scene);
      V.glow.remove(W.glow);
      W.drop();
    }
    ri = i;
    R = REGIONS[i];
    P.here = i;
    gaze.reset();
    ui.gaze(null);
    after = null;
    S = R.last ? { lit: new Set(), links: [], great: false, rings: new Set(), pages: new Set(), crates: new Set() } : P.region(R.id);
    W = buildWorld(R, V.U, tier());
    V.scene.add(W.scene);
    V.glow.add(W.glow);
    paint(V, R);
    turned = {};
    seen = {};
    twin = null;
    circle = null;
    ended = false;
    wayAt = 0;
    saidLast = 0;
    dawn = 0;
    started = false;
    bellLeft = 0;
    for (const d of W.drift) {
      d.gone = d.kind === 'page' ? S.pages.has(d.i) : S.crates.has(d.i);
      d.mesh.visible = !d.gone;
    }
    lampArt = Object.fromEntries(nodesOf(R).map((n) => {
      const on = n.id === 'dock' || S.lit.has(n.id);
      return [n.id, { x: n.x, z: n.z, on, glow: on ? 1 : 0, wide: on ? reach(n.id) : 0 }];
    }));
    for (const k of S.links) W.link(k, ...k.split('-'));
    for (const c of R.currents || [])
      for (const o of [-1, 0, 1])
        W.ribbon(smoothPath(c).map(([x, z], j) => [x + o * 5 * Math.sin(j * 0.5 + o), 3.4 + Math.abs(o) * 1.6 + Math.sin(j * 0.6 + o * 2), z + o * 5]), 1.5, 0.42, [[0.10, 0.85, 0.50], [0.22, 0.95, 0.62], [0.42, 0.30, 0.95]][o + 1]);
    paths = (R.currents || []).map(smoothPath);
    b = newBoat(R.dock.x + 15, R.dock.z - 12, 0);
    if (!R.last && store.get('voyage.pos', '')) {
      const [id, x, z, yaw, f] = store.get('voyage.pos', '').split(',');
      const n = [x, z, yaw, f].map(Number);
      if (id === R.id && n.every(Number.isFinite) && Math.hypot(n[0], n[1]) < 3000) {
        b.x = n[0];
        b.z = n[1];
        b.yaw = n[2];
        flame = clamp(n[3], 0, flameMax());
        started = true;
      }
    }
    b.y = cloudH(b.x, b.z, sea()) + 0.5;
    flame = relaxed() ? flameMax() : Math.max(flame, 40);
    cam.cut = true;
    cam.look = cam.tilt = 0;
    motes = Array.from({ length: 34 }, () => ({ x: 1e6, z: 0, p: Math.random() * 6 }));
    sound.region(R.id, share());
    W.nearRocks(b.x, b.z);
    snap();
  }
  let paths = [];
  function smoothPath(pts) {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    return c.getSpacedPoints(Math.round(c.getLength() / 14)).map((p) => [p.x, p.z]);
  }
  const reach = (id) => (id === 'great' ? 2600 : id === 'dock' ? 120 : 235 * ([...S.rings].some((r) => r.split('-').includes(id)) ? 1.3 : 1));
  const sea = () => [R.sea[0] * (calm() ? 0.55 : 1), R.sea[1] * (calm() ? 0.7 : 1), R.sea[2], t];
  const share = () => (R.last ? clamp(wayAt * 1.2, 0, 1) : S.lit.size / (R.lamps.length + 1));
  const snap = () => { prev = { x: b.x, y: b.y, z: b.z, yaw: b.yaw }; };
  async function go(i) {
    if (busy) return;
    busy = true;
    keep();
    ui.veil(true, `Đang tới ${REGIONS[i].name}…`);
    await pause2();
    if (REGIONS[i].id !== (store.get('voyage.pos', '') || '').split(',')[0]) P.set('pos', '');
    load(i);
    await V.warm();
    busy = false;
    if (!active) return;
    ui.veil(false);
    if (R.last) {
      sail();
      ui.say(R.line, 8);
    } else if (!P.get('intro', false)) {
      P.set('intro', true);
      mode = 'page';
      ui.page('Bến gỗ trên đỉnh núi', OPENING.join('\n\n'), 'Tháo dây neo', () => {
        sail();
        ui.say('A D để bẻ lái. Đi tới ngọn đèn đá phía trước.', 9);
      }, 'opening');
    } else {
      sail();
      ui.say(R.line, 8);
    }
  }
  const pause2 = () => new Promise((r) => { setTimeout(r, reduced ? 30 : 420); });
  function sail() {
    mode = 'sail';
    started = true;
    keys.clear();
    ui.sail();
    snap();
  }
  function resume() {
    if (busy) return;
    if (started && mode !== 'end') sail(); else go(P.here);
  }
  function pause() {
    if (mode !== 'sail' || busy) return;
    keep();
    mode = 'harbour';
    keys.clear();
    mouse.carve = false;
    ui.harbour('voyages');
  }
  function keep() {
    if (S && !R.last && started) {
      P.save(R.id, S);
      P.set('pos', [R.id, b.x.toFixed(1), b.z.toFixed(1), b.yaw.toFixed(3), flame.toFixed(0)].join(','));
    }
  }

  /* ---------- lamps, lines, rings ---------- */
  function burst(x, y, z, n, col, v = 7) {
    for (let i = 0; i < n && sparks.length < 420; i++) {
      const a = Math.random() * 6.283, u = Math.random();
      sparks.push({ x, y, z, vx: Math.cos(a) * v * u, vy: 2 + Math.random() * v * 0.7, vz: Math.sin(a) * v * u, t: 0, l: 1.4 + Math.random() * 1.8, c: col });
    }
  }
  function light(id) {
    const great = id === 'great', cost = great ? 60 : 20, a = lampArt[id];
    if (S.lit.has(id) || flame < cost - 0.01) {
      if (flame < cost)
        ui.say(`Lửa trong đèn mũi còn ${Math.round(flame)}, cần ${cost}. Ghé một ngọn đèn đang sáng, hoặc dừng thuyền đánh đá lửa.`);
      return false;
    }
    if (great && !R.last && !greatReady(R, S.lit, S.links)) {
      ui.say('Đèn lớn chỉ bắt lửa khi có một chuỗi đèn sáng nối từ bến tới gần nó.');
      return false;
    }
    flame -= relaxed() ? 0 : cost;
    const mates = R.last ? [] : joins(R, id, S.lit, S.links);
    S.lit.add(id);
    a.on = true;
    mates.forEach((k, i) => {
      S.links.push(k);
      W.link(k, ...k.split('-'));
      sound.cue('link', i);
    });
    sound.cue('lamp', S.lit.size);
    const [x, y, z] = W.flames[id];
    burst(x, y, z, great ? 90 : 34, [1.5, 0.72, 0.25], great ? 16 : 7);
    const fresh = ringsOf(S.links).filter((r) => !S.rings.has(r) && r.split('-').includes(id));
    for (const r of fresh) {
      S.rings.add(r);
      const c = r.split('-').map((n) => W.flames[n]);
      burst((c[0][0] + c[1][0] + c[2][0]) / 3, 5, (c[0][2] + c[1][2] + c[2][2]) / 3, 60, [0.9, 1.1, 1.6], 20);
    }
    onLamp();
    if (great) {
      arrive();
      return true;
    }
    const L = R.lamps.find((l) => l.id === id);
    if (fresh.length) {
      sound.cue('ring');
      ui.say(`Vòng sáng khép lại: thêm ${fresh.length} giọt dầu sao.`);
    } else if (L.twin && !S.lit.has(L.twin)) {
      twin = { id, left: TWIN[relaxed() ? 'relax' : 'sailor'] };
      ui.say('Ngọn đèn đôi này chờ ngọn kia. Thắp nốt trước khi nó lim dim.');
    } else if (!mates.length)
      ui.say('Đèn sáng, nhưng chưa nối được với ngọn nào: xa quá, hoặc bị đá chắn.');
    else ui.say(greatReady(R, S.lit, S.links) && !S.great ? 'Chuỗi đèn đã tới gần đèn lớn. Đến thắp nó đi.' : `Đèn sáng, nối được ${mates.length} đường.`);
    if (twin && L.twin === twin.id) twin = null;
    sound.share(share());
    P.save(R.id, S);
    return true;
  }
  function snuff(id, quiet) {
    if (id === 'great' || id === 'dock' || !S.lit.has(id))
      return;
    S.lit.delete(id);
    lampArt[id].on = false;
    for (const k of S.links.filter((l) => l.split('-').includes(id)))
      W.unlink(k);
    S.links = S.links.filter((l) => !l.split('-').includes(id));
    sound.cue('out');
    if (!quiet)
      ui.say('Đèn tắt. Thắp lại lúc nào cũng được.');
    sound.share(share());
    P.save(R.id, S);
  }
  function arrive() {
    S.great = true;
    sound.cue('great');
    if (R.last) {
      ended = true;
      dawn = 0.0001;
      if (!P.done) {
        P.done = true;
        onDone();
      }
      lookRound('Ngọn hải đăng đầu tiên sáng lên. Phía đông, trời hửng.', 'Đọc trang cuối', ending);
      return;
    }
    S.pages.add(2);
    P.save(R.id, S);
    note(`v:${R.id}`);
    sound.share(1);
    const [h, x] = PAGES[R.id][2], nxt = REGIONS[ri + 1], open = P.open(ri + 1);
    lookRound(GREAT_LINE[R.id], 'Đọc trang sổ trong đèn', () => openPage(h, `${x}${open ? `\n\n— ${nxt.name} đã mở trong Hải trình. —` : ''}`));
  }
  /** stop and look (gaze.js), for as long as you like; then: what comes after, or sailing on */
  function lookRound(line = '', label = 'Lái tiếp', then = null) {
    if (mode !== 'sail' || busy) return;
    if (!S.lit.size) {
      ui.say('Thắp một ngọn đèn đã, rồi hãy dừng lại ngắm.');
      return;
    }
    mode = 'gaze';
    after = then;
    letGo();
    const lit = Object.keys(lampArt).filter((id) => lampArt[id].on).map((id) => ({ x: W.flames[id][0], y: W.flames[id][1], z: W.flames[id][2], great: id === 'great' }));
    gaze.start(R, W, lit, { x: b.x, y: b.y, z: b.z }, V.camera, then !== null);
    ui.gaze({ name: R.name, line, label, night: !R.last });
  }
  function endGaze() {
    if (mode !== 'gaze') return;
    const f = after;
    after = null;
    cam.cut = true;
    ui.gaze(null);
    if (f) f(); else sail();
  }
  function openPage(h, x) {
    mode = 'page';
    keys.clear();
    mouse.carve = false;
    sound.cue('page');
    ui.page(h, x, 'Gấp trang lại', sail);
  }
  function ending() {
    mode = 'end';
    ui.page('Trang cuối', [...ENDING, `Thuyền Mây. ${P.counts().rings} vòng sáng, ${P.counts().pages} trang sổ, một mình một thuyền. Các vùng vẫn mở: còn vòng nào chưa khép, giỏ nào chưa vớt, cứ quay lại.`].join('\n\n'), 'Cất cuốn sổ', () => {
      started = false;
      mode = 'harbour';
      ui.harbour('voyages');
    }, 'ending');
  }
  function take(d) {
    d.gone = true;
    d.mesh.visible = false;
    burst(d.x, b.y + 1, d.z, 26, d.kind === 'page' ? [1.4, 0.8, 0.4] : [0.8, 1.0, 1.5], 5);
    if (d.kind === 'page') {
      S.pages.add(d.i);
      P.save(R.id, S);
      openPage(...PAGES[R.id][d.i]);
    } else {
      S.crates.add(d.i);
      P.save(R.id, S);
      sound.cue('take');
      ui.say('Vớt được một giỏ trôi. Dưới lớp khăn có một giọt dầu sao.');
    }
  }
  /** the lamp close enough to touch, or null */
  function lampHere() {
    let best = null, d0 = 1e9;
    for (const n of nodesOf(R)) {
      if (n.id === 'dock')
        continue;
      const d = Math.hypot(b.x - n.x, b.z - n.z), r = n.id === 'great' ? NEAR + 18 : NEAR;
      if (d < r && d < d0) {
        d0 = d;
        best = n.id;
      }
    }
    return best;
  }
  function use() {
    const id = lampHere();
    if (mode !== 'sail' || !id) return;
    if (!S.lit.has(id)) light(id);
    else if (id === 'great') lookRound();
  }
  function bell() {
    if (mode !== 'sail' || bellLeft > 0)
      return;
    bellLeft = 7;
    bellT = 0;
    sound.cue('bell');
    const far = BELL[ups().bell], near = W.drift.filter((d) => !d.gone && Math.hypot(d.x - b.x, d.z - b.z) < far).length;
    ui.say(near ? `Có ${near} thứ đang trôi gần đây.` : 'Tiếng chuông tan vào mây. Quanh đây không có gì đang trốn.', 4);
  }

  /* ---------- one step of the world ---------- */
  const env = () => ({ R, sea: sea(), t, turned, relaxed: relaxed(), ups: ups(), rocks: W.rocks, line: 0, lineDir: null, push: null, lift: 0 });
  function step(turn, carve, trim) {
    const e = env(), fx = Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    for (const k of S.links) {                                                                  // along a line of light the wind is always astern
      const [p, q] = k.split('-').map((i) => lampArt[i]), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz),
        u = ((b.x - p.x) * dx + (b.z - p.z) * dz) / (L * L);
      if (u < 0 || u > 1)
        continue;
      const d = Math.abs((b.x - p.x) * dz - (b.z - p.z) * dx) / L;
      if (d < 11) {
        const s = Math.sign(dx * fx + dz * fz) || 1;
        e.line = 1 - d / 22;
        e.lineDir = [dx / L * s, dz / L * s];
        break;
      }
    }
    paths.forEach((path, pi) => {
      let best = 1e9, at = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const d = Math.hypot(path[i][0] - b.x, path[i][1] - b.z);
        if (d < best) {
          best = d;
          at = i;
        }
      }
      if (best < 34) {
        const n = path[at + 1], m = path[Math.max(0, at - 1)], l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1,
          k = 1 - best / 34, pull = 0.02;
        e.push = [((n[0] - m[0]) / l + (path[at][0] - b.x) * pull) * 7 * Math.min(1, k * 2), ((n[1] - m[1]) / l + (path[at][1] - b.z) * pull) * 7 * Math.min(1, k * 2)];
        e.line = 0;
      }
      if (R.last && pi === 0)
        wayAt = Math.max(wayAt, best < 120 ? at / path.length : wayAt);
    });
    for (const l of R.lifts || []) if (Math.hypot(l.x - b.x, l.z - b.z) < l.r) e.lift = l.v;
    b.onLine += ((e.line || (e.push ? 1 : 0)) - b.onLine) * 0.04;
    const ev = stepBoat(b, { turn, carve, trim }, e, STEP);
    if (ev === 'leap')
      burst(b.x, b.y, b.z, 16, [0.7, 0.7, 0.8], 5);
    else if (ev === 'land' || ev === 'clean') {
      burst(b.x, b.y + 0.5, b.z, ev === 'clean' ? 46 : 20, [0.8, 0.8, 0.85], 9);
      if (ev === 'clean')
        sound.cue('mote', 3);
    } else if (ev === 'bump')
      cam.shake = calm() ? 0 : 0.5;
    if (!relaxed()) {
      flame = Math.max(0, flame - (e.line ? 0 : 0.55) * STEP);
      if (b.u < 2 && flame < 25 && b.air === 0)
        flame = Math.min(25, flame + 4.2 * STEP);
    }
    for (const n in lampArt)
      if (lampArt[n].on && Math.hypot(lampArt[n].x - b.x, lampArt[n].z - b.z) < 42)
        flame = Math.min(flameMax(), flame + 25 * STEP);
    for (const c of R.bells || [])
      if (Math.hypot(c.x - b.x, c.z - b.z) < 20 && turned[c.id] === undefined) {
        turned[c.id] = c.to;
        sound.cue('bell');
        ui.say('Chuông ngân, gió quanh đây xoay chiều.');
        burst(c.x, 10, c.z, 30, [0.7, 0.9, 1.3], 8);
      }
    for (const d of W.drift) if (!d.gone && b.y < cloudH(d.x, d.z, e.sea) + 6 && Math.hypot(d.x - b.x, d.z - b.z) < 6.5) {
      take(d);
      break;
    }
    // round a dark lamp once and it lights
    const id = lampHere();
    if (id && !S.lit.has(id)) {
      const n = lampArt[id], a = Math.atan2(b.x - n.x, b.z - n.z);
      if (!circle || circle.id !== id)
        circle = { id, a, sum: 0 };
      circle.sum += turnTo(a - circle.a);
      circle.a = a;
      if (Math.abs(circle.sum) > 2.6) {
        circle = null;
        light(id);
      }
    } else circle = null;
    if (held && id && S.lit.has(id) && id !== 'great') {
      hold += STEP;
      if (hold > 1) {
        hold = 0;
        held = false;
        snuff(id);
      }
    } else hold = 0;
    if (twin && (twin.left -= STEP) <= 0) {
      const n = twin.id;
      twin = null;
      if (S.lit.has(n)) {
        snuff(n, true);
        ui.say('Ngọn đèn đôi lim dim rồi tắt. Thắp lại cặp này, lần này đi thẳng sang ngọn kia nhé.', 6);
      }
    }
    if (R.last && saidLast < LAST.length && wayAt >= LAST[saidLast][0]) ui.say(LAST[saidLast++][1], 9);
    const edge = Math.max(...nodesOf(R).map((n) => -n.z)) + 620;                                 // past the edge of the chart the wind brings you round
    if (Math.abs(b.x) > 900 || b.z > 420 || b.z < -edge) {
      b.yaw += turnTo(Math.atan2(-b.x, b.z + edge * 0.45) - b.yaw) * STEP * 0.8;
      if (!seen.edge) {
        seen.edge = 1;
        ui.say('Ngoài kia chỉ còn mây. Gió đưa thuyền quay lại.');
      }
    }
  }

  /* ---------- input ---------- */
  function wants() {
    let turn = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    if (mouse.stick)
      turn = mouse.stick.x;
    else if (mouse.steer !== null && !turn)
      turn = clamp((mouse.steer / innerWidth - 0.5) * 3.2, -1, 1);
    return [turn, keys.has(' ') || mouse.carve, (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) + (mouse.stick && Math.abs(mouse.stick.y) > 0.5 ? -mouse.stick.y : 0)];
  }
  ui.hud.addEventListener('contextmenu', (e) => e.preventDefault());
  ui.hud.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || mode !== 'sail') return;
    ui.hud.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      if (e.clientX < innerWidth * 0.55 && !mouse.stick) {
        mouse.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
        ui.stick.style.left = `${e.clientX}px`;
        ui.stick.style.top = `${e.clientY}px`;
        ui.stick.classList.add('on');
      } else mouse.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else if (e.button === 0)
      mouse.steer = e.clientX;
    else mouse.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  ui.hud.addEventListener('pointermove', (e) => {
    const s = mouse.stick, l = mouse.look;
    if (s && s.id === e.pointerId) {
      s.x = clamp((e.clientX - s.x0) / 56, -1, 1);
      s.y = clamp((e.clientY - s.y0) / 56, -1, 1);
      ui.knob.style.transform = `translate(${s.x * 40}px, ${s.y * 40}px)`;
    } else if (l && l.id === e.pointerId) {
      cam.look = clamp(cam.look - (e.clientX - l.x) * 0.006, -3, 3);
      cam.tilt = clamp(cam.tilt + (e.clientY - l.y) * 0.004, -0.25, 0.7);
      l.x = e.clientX;
      l.y = e.clientY;
    } else if (mouse.steer !== null)
      mouse.steer = e.clientX;
  });
  const up = (e) => {
    if (mouse.stick && mouse.stick.id === e.pointerId) {
      mouse.stick = null;
      ui.stick.classList.remove('on');
      ui.knob.style.transform = '';
    } else if (mouse.look && mouse.look.id === e.pointerId)
      mouse.look = null;
    else mouse.steer = null;
  };
  ui.hud.addEventListener('pointerup', up);
  ui.hud.addEventListener('pointercancel', up);
  let wheel = 0;
  ui.hud.addEventListener('wheel', (e) => { wheel = clamp(wheel - e.deltaY * 0.002, -0.6, 0.6); }, { passive: true });
  function letGo() {
    keys.clear();
    held = false;
    mouse.steer = mouse.look = mouse.stick = null;
    mouse.carve = false;
    ui.stick.classList.remove('on');
  }
  /** keys while the game is open; down: pressed or let go. (Tab and Enter stay the browser's.) */
  function key(e, down) {
    if (e.target.closest && e.target.closest('input, textarea') && e.key !== 'Escape') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const raw = e.key.toLowerCase(), k = translate(raw);
    if (!down) {
      keys.delete(k);
      if (k === 'e') { held = false; }
      return;
    }
    if (raw === 'escape') {
      e.preventDefault();
      if (busy)
        return;
      if (mode === 'sail')
        pause();
      else if (mode === 'gaze')
        endGaze();
      else if (ui.back) {
        const f = ui.back;
        ui.back = null;
        f();
      } else if (started)
        sail();
      else close();
      return;
    }
    if (mode === 'gaze') {
      const [dx, dy] = { a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0], w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1] }[k] || [0, 0];
      if (dx || dy) {
        e.preventDefault();
        gaze.turn(dx * 0.16, dy * 0.10);
      } else if (raw === '+' || raw === '=' || raw === '-') gaze.zoom(raw === '-' ? 0.16 : -0.16);
      else if (k === 'h' && !e.repeat) ui.gazeBare();
      else if (k === 'p' && !e.repeat) shoot = true;
      else if (k === 'v' && !e.repeat) endGaze();
      return;
    }
    if (mode !== 'sail') return;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'e') {
        held = true;
        hold = 0;
        use();
      } else if (k === 'r')
        bell();
      else if (k === 'v')
        lookRound();
      else if (k === 'h')
        ui.hud.classList.toggle('bare');
      else if (k === 'l') {
        pause();
        return;
      }
    }
    keys.add(k);
  }

  /* ---------- the picture ---------- */
  const _v = new THREE.Vector3(), _u = new THREE.Vector3();
  function draw(dt) {
    const U = V.U, k = mode === 'sail' ? acc / STEP : 1,
      at = { ...b, x: lerp(prev.x, b.x, k), z: lerp(prev.z, b.z, k), yaw: prev.yaw === undefined ? b.yaw : prev.yaw + turnTo(b.yaw - prev.yaw) * k },
      y = lerp(prev.y, b.y, k);
    U.uTime.value = t;
    const s = sea();
    U.uSea.value.set(...s);
    trail += ((b.air > 0 ? 0 : clamp(b.u / 13, 0, 1.2)) - trail) * Math.min(1, dt * 4);
    U.uBoat.value.set(at.x, at.z, at.yaw, trail);
    if (ended) {
      dawn = Math.min(1, dawn + dt / 12);
      paint(V, R, { sky: R.dawn }, dawn * dawn * (3 - 2 * dawn));
    }
    if (!ended) gaze.light(V, R, mode === 'gaze', dt);
    V.aur.uAurTime.value = t * 1.2;
    U.uRock.value[0].w === 0 && W.nearRocks(b.x, b.z);
    if ((posT += dt) > 1) {
      posT = 0;
      W.nearRocks(b.x, b.z);
    }
    // lamps: their glow and their colour spread out over about four seconds
    const shown = [];
    W.begin();
    for (const id in lampArt) {
      const a = lampArt[id], f = W.flames[id],
        doze = twin && twin.id === id ? 0.45 + 0.4 * Math.sin(t * (twin.left < 15 ? 9 : 3)) : 1;
      a.glow += ((a.on ? doze : 0) - a.glow) * Math.min(1, dt * 2.5);
      const want = a.on ? reach(id) : 0;
      a.wide += clamp(want - a.wide, -dt * 220, dt * (id === 'great' ? 420 : 75) * (calm() ? 6 : 1));
      W.glass(id, a.glow);
      if (a.wide > 1) shown.push([a.x, a.z, a.wide, a.glow * (id === 'great' ? 2.6 - 1.9 * gaze.depth : 1)]);
      if (a.glow > 0.02) {
        const z = (id === 'great' ? 34 : 11) * (0.95 + 0.05 * Math.sin(t * 5 + a.x));
        W.point(...f, 1.7 * a.glow, 0.86 * a.glow, 0.32 * a.glow, z);
      } else if (Math.hypot(a.x - b.x, a.z - b.z) < 700) {
        const g = 0.10 + 0.05 * Math.sin(t * 2 + a.z);
        W.point(...f, g * 1.2, g * 1.5, g * 2.2, id === 'great' ? 16 : 7);
      }
    }
    W.lampsShown(shown.slice(0, 14));
    // what drifts, and motes of light to gather on the way
    for (const d of W.drift) {
      if (d.gone)
        continue;
      const h = cloudH(d.x, d.z, s);
      d.mesh.position.y = h + 0.1;
      d.mesh.rotation.set(Math.sin(t + d.x) * 0.1, t * 0.2, Math.cos(t * 0.8 + d.z) * 0.1);
      const g = 0.7 + 0.3 * Math.sin(t * 2.4 + d.x), page = d.kind === 'page';
      W.point(d.x, h + 1.6, d.z, (page ? 1.1 : 0.45) * g, (page ? 0.6 : 0.65) * g, (page ? 0.26 : 1.1) * g, page ? 8 : 6);
    }
    for (const m of motes) {
      const dx = m.x - at.x, dz = m.z - at.z, d = Math.hypot(dx, dz);
      if (d > 190) {
        const a = at.yaw + (Math.random() - 0.5) * (m.x > 9e5 ? 6 : 2.2), r = m.x > 9e5 ? 30 + Math.random() * 140 : 110 + Math.random() * 75;
        m.x = at.x + Math.sin(a) * r;
        m.z = at.z - Math.cos(a) * r;
        continue;
      }
      const h = cloudH(m.x, m.z, s) + 1.8 + Math.sin(t * 1.4 + m.p) * 0.5;
      W.point(m.x, h, m.z, 1.5, 0.95, 0.42, 1.5, 1);
      if (mode === 'sail' && d < 5 && Math.abs(h - y) < 5) {
        m.x = 1e6 - 1;
        m.x = at.x + 400;
        flame = Math.min(flameMax(), flame + 6);
        b.u += 0.25;
        sound.cue('mote', (m.p * 3) | 0);
        burst(at.x + dx, h, at.z + dz, 5, [1.4, 0.8, 0.3], 3);
      }
    }
    for (const l of R.lifts || [])
      if (Math.hypot(l.x - at.x, l.z - at.z) < 700)
        for (let i = 0; i < 26; i++) {
          const u = (i / 26 + t * 0.16) % 1, a = i * 2.4 + t * 0.7;
          W.point(l.x + Math.cos(a) * l.r * (0.35 + 0.4 * u), u * 46, l.z + Math.sin(a) * l.r * (0.35 + 0.4 * u), 0.5 * (1 - u), 0.55 * (1 - u), 0.62 * (1 - u), 3.4, 1);
        }
    // loose sparks
    sparks = sparks.filter((p) => {
      p.t += dt;
      if (p.t > p.l)
        return false;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 3.2 * dt;
      p.vx *= 1 - dt;
      p.vz *= 1 - dt;
      const g = (1 - p.t / p.l) ** 2;
      W.point(p.x, p.y, p.z, p.c[0] * g, p.c[1] * g, p.c[2] * g, 1.1, 1);
      return true;
    });
    // the boat and her lantern
    const fl = flame / flameMax();
    B.pose(at, y, mode === 'sail' || started ? 0.25 + fl : 1, dt, t);
    B.group.updateMatrixWorld();
    _v.copy(B.lantern).applyMatrix4(B.group.matrixWorld);
    W.point(_v.x, _v.y, _v.z, 1.5 * (0.2 + fl), 0.75 * (0.2 + fl), 0.28 * (0.2 + fl), 2.6);
    if (bellLeft > 0) {
      bellLeft -= dt;
      bellT += dt;
      if (bellT < 2.2)
        for (let i = 0; i < 48; i++) {
          const a = i / 48 * 6.283, r = bellT * 70, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r,
            g = 0.5 * (1 - bellT / 2.2);
          W.point(x, cloudH(x, z, s) + 1, z, g * 0.7, g * 0.9, g * 1.3, 3, 1);
        }
    }
    whale(dt, at, s);
    if (mode === 'gaze') gaze.lanterns(t, calm() ? 0.4 : tier() === 'low' ? 0.55 : 1, V.camera.position);
    W.end();
    if (mode === 'gaze') {
      gaze.camera(V.camera, dt, (x, z) => cloudH(x, z, s));
      cam.fov = V.camera.fov;
      ui.gazeState(gaze.view, gaze.dark);
    } else chase(dt, at, y, s);
    V.render();
    if (shoot) {                                      // in the same task as the picture: the drawing buffer is not kept
      shoot = false;
      ui.flash();
      onPhoto({ place: R.name, part: gaze.dark ? 'trời đêm' : 'trên biển mây', season: 'Thuyền Mây' }).then((text) => ui.gazeSay(text));
    }
    V.pace(dt);
  }
  /** the camera while sailing and in the harbour */
  function chase(dt, at, y, s) {
    // the camera: behind and above, easing; the look round comes back by itself
    if (!mouse.look) {
      const e = Math.min(1, dt * (b.u > 3 ? 0.9 : 0));
      cam.look -= cam.look * e;
      cam.tilt -= cam.tilt * e;
    }
    const c = V.camera, show = mode !== 'sail';
    if (show) orbit += dt * (calm() ? 0 : 0.045);
    const wantYaw = at.yaw + (show ? 2.35 + orbit : 0), dist = show ? 21 : 17 + b.u * 0.17, high = show ? 6.6 : 6.9 + (b.air > 0 ? 1.2 : 0);
    cam.yaw = cam.cut ? wantYaw : cam.yaw + turnTo(wantYaw - cam.yaw) * Math.min(1, dt * (show ? 1.6 : 2.9));
    const a = cam.yaw + cam.look, el = cam.tilt;
    _v.set(at.x - Math.sin(a) * dist * Math.cos(el), 0, at.z + Math.cos(a) * dist * Math.cos(el));
    const floor = cloudH(_v.x, _v.z, s) + 3.2;
    _v.y = Math.max(floor, y + high + Math.sin(el) * dist);
    for (const [ox, oz, or] of W.rocks) {
      const dx = _v.x - ox, dz = _v.z - oz, d = Math.hypot(dx, dz), r = or + 2.5;
      if (d < r && d > 0.01) {
        _v.x = ox + dx / d * r;
        _v.z = oz + dz / d * r;
      }
    }
    if (cam.cut) {
      c.position.copy(_v);
      cam.ly = y;
    } else {
      const e = 1 - Math.exp(-dt * 9), ey = 1 - Math.exp(-dt * 3.2);
      c.position.x += (_v.x - c.position.x) * e;
      c.position.z += (_v.z - c.position.z) * e;
      c.position.y += (_v.y - c.position.y) * ey;
      cam.ly += (y - cam.ly) * (1 - Math.exp(-dt * 4));
    }
    cam.cut = false;
    cam.shake = Math.max(0, (cam.shake || 0) - dt * 1.6);
    const sh = cam.shake * 0.35 * Math.sin(t * 60);
    _u.set(at.x + Math.sin(a) * (show ? 0 : 9), cam.ly + (show ? 3.3 : 3.4) + sh, at.z - Math.cos(a) * (show ? 0 : 9));
    c.up.set(0, 1, 0);
    c.lookAt(_u);
    roll += ((calm() || show ? 0 : clamp(-b.heel * 0.16, -0.07, 0.07)) - roll) * Math.min(1, dt * 3);
    c.rotateZ(roll);
    if (show && innerWidth > 900)
      c.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2 * (ui.panelOpen ? 1 : 0), 0, innerWidth, innerHeight);
    else c.clearViewOffset();
    const fov = (innerWidth < innerHeight ? 70 : 56) + (calm() ? 0 : clamp((b.u - 13) * 0.55, 0, 11));
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 2);
    c.fov = cam.fov;
  }
  /** now and then the cloud whale comes up beside the boat, breathes, and goes down again */
  function whale(dt, at, s) {
    if (!W.whale) return;
    whaleT -= dt;
    if (whaleT < 0 && !whaleP) {
      const a = at.yaw + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), d = 95 + Math.random() * 50;
      whaleP = { x: at.x + Math.sin(a) * d, z: at.z - Math.cos(a) * d, yaw: at.yaw + (Math.random() - 0.5) * 0.8, k: 0 };
      if (W.rocks.some(([x, z, r]) => Math.hypot(x - whaleP.x, z - whaleP.z) < r + 60)) {
        whaleP = null;
        whaleT = 3;
        return;
      }
      if (!seen.whale) {
        seen.whale = 1;
        ui.say('Có gì rất lớn vừa trở mình dưới mây.', 6);
      }
    }
    if (!whaleP)
      return;
    const p = whaleP;
    p.k += dt / 9.5;
    if (p.k >= 1) {
      whaleP = null;
      W.whale.visible = false;
      whaleT = 40 + Math.random() * 45;
      return;
    }
    const g = Math.sin(p.k * Math.PI), x = p.x + Math.sin(p.yaw) * (p.k - 0.5) * 95,
      z = p.z - Math.cos(p.yaw) * (p.k - 0.5) * 95, h = cloudH(x, z, s), y = h - 13 + 21 * g;
    W.whale.visible = true;
    W.whale.position.set(x, y, z);
    W.whale.rotation.set(Math.cos(p.k * Math.PI) * 0.5, -p.yaw, Math.sin(p.k * 3) * 0.12);
    if (p.k > 0.12 && p.k < 0.9 && sparks.length < 300)
      burst(x + (Math.random() - 0.5) * 22, h + 1, z + (Math.random() - 0.5) * 22, 2, [0.5, 0.55, 0.68], 7);
  }
  function marksNow() {
    const out = [], add = (id, x, z, kind, label) => out.push({ id, bearing: turnTo(Math.atan2(x - b.x, -(z - b.z)) - b.yaw), kind, label });
    if (R.last) {
      const p = paths[0], i = Math.min(p.length - 1, Math.round(wayAt * p.length) + 8);
      if (!S.great)
        add('great', ...(wayAt > 0.93 ? [R.great.x, R.great.z] : p[i]), 'great', '✦');
      return out;
    }
    const near = R.lamps.filter((l) => !S.lit.has(l.id)).map((l) => [l, Math.hypot(l.x - b.x, l.z - b.z)]).sort((p, q) => p[1] - q[1]).slice(0, bellLeft > 0 ? 9 : 2);
    for (const [l, d] of near) add(l.id, l.x, l.z, 'lamp', `◇ ${Math.round(d)}`);
    if (!S.great && greatReady(R, S.lit, S.links))
      add('great', R.great.x, R.great.z, 'great', `✦ ${Math.round(Math.hypot(R.great.x - b.x, R.great.z - b.z))}`);
    if (bellLeft > 0)
      for (const d of W.drift) {
        const m = Math.hypot(d.x - b.x, d.z - b.z);
        if (!d.gone && m < BELL[ups().bell])
          add(`${d.kind}${d.i}`, d.x, d.z, d.kind, `${d.kind === 'page' ? '✉' : '▣'} ${Math.round(m)}`);
      }
    return out;
  }
  function goal() {
    if (R.last) return ended ? '' : 'Đi theo dòng sáng tới ngọn hải đăng đầu tiên';
    if (twin) return `Đèn đôi còn giữ lửa ${Math.ceil(twin.left)} giây`;
    if (S.great) return `Vòng sáng ${S.rings.size}/${R.ringCount} · giỏ ${S.crates.size}/${R.crates.length} · trang ${S.pages.size}/3`;
    return greatReady(R, S.lit, S.links) ? 'Thắp ngọn đèn lớn' : `Nối đèn từ bến tới đèn lớn · ${S.lit.size}/${R.lamps.length} đèn`;
  }

  /* ---------- in and out ---------- */
  async function open(where) {
    if (active)
      return;
    active = true;
    ui.show(true);
    ui.veil(true, 'Đang thả neo…');
    busy = true;
    sound.start();
    sound.volume(P.get('vol', 0.8), P.get('sound', true));
    await pause2();
    if (!active) return;
    try {
      bakeTile();
      V = createView(renderer, tier());
      B = createBoat(V.U);
      V.scene.add(B.group);
      load(P.here);
      refit();
      await V.warm();
    } catch (e) {
      busy = false;
      close();
      throw e;
    }
    busy = false;
    if (!active)
      return;
    mode = 'harbour';
    ui.harbour(where || 'voyages');
    ui.veil(false);
    const f = ui.root.querySelector('.voy-btn.primary');
    if (f)
      f.focus({ preventScroll: true });
  }
  function close() {
    if (!active) return;
    keep();
    active = false;
    ended = false;
    letGo();
    ui.show(false);
    sound.stop();
    if (W) {
      W.drop();
      W = null;
    }
    if (B) {
      B.drop();
      B = null;
    }
    if (V) {
      V.drop();
      V.U.uTile.value.dispose();
      V = null;
    }
    S = null;
    started = false;
    onClose();
  }
  let warned = 0;
  return {
    get active() { return active; }, open, close, key, letGo,
    /** the frame, while open; dt in seconds, already capped */
    update(dt) {
      if (!active || busy || !W) return;
      t += dt;
      if (mode === 'sail') {
        acc = Math.min(acc + dt, STEP * 3.99);
        const [turn, carve, trim] = wants();
        let n = 0;
        while (acc >= STEP && n++ < 4 && mode === 'sail') {
          snap();
          step(turn, carve, clamp(trim + wheel, -1, 1));
          acc -= STEP;
        }
        wheel *= 1 - Math.min(1, dt * 4);
        if (!active || !W) return;
        const id = lampHere();
        ui.prompt(!id ? '' : S.lit.has(id) ? (id === 'great' ? 'Ngắm cảnh · V' : hold > 0.15 ? `Đang tắt đèn… ${Math.round(hold * 100)}%` : 'Giữ E: tắt để nối lại') : id === 'great' ? (R.last || greatReady(R, S.lit, S.links) ? 'Thắp ngọn đèn lớn · E' : 'Đèn lớn đang chờ một chuỗi sáng') : 'Thắp đèn · E');
        ui.place(R.name, goal());
        ui.frame(dt, b, flame, flameMax(), marksNow());
        if (flame < 20 && !relaxed()) { if (t - warned > 25) {
          warned = t;
          ui.say('Đèn mũi sắp cạn. Ghé một ngọn đèn đang sáng.');
        } }
        if ((lastPos += dt) > 12) {
          lastPos = 0;
          keep();
        }
      } else {
        b.y += (cloudH(b.x, b.z, sea()) + 0.55 - b.y) * Math.min(1, dt * 3);
        b.heel += (Math.sin(t * 0.8) * 0.05 - b.heel) * Math.min(1, dt);
        b.pitch += (Math.sin(t * 0.63) * 0.03 - b.pitch) * Math.min(1, dt);
        snap();
      }
      sound.move(mode === 'gaze' ? 0.12 : clamp(b.u / 24, 0, 1), b.carving ? 1 : 0, b.air > 0);
      draw(dt);
    },
    /** for the tests and the lab */
    debug: {
      get state() {
        return { mode, busy, region: R && R.id, x: b.x, z: b.z, y: b.y, u: b.u, yaw: b.yaw, air: b.air, charge: b.charge, flame,
          lit: S && [...S.lit], links: S && [...S.links], rings: S && [...S.rings], great: S && S.great, pages: S && [...S.pages],
          crates: S && [...S.crates], twin: twin && twin.id, wayAt, scale: V && V.scale, night: V && V.U.uNight.value, view: gaze.view };
      },
      go: (i) => go(i), tp: (x, z, yaw = b.yaw) => {
        b.x = x;
        b.z = z;
        b.yaw = yaw;
        b.y = cloudH(x, z, sea()) + 0.5;
        b.vy = 0;
        b.air = 0;
        cam.cut = true;
        snap();
      }, light: (id) => light(id), snuff: (id) => snuff(id), flame: (n) => {
        flame = n;
      }, speed: (u) => {
        b.u = u;
      },
      run(seconds, turn = 0, carve = false) {
        for (let i = 0; i < seconds * 60 && mode === 'sail'; i++) {
          t += STEP;
          step(turn, carve, 0);
        }
        snap();
      }, whale: () => {
        whaleT = 0;
      }, P, link, cam, get times() {
        return V;
      },
    },
  };
}
