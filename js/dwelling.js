// Living in the cabin and the tent. The owner asked for places worth coming back to: real things
// to do, unhurried movement, an air of their own, and no chores (nothing to feed, nothing that
// spoils, nothing lost by staying away).
//
//  - Places to settle (`poses`): in the cabin the bed (lying back, or propped on the pillow to
//    read), the chair at the table, the rocking chair by the stove; in the tent sitting on the
//    mat and lying in the sleeping bag. Each has an eye point, a first look, how far you may look
//    round from it, and a place to stand up to that is clear of the furniture. main.js owns the
//    camera and the input; this module only says where things are.
//  - The stove: how well it burns (0 embers .. 1 just fed). It never goes out and nothing depends
//    on it but the light, the crackle, and how soon the kettle boils.
//  - Tea in the cabin, from the rocking chair: choose a tea, the kettle on the stove comes to the
//    boil, you pour from the pot into the one cup, drink a few sips, put the cup down. One cup,
//    reused; stopping at any step puts everything back.
//  - The tent's inside: a mat, a sleeping bag, a pillow, a lantern under the ridge, a few things;
//    a door flap that is let down or tied back. The tent stays on the valley's own layer, so the
//    open doorway shows the real valley at the real hour (no painted view).
//
// Everything is procedural (lathed and boxed shapes, canvas-drawn textures). Lights: one oil lamp
// added to the room (cabinroom.js), none to the valley: the tent's existing lantern light is moved
// inside while you are in. Nothing here casts a new dynamic shadow.
import * as THREE from 'three';
import { ROOM_LAYER } from './cabinroom.js';

/** the teas on the shelf by the rocking chair (what each is like is said plainly, no health claims) */
export const TEAS = [
  { id: 'green', name: 'Chè xanh', line: 'Bạn bỏ một nhúm chè xanh vào ấm. Nước vừa sôi, để nguội một chút rồi mới rót', tint: 0x9c8a2c, sip: 'Chè xanh chát nhẹ đầu lưỡi, rồi ngọt dần ở cổ' },
  { id: 'chamomile', name: 'Trà hoa cúc', line: 'Bạn bỏ mấy bông cúc khô của bà Vân vào ấm', tint: 0xd0a43a, sip: 'Trà hoa cúc thơm dịu, màu vàng như nắng chiều' },
  { id: 'ginger', name: 'Trà gừng mật ong', line: 'Bạn thả vài lát gừng vào ấm, để sẵn một thìa mật', tint: 0xb06a26, sip: 'Gừng cay ấm, mật ngọt dịu. Ấm từ cổ xuống tận bụng' },
];

