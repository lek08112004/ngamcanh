// Bơ, the camp corgi: a Pembroke, long and low, with short legs, big upright ears and a stub of a tail.
// One skin melted together over the bones (sculpt.js), red and white in vertex colours, a face set
// on it, and on medium and high shells of fur when you are close (fur.js); on low it is plain.
//
// It walks with a four-beat gait (each foot on its own beat: left hind, left fore, right hind,
// right fore) and trots on diagonals when it hurries; the body bobs twice a stride, the head
// counters the bob, the tail wags all the while it is content, and the ears turn to you.
import * as THREE from 'three';
import { sculpt, cone, egg, ear, dress, onSkin } from './sculpt.js';
import { furShell } from './fur.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const BODY_Y = 0.27;

/* ---------- the coat ---------- */
// Red and white, as a Pembroke is marked: red over the back, the cap and the ears; white blaze, muzzle,
// collar, chest, belly and feet. The border between the two is ragged, as it is in fur.
const RED = new THREE.Color('#a4551c'), SADDLE = new THREE.Color('#713410'), PALE = new THREE.Color('#c98a4c'), CREAM = new THREE.Color('#d9cdb9');
const TIP = new THREE.Color('#3f2212'), PINK = new THREE.Color('#9a6a5a');
/** colour of the coat at p (dog space at rest: x right, y up, z forward, metres above the ground) */
function coat(p, part, out) {
  const ax = Math.abs(p.x);
  const rag = 0.010 * Math.sin(p.z * 71 + p.y * 43) + 0.007 * Math.sin(p.y * 127 + p.x * 90 + 1.7) + 0.004 * Math.sin(p.z * 211 + p.x * 160);
  out.copy(RED);
  let white = 0;
  if (part === 'body' || part === 'neck' || part === 'legF' || part === 'legH') {
    out.lerp(SADDLE, 0.75 * smooth(0.325, 0.385, p.y + rag) * smooth(0.10, 0.03, ax));                  // darker down the back
    out.lerp(PALE, 0.55 * smooth(0.30, 0.23, p.y + rag));                                                // lighter low on the flank
    out.lerp(PALE, 0.6 * smooth(-0.22, -0.27, p.z) * smooth(0.36, 0.30, p.y));                           // and the breeches behind
    white = Math.max(white, smooth(0.205, 0.178, p.y + rag));                                            // belly
    white = Math.max(white, smooth(0.150, 0.200, p.z + rag - Math.max(0, p.y - 0.30) * 0.55));           // chest and throat
    white = Math.max(white, smooth(0.030, 0.0, Math.abs(p.z - 0.150 - (p.y - 0.36) * 0.4 + rag)) * smooth(0.30, 0.34, p.y));   // the collar, right round the neck
  }
  if (part === 'legF') white = Math.max(white, smooth(0.215, 0.185, p.y + rag));
  if (part === 'legH') white = Math.max(white, smooth(0.115, 0.080, p.y + rag));
  if (part === 'paw') white = 1;
  if (part === 'head') {
    out.lerp(SADDLE, 0.35 * smooth(0.490, 0.525, p.y));
    out.lerp(PALE, 0.5 * smooth(0.028, 0.012, Math.hypot(ax - 0.032, p.y - 0.497, (p.z - 0.342) * 0.6)));                // the pale spots over the eyes
    white = Math.max(white, smooth(0.352, 0.366, p.z + rag * 0.6 - ax * 0.35));                              // muzzle
    white = Math.max(white, smooth(0.015, 0.008, ax + rag * 0.25 + Math.max(0, p.y - 0.47) * 0.06) * smooth(0.27, 0.31, p.z));   // blaze
    white = Math.max(white, smooth(0.418, 0.402, p.y + rag * 0.6));                                          // jaw and throat
  }
  if (part === 'tail') white = 0.5 * smooth(0.335, 0.31, p.y);
  out.lerp(CREAM, white);
  if (part === 'ear') { out.copy(RED).lerp(SADDLE, 0.4).lerp(TIP, 0.8 * smooth(0.550, 0.605, p.y)); }
  if (part === 'earIn') out.copy(PINK).lerp(CREAM, 0.10 + 0.40 * smooth(0.55, 0.52, p.y));
  return out;
}

