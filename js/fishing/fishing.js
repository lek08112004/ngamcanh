// Fishing at the stream and the pond: the rod, line, float, the cast, the bite and the reel.
//
// A small state machine, driven from main.js (which owns the camera, the keys and the UI):
//   off → aim → cast (the float flies) → wait (nibbles, then a bite) → hooked (fight) → landed
//   (the fish in your hands) → release (it swims off) → aim.  Every state can be left with
//   `reelIn()`: the line comes back in half a second and nothing is lost.
// Only the fish on the line exists: no fish are simulated in the water. Which fish bites is drawn
// from fishdata.js when it bites (spot, season, hour); it is only written into the book when it
// is landed (main.js listens for 'landed').
//
// What is on the line (S.bait) changes the wait: a worm hangs under a float; a spinner takes a fish
// only while you wind it in; a dry fly drifts down with the current. In winter (S.ice) you first
// hold to drill a hole (aim → drill → aim at the hole), then a jig goes straight down through it
// and S.dist is the depth of the line. A landed fish goes back (`release`) or along (`keep`).
//
// Two ways to play (settings.fishing): 'relaxed' strikes for you if you miss the moment, eases off
// the reel when the fish runs, and the line never parts; 'manual' leaves the strike, the reel and
// the tension to you. Neither asks for rapid tapping: reeling is holding a key or a button.
//
// The water is the painted stream of the terrain (world.js streamX/streamW): the float sits at
// the ground height there (so a spinner runs at the surface, not under it). Casts land only on water
// inside the spot's reach.
import * as THREE from 'three';
import { SPOTS, drawFish } from './fishdata.js';
import { buildFish, SWIM } from './fishmodel.js';
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// metres a second a dry fly drifts at each place
const FLOW = { riffle: 0.5, pool: 0.28, pond: 0.05 };
const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function createFishing({ scene, camera, audio, terrainH, streamX, streamW, rnd = Math.random }) {
  const group = new THREE.Group();
  group.name = 'fishing';
  scene.add(group);

  /* ---------- the places, worked out from the stream ---------- */
  const isWater = (x, z, margin = 0.35) => z < -36 && Math.abs(x - streamX(z)) < streamW(z) - margin;
  const spots = SPOTS.map((s) => {
    const cx = streamX(s.z), w = streamW(s.z);
    const bx = cx + s.side * (w + 1.25), bz = s.z;
    const yaw = Math.atan2(cx - bx, -(s.z - bz)) * 180 / Math.PI;      // facing the water
    return { ...s, x: bx, z: bz, yaw, waterY: terrainH(cx, s.z) };
  });
  const near = (x, z) => {
    let best = null, bd = 2.2;
    for (const s of spots) {
      const h = holes.get(s.id);                           // beside your own hole in the ice counts too
      const d = Math.min(Math.hypot(x - s.x, z - s.z), h && h.userData.done ? Math.hypot(x - h.position.x, z - h.position.z) : 99);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  };

  /* ---------- the tackle ---------- */
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.55 });
  const blank = new THREE.MeshStandardMaterial({ color: 0x2d3324, roughness: 0.35, metalness: 0.1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.3, metalness: 0.8 });
  /** a rod `len` metres long: cork grip, a tapered blank, a few guides, a small fixed-spool reel */
  function makeRod(len) {
    const g = new THREE.Group(), gl = Math.min(0.32, len * 0.24);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, gl, 10), wood);
    grip.position.y = gl / 2; g.add(grip);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.009, len - gl, 8), blank);
    b.position.y = gl + (len - gl) / 2; g.add(b);
    const guides = len > 1 ? 5 : 3;
    for (let i = 0; i < guides; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.006 - i * 0.0007, 0.0008, 4, 10), metal);
      ring.position.set(0, gl + 0.12 + (i * (len - gl - 0.15)) / guides, -0.011); g.add(ring);
    }
    const reel = new THREE.Group();
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14), metal);
    spool.rotation.x = Math.PI / 2; reel.add(spool);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.03), blank);
    body.position.set(0, 0, 0.02); reel.add(body);
    reel.position.set(0, gl + 0.02, 0.035); g.add(reel);
    g.userData.spool = spool;
    g.userData.tip = new THREE.Vector3(0, len, 0);
    g.visible = false;
    group.add(g);
    return g;
  }
  const longRod = makeRod(2.7), iceRod = makeRod(0.75);
  let rod = longRod;

  // the float: red cap, white body, a thin antenna; it rides on the water
  const float = new THREE.Group();
  {
    const pts = [[0, -0.03], [0.006, -0.025], [0.012, -0.008], [0.013, 0], [0.011, 0.01], [0.004, 0.022], [0, 0.026]].map(([r, y]) => new THREE.Vector2(r, y));
    const low = new THREE.Mesh(new THREE.LatheGeometry(pts.slice(0, 4), 14), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.4 }));
    const up = new THREE.Mesh(new THREE.LatheGeometry(pts.slice(3), 14), new THREE.MeshStandardMaterial({ color: 0xe0321e, roughness: 0.35, emissive: 0x401006 }));
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.05, 5), new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0x802008 }));
    ant.position.y = 0.05;
    float.add(low, up, ant);
  }
  float.visible = false;
  group.add(float);
  // the spinner: a willow-leaf blade turning on a short wire, a treble's worth of red wool behind it
  const spoon = new THREE.Group();
  {
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.18, metalness: 0.9, emissive: 0x20242a }));
    blade.scale.set(0.55, 0.16, 1.25); spoon.add(blade);
    const wool = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.03, 7), new THREE.MeshStandardMaterial({ color: 0xc8321e, roughness: 0.9 }));
    wool.rotation.x = -Math.PI / 2; wool.position.z = 0.034; spoon.add(wool);
    spoon.userData.blade = blade;
  }
  // the dry fly: a dark body, a collar of stiff hackle it stands on, two pale upright wings
  const fly = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.018, 3, 8), new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.9 }));
    body.rotation.x = Math.PI / 2; body.position.y = 0.008; fly.add(body);
    const hackle = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.006, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a6a34, roughness: 1, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    hackle.rotation.x = Math.PI / 2; hackle.position.set(0, 0.008, -0.008); fly.add(hackle);
    const wing = new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.8, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.011, 10), wing);
      w.scale.y = 1.6; w.position.set(side * 0.005, 0.024, -0.006); w.rotation.set(0, Math.PI / 2, side * 0.35); fly.add(w);
    }
  }
  // (both a little larger than life, or at five metres there would be nothing to watch)
  spoon.scale.setScalar(1.5); fly.scale.setScalar(2.2);
  for (const m of [spoon, fly]) { m.visible = false; group.add(m); }
  /** what floats, runs or drifts at the end of the line now */
  const lure = () => (S.ice || S.bait === 'worm' ? float : S.bait === 'spin' ? spoon : fly);
  const showLure = (on) => { for (const m of [float, spoon, fly]) m.visible = on && m === lure(); };

  // the auger for the ice: a T handle, a shaft and a spiral blade
  const auger = new THREE.Group();
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8), new THREE.MeshStandardMaterial({ color: 0x8d9498, roughness: 0.6, metalness: 0.15 })); shaft.position.y = 0.5; auger.add(shaft);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), wood); bar.rotation.z = Math.PI / 2; bar.position.y = 1.0; auger.add(bar);
    const N = 72, v = new Float32Array((N + 1) * 6), idx = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 6, y = (i / N) * 0.5;
      v.set([Math.cos(a) * 0.012, y, Math.sin(a) * 0.012, Math.cos(a) * 0.1, y, Math.sin(a) * 0.1], i * 6);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.BufferAttribute(v, 3)); blade.setIndex(idx); blade.computeVertexNormals();
    auger.add(new THREE.Mesh(blade, new THREE.MeshStandardMaterial({ color: 0xa8332a, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide })));
    auger.visible = false; group.add(auger);
  }
  // the holes, one for each place that can be drilled, kept until the thaw: dark water, and round
  // it the heap of wet shavings the auger brings up
  const iceWater = new THREE.MeshStandardMaterial({ color: 0x07131a, roughness: 0.12, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const slush = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, vertexColors: true });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x9fb0ba, roughness: 0.7 });
  const holes = new Map(spots.filter((s) => s.ice).map((s) => {
    const g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.125, 28).rotateX(-Math.PI / 2), iceWater); w.position.y = 0.012;
    // a low uneven bank, steep at the hole and thinning out, then loose chips scattered round it
    const heap = new THREE.RingGeometry(0.118, 0.34, 72, 9).rotateX(-Math.PI / 2);
    const hp = heap.attributes.position, tone = new Float32Array(hp.count * 3);
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), z = hp.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), t = (r - 0.118) / 0.222;
      const lump = 0.65 + 0.2 * Math.sin(a * 3 + s.z) + 0.12 * Math.sin(a * 7 + 2) + 0.1 * Math.sin(x * 90 + 1) * Math.sin(z * 83);
      // a ragged outer edge, and wet grey-blue at the water drying to pale at the rim
      const k = 1 + t * (0.2 * Math.sin(a * 2 + s.z) + 0.11 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 13));
      hp.setX(i, x * k); hp.setZ(i, z * k);
      const c = 0.34 + 0.2 * t + 0.1 * Math.sin(x * 140 + z * 60) * Math.sin(z * 150 - x * 40);
      tone.set([c * 0.88, c * 0.97, c * 1.05], i * 3);
      hp.setY(i, 0.055 * lump * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) ** 1.3 - (t > 0.98 ? 0.012 : 0));
    }
    heap.setAttribute('color', new THREE.BufferAttribute(tone, 3));
    heap.computeVertexNormals();
    const chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.011), chipMat, 60), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
    for (let i = 0; i < 60; i++) {
      const a = i * 2.399, r = 0.2 + 0.42 * ((i * 0.7549) % 1) ** 1.4;
      chips.setMatrixAt(i, m4.compose(at.set(Math.cos(a) * r, r < 0.3 ? 0.04 : 0.005, Math.sin(a) * r), q.setFromEuler(e.set(i, i * 1.7, i * 0.6)), size.setScalar(0.5 + ((i * 13) % 10) / 9)));
    }
    chips.frustumCulled = false;
    g.add(w, new THREE.Mesh(heap, slush), chips);
    g.visible = false; g.userData.done = false;
    group.add(g);
    return [s.id, g];
  }));

  // the line: a polyline from the rod tip to the float (or the fish's mouth)
  const LN = 28;
  const linePos = new Float32Array(LN * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3).setUsage(THREE.DynamicDrawUsage));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xe8ecef, transparent: true, opacity: 0.75 }));
  line.frustumCulled = false;
  line.visible = false;
  group.add(line);

  // where the cast will land: a ring on the water (green-gold if it can go there, grey if not)
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.27, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.7, depthWrite: false }));
  aimRing.visible = false;
  aimRing.renderOrder = 5;
  group.add(aimRing);
  // rings spreading on the water (a pool of four, reused)
  const ripples = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; m.renderOrder = 4; m.userData.t = 9;
    group.add(m); ripples.push(m);
  }
  const ripple = (x, z, size = 1) => {
    const m = ripples.reduce((a, b) => (a.userData.t > b.userData.t ? a : b));
    m.position.set(x, terrainH(x, z) + 0.012, z);
    m.userData.t = 0; m.userData.size = size; m.visible = true;
  };

  // the fish in your hands / swimming off: built when it is landed, at most one at a time
  let held = null;

  /* ---------- state ---------- */
  const S = {
    state: 'off', spot: null, mode: 'relaxed', t: 0,
    bait: 'worm', ice: false, drill: 0, windAt: 0, windT: 0, drift: 0,
    aim: new THREE.Vector3(), aimOk: false, aimWhy: '',
    from: new THREE.Vector3(), to: new THREE.Vector3(), castT: 0,
    bobber: new THREE.Vector3(),
    biteAt: 0, nibbles: [], biteWindow: 0, bit: false, missed: 0,
    catch: null,                          // { fish, cm } once hooked
    dist: 0, dir: 0, run: 0, runT: 0, restT: 0, energy: 1, tension: 0.2, over: 0, slack: 0, reel: false, reelAcc: 0,
    lateral: 0,
    recent: [], seen: new Set(),
    season: 0, hour: 12,
  };
  const listeners = [];
  const emit = (ev, data) => { for (const f of listeners) f(ev, data); };

  const UP = new THREE.Vector3(0, 1, 0);
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _tip = new THREE.Vector3(), _ray = new THREE.Ray(), _plane = new THREE.Plane();
  const ROD_REST = new THREE.Euler(-0.95, 0, -0.18);

  /** where the rod is: held in the right hand, raised in front; `lift` raises it (cast, fight) */
  function placeRod(lift, bend) {
    _v.set(0.26, -0.34, -0.42).applyMatrix4(camera.matrixWorld);
    rod.position.copy(_v);
    rod.quaternion.copy(camera.quaternion);
    rod.rotateX(ROD_REST.x + lift);
    rod.rotateZ(ROD_REST.z);
    rod.scale.set(1, 1 - bend * 0.06, 1);
    rod.updateMatrixWorld();
    _tip.copy(rod.userData.tip).applyMatrix4(rod.matrixWorld);
    // a rod under load bends: pull the tip toward the line a little
    if (bend > 0) _tip.lerp(S.bobber, bend * 0.05);
  }
  function setLine(a, b, sag) {
    for (let i = 0; i < LN; i++) {
      const t = i / (LN - 1);
      linePos[i * 3] = a.x + (b.x - a.x) * t;
      linePos[i * 3 + 1] = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t);
      linePos[i * 3 + 2] = a.z + (b.z - a.z) * t;
    }
    lineGeo.attributes.position.needsUpdate = true;
  }
  /** keep a point on the water of this spot (a fish never drags the float onto the bank) */
  function keepInWater(p) {
    const cx = streamX(p.z), w = streamW(p.z) - 0.5;
    if (p.z > -37) p.z = -37;
    p.x = clamp(p.x, cx - w, cx + w);
    return p;
  }
  const panOf = (p) => {
    _w.copy(p).sub(camera.position);
    const right = _v.set(1, 0, 0).applyQuaternion(camera.quaternion);
    return clamp(_w.normalize().dot(right), -1, 1);
  };

  function reset() {
    // a hole left half drilled is not a hole
    const h = S.spot && holes.get(S.spot.id);
    if (h && !h.userData.done) h.visible = false;
    S.state = 'off'; S.spot = null; S.catch = null; S.drill = 0; S.swim = 0; S.nibT = 0;
    longRod.visible = iceRod.visible = line.visible = aimRing.visible = auger.visible = false;
    showLure(false);
    if (held) { group.remove(held); held = null; }
  }
  function scheduleBite() {
    // how long until something takes it: a few seconds to about twenty, faster at dawn and dusk
    const part = S.hour >= 4.5 && S.hour < 7.5 || S.hour >= 17 && S.hour < 21 ? 0.75 : 1;
    // a fly over a feeding fish is taken or refused at once; a worm or a jig waits longer
    S.biteAt = S.t + (S.bait === 'fly' && !S.ice ? 3 + rnd() * 7 : 4 + rnd() * 13) * part;
    S.nibbles = [];
    const n = Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) S.nibbles.push(S.biteAt - 0.6 - rnd() * 3.5);
    S.nibbles.sort((a, b) => a - b);
    S.bit = false;
  }

  /** how long the bite lasts: a fly is spat out sooner than a worm */
  const biteTime = () => (S.mode === 'relaxed' ? 2.6 : 1.5) * (S.bait === 'fly' && !S.ice ? 0.65 : 1);
  const draw = () => drawFish(S.spot.id, S.season, S.hour, rnd, S.recent, S.seen, S.ice ? 'ice' : S.bait);
  const holeHere = () => { const h = S.ice && holes.get(S.spot.id); return h && h.userData.done ? h : null; };
  /** the line is in and nothing is on it: back to choosing where (or put everything away) */
  function ready() {
    S.state = 'aim'; S.catch = null;
    if (S.leaving) { api.end(); return; }
    emit('state', S.state);
  }
  function comeBack(why) { S.state = 'retrieve'; S.t0 = S.t; S.catch = null; emit('empty', { why }); emit('state', S.state); }

  const api = {
    group, spots, near, isWater, state: S,
    on(fn) { listeners.push(fn); },
    get active() { return S.state !== 'off'; },
    /** start at a spot: the rod comes out, you aim */
    begin(spot, opts = {}) {
      S.spot = spot; S.mode = opts.mode || 'relaxed'; S.season = opts.season || 0; S.hour = opts.hour || 12;
      if (opts.seen) S.seen = opts.seen;
      S.bait = opts.bait || 'worm'; S.ice = !!opts.ice; S.reel = false;
      S.state = 'aim'; S.t = 0;
      rod = S.ice ? iceRod : longRod;
      rod.visible = true;
      emit('state', S.state);
    },
    setMode(m) { S.mode = m; },
    /** change what is on the line: only while it is in your hand */
    setBait(b) { if (S.state !== 'aim') return false; S.bait = b; return true; },
    /** the hole at a place, once it is drilled: { x, z } or null */
    holeAt(id) { const h = holes.get(id); return h && h.userData.done ? h.position : null; },
    /** the thaw closes the holes (called with the winter weight whenever the season moves) */
    setWinter(w) { if (w < 0.5) for (const h of holes.values()) { h.visible = false; h.userData.done = false; } },
    /** the aim follows the middle of your view where it meets the water */
    updateAim() {
      if (S.state !== 'aim' || !S.spot) return;
      const hole = holeHere();
      if (hole) { S.aimOk = true; S.aimWhy = ''; S.aim.copy(hole.position); S.aim.y += 0.015; aimRing.visible = false; return; }
      const reach = S.ice ? 4.5 : S.spot.reach, closest = S.ice ? 2.4 : 1.6;
      _ray.origin.copy(camera.position);
      camera.getWorldDirection(_ray.direction);
      _plane.set(_v.set(0, 1, 0), -S.spot.waterY);
      const hit = _ray.intersectPlane(_plane, _w);
      const d = hit ? Math.hypot(hit.x - S.spot.x, hit.z - S.spot.z) : 0;
      if (!hit || _ray.direction.y > -0.02) { S.aimOk = false; S.aimWhy = S.ice ? 'Nhìn xuống mặt băng để chọn chỗ khoan' : 'Nhìn xuống mặt nước để chọn chỗ thả'; }
      else if (d > reach) { S.aimOk = false; S.aimWhy = S.ice ? 'Xa bờ quá, chọn chỗ gần hơn' : 'Xa quá tầm quăng'; }
      else if (d < closest) { S.aimOk = false; S.aimWhy = 'Gần bờ quá'; }
      else if (!isWater(hit.x, hit.z, S.ice ? 0.8 : 0.35)) { S.aimOk = false; S.aimWhy = S.ice ? 'Chỗ đó băng không có nước bên dưới' : 'Chỗ đó không phải mặt nước'; }
      else { S.aimOk = true; S.aimWhy = ''; }
      if (hit) {
        S.aim.copy(hit); S.aim.y = terrainH(hit.x, hit.z) + 0.015;
        aimRing.position.copy(S.aim);
        aimRing.visible = !!hit && d < reach + 4;
        aimRing.material.color.set(S.aimOk ? 0xffe2a0 : 0x9aa4aa);
        aimRing.material.opacity = S.aimOk ? 0.75 : 0.35;
      } else aimRing.visible = false;
    },
    /** let it fly: returns '' or why not */
    cast() {
      if (S.state !== 'aim') return '';
      if (!S.aimOk) return S.aimWhy;
      if (S.ice && !holeHere()) {
        const h = holes.get(S.spot.id), e = 0.2;
        h.position.set(S.aim.x, terrainH(S.aim.x, S.aim.z), S.aim.z);
        // lying flat on the bed's slope, whatever it is there
        _v.set(terrainH(S.aim.x - e, S.aim.z) - terrainH(S.aim.x + e, S.aim.z), 2 * e, terrainH(S.aim.x, S.aim.z - e) - terrainH(S.aim.x, S.aim.z + e)).normalize();
        h.quaternion.setFromUnitVectors(UP, _v);
        h.scale.setScalar(0.01); h.visible = true;
        aimRing.visible = false; rod.visible = false;
        S.state = 'drill'; S.drill = 0; S.drillAt = 0;
        emit('drill', { x: h.position.x, z: h.position.z });
        emit('state', S.state);
        return '';
      }
      placeRod(0.25, 0);
      S.from.copy(_tip); S.to.copy(S.aim);
      S.state = 'cast'; S.castT = 0;
      aimRing.visible = false;
      showLure(true); line.visible = true;
      if (!S.ice) audio.castSwish(panOf(S.aim));
      emit('state', S.state);
      return '';
    },
    /** the strike: in time with a bite, the fish is on; otherwise nothing happens but a little wait */
    strike() {
      if (S.state !== 'wait' || (S.bait === 'spin' && !S.ice)) return '';
      if (S.bit && S.t <= S.biteWindow) { hook(); return ''; }
      // too early: the fish that was nosing the bait swims off; another comes in a while
      scheduleBite();
      S.missed++;
      emit('early');
      return S.bait === 'fly' && !S.ice ? 'Giật sớm quá, chưa có cá đớp ruồi. Chờ mặt nước vỡ ra đã.' : 'Giật sớm quá, phao chưa chìm hẳn. Chờ thêm chút nữa.';
    },
    /** hold to reel (key or button); during a fight it brings the fish in, otherwise the float */
    reel(on) { S.reel = !!on; },
    /** put the fish back */
    release() {
      if (S.state !== 'landed' || !held) return;
      S.state = 'release'; S.t0 = S.t;
      held.userData.from = held.position.clone();
      const hole = holeHere();
      if (hole) { held.userData.to = hole.position.clone(); emit('state', S.state); return; }
      _w.set(S.spot.x, 0, S.spot.z).lerp(_v.set(streamX(S.spot.z), 0, S.spot.z), 0.55);
      held.userData.to = new THREE.Vector3(_w.x, terrainH(_w.x, _w.z) - 0.02, _w.z);
      emit('state', S.state);
    },
    /** put the fish by for the fire instead (whether it may be kept is decided by the caller) */
    keep() {
      if (S.state !== 'landed' || !held) return false;
      S.state = 'keep'; S.t0 = S.t;
      held.userData.from = held.position.clone();
      emit('kept', { fish: S.catch.fish, cm: S.catch.cm });
      emit('state', S.state);
      return true;
    },
    /** bring everything in (Esc, walking off, the door): safe from any state */
    reelIn() {
      if (S.state === 'off') return;
      if (S.state === 'landed') { this.release(); return; }
      if (held) { group.remove(held); held = null; }
      S.state = 'retrieve'; S.t0 = S.t;
      S.catch = null;
      emit('state', S.state);
    },
    end() { S.leaving = false; reset(); emit('state', 'off'); },
    /** stop fishing altogether: the line comes in first (or the fish goes back), then the rod is put away */
    leave() {
      if (S.state === 'off') return;
      if (S.state === 'aim' || S.state === 'drill') { api.end(); return; }
      S.leaving = true;
      if (!['retrieve', 'release', 'keep'].includes(S.state)) api.reelIn();
    },
    /** per frame while active */
    update(dt, time) {
      if (S.state === 'off') return;
      S.t += dt;
      const sp = S.spot;
      switch (S.state) {
        case 'aim': placeRod(0.1, 0); api.updateAim(); line.visible = false; showLure(false); break;
        case 'drill': {
          // the auger turns and goes down only while you hold; the shavings heap up round it
          const h = holes.get(sp.id);
          if (S.reel) {
            S.drill = Math.min(1, S.drill + dt / 3.2);
            auger.rotation.y -= dt * 9;
            S.drillAt -= dt;
            if (S.drillAt <= 0) { S.drillAt = 0.34; audio.auger(panOf(h.position)); }
          }
          auger.visible = true;
          auger.position.copy(h.position); auger.position.y += 0.04 - 0.34 * S.drill;
          h.scale.setScalar(0.25 + 0.75 * S.drill);
          if (S.drill >= 1) {
            h.userData.done = true; auger.visible = false; rod.visible = true; S.reel = false;
            audio.plop(panOf(h.position), 0.6);
            emit('drilled'); ready();
          }
          break;
        }
        case 'cast': {
          S.castT += dt / (S.ice ? 0.6 : 0.85);
          const k = sm(S.castT);
          placeRod(0.25 - 0.45 * sm(S.castT * 2), 0);
          S.bobber.lerpVectors(S.from, S.to, k);
          if (!S.ice) S.bobber.y += Math.sin(Math.min(1, S.castT) * Math.PI) * (1.2 + S.from.distanceTo(S.to) * 0.18);
          lure().position.copy(S.bobber);
          setLine(_tip, S.bobber, 0.05);
          if (S.castT >= 1) {
            S.bobber.copy(S.to);
            ripple(S.to.x, S.to.z, 0.8);
            audio.plop(panOf(S.to), 0.35);
            S.state = 'wait';
            S.windT = 0; S.windAt = 1 + rnd() * 9; S.drift = 0; S.bit = false;
            scheduleBite();
            emit('state', S.state);
          }
          break;
        }
        case 'wait': {
          placeRod(-0.05, 0);
          if (S.bait === 'spin' && !S.ice) { wind(dt, time); break; }
          if (S.bait === 'fly' && !S.ice && !S.bit) {
            // the current carries the fly down toward the pond; on the pond hardly at all
            const v = FLOW[sp.id] * dt, z0 = S.bobber.z;
            S.bobber.z -= v; S.drift += v;
            S.bobber.x += streamX(S.bobber.z) - streamX(z0);
            keepInWater(S.bobber);
            if (S.drift > 5) { comeBack('drift'); break; }
          }
          const wy = terrainH(S.bobber.x, S.bobber.z) + 0.01;
          let dip = Math.sin(time * 1.7) * 0.004;                 // riding the ripples
          // nibbles: two or three small, quick dips (a ring each)
          while (S.nibbles.length && S.t >= S.nibbles[0]) {
            S.nibbles.shift(); S.nibT = S.t; ripple(S.bobber.x, S.bobber.z, 0.35);
            audio.plop(panOf(S.bobber), 0.12); emit('nibble');
          }
          if (S.nibT && S.t - S.nibT < 0.35) dip -= Math.sin((S.t - S.nibT) / 0.35 * Math.PI) * 0.018;
          // the bite: the float is pulled under and dragged a little; a short window to strike
          if (!S.bit && S.t >= S.biteAt) {
            S.bit = true;
            S.biteWindow = S.t + biteTime();
            S.catch = draw();
            ripple(S.bobber.x, S.bobber.z, 1);
            audio.plop(panOf(S.bobber), 1);
            emit('bite');
          }
          if (S.bit) {
            const k = clamp((S.t - (S.biteWindow - biteTime())) / 0.25, 0, 1);
            dip -= 0.06 * k;
            if (!S.ice) { S.bobber.x += Math.sin(S.t * 2.3) * dt * 0.15; keepInWater(S.bobber); }
            if (S.t > S.biteWindow) {
              if (S.mode === 'relaxed') hook(true);                // the relaxed way strikes for you
              else { S.bit = false; S.catch = null; scheduleBite(); emit('late'); }
            }
          }
          S.bobber.y = wy + dip;
          lure().position.copy(S.bobber);
          // through the ice you lift and drop the jig: the short rod nods, the line hangs straight
          if (S.ice && !S.bit) placeRod(-0.05 + 0.1 * Math.max(0, Math.sin(S.t * 2.6)), 0);
          setLine(_tip, S.bobber, S.ice ? 0 : 0.25);
          break;
        }
        case 'hooked': fight(dt, time); break;
        case 'landed': {
          // the fish held up in front of you, turning slowly, still wriggling
          placeRod(0.45, 0);
          _v.set(-0.03, 0.03, -held.userData.view).applyMatrix4(camera.matrixWorld);
          held.position.lerp(_v, 1 - Math.exp(-dt * 10));
          held.quaternion.copy(camera.quaternion);
          held.rotateY(Math.sin(S.t * 0.6) * 0.3);                  // side on, turning a little each way
          // it wriggles hard at first, then lies quieter in your hands (the body bends: fishmodel SWIM)
          SWIM.uSwimT.value = time;
          SWIM.uSwimOn.value = REDUCED ? 0 : 0.35 + 1.1 * Math.exp(-(S.t - S.t0) * 0.45);
          line.visible = false; showLure(false);
          break;
        }
        case 'release': {
          const k = clamp((S.t - S.t0) / 1.1, 0, 1);
          placeRod(0.1, 0);
          SWIM.uSwimT.value = time; SWIM.uSwimOn.value = REDUCED ? 0 : 1;
          held.position.lerpVectors(held.userData.from, held.userData.to, sm(k));
          held.position.y += Math.sin(k * Math.PI) * 0.25;
          if (k >= 1 && S.ice) {
            ripple(held.position.x, held.position.z, 0.3); audio.splash(panOf(held.position), 0.35);
            group.remove(held); held = null; emit('released'); ready();
            break;
          }
          if (k >= 1) {
            // it slips under and swims off along the bottom, out of sight
            if (!S.swim) { S.swim = S.t; ripple(held.position.x, held.position.z, 0.7); audio.splash(panOf(held.position), 0.5); held.rotation.set(0, Math.atan2(sp.x - streamX(sp.z), 0) + Math.PI, 0); }
            const s = S.t - S.swim;
            held.position.x += (streamX(sp.z) - held.position.x) * dt * 1.5;
            held.position.z -= dt * 0.9;
            held.position.y -= dt * 0.12;
            held.rotation.y += Math.sin(s * 9) * 0.02;
            if (s > 1.6) { group.remove(held); held = null; S.swim = 0; emit('released'); ready(); }
          }
          break;
        }
        case 'keep': {
          // down out of sight at your side
          const k = clamp((S.t - S.t0) / 0.8, 0, 1);
          placeRod(0.1, 0);
          _v.set(0.35, -0.75, -0.45).applyMatrix4(camera.matrixWorld);
          held.position.lerpVectors(held.userData.from, _v, sm(k));
          if (k >= 1) { group.remove(held); held = null; ready(); }
          break;
        }
        case 'retrieve': {
          const k = clamp((S.t - S.t0) / 0.5, 0, 1);
          placeRod(0.2, 0);
          if (lure().visible) { S.bobber.lerp(_tip, k); lure().position.copy(S.bobber); setLine(_tip, S.bobber, 0.02 * (1 - k)); }
          if (k >= 1) { showLure(false); line.visible = false; ready(); }
          break;
        }
        default: break;
      }
      if (S.state === 'off') return;                         // put away during this frame
      // ripples spread and fade
      for (const m of ripples) {
        if (!m.visible) continue;
        m.userData.t += dt;
        const t = m.userData.t;
        const r = (0.12 + t * 0.55) * m.userData.size;
        m.scale.setScalar(r);
        m.material.opacity = Math.max(0, 0.45 * (1 - t / 1.6));
        if (t > 1.6) m.visible = false;
      }
    },
  };

  /** the spinner: it runs, and is chased, only while you wind; a fish that hits it hooks itself as
   *  long as the line stays tight (in manual play, let go in that moment and it is off) */
  function wind(dt, time) {
    const sp = S.spot;
    if (S.bit) {
      if (S.mode !== 'relaxed' && !S.reel) { S.bit = false; S.catch = null; S.windAt = S.windT + 1.5 + rnd() * 5; emit('late'); }
      else if (S.t > S.biteWindow) hook(true);
    } else if (S.reel) {
      const dx = sp.x - S.bobber.x, dz = sp.z - S.bobber.z, d = Math.hypot(dx, dz);
      if (d < 1.75) { comeBack('empty'); return; }
      S.bobber.x += (dx / d) * dt * 1.1; S.bobber.z += (dz / d) * dt * 1.1;
      S.windT += dt; S.reelAcc += dt * 11;
      if (S.reelAcc > 1) { S.reelAcc = 0; audio.reelTick(0.3, 0.2); }
      rod.userData.spool.rotation.y += dt * 15;
      spoon.rotation.y = Math.atan2(-dx, -dz);
      spoon.userData.blade.rotation.z += dt * 22;
      if (Math.sin(time * 7) > 0.96) ripple(S.bobber.x, S.bobber.z, 0.25);      // its wake
      if (S.windT >= S.windAt) {
        S.catch = draw(); S.bit = true; S.biteWindow = S.t + 0.55;
        ripple(S.bobber.x, S.bobber.z, 1); audio.splash(panOf(S.bobber), 0.5);
        emit('bite');
      }
    }
    if (S.state !== 'wait') return;                          // hooked just now: fight() draws the line
    S.bobber.y = terrainH(S.bobber.x, S.bobber.z) + 0.012;
    spoon.position.copy(S.bobber);
    setLine(_tip, S.bobber, S.reel ? 0.04 : 0.2);
  }

  function hook(auto) {
    if (!S.catch) S.catch = draw();
    if (!S.catch) { scheduleBite(); return; }
    const { fish, cm } = S.catch;
    S.state = 'hooked'; S.t0 = S.t;
    S.dist = Math.hypot(S.bobber.x - S.spot.x, S.bobber.z - S.spot.z);
    S.dir = Math.atan2(S.bobber.x - S.spot.x, S.bobber.z - S.spot.z);
    if (S.ice) S.dist = 2.6 + rnd() * 1.6;        // straight down: metres of line under the ice
    S.lateral = 0;                                // each fish starts where the float is (no jump)
    // a big fish is strong and has stamina; a minnow comes in at once
    const k = clamp(cm / 45, 0.08, 1.6);
    S.power = 0.25 + 0.75 * Math.min(1, k);
    S.energy = 0.6 + 2.4 * k;
    S.run = 0; S.runT = 0.5 + rnd(); S.restT = 0; S.tension = 0.3; S.over = 0; S.slack = 0;
    emit('hooked', { auto, fish, cm });
    emit('state', S.state);
  }
  function fight(dt, time) {
    const relaxed = S.mode === 'relaxed';
    // the fish alternates runs and rests; a run pulls line off the reel against the drag
    if (S.run > 0) {
      S.run -= dt;
      S.energy = Math.max(0, S.energy - dt * 0.18);
      S.lateral += dt * S.runDir * 0.35;
      if (S.run <= 0) { S.restT = 1.2 + rnd() * 1.8; }
    } else {
      S.restT -= dt;
      if (S.restT <= 0 && S.energy > 0.05) {
        S.run = (0.8 + rnd() * 1.6) * Math.min(1, 0.4 + S.energy * 0.4);
        S.runDir = rnd() < 0.5 ? -1 : 1;
        if (S.power > 0.4) { audio.splash(panOf(S.bobber), S.power); ripple(S.bobber.x, S.bobber.z, 0.9); }
        audio.drag(0.25, S.power);
        S.restT = 0;
      }
    }
    const running = S.run > 0 ? 1 : 0;
    const pull = running * S.power * (0.5 + 0.5 * Math.min(1, S.energy));
    // relaxed: the reel eases off by itself while the fish runs, and never past breaking
    const reelIn = S.reel ? (relaxed && running ? 0.3 : 1) : 0;
    const wantT = 0.18 + pull * 0.75 + reelIn * (0.25 + running * 0.55 * S.power);
    S.tension += (wantT - S.tension) * (1 - Math.exp(-dt * 6));
    if (relaxed) S.tension = Math.min(S.tension, 0.86);
    // line in or out
    const reelSpeed = 1.1 + 0.6 * (1 - S.power);
    S.dist += (pull * 0.9 - reelIn * reelSpeed * (1 - running * 0.85)) * dt;
    S.dist = Math.max(0.8, Math.min(S.spot.reach + 3, S.dist));
    if (!running && S.reel) S.energy = Math.max(0, S.energy - dt * 0.06);
    // reel clicks in time with the turning
    if (reelIn > 0) { S.reelAcc += dt * (8 + 6 * reelIn); if (S.reelAcc > 1) { S.reelAcc = 0; audio.reelTick(0.3, S.tension); } rod.userData.spool.rotation.y += dt * 18 * reelIn; }
    // too much, too long: the hook pulls free (manual only); too slack too long, the fish shakes it
    if (!relaxed) {
      S.over = S.tension > 1 ? S.over + dt : Math.max(0, S.over - dt * 2);
      S.slack = S.tension < 0.2 && !running && !S.reel ? S.slack + dt : 0;
      if (S.over > 1.1 || S.slack > 6) { lost(S.over > 1.1 ? 'snap' : 'slack'); return; }
    }
    // where the fish is: along the cast direction, swinging to the side on its runs, always in the water
    const a = S.dir + clamp(S.lateral, -0.9, 0.9);
    if (S.ice) S.bobber.copy(S.to);
    else { S.bobber.set(S.spot.x + Math.sin(a) * S.dist, 0, S.spot.z + Math.cos(a) * S.dist); keepInWater(S.bobber); }
    S.bobber.y = terrainH(S.bobber.x, S.bobber.z) + (running ? -0.03 : 0.005);
    const end = lure();
    end.position.copy(S.bobber);
    end.position.y -= 0.02 + 0.03 * running;
    placeRod(0.35 + 0.15 * S.tension, S.tension);
    setLine(_tip, S.bobber, S.ice ? 0 : 0.25 * (1 - S.tension));
    if (Math.sin(time * 9) > 0.97 && S.tension > 0.5) ripple(S.bobber.x, S.bobber.z, 0.3);
    // in close enough: lift it out
    if (S.dist <= (S.ice ? 0.8 : 1.0 + 0.4 * (1 - S.power)) || (S.energy <= 0.02 && S.dist < 2.2)) land();
  }
  function land() {
    const { fish, cm } = S.catch;
    held = buildFish(fish, Math.max(0.05, cm / 100));
    // the fish is shown at its real length, but never so big it fills the screen
    const fit = Math.min(1, 0.42 / (cm / 100));
    held.scale.multiplyScalar(fit);
    // held closer to the eyes the smaller it is, so a minnow is not a speck
    held.userData.view = clamp(cm / 100 * fit * 1.45, 0.24, 0.62);
    held.position.copy(S.bobber);
    group.add(held);
    audio.splash(panOf(S.bobber), Math.min(1, cm / 40));
    ripple(S.bobber.x, S.bobber.z, 1.2);
    S.state = 'landed'; S.t0 = S.t;
    S.recent.unshift(fish.id); S.recent.length = Math.min(S.recent.length, 3);
    showLure(false); line.visible = false;
    emit('landed', { fish, cm, spot: S.spot });
    emit('state', S.state);
  }
  function lost(why) {
    const fish = S.catch && S.catch.fish;
    S.catch = null;
    audio.splash(panOf(S.bobber), 0.6);
    ripple(S.bobber.x, S.bobber.z, 1);
    S.state = 'retrieve'; S.t0 = S.t;
    emit('lost', { why, fish });
  }

  reset();
  return api;
}