const DEG = Math.PI / 180;
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** a soft round puff for steam (drawn once) */
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,0.55)'); r.addColorStop(0.45, 'rgba(255,255,255,0.2)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** the sleeping bag's shell: ripstop nylon, quilted in baffles across, a darker zip line down one side */
function bagTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#2f5a4c'; g.fillRect(0, 0, 128, 512);
  for (let y = 0; y < 512; y += 4) { g.fillStyle = `rgba(255,255,255,${0.02 + 0.02 * ((y / 4) % 2)})`; g.fillRect(0, y, 128, 1); }   // ripstop
  for (let y = 0; y < 512; y += 46) {                                    // baffle seams, and the puff between them
    const gr = g.createLinearGradient(0, y, 0, y + 46);
    gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = gr; g.fillRect(0, y, 128, 46);
  }
  g.fillStyle = 'rgba(15,25,22,0.8)'; g.fillRect(110, 0, 4, 512);       // the zip
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** what may be chosen in the cabin, in fixed places only (saved as me.decor 'slot:variant') */
export const HOME_DECOR = {
  quilt: { name: 'Chăn trên giường', variants: [['', 'Chăn vá nhiều mảnh'], ['indigo', 'Chăn kẻ chàm'], ['wool', 'Chăn len xám']] },
  lamp: { name: 'Kính đèn dầu', variants: [['', 'Kính trong'], ['amber', 'Kính hổ phách'], ['green', 'Kính xanh rêu']] },
  cup: { name: 'Chén trà trong nhà', variants: [['', 'Men kem'], ['celadon', 'Men ngọc'], ['brown', 'Men nâu']] },
  sill: { name: 'Bậu cửa sổ', variants: [['', 'Để trống'], ['fern', 'Chậu dương xỉ'], ['heather', 'Chậu thạch nam']] },
};
/** a woven blanket for the bed: indigo stripes on undyed cotton, or plain grey wool with a fleck */
function blanketTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  let seed = kind === 'wool' ? 3 : 9;
  const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  if (kind === 'indigo') {
    g.fillStyle = '#e7dfcc'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) { g.fillStyle = '#2b3d63'; g.fillRect(0, y + 6, 256, 12); g.fillStyle = 'rgba(43,61,99,0.55)'; g.fillRect(0, y + 22, 256, 3); }
  } else {
    g.fillStyle = '#7b7a76'; g.fillRect(0, 0, 256, 256);
  }
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createDwelling({ room, tent, rich, shadows }) {
  const tmp = new THREE.Vector3();
  const F = room.frame;

  /* ------------------------------------------------------------------ helpers between frames */
  // the room: (x, y over the floor, z) in the cabin's frame -> world
  const roomPt = (x, y, z) => { const [wx, wz] = room.toWorld(x, z); return new THREE.Vector3(wx, room.floorY + y, wz); };
  // the tent: (x, y over the ground sheet, z) in the tent's frame (door toward +z) -> world
  tent.group.updateMatrixWorld(true);
  // (y is over the ground there: the tent stands on a slope, world.js tent.ground)
  const tentGround = tent.ground || (() => 0);
  const tentPt = (x, y, z) => tent.group.localToWorld(new THREE.Vector3(x, y + tentGround(x, z), z));
  /** yaw and pitch (degrees, the camera's convention) from an eye to a point */
  const look = (eye, at) => {
    const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z;
    return [Math.atan2(dx, -dz) / DEG, Math.atan2(dy, Math.hypot(dx, dz)) / DEG];
  };
  const pose = (id, place, label, eye, at, lim, stand, standAt) => {
    const [yaw, pitch] = look(eye, at);
    const [syaw] = standAt ? look(new THREE.Vector3(stand.x, eye.y, stand.z), standAt) : [yaw];
    return { id, place, label, eye, yaw, pitch, lim, stand: { x: stand.x, z: stand.z, yaw: syaw } };
  };

  /* ------------------------------------------------------------------ the places to settle */
  const HL = tent.HL, HH = tent.HH;
  const bedStand = roomPt(-0.78, 0, -1.85), tblStand = roomPt(-0.40, 0, 0.98), rockStand = roomPt(0.90, 0, 0.28);
  const tentDoorOut = tentPt(0, 0, HL + 1.05);
  const poses = {
    // lying back on the pillow, the quilt pulled up: the room runs away past your feet, the rafters over you
    bed: pose('bed', 'cabin', 'Nằm nghỉ', roomPt(F.BED.x + 0.02, 0.74, -F.IL + 0.44), roomPt(-0.6, 1.45, 1.2),
      { yaw: 100, pitchMin: -34, pitchMax: 78 }, bedStand, roomPt(-0.6, 1.6, 0)),
    // propped up on the pillow against the headboard, to read
    bedup: pose('bedup', 'cabin', 'Ngồi tựa gối', roomPt(F.BED.x + 0.04, 0.98, -F.IL + 0.56), roomPt(-0.8, 0.85, 0.6),
      { yaw: 100, pitchMin: -45, pitchMax: 60 }, bedStand, roomPt(-0.6, 1.6, 0)),
    // at the table, the notebook under your hands, the window in front
    table: pose('table', 'cabin', 'Ngồi bên bàn', roomPt(F.TABLE.x + 0.72, 1.16, F.TABLE.z), roomPt(F.TABLE.x + 0.02, 0.78, F.TABLE.z - 0.05),
      { yaw: 115, pitchMin: -66, pitchMax: 45 }, tblStand, roomPt(-1.6, 1.4, 1.3)),
    // the rocking chair, turned to the stove
    chair: pose('chair', 'cabin', 'Ghế bập bênh', roomPt(F.CHAIR.x, 1.02, F.CHAIR.z), roomPt(F.STOVE.x, 0.5, F.STOVE.z + 0.4),
      { yaw: 125, pitchMin: -50, pitchMax: 50 }, rockStand, roomPt(0, 1.5, 1.0)),
    // the tent: sitting cross-legged on the mat, facing the doorway
    tsit: pose('tsit', 'tent', 'Ngồi trong lều', tentPt(0.22, 0.82, -0.45), tentPt(0, 0.55, HL + 4),
      { yaw: 125, pitchMin: -48, pitchMax: 62 }, tentDoorOut, tentPt(0, 1.5, HL + 8)),
    // lying in the sleeping bag, head at the back: the doorway, the grass and a strip of sky
    // (the head up on the pillow: lower, the bag filled the whole view and read as a sheet of water)
    tlie: pose('tlie', 'tent', 'Nằm trong túi ngủ', tentPt(0.34, 0.46, -1.36), tentPt(0, 0.62, HL + 4),
      { yaw: 95, pitchMin: -12, pitchMax: 80 }, tentDoorOut, tentPt(0, 1.5, HL + 8)),
    // up on one elbow in the bag, to read
    tread: pose('tread', 'tent', 'Tựa khuỷu tay', tentPt(0.30, 0.50, -1.16), tentPt(0.1, 0.25, 0.4),
      { yaw: 95, pitchMin: -45, pitchMax: 70 }, tentDoorOut, tentPt(0, 1.5, HL + 8)),
  };

  /* ------------------------------------------------------------------ things you can reach */
  // what you may do standing up, and where it is (world x, z, the reach, a point to face)
  const targets = {
    cabin: [
      { id: 'bed', x: bedStand.x, z: bedStand.z, r: 1.35, at: roomPt(F.BED.x, 0.5, F.BED.z) },
      { id: 'table', x: tblStand.x, z: tblStand.z, r: 1.15, at: roomPt(F.TABLE.x + 0.6, 0.6, F.TABLE.z) },
      { id: 'chair', x: rockStand.x, z: rockStand.z, r: 1.3, at: roomPt(F.CHAIR.x, 0.6, F.CHAIR.z) },
      { id: 'stove', ...xz(roomPt(F.STOVE.x, 0, F.STOVE.z + 0.95)), r: 1.25, at: roomPt(F.STOVE.x, 0.5, F.STOVE.z) },
      { id: 'lamp', ...xz(roomPt(F.LAMP.x, 0, F.LAMP.z)), r: 0.9, at: roomPt(F.LAMP.x, 1.8, F.LAMP.z), up: true },
    ],
    tent: [{ id: 'tent', x: tentDoorOut.x, z: tentDoorOut.z, r: 1.45, at: tentPt(0, 0.6, HL) }],
  };
  function xz(v) { return { x: v.x, z: v.z }; }
  /**
   * The one thing you are offered where you stand: in reach, in front of you (within about 75
   * degrees of where you look; the lamp overhead only needs you under it), and of several, the
   * nearest after weighing how squarely you face it.
   */
  function pick(place, x, z, yawDeg) {
    let best = null, bestScore = 1e9;
    const fx = Math.sin(yawDeg * DEG), fz = -Math.cos(yawDeg * DEG);
    for (const t of targets[place] || []) {
      const d = Math.hypot(x - t.x, z - t.z);
      if (d > t.r) continue;
      const ax = t.at.x - x, az = t.at.z - z, al = Math.hypot(ax, az) || 1;
      const facing = (ax * fx + az * fz) / al;
      if (!t.up && facing < 0.26) continue;
      const score = d / Math.max(0.3, t.up ? 0.6 : facing);
      if (score < bestScore) { bestScore = score; best = t; }
    }
    return best ? best.id : '';
  }

  /* ------------------------------------------------------------------ the stove */
  const stove = { level: 0.62, cool: 0 };
  /** a log in through the open door: up toward a full blaze (never past it), not more than every few seconds */
  function feedStove() {
    if (stove.cool > 0) return '';
    const was = stove.level;
    stove.level = Math.min(1, stove.level + 0.42);
    stove.cool = 2.5;
    return was > 0.82 ? 'Lò đang cháy đượm rồi, thêm thanh nữa cho ấm hẳn' : 'Bạn bỏ một thanh củi vào lò. Lửa bén, kêu lách tách, hơi ấm lan ra';
  }
  const stoveWord = () => (stove.level > 0.6 ? 'Lò đang ấm' : 'Lò cháy dịu');

  /* ------------------------------------------------------------------ the tea table by the rocking chair */
  // a small round table on one turned leg, between the chair and the wall, the tea things on it
  const SIDE = { x: 1.93, z: -0.08 };
  const TOP = 0.54;
  const roomMeshes = [];
  const addR = (m, parent = room.group) => { parent.add(m); roomMeshes.push(m); return m; };
  const side = new THREE.Group();
  side.position.set(SIDE.x, 0, SIDE.z);
  addR(side);
  const M = room.mats;
  const clay = new THREE.MeshStandardMaterial({ color: 0x7a3e2a, roughness: 0.42 });
  const glaze = new THREE.MeshStandardMaterial({ color: 0xe8e0cf, roughness: 0.22 });
  const tin = new THREE.MeshStandardMaterial({ color: 0x3e5a52, roughness: 0.35, metalness: 0.6 });
  addR(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), M.pale), side).position.y = TOP - 0.015;
  addR(new THREE.Mesh(lathe([[0.0, 0], [0.12, 0], [0.12, 0.02], [0.03, 0.06], [0.025, 0.25], [0.035, 0.32], [0.022, 0.42], [0.04, 0.5], [0.0, 0.51]], 14), M.dark), side);
  // the teapot: a round clay body, lid and knob, a spout toward the cup, a loop handle; it tips in place to pour
  // (turned so its spout points at the cup on the saucer)
  const POT_YAW = 0.75;
  const pot = new THREE.Group();
  pot.position.set(-0.07, TOP, 0.07);
  pot.rotation.y = POT_YAW;
  side.add(pot);
  addR(new THREE.Mesh(lathe([[0, 0], [0.045, 0], [0.068, 0.022], [0.072, 0.05], [0.06, 0.074], [0.036, 0.084], [0.036, 0.088], [0.0, 0.088]], 24), clay), pot);
  addR(new THREE.Mesh(lathe([[0, 0.086], [0.038, 0.086], [0.032, 0.096], [0.012, 0.1], [0.009, 0.108], [0.013, 0.114], [0, 0.116]], 18), clay), pot);
  const spoutCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.055, 0.03, 0), new THREE.Vector3(0.088, 0.055, 0), new THREE.Vector3(0.104, 0.082, 0)]);
  addR(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 6, 0.009, 8), clay), pot);
  const hdl = addR(new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 14, Math.PI * 1.3), clay), pot);
  hdl.position.set(-0.076, 0.05, 0); hdl.rotation.z = Math.PI * 0.35;
  // the tea tin, and a saucer where the cup lives
  addR(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 18), tin), side).position.set(0.07, TOP + 0.045, 0.1);
  addR(new THREE.Mesh(lathe([[0, 0], [0.05, 0], [0.056, 0.008], [0.0, 0.004]], 28), glaze), side).position.set(0.07, TOP, -0.06);
  const CUP_HOME = new THREE.Vector3(0.07, TOP + 0.006, -0.06);
  const cup = new THREE.Group();
  cup.position.copy(CUP_HOME);
  side.add(cup);
  addR(new THREE.Mesh(lathe([[0, 0], [0.027, 0], [0.031, 0.004], [0.038, 0.05], [0.036, 0.052], [0.032, 0.006], [0, 0.006]], 36), glaze), cup);
  const teaMat = new THREE.MeshStandardMaterial({ color: TEAS[0].tint, roughness: 0.08, transparent: true, opacity: 0.92 });
  const teaDisc = addR(new THREE.Mesh(new THREE.CircleGeometry(0.033, 20).rotateX(-Math.PI / 2), teaMat), cup);
  teaDisc.visible = false;
  room.addSolid([SIDE.x - 0.24, SIDE.x + 0.26, SIDE.z - 0.24, SIDE.z + 0.24]);
  // the kettle already sits on the stove (cabinroom.js); its spout, for the steam
  const kettleSpout = roomPt(F.STOVE.x + 0.27, 0.88, F.STOVE.z + 0.10);
  const cupTopLocal = new THREE.Vector3(0, 0.05, 0);

  // the new things in the room are on its layer, lit and shadowed like the rest of it
  side.traverse((o) => { o.layers.set(ROOM_LAYER); if (o.isMesh) { o.castShadow = !!shadows; o.receiveShadow = !!shadows; } });

  /* steam: a small pool of soft sprites on the room's layer, reused (fewer on low) */
  const puff = puffTexture();
  const STEAM = rich ? 12 : 6;
  const steam = [];
  for (let i = 0; i < STEAM; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0, color: 0xf2ece4 }));
    s.visible = false;
    s.renderOrder = 8;
    s.layers.set(ROOM_LAYER);
    s.userData = { life: 0, max: 1, vx: 0, vz: 0, size: 0.1 };
    room.group.add(s);
    steam.push(s);
  }
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  function emit(at, size, life) {
    const s = steam.find((x) => !x.visible);
    if (!s) return;
    room.group.worldToLocal(s.position.copy(at));
    Object.assign(s.userData, { life: 0, max: life, size, vx: (rnd() - 0.5) * 0.04, vz: (rnd() - 0.5) * 0.04 });
    s.visible = true;
  }

  /*
   * Tea, a short sequence: idle → heat (the kettle on the stove) → ready (boiled: you pour) → pour
   * (the pot tips over the cup) → drink (sips; the cup comes up to you and back to your hands) →
   * idle again when you put the cup down. stop() at any step puts the pot upright and the cup back
   * on its saucer, empty.
   */
  const T = { state: 'idle', kind: TEAS[0], t: 0, heat: 0, fill: 0, warm: 0, sip: -1, sips: 0, held: false };
  const HAND = new THREE.Vector3();          // where the cup rests in your hands (the side table's frame)
  const LIPS = new THREE.Vector3();
  const FROM = new THREE.Vector3();          // where the cup was when the sip began (the saucer, the first time)
  const sipAxis = new THREE.Vector3(1, 0, 0), _q = new THREE.Quaternion(), _a = new THREE.Vector3();
  const tea = {
    get state() { return T.state; },
    get kind() { return T.kind; },
    get fill() { return T.fill; },
    get sips() { return T.sips; },
    get held() { return T.held; },
    get busy() { return T.sip >= 0; },
    /** choose a tea and set the kettle on: returns the line to show */
    start(id) {
      T.kind = TEAS.find((x) => x.id === id) || TEAS[0];
      teaMat.color.setHex(T.kind.tint);
      T.state = 'heat'; T.t = 0; T.fill = 0; T.sips = 0; T.sip = -1; T.held = false;
      cup.position.copy(CUP_HOME); cup.quaternion.identity();
      return `${T.kind.line}, rồi bắc ấm nước lên bếp`;
    },
    /** pour, once the water has boiled */
    pour() { if (T.state !== 'ready') return false; T.state = 'pour'; T.t = 0; return true; },
    /**
     * a sip: the cup comes up toward your eye (world points: where your eyes are and where your
     * hands are), tips toward you, and goes back to your hands
     */
    sip(eye, hands) {
      if (T.state !== 'drink' || T.sip >= 0 || T.fill < 0.04) return false;
      side.worldToLocal(LIPS.copy(eye));
      side.worldToLocal(_a.copy(hands));
      HAND.copy(_a);
      // the lips: 9 cm below the eye and a hand's breadth in front of it, toward the hands
      LIPS.lerp(HAND, 0.32); LIPS.y = side.worldToLocal(tmp.copy(eye)).y - 0.09;
      sipAxis.set(HAND.z - LIPS.z, 0, -(HAND.x - LIPS.x)).normalize();
      FROM.copy(cup.position);
      T.held = true; T.sip = 0;
      return true;
    },
    /** put the cup down on its saucer: the tea is over (what is left goes with the washing up) */
    setDown() { if (T.state !== 'drink' || T.sip >= 0) return false; T.state = 'idle'; T.held = false; T.fill = 0; T.t = 0; cup.position.copy(CUP_HOME); cup.quaternion.identity(); return true; },
    /** stop at any step: everything back in its place */
    stop() { T.state = 'idle'; T.sip = -1; T.held = false; T.fill = 0; T.t = 0; pot.rotation.set(0, POT_YAW, 0); pot.position.set(-0.07, TOP, 0.07); cup.position.copy(CUP_HOME); cup.quaternion.identity(); },
  };
  /** the hands, holding the cup in your lap: a point below and in front of the eye (world) */
  function lapPoint(eye, yawDeg, out) {
    return out.set(eye.x + Math.sin(yawDeg * DEG) * 0.32, eye.y - 0.42, eye.z - Math.cos(yawDeg * DEG) * 0.32);
  }

  function updateTea(dt, cb) {
    T.t += dt;
    // the kettle: heats while the tea is wanted, quicker on a well-fed stove; cools otherwise
    const want = T.state === 'heat' || T.state === 'ready' ? 1 : 0;
    const rate = want ? 0.07 + 0.11 * stove.level : 0.05;
    T.heat = Math.max(0, Math.min(1, T.heat + (want ? rate : -rate) * dt));
    if (T.state === 'heat' && T.heat >= 1) { T.state = 'ready'; cb('ready'); }
    if (T.state === 'pour') {
      // the pot tips over the cup (about its foot, toward the saucer), the cup fills, the pot rights itself
      const k = T.t < 0.7 ? smooth(T.t / 0.7) : T.t < 2.3 ? 1 : 1 - smooth((T.t - 2.3) / 0.6);
      pot.rotation.set(0, POT_YAW, -0.55 * k);
      pot.position.set(-0.07 + 0.035 * k, TOP + 0.01 * k, 0.07 - 0.032 * k);
      if (T.t > 0.6 && T.t < 2.3) T.fill = Math.min(1, (T.t - 0.6) / 1.5);
      if (T.t > 2.9) { pot.rotation.set(0, POT_YAW, 0); pot.position.set(-0.07, TOP, 0.07); T.state = 'drink'; T.t = 0; T.warm = 1; cb('poured'); }
    }
    if (T.state === 'drink') T.warm = Math.max(0, 1 - Math.max(0, T.t - 60) / 60);   // a cup indoors stays hot a couple of minutes
    // a sip: up (0.8 s), at your lips (1.1 s, a quarter of the cup), back to your hands (0.7 s)
    if (T.sip >= 0) {
      const before = T.sip;
      T.sip += dt;
      const up = T.sip < 0.8 ? T.sip / 0.8 : T.sip < 1.9 ? 1 : Math.max(0, 1 - (T.sip - 1.9) / 0.7);
      const e = smooth(up);
      cup.position.lerpVectors(T.sip < 1.9 ? FROM : HAND, LIPS, e);
      cup.quaternion.copy(_q.setFromAxisAngle(sipAxis, 0.42 * e * smooth((T.sip - 0.55) / 0.4)));
      if (T.sip > 0.8 && T.sip < 1.9) T.fill = Math.max(0, T.fill - dt * 0.25 / 1.1);
      if (before < 0.9 && T.sip >= 0.9) cb('sip');
      if (T.sip >= 2.6) {
        T.sip = -1; T.sips++;
        cup.position.copy(HAND); cup.quaternion.identity();
        cb(T.fill < 0.05 ? 'empty' : 'sipped', T.sips);
        if (T.fill < 0.05) T.fill = 0;
      }
    }
    teaDisc.visible = T.fill > 0.02;
    teaDisc.position.y = 0.006 + 0.036 * T.fill;
    teaDisc.scale.setScalar(0.8 + 0.2 * T.fill);
    cb('kettle', T.heat);
  }

  /* ------------------------------------------------------------------ the room's decorations */
  // a pot on the sill of the window over the bed's foot: a fern or a heather, or nothing
  const sillAt = roomPt(-F.IW + 0.13, 0.95, -1.45);
  const sillPot = new THREE.Group();
  room.group.worldToLocal(sillPot.position.copy(sillAt));
  room.group.add(sillPot);
  const terra = new THREE.MeshStandardMaterial({ color: 0x9a5236, roughness: 0.9 });
  const frond = new THREE.MeshStandardMaterial({ color: 0x3f6a2c, roughness: 0.8, side: THREE.DoubleSide });
  const bloom = new THREE.MeshStandardMaterial({ color: 0xb4507a, roughness: 0.85 });
  addR(new THREE.Mesh(lathe([[0, 0], [0.05, 0], [0.065, 0.1], [0.07, 0.11], [0, 0.11]], 16), terra), sillPot);
  const fern = new THREE.Group(), heather = new THREE.Group();
  sillPot.add(fern, heather);
  for (let i = 0; i < 9; i++) {                         // fronds: long narrow leaves arching out of the pot
    const leaf = addR(new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.22, 1, 4), frond), fern);
    const pos = leaf.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k) + 0.11; pos.setZ(k, 0.25 * y * y * 4); pos.setY(k, y); pos.setX(k, pos.getX(k) * (1 - y / 0.3)); }
    leaf.geometry.computeVertexNormals();
    leaf.position.y = 0.1; leaf.rotation.y = (i / 9) * Math.PI * 2; leaf.rotation.x = -0.25;
  }
  for (let i = 0; i < 22; i++) {                        // heather: a low dome of tiny flowers on wiry stems
    const a = i * 2.4, rr = 0.012 + 0.045 * Math.sqrt(i / 22);
    const b = addR(new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), bloom), heather);
    b.position.set(Math.cos(a) * rr, 0.13 + 0.03 * (1 - rr / 0.06), Math.sin(a) * rr);
  }
  sillPot.traverse((o) => { o.layers.set(ROOM_LAYER); if (o.isMesh) { o.castShadow = !!shadows; o.receiveShadow = !!shadows; } });
  const patchwork = room.mats.quilt.map;
  const blankets = {};
  const LAMP_TINT = { '': [0xfff2d8, 0xffc27a], amber: [0xffb35a, 0xffa24a], green: [0x9fd0a0, 0xd8e8a0] };
  const CUP_TINT = { '': 0xe8e0cf, celadon: 0xa9c7b0, brown: 0x6b4630 };
  const chosen = { quilt: '', lamp: '', cup: '', sill: '' };
  /** put the room's decorations as chosen (unknown variants become the default) */
  function setDecor(slot, v) {
    if (!HOME_DECOR[slot]) return false;
    const ok = HOME_DECOR[slot].variants.some(([id]) => id === v) ? v : '';
    chosen[slot] = ok;
    if (slot === 'quilt') { room.mats.quilt.map = ok ? (blankets[ok] ||= blanketTexture(ok)) : patchwork; room.mats.quilt.needsUpdate = true; }
    if (slot === 'lamp') { const [glass, light] = LAMP_TINT[ok]; room.lampGlass.color.setHex(glass); room.lampGlass.emissive.setHex(light); room.lampLight.color.setHex(light); }
    if (slot === 'cup') glaze.color.setHex(CUP_TINT[ok]);
    if (slot === 'sill') { sillPot.visible = !!ok; fern.visible = ok === 'fern'; heather.visible = ok === 'heather'; }
    return true;
  }
  setDecor('sill', '');

  /* ------------------------------------------------------------------ the tent's inside */
  const tentMeshes = [];
  const addT = (m, parent = tent.group) => { parent.add(m); tentMeshes.push(m); return m; };
  const mat = new THREE.MeshStandardMaterial({ color: 0x3e4c5c, roughness: 0.9 });
  const bagMat = new THREE.MeshStandardMaterial({ map: bagTexture(), roughness: 0.62 });
  const lining = new THREE.MeshStandardMaterial({ color: 0xb59a6e, roughness: 0.95 });
  const cotton = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.95 });
  const pack = new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.9 });
  const BAGX = 0.34;
  /** set a thing down on the tent's floor at (x, z), y over the ground there; tilt: lie along the slope */
  const onFloor = (m, x, y, z, tilt) => {
    m.position.set(x, y + tentGround(x, z), z);
    if (tilt) {
      m.rotation.x = -Math.atan((tentGround(x, z + 0.5) - tentGround(x, z - 0.5)) / 1.0);
      m.rotation.z = Math.atan((tentGround(x + 0.3, z) - tentGround(x - 0.3, z)) / 0.6);
    }
    return m;
  };
  onFloor(addT(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.025, 2.15), mat)), BAGX, 0.045, -0.55, true);
  // the bag: a long rounded body, fuller at the shoulders, quilted across; its top folded back at the head
  {
    const g = new THREE.BoxGeometry(0.54, 0.12, 1.86, 10, 3, 30);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const along = (z + 0.93) / 1.86;                            // 0 at the head, 1 at the foot
      const w = 0.78 + 0.22 * Math.sin(Math.PI * Math.min(1, along * 1.6 + 0.1));   // a mummy shape: wide at the shoulders
      const round = Math.cos(Math.min(1, Math.abs(x) / 0.27) * Math.PI / 2);
      p.setX(i, x * w);
      p.setY(i, y > 0 ? 0.01 + y * (0.6 + 0.9 * round) * (0.75 + 0.25 * Math.sin(Math.PI * along)) + 0.008 * Math.cos(z * Math.PI / 0.115) * round : y);
    }
    g.computeVertexNormals();
    onFloor(addT(new THREE.Mesh(g, bagMat)), BAGX, 0.115, -0.42, true);
    const fold = addT(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.22), lining));
    onFloor(fold, BAGX, 0.205, -1.16, true); fold.rotation.x += 0.12;
    const pillow = addT(new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 10), cotton));
    onFloor(pillow, BAGX, 0.13, -1.48, true); pillow.scale.set(0.3, 0.09, 0.17);
  }
  // a rucksack in the back corner, a book and a tin mug by the mat
  {
    const r = addT(new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), pack));
    onFloor(r, -0.78, 0.24, -1.42); r.scale.set(0.34, 0.48, 0.22);
    const bk = addT(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.028, 0.21), new THREE.MeshStandardMaterial({ color: 0x6e2b22, roughness: 0.7 })));
    onFloor(bk, -0.12, 0.06, -0.82, true); bk.rotation.y = 0.35;
    onFloor(addT(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.085, 16), tin)), -0.2, 0.09, -0.25);
  }
  // the lantern under the ridge, a little in from the doorway (the tent's light hangs here while you are in)
  const tLamp = new THREE.Group();
  tLamp.position.set(0, HH * 0.79, HL - 0.75);
  tent.group.add(tLamp);
  const cage = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6, metalness: 0.8 });
  const tGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.1, 0.8) });
  addT(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4), cage), tLamp).position.y = 0.17;
  addT(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.018, 10), cage), tLamp).position.y = 0.085;
  addT(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.018, 10), cage), tLamp).position.y = -0.075;
  const tFlame = addT(new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), tGlass), tLamp);
  tFlame.scale.set(1, 1.5, 1);
  const tLampAt = new THREE.Vector3(0, HH * 0.79 - 0.05, HL - 0.75);
  // the door flap, let down: one piece of the same cloth across the doorway, sagging a little;
  // tied back: two rolls of it up the sides of the doorway
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-tent.HW * 0.62, 0.02); flapShape.lineTo(tent.HW * 0.62, 0.02); flapShape.lineTo(0, HH * 0.80); flapShape.closePath();
  const flapGeo = new THREE.ShapeGeometry(flapShape, 6);
  {
    const p = flapGeo.attributes.position;
    const uv = flapGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      // it sags inward in the middle only: nothing at its edges, which meet the doorway's edges exactly
      const y = p.getY(i), half = tent.HW * 0.62 * (1 - y / (HH * 0.8));
      const inside = half > 1e-3 ? Math.max(0, 1 - Math.abs(p.getX(i)) / half) : 0;
      p.setZ(i, -0.035 * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - 0.02) / (HH * 0.8 - 0.02)))) * inside);
      uv.setXY(i, 0.17 + 0.20 * (p.getX(i) / tent.HW * 0.5 + 0.5), 0.03 + 0.22 * (p.getY(i) / HH));   // a plain part of the cloth, as the end walls
    }
    flapGeo.computeVertexNormals();
  }
  const flap = addT(new THREE.Mesh(flapGeo, tent.cloth));
  flap.position.z = HL + 0.004;
  const rolls = [];
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * tent.HW * 0.6, 0.08, HL + 0.03), b = new THREE.Vector3(sx * 0.08, HH * 0.76, HL + 0.03);
    const len = a.distanceTo(b);
    const roll = addT(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, len, 12), tent.cloth));
    roll.position.copy(a).add(b).multiplyScalar(0.5);
    roll.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    rolls.push(roll);
    const tie = addT(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 14), cage));
    tie.position.copy(a).lerp(b, 0.55);
    tie.quaternion.copy(roll.quaternion).multiply(_q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    rolls.push(tie);
  }
  for (const m of tentMeshes) { m.castShadow = false; m.receiveShadow = !!shadows; }
  // the tent's outside lantern and its light: where they hang when you are outside
  const tentLightOut = tent.light.position.clone();

  const tentState = { inside: false, open: true, lamp: true };
  /** show the inside as it is: who is in, the flap let down or tied back, the lantern lit or not */
  function syncTent() {
    const s = tentState;
    tent.door.visible = !s.inside;                         // from outside the painted doorway covers the opening
    tent.door.material.uniforms.uOpen.value = s.open ? 1 : 0;
    flap.visible = s.inside && !s.open;
    for (const r of rolls) r.visible = s.inside && s.open;
    // (the lantern hangs there all the time: from outside the painted doorway hides the inside, and
    // being drawn from the start its materials are built by the warm-up, not on the first visit)
    tent.light.position.copy(s.inside ? tLampAt : tentLightOut);
    tFlame.visible = s.lamp;
  }
  syncTent();

  /* ------------------------------------------------------------------ each frame */
  function update(dt, env) {
    stove.cool = Math.max(0, stove.cool - dt);
    // a stove left alone burns down to a bed of embers in about seven minutes, and stays there
    stove.level = Math.max(0.18, stove.level - dt / 420);
    if (env.indoor) updateTea(dt, env.cb);
    else if (T.state !== 'idle') tea.stop();
    // steam from the kettle's spout near the boil, from the cup while it is hot
    if (env.indoor) {
      T.emitK = (T.emitK || 0) + dt * (T.heat > 0.45 ? 9 * (T.heat - 0.45) : 0) * (rich ? 1 : 0.5);
      while (T.emitK > 1) { T.emitK -= 1; emit(kettleSpout, 0.07, 1.6); }
      const hot = (T.state === 'drink' || T.state === 'pour') && T.fill > 0.04 ? T.warm : 0;
      T.emitC = (T.emitC || 0) + dt * 2.6 * hot * (rich ? 1 : 0.5) * (env.still ? 0 : 1);
      while (T.emitC > 1) { T.emitC -= 1; emit(cup.localToWorld(tmp.copy(cupTopLocal)), 0.04, 2.0); }
      for (const s of steam) {
        if (!s.visible) continue;
        const u = s.userData;
        u.life += dt;
        const k = u.life / u.max;
        if (k >= 1) { s.visible = false; continue; }
        s.position.x += (u.vx + Math.sin(u.life * 2.1 + u.size * 40) * 0.025) * dt;
        s.position.z += u.vz * dt;
        s.position.y += (0.15 + 0.1 * k) * dt;
        s.scale.setScalar(u.size * (1 + 2.4 * k));
        s.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.4)) * (1 - k) * 0.5;
      }
    } else for (const s of steam) s.visible = false;
  }

  return {
    poses, pick, targets, TEAS, update, lapPoint, setDecor, decor: chosen,
    stove, feedStove, stoveWord,
    tea, side: SIDE,
    tent: {
      state: tentState, sync: syncTent, meshes: tentMeshes,
      setInside(v) { tentState.inside = v; syncTent(); },
      setOpen(v) { tentState.open = v; syncTent(); },
      setLamp(v) { tentState.lamp = v; syncTent(); },
      doorOut: { x: tentDoorOut.x, z: tentDoorOut.z },
      /** the light that comes in through the doorway (0 shut .. 1 tied back) */
      get open() { return tentState.open; },
    },
    roomMeshes,
  };
}