/* ---------- the model ---------- */
// One skin over fourteen bones (sculpt.js), ears and face set on it, and on medium and high a coat
// of fur shells up close (fur.js).
const NECK = [0, 0.05, 0.21], HEAD = [0, 0.13, 0.08];                 // each from the bone before it
function build(rich, furShells) {
  const fur = rich
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.86, sheen: 0.28, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.55, 0.40, 0.26) })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0807, roughness: 0.32 });
  const root = new THREE.Group();
  root.name = 'corgi';
  const bones = [];
  const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
  const body = bone(root, 0, BODY_Y, 0);
  const torso = bone(body, 0, 0, 0);
  const neck = bone(body, ...NECK);
  const head = bone(neck, ...HEAD);
  const S = [];                                                        // the solids, in dog space at rest
  const mir = (f) => { f(-1); f(1); };

  // the trunk: long and low, a deep forechest, a level back, round behind
  S.push(egg(torso, 'body', [0, 0.258, 0.135], [0.098, 0.122, 0.125], 0.05));
  S.push(cone(torso, 'body', [0, 0.264, 0.10], 0.106, [0, 0.276, -0.13], 0.100, 0.05));
  S.push(egg(torso, 'body', [0, 0.280, -0.175], [0.101, 0.106, 0.105], 0.05));
  S.push(egg(torso, 'body', [0, 0.248, 0.222], [0.062, 0.078, 0.055], 0.05));               // breastbone and bib
  // the neck, thick with its ruff
  S.push(cone(neck, 'neck', [0, 0.318, 0.165], 0.086, [0, 0.418, 0.262], 0.062, 0.05));
  mir((s) => S.push(egg(neck, 'neck', [s * 0.040, 0.355, 0.225], [0.044, 0.062, 0.050], 0.04)));
  // the head: a broad flat skull, a clear stop, cheeks that run into a tapering fox's muzzle
  S.push(egg(head, 'head', [0, 0.468, 0.283], [0.073, 0.054, 0.074], 0.03));
  mir((s) => S.push(egg(head, 'head', [s * 0.036, 0.437, 0.300], [0.041, 0.040, 0.052], 0.025)));
  S.push(cone(head, 'head', [0, 0.440, 0.325], 0.036, [0, 0.4315, 0.404], 0.0205, 0.028));
  S.push(cone(head, 'head', [0, 0.420, 0.322], 0.029, [0, 0.4155, 0.385], 0.0145, 0.012));   // the lower jaw
  mir((s) => S.push(egg(head, 'head', [s * 0.0125, 0.4265, 0.396], [0.0145, 0.0135, 0.019], 0.010)));   // the lips' pads
  mir((s) => S.push(egg(head, 'head', [s * 0.028, 0.487, 0.327], [0.019, 0.0115, 0.017], 0.016)));      // brows

  const legs = [];
  for (const [side, front] of [[-1, true], [1, true], [-1, false], [1, false]]) {
    const hip = bone(body, side * (front ? 0.068 : 0.070), front ? -0.03 : -0.02, front ? 0.16 : -0.17);
    const knee = bone(hip, 0, front ? -0.11 : -0.115, 0);
    const x = side * 0.066, L = (a, ra, b, rb, k, part = front ? 'legF' : 'legH', bn = hip) => S.push(cone(bn, part, a, ra, b, rb, k));
    if (front) {
      L([x * 0.86, 0.278, 0.142], 0.052, [x, 0.190, 0.148], 0.037, 0.035);                    // shoulder and upper arm
      L([x, 0.188, 0.150], 0.034, [x * 0.97, 0.130, 0.156], 0.0265, 0.02);
      L([x * 0.97, 0.130, 0.156], 0.0265, [x, 0.052, 0.166], 0.0235, 0.02, 'legF', knee);
    } else {
      L([x * 0.96, 0.262, -0.165], 0.066, [x * 1.08, 0.176, -0.135], 0.044, 0.035);           // the thigh
      L([x * 1.08, 0.170, -0.135], 0.040, [x * 1.04, 0.128, -0.172], 0.028, 0.02);
      L([x * 1.04, 0.128, -0.172], 0.028, [x * 1.04, 0.094, -0.200], 0.0215, 0.02, 'legH', knee);   // to the hock
      L([x * 1.04, 0.094, -0.200], 0.0215, [x * 1.04, 0.042, -0.186], 0.0205, 0.015, 'legH', knee);
    }
    // the foot: an oval pad and four toes
    const fz = front ? 0.178 : -0.172, fx = front ? x : x * 1.04;
    S.push(egg(knee, 'paw', [fx, 0.024, fz], [0.0275, 0.0205, 0.034], 0.014));
    for (const [tx, tz] of [[-0.0185, 0.019], [-0.0068, 0.0275], [0.0068, 0.0275], [0.0185, 0.019]]) S.push(egg(knee, 'paw', [fx + tx, 0.0165, fz + tz], [0.0088, 0.0125, 0.0145], 0.0055));
    legs.push({ hip, knee, front, side });
  }
  // the tail: a fluffy stub that wags side to side, tipped up and back
  const tailWag = bone(body, 0, 0.06, -0.27);
  const tailTilt = bone(tailWag, 0, 0, 0);
  S.push(cone(tailTilt, 'tail', [0, 0.326, -0.262], 0.036, [0, 0.362, -0.310], 0.021, 0.025));

  /* the ears: big, upright, cupped forward, rounded at the tip; thin, with a back and an inside */
  const ears = [-1, 1].map((sx) => { const e = bone(head, sx * 0.046, 0.054, -0.014); e.userData.side = sx; e.rotation.set(0, -sx * 0.1, -sx * 0.30); return e; });

  root.updateMatrixWorld(true);
  const index = new Map(bones.map((b, i) => [b, i]));
  const furOf = { body: 1, neck: 1.25, head: 0.34, legF: 0.5, legH: 0.7, paw: 0.22, tail: 1.3 };
  const sk = sculpt(S, { cell: rich ? 0.0072 : 0.0100, index, coat, furOf });
  for (const e of ears) ear(sk, e, head, index, { h: 0.100, w: 0.045, cup: 0.020, point: 2.4, fur: [0.16, 0.10], coat });
  const { shells } = dress(root, bones, sk, fur, Array.from({ length: furShells }, (_, i) => furShell(fur, (i + 1) / furShells, 0.0125, 560)));

  /* the face, set on the skin where it really is */
  const O = [0, 0.45, 0.29];                                          // the head bone's place at rest
  const add = (geo2, mat, p, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo2, mat); m.position.set(p.x - O[0], p.y - O[1], p.z - O[2]); m.scale.set(sx, sy, sz); head.add(m); return m; };
  const iris = new THREE.MeshStandardMaterial({ color: 0x2a1408, roughness: 0.12 });
  const eyes = [-1, 1].map((sx) => {
    const p = onSkin(S, [sx * 0.020, 0.455, 0.300], [sx * 0.42, 0.21, 1]);
    const g = new THREE.Group();
    g.position.set(p.x, p.y - O[1], p.z - O[2] - 0.0050);
    g.rotation.y = sx * 0.42;
    g.scale.setScalar(1.14);
    head.add(g);
    const rim = new THREE.Mesh(new THREE.SphereGeometry(0.0122, 18, 12), black);                     // the dark skin of the lids
    rim.scale.set(1.12, 0.92, 0.72);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0106, 18, 14), iris);
    ball.position.z = 0.0022;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 14, 10), black);
    pupil.position.z = 0.0074;
    pupil.scale.z = 0.95;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    glint.position.set(0.0032, 0.0046, 0.0118);
    g.add(rim, ball, pupil, glint);
    return g;
  });
  const tip = onSkin(S, [0, 0.4335, 0.385], [0, 0.10, 1]);
  add(new THREE.SphereGeometry(0.0128, 18, 12), black, tip, 1.18, 0.82, 0.72);
  mir((s) => add(new THREE.SphereGeometry(0.0034, 8, 6), new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1 }), new THREE.Vector3(s * 0.0072, tip.y - 0.0015, tip.z + 0.0068), 1.2, 0.9, 0.7));   // nostrils
  // the line of the mouth: down from the nose, then back along each lip, turned up at the end
  const lip = [];
  for (const [ay, az] of [[-0.10, 1], [-0.32, 1], [-0.52, 1]]) lip.push(onSkin(S, [0, 0.4300, 0.385], [0, ay, az]));
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 8, 0.0011, 5), black, new THREE.Vector3());
  mir((s) => {
    const pts = [lip[2]];
    for (const z of [0.396, 0.380, 0.362, 0.345]) pts.push(onSkin(S, [0, 0.4225 + (z < 0.35 ? 0.0035 : 0), z], [s, -0.16, 0.05]));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0012, 5), black, new THREE.Vector3());
  });
  const tongue = add(new THREE.SphereGeometry(0.0135, 14, 10), new THREE.MeshStandardMaterial({ color: 0xc45a62, roughness: 0.35 }), new THREE.Vector3(0, 0.4035, 0.394), 0.95, 1.25, 0.32);
  tongue.visible = false;
  // a red collar in the ruff, with a brass tag
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0775, 0.0075, 8, 36), new THREE.MeshStandardMaterial({ color: 0x9c2230, roughness: 0.6 }));
  collar.scale.set(1.27, 1.22, 1.8);
  collar.position.set(0, 0.052, 0.006);
  collar.rotation.x = Math.PI / 2 + 0.76;
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 18), new THREE.MeshStandardMaterial({ color: 0xd2a446, roughness: 0.3, metalness: 0.9 }));
  tag.position.set(0, -0.012, 0.078);
  tag.rotation.x = Math.PI / 2 - 0.3;
  neck.add(collar, tag);

  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  return { root, body, torso, neck, head, eyes, tongue, ears, legs, tailWag, tailTilt, shells, meshes };
}

/* ---------- poses ---------- */
// h: height of the body pivot; pitch: + nose down; legF/legH: base swing of fore and hind legs
// (+ = foot back); kneeF/kneeH: bend at wrist and hock; head: + nose down; ear: + laid back
const POSES = {
  stand: { h: BODY_Y, pitch: 0, roll: 0, legF: 0, legH: 0, kneeF: 0, kneeH: 0, head: 0.05, ear: 0.0 },
  sit: { h: 0.19, pitch: -0.62, roll: 0, legF: 0.62, legH: -1.3, kneeF: 0.05, kneeH: 1.95, head: 0.05, ear: 0.0 },
  lie: { h: 0.135, pitch: 0.02, roll: 0, legF: -1.32, legH: -1.25, kneeF: 0.25, kneeH: 1.9, head: 0.12, ear: 0.25 },
  sleep: { h: 0.128, pitch: 0.03, roll: 0.10, legF: -1.36, legH: -1.3, kneeF: 0.3, kneeH: 1.95, head: 0.62, ear: 0.55 },
};
const KEYS = Object.keys(POSES.stand);

/**
 * opts: { rich: fine skin and sheen, fur: number of fur shells (0 = none), low: pose at half rate, home: {x, z, r} }
 * update(dt, time, ctx) where ctx = { px, pz: where the player stands, moving: whether they walk,
 *   night, indoor, room (cabinroom api, when indoor), rest: {x, z} the place to lie down outdoors at night,
 *   ground(x, z), blocks: [[x, z, r]], camY: eye height (for the head to look up) }
 */
export function createCorgi(opts = {}) {
  const m = build(!!opts.rich, opts.fur || 0);
  const home = opts.home || { x: 0, z: 0, r: 8 };
  const dog = {
    group: m.root, meshes: m.meshes, name: 'Bơ',
    x: home.x, z: home.z, y: 0, heading: 0, speed: 0,
    state: 'idle', timer: 2, target: null, run: 0,
    phase: 0, wagPhase: 0, wag: 0.25, happy: 0, hop: 0, pant: 0,
    blink: 3, look: 0, lookPitch: 0, tilt: 0, sniff: 0,
    pose: { ...POSES.stand }, want: 'stand',
    comeCool: 0, inside: false, frame: 0, petCount: 0,
  };
  const groundY = (ctx, x, z) => (ctx.indoor && ctx.room ? ctx.room.floorY : ctx.ground(x, z));
  function goTo(x, z, run) { dog.target = { x, z }; dog.run = run; }
  function pick(ctx) {
    // somewhere near home that is not inside a rock or the tent
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU, r = home.r * Math.sqrt(Math.random());
      const x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r;
      if (!ctx.blocks.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < br + 0.4)) return [x, z];
    }
    return [home.x, home.z];
  }
  function setState(s, t) { dog.state = s; dog.timer = t; }

  /** petted: up on its feet, a hop or two, a tail going like a propeller */
  dog.pet = () => {
    dog.happy = 2.8; dog.hop = 1.0; dog.pant = 6;
    dog.petCount++;
    setState('happy', 2.8);
    dog.target = null;
  };
  dog.distanceTo = (x, z) => Math.hypot(x - dog.x, z - dog.z);
  /** put the dog somewhere at once (through a door, under a fade) */
  dog.headPos = (out) => { m.head.getWorldPosition(out); return out; };
  dog.place = (x, z, heading, state = 'idle', t = 2) => {
    dog.x = x; dog.z = z; dog.heading = heading; dog.speed = 0; dog.target = null;
    setState(state, t);
    if (state === 'sleep' || state === 'lie') { dog.want = state; Object.assign(dog.pose, POSES[state]); }
  };

  /* ---------- deciding what to do ---------- */
  function think(dt, ctx) {
    const dP = Math.hypot(ctx.px - dog.x, ctx.pz - dog.z);
    dog.timer -= dt;
    dog.comeCool -= dt;
    dog.withYou = Math.max(0, (dog.withYou || 0) - dt);
    const last = dog.lastDP;
    dog.lastDP = dP;
    if (dog.happy > 0) {
      dog.happy -= dt;
      if (dog.happy <= 0) setState('sit', 7 + Math.random() * 5);
      return dP;
    }
    if (ctx.indoor) {
      // in the cabin: by night it sleeps on its cushion by the stove; by day it stays near you
      const spot = ctx.room.dogSpot;
      if (ctx.night) {
        if (Math.hypot(spot.x - dog.x, spot.z - dog.z) > 0.25) { if (dog.state !== 'walk') goTo(spot.x, spot.z, 0); setState('walk', 9); }
        else if (dog.state !== 'sleep' && dog.state !== 'lie') setState('lie', 5);
        else if (dog.state === 'lie' && dog.timer <= 0) setState('sleep', 999);
        return dP;
      }
      if (dP > 2.4 && dog.state !== 'walk') { const t = ctx.room.confine(mix(dog.x, ctx.px, 0.6), mix(dog.z, ctx.pz, 0.6), 0.3); goTo(t[0], t[1], 0); setState('walk', 6); }
      else if (dog.state === 'walk' && !dog.target) setState('sit', 6 + Math.random() * 6);
      else if (dog.timer <= 0 && dog.state !== 'walk') setState(Math.random() < 0.5 ? 'sit' : 'lie', 6 + Math.random() * 8);
      return dP;
    }
    if (ctx.night) {
      // by night it lies down by the fire (or on the porch when the fire is out)
      const r = ctx.rest;
      const dR = Math.hypot(r.x - dog.x, r.z - dog.z);
      if (dR > 0.6) { if (dog.state !== 'walk' || !dog.target) { goTo(r.x, r.z, dR > 8 ? 1 : 0); setState('walk', 30); } }
      else if (dog.state === 'walk' || dog.state === 'idle' || dog.state === 'sit') setState('lie', 8);
      else if (dog.state === 'lie' && dog.timer <= 0 && dP > 3.5) setState('sleep', 999);
      else if (dog.state === 'sleep' && dP < 2.2) setState('lie', 6);                // it hears you coming and looks up
      return dP;
    }
    const fromHome = Math.hypot(ctx.px - home.x, ctx.pz - home.z);
    switch (dog.state) {
      case 'come':
      case 'follow':
        if (fromHome > home.r + 26) { const [x, z] = pick(ctx); goTo(x, z, 0); setState('walk', 20); break; }
        if (dP < 1.5) { dog.target = null; setState('sit', dog.state === 'come' ? 7 + Math.random() * 6 : 3 + Math.random() * 3); dog.comeCool = 40; dog.withYou = 45; break; }
        if (dog.timer <= 0) { setState('idle', 2); break; }
        {
          const k = 1.25 / dP;                           // stop a step short of the player, on the near side
          goTo(ctx.px + (dog.x - ctx.px) * k, ctx.pz + (dog.z - ctx.pz) * k, dP > 4 ? 1 : 0.3);
        }
        break;
      default: {
        // you arrive (or it has not seen you for a while): it trots over to say hello
        const arrived = dP < 9 && (last === undefined || last >= 9);       // the first sight of you counts too
        const checkIn = dP < 9 && dog.comeCool <= 0 && Math.random() < dt / 25;
        if ((arrived || checkIn) && fromHome < home.r + 24 && dP > 2.2) { setState('come', 12); break; }
        // you walk off while it is sitting with you: it follows a little way, then lets you go
        if (dog.withYou > 0 && (dog.state === 'sit' || dog.state === 'idle') && dP > 3.2 && dP < 14 && fromHome < home.r + 24) { setState('follow', 10); break; }
        if (dog.state === 'walk' && !dog.target) setState('idle', 2 + Math.random() * 3);
        if (dog.timer > 0) break;
        if (dog.state === 'idle') {
          const r = Math.random();
          if (r < 0.55) { const [x, z] = pick(ctx); goTo(x, z, Math.random() < 0.15 ? 1 : 0); setState('walk', 25); }
          else if (r < 0.8) setState('sit', 5 + Math.random() * 6);
          else setState('lie', 7 + Math.random() * 8);
        } else setState('idle', 2 + Math.random() * 3);
      }
    }
    return dP;
  }

  /* ---------- moving ---------- */
  function move(dt, ctx) {
    let want = 0;
    if (dog.target) {
      const dx = dog.target.x - dog.x, dz = dog.target.z - dog.z, d = Math.hypot(dx, dz);
      if (d < 0.12) dog.target = null;
      else {
        const turn = wrap(Math.atan2(dx, dz) - dog.heading);
        const rate = mix(3.2, 5.5, dog.run);
        dog.heading = wrap(dog.heading + clamp(turn, -rate * dt, rate * dt));
        // slow for sharp turns and on arrival, as a dog does
        want = mix(0.85, 2.3, dog.run) * clamp(d / 0.8, 0.25, 1) * (1 - 0.7 * smooth(0.6, 1.6, Math.abs(turn)));
      }
    }
    dog.speed += (want - dog.speed) * (1 - Math.exp(-dt * (want > dog.speed ? 4 : 6)));
    if (dog.speed < 0.01) dog.speed = 0;
    let nx = dog.x + Math.sin(dog.heading) * dog.speed * dt, nz = dog.z + Math.cos(dog.heading) * dog.speed * dt;
    if (ctx.indoor && ctx.room) [nx, nz] = ctx.room.confine(nx, nz, 0.26);
    else {
      for (const [bx, bz, br] of ctx.blocks) {
        const ox = nx - bx, oz = nz - bz, d = Math.hypot(ox, oz), rr = br + 0.15;
        if (d < rr && d > 1e-4) { nx = bx + (ox / d) * rr; nz = bz + (oz / d) * rr; }
      }
    }
    // never underfoot
    const ox = nx - ctx.px, oz = nz - ctx.pz, d = Math.hypot(ox, oz);
    if (d < 0.75 && d > 1e-4) { nx = ctx.px + (ox / d) * 0.75; nz = ctx.pz + (oz / d) * 0.75; }
    if (dog.target && Math.hypot(nx - dog.x, nz - dog.z) < dog.speed * dt * 0.2 && dog.speed > 0.3) dog.stuck = (dog.stuck || 0) + dt;
    else dog.stuck = 0;
    if (dog.stuck > 1.2) { dog.target = null; dog.stuck = 0; }           // walked into something: give up on that spot
    dog.x = nx; dog.z = nz;
  }

  /* ---------- the body ---------- */
  function animate(dt, time, ctx, dP) {
    const p = dog.pose;
    // which resting pose the state asks for; moving always stands
    let want = dog.state === 'sit' ? 'sit' : dog.state === 'lie' ? 'lie' : dog.state === 'sleep' ? 'sleep' : 'stand';
    if (dog.speed > 0.08 || dog.happy > 0) want = 'stand';
    const tgt = POSES[want];
    const k = 1 - Math.exp(-dt * (want === 'stand' ? 6 : 3.2));
    for (const key of KEYS) p[key] += (tgt[key] - p[key]) * k;

    const move = clamp(dog.speed / 0.6, 0, 1);
    const run = clamp((dog.speed - 1.0) / 1.0, 0, 1);
    const stride = mix(0.36, 0.62, run);
    dog.phase = (dog.phase + dt * dog.speed / stride) % 1;
    const duty = mix(0.62, 0.5, run);
    const A = mix(0.34, 0.48, run) * move;
    // walk: left hind, left fore, right hind, right fore; trot: diagonal pairs together
    const offs = [[0.25, 0], [0.75, 0.5], [0, 0.5], [0.5, 0]];       // LF, RF, LH, RH : [walk, trot]
    m.legs.forEach((leg, i) => {
      const s = (dog.phase + mix(offs[i][0], offs[i][1], run)) % 1;
      let ang, bend = 0;
      if (s < duty) ang = mix(-A, A, s / duty);
      else { const u = (s - duty) / (1 - duty); ang = mix(A, -A, u * u * (3 - 2 * u)); bend = Math.sin(u * Math.PI) * mix(0.9, 1.25, run) * move; }
      leg.hip.rotation.x = (leg.front ? p.legF : p.legH) + ang;
      leg.knee.rotation.x = (leg.front ? p.kneeF : p.kneeH) + bend * (leg.front ? 1 : 0.8);
    });
    // body: the ground's slope, a bob twice a stride, a sway once, and a hop when it is glad
    const ahead = groundY(ctx, dog.x + Math.sin(dog.heading) * 0.22, dog.z + Math.cos(dog.heading) * 0.22);
    const behind = groundY(ctx, dog.x - Math.sin(dog.heading) * 0.22, dog.z - Math.cos(dog.heading) * 0.22);
    const slope = Math.atan2(ahead - behind, 0.44);
    const bob = -0.011 * Math.cos(dog.phase * TAU * 2) * move;
    let hop = 0;
    if (dog.hop > 0) { dog.hop -= dt / 1.3; hop = Math.abs(Math.sin((1 - dog.hop) * Math.PI * 3)) * 0.05 * dog.hop; }
    m.body.position.y = p.h + bob + hop;
    m.body.rotation.x = p.pitch - slope * (want === 'stand' ? 1 : 0.4) + 0.025 * Math.sin(dog.phase * TAU * 2) * run;
    m.body.rotation.z = p.roll + 0.035 * Math.sin(dog.phase * TAU) * move * (1 - run);
    // tail: wags whenever it is content, harder when glad, still when asleep
    const wagWant = dog.state === 'sleep' ? 0 : dog.happy > 0 ? 0.95 : dP < 4 ? 0.55 : dog.state === 'lie' ? 0.12 : 0.3;
    dog.wag += (wagWant - dog.wag) * (1 - Math.exp(-dt * 3));
    dog.wagPhase += dt * mix(7, 17, dog.wag);
    const wagNow = Math.sin(dog.wagPhase) * dog.wag;
    m.tailWag.rotation.y = wagNow * 0.9;
    m.tailTilt.rotation.x = -0.75 - 0.25 * dog.wag;
    m.body.rotation.y = -0.05 * wagNow;                              // the whole rear end joins in
    // head: looks at you when you are near (up to your eyes), sniffs the ground now and then
    let look = 0, lookUp = 0;
    if (dP < 7 && dog.state !== 'sleep') {
      look = wrap(Math.atan2(ctx.px - dog.x, ctx.pz - dog.z) - dog.heading);
      lookUp = -Math.atan2((ctx.camY || 1.6) - 0.45, Math.max(dP, 0.5)) * 0.8;
      if (Math.abs(look) > 1.2 && dog.speed < 0.05 && (dog.state === 'sit' || dog.state === 'idle' || dog.state === 'happy')) {
        dog.heading = wrap(dog.heading + clamp(look, -1, 1) * dt * 2.2);     // turn round to face you
      }
      look = clamp(look, -1.1, 1.1);
    } else if (dog.state === 'idle' || dog.state === 'sit' || dog.state === 'lie') {
      look = Math.sin(time * 0.37 + 1.3) * 0.7 + Math.sin(time * 0.91) * 0.25;   // watching the camp go by
    }
    dog.sniff = dog.state === 'idle' && dP > 4 ? smooth(0.6, 0.9, Math.sin(time * 0.53 + 2.0)) : dog.state === 'walk' && dog.run < 0.5 ? smooth(0.7, 0.95, Math.sin(time * 0.71)) * 0.6 : 0;
    dog.look += (look - dog.look) * (1 - Math.exp(-dt * 4));
    dog.lookPitch += (lookUp - dog.lookPitch) * (1 - Math.exp(-dt * 4));
    // a curious tilt of the head now and then while you stand near
    const tiltWant = dP < 3 && dog.state === 'sit' && Math.sin(time * 0.6) > 0.7 ? 0.28 : 0;
    dog.tilt += (tiltWant - dog.tilt) * (1 - Math.exp(-dt * 5));
    m.neck.rotation.y = dog.look * 0.55;
    m.head.rotation.y = dog.look * 0.45;
    m.neck.rotation.x = 0.55 * dog.sniff * (want === 'stand' ? 1 : 0);
    m.head.rotation.x = p.head - p.pitch * 0.7 + dog.lookPitch * (1 - dog.sniff) + 0.06 * Math.sin(dog.phase * TAU * 2 + 0.6) * move + 0.4 * dog.sniff;
    m.head.rotation.z = dog.tilt;
    // ears: up and turned to you when it listens, laid back when it runs or sleeps
    const earBack = p.ear + 0.35 * run - (dP < 6 ? 0.08 : 0);
    for (const e of m.ears) {
      const sx = e.userData.side;
      e.rotation.set(-earBack + 0.07 * Math.sin(dog.phase * TAU * 2) * move, clamp(dog.look * 0.5, -0.4, 0.4) - sx * 0.1, -sx * 0.30);
    }
    // breath: slow at rest, a pant after running or when glad, the tongue out
    if (dog.speed > 1.6) dog.pant = Math.max(dog.pant, 4);
    dog.pant = Math.max(0, dog.pant - dt);
    const panting = dog.pant > 0 && dog.state !== 'sleep';
    const br = panting ? Math.sin(time * 15) * 0.018 : Math.sin(time * (dog.state === 'sleep' ? 1.3 : 2.2)) * 0.012;
    m.torso.scale.set(1 + br, 0.95 + br, 1);
    m.tongue.visible = panting;
    // the fur is drawn only where you could see it (with a little slack, so it does not flicker at the edge)
    const eye = ctx.cam || { x: ctx.px, z: ctx.pz };
    const near = Math.hypot(eye.x - dog.x, eye.z - dog.z) < (m.shells.length && m.shells[0].visible ? 4.8 : 4.5);
    for (const s of m.shells) s.visible = near;
    // eyes: a blink every few seconds, shut when asleep
    dog.blink -= dt;
    if (dog.blink < -0.13) dog.blink = 2.5 + Math.random() * 4;
    const shut = dog.state === 'sleep' || dog.blink < 0;
    for (const e of m.eyes) e.scale.y = shut ? 0.12 : 1;
  }

  /** for the test tools: walk (run 0) or trot (run 1) to a point, ignoring everything else */
  dog.walkTo = (x, z, run = 0) => { dog.scripted = true; goTo(x, z, run); setState('walk', 99); };
  /** for the test tools: hold a resting pose (sit, lie, sleep) where it is */
  dog.hold = (state) => { dog.scripted = true; dog.target = null; setState(state, 99); };
  dog.free = () => { dog.scripted = false; setState('idle', 1); };

  dog.update = (dt, time, ctx) => {
    if (ctx.indoor !== dog.inside) dog.inside = ctx.indoor;
    const dP = dog.scripted ? Math.hypot(ctx.px - dog.x, ctx.pz - dog.z) : think(dt, ctx);
    if (dog.scripted && dog.happy > 0) { dog.happy -= dt; if (dog.happy <= 0) setState('sit', 99); }
    move(dt, ctx);
    dog.y = groundY(ctx, dog.x, dog.z);
    m.root.position.set(dog.x, dog.y, dog.z);
    m.root.rotation.y = dog.heading;
    // on low the pose is worked out at half the frame rate
    dog.frame++;
    dog.acc = (dog.acc || 0) + dt;
    if (opts.low && dog.frame % 2) return;
    animate(dog.acc, time, ctx, dP);
    dog.acc = 0;
  };
  return dog;
}
