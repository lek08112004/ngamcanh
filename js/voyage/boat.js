// The boat: a small clinker-built hull lofted from its own lines, a brown batten sail, a lantern at
// the bow, and the keeper at the tiller in a palm-leaf hat. Every piece goes into one geometry with
// the attributes the solid shader reads (aCol, aMat); the sail is a mesh of its own so it can swing.
import * as THREE from 'three';
import { solidVertex, solidFragment } from '../shaders/voyage.js';

/** gathers pieces into one geometry: grids of points, with colour and material per piece */
export class Pieces {
  constructor() {
    this.p = [];
    this.c = [];
    this.m = [];
    this.uv = [];
    this.i = [];
    this.n = [];
  }
  /** rows of points [x, y, z, u, v]; wrap: the last column meets the first */
  grid(rows, col, kind, { wrap = false, shade = 1, flip = false } = {}) {
    const base = this.p.length / 3, R = rows.length, C = rows[0].length, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const at = (r, c) => rows[Math.max(0, Math.min(R - 1, r))][wrap ? (c + C) % C : Math.max(0, Math.min(C - 1, c))];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const P = rows[r][c];
      this.p.push(P[0], P[1], P[2]);
      this.c.push(...(typeof col === 'function' ? col(P, r / (R - 1), c / (C - 1)) : col));
      this.m.push(kind, typeof shade === 'function' ? shade(P, r / (R - 1), c / (C - 1)) : shade, P[3] ?? c / (C - 1), P[4] ?? r / (R - 1));
      const x1 = at(r, c + 1), x0 = at(r, c - 1), y1 = at(r + 1, c), y0 = at(r - 1, c);
      a.set(x1[0] - x0[0], x1[1] - x0[1], x1[2] - x0[2]);
      b.set(y1[0] - y0[0], y1[1] - y0[1], y1[2] - y0[2]);
      v.crossVectors(a, b).multiplyScalar(flip ? -1 : 1);
      if (v.lengthSq() < 1e-12) v.set(0, 1, 0);
      v.normalize();
      this.n.push(v.x, v.y, v.z);
    }
    const Cq = wrap ? C : C - 1;
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < Cq; c++) {
      const c1 = (c + 1) % C, i0 = base + r * C + c, i1 = base + r * C + c1, i2 = i0 + C, i3 = i1 + C;
      if (flip) this.i.push(i0, i2, i1, i1, i2, i3); else this.i.push(i0, i1, i2, i1, i3, i2);
    }
    return this;
  }
  /** a round bar along a path of points, radius by r(k) */
  bar(path, r, col, kind, sides = 8, opt = {}) {
    const rows = [], t = new THREE.Vector3(), up = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3();
    path.forEach((P, i) => {
      const A = path[Math.max(0, i - 1)], B = path[Math.min(path.length - 1, i + 1)], k = i / (path.length - 1),
        rr = typeof r === 'function' ? r(k) : r;
      t.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize();
      up.set(0, 1, 0);
      if (Math.abs(t.y) > 0.9) up.set(1, 0, 0);
      s.crossVectors(t, up).normalize();
      u.crossVectors(s, t);
      const row = [];
      for (let j = 0; j < sides; j++) {
        const a = j / sides * Math.PI * 2, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        row.push([P[0] + s.x * x + u.x * y, P[1] + s.y * x + u.y * y, P[2] + s.z * x + u.z * y, k * 2, j / sides * 0.3]);
      }
      rows.push(row);
    });
    return this.grid(rows, col, kind, { wrap: true, flip: true, ...opt });
  }
  /** a turned shape: [radius, height] pairs round x, z */
  lathe(prof, x, y, z, col, kind, sides = 24, opt = {}) {
    return this.grid(prof.map(([r, h], i) => Array.from({ length: sides }, (_, j) => {
      const a = j / sides * Math.PI * 2;
      return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, j / sides * 2, i / prof.length];
    })), col, kind, { wrap: true, flip: true, ...opt });
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', F(this.p, 3));
    g.setAttribute('normal', F(this.n, 3));
    g.setAttribute('aCol', F(this.c, 3));
    g.setAttribute('aMat', F(this.m, 4));
    g.setIndex(this.i);
    return g;
  }
}
const canvas = (w, h, draw, repeat = true) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat)
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
export const plankPicture = () => canvas(512, 512, (g, w, h) => {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let p = 0; p < 8; p++) {
    const y = p * h / 8, tone = 0.86 + rnd() * 0.26;
    g.fillStyle = `rgb(${150 * tone | 0},${112 * tone | 0},${76 * tone | 0})`;
    g.fillRect(0, y, w, h / 8);
    for (let i = 0; i < 90; i++) {
      const yy = y + rnd() * h / 8, a = (rnd() - 0.5) * 7;
      g.strokeStyle = `rgba(${rnd() < 0.6 ? '58,34,18' : '214,176,128'},${0.05 + rnd() * 0.13})`;
      g.lineWidth = 0.5 + rnd() * 1.6;
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(w * 0.3, yy + a, w * 0.7, yy - a, w, yy);
      g.stroke();
    }
    g.fillStyle = 'rgba(24,13,6,0.75)';
    g.fillRect(0, y, w, 3);
    g.fillStyle = 'rgba(230,196,150,0.22)';
    g.fillRect(0, y + 3, w, 2);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = 'rgba(40,26,18,0.7)';
      g.beginPath();
      g.arc(i * w / 4 + 24, y + h / 16, 2.6, 0, 7);
      g.fill();
    }
  }
});
const DYES = { plain: ['#8a4a34', '#643225'], indigo: ['#35508a', '#22345f'], moss: ['#6d7a3a', '#48522a'],
  wheat: ['#dcb56a', '#b38a45'], plum: ['#7e4a76', '#553050'], night: ['#2c3350', '#1b2036'], rose: ['#cf7f7f', '#a35a60'] };
export const DYE_IDS = Object.keys(DYES);
/** the sail's cloth: dye, weave, seams, and what is sewn on it: figures = [{ pts: [[x, y, size]], lines: [[a, b]] }] */
export function sailPicture(dye = 'plain', figures = []) {
  return canvas(1024, 1024, (g, w, h) => {
    const [a, b] = DYES[dye] || DYES.plain;
    let s = 11;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const r = 40 + rnd() * 130, x = rnd() * w, y = rnd() * h, k = g.createRadialGradient(x, y, 0, x, y, r);
      k.addColorStop(0, rnd() < 0.5 ? 'rgba(255,230,190,0.05)' : 'rgba(20,8,4,0.06)');
      k.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = k;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 0.07;
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = y % 6 ? '#000' : '#fff';
      g.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 3) {
      g.fillStyle = x % 6 ? '#000' : '#fff';
      g.fillRect(x, 0, 1, h);
    }
    g.globalAlpha = 1;
    for (let i = 1; i < 6; i++) {
      const x = i * w / 6;
      g.fillStyle = 'rgba(10,4,2,0.28)';
      g.fillRect(x, 0, 3, h);
      g.setLineDash([9, 7]);
      g.strokeStyle = 'rgba(240,214,170,0.35)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x - 6, 0);
      g.lineTo(x - 6, h);
      g.stroke();
    }
    // sewn figures: thread with its shadow, stars as little knots
    const cells = figures.length > 4 ? 4 : figures.length > 1 ? 2 : 1, box = 640 / cells;
    figures.slice(0, cells * cells).forEach((f, i) => {
      const cx = (w - box * cells) / 2 + (i % cells) * box, cy = 190 + Math.floor(i / cells) * box,
        P = ([x, y]) => [cx + box * (0.08 + 0.84 * x), cy + box * (0.08 + 0.84 * y)];
      for (const [col, dx, wd] of [['rgba(12,5,2,0.5)', 3, 6], ['#f4dfae', 0, 4]]) {
        g.strokeStyle = col;
        g.lineWidth = wd * (cells > 2 ? 0.7 : 1);
        g.setLineDash([13, 5]);
        for (const [p, q] of f.lines) {
          const A = P(f.pts[p]), B = P(f.pts[q]);
          g.beginPath();
          g.moveTo(A[0] + dx, A[1] + dx);
          g.lineTo(B[0] + dx, B[1] + dx);
          g.stroke();
        }
      }
      g.setLineDash([]);
      g.strokeStyle = '#fff4d2';
      for (const p of f.pts) {
        const [x, y] = P(p), r = (5 + 7 * (p[2] ?? 0.5)) * (cells > 2 ? 0.7 : 1);
        g.lineWidth = 3;
        for (let k = 0; k < 4; k++) {
          const t = k * Math.PI / 4;
          g.beginPath();
          g.moveTo(x - Math.cos(t) * r, y - Math.sin(t) * r);
          g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
          g.stroke();
        }
      }
    });
  }, false);
}

const WOOD = [0.215, 0.215, 0.215], DARK = [0.105, 0.092, 0.082], ROPE = [0.42, 0.33, 0.20], IRON = [0.05, 0.05, 0.055];
export const HALF = 4.6;                                   // half the hull's length

export function createBoat(U) {
  const plank = plankPicture(), group = new THREE.Group(), P = new Pieces();
  const mat = (uArt, defines = {}) => new THREE.ShaderMaterial({ vertexShader: solidVertex, fragmentShader: solidFragment, side: THREE.DoubleSide, defines,
    uniforms: { ...U, uArt: { value: uArt }, uGlass: { value: 0 }, uCloth: { value: new THREE.Vector4(0.6, 0.1, 0, 0) } } });
  // the hull's lines: half-breadth and height along the length (k: 0 stern .. 1 bow), s: 0 keel .. 1 gunwale
  const beam = (k) => 1.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.84)), 0.72) * (k > 0.97 ? 0.35 : 1);
  const sheer = (k) => 0.92 + 1.15 * Math.pow(Math.abs(k - 0.42) / 0.58, 2.4) * (k > 0.42 ? 1 : 0.55);
  const keel = (k) => -0.30 + 1.25 * Math.pow(Math.max(0, k - 0.74) / 0.26, 2.2) + 0.45 * Math.pow(Math.max(0, 0.14 - k) / 0.14, 2);
  const at = (k, s, sg, inset = 0) => {
    const lap = 0.035 * (1 - ((s * 6) % 1));                                    // each plank laps the one below
    const wide = Math.max(0.02, beam(k) - inset) * Math.pow(Math.sin(s * Math.PI * 0.5), 0.62) + (inset ? 0 : lap);
    return [sg * wide, keel(k) + inset * 0.6 + (sheer(k) - keel(k) - inset * 0.6) * Math.pow(s, 1.25), HALF - k * HALF * 2, k * 2.2, s * 0.75 + (sg > 0 ? 0 : 0.125)];
  };
  const NK = 44, NS = 24,
    rows = (sg, inset) => Array.from({ length: NK + 1 }, (_, i) => Array.from({ length: NS + 1 }, (_, j) => at(i / NK, j / NS, sg, inset)));
  for (const sg of [1, -1]) {
    P.grid(rows(sg, 0), WOOD, 1, { flip: sg < 0 });
    P.grid(rows(sg, 0.09), DARK, 1, { flip: sg > 0, shade: (p, r, c) => 0.35 + 0.6 * c });
    P.bar(Array.from({ length: NK + 1 }, (_, i) => {
      const a = at(i / NK, 1, sg);
      return [a[0], a[1] + 0.03, a[2]];
    }), 0.062, DARK, 1, 6);
  }
  // deck, thwarts, stem and stern posts
  P.grid(Array.from({ length: 25 }, (_, i) => {
    const k = 0.05 + 0.88 * i / 24, y = 0.34 + 0.30 * Math.pow(Math.abs(k - 0.45) * 1.7, 2.4), b = beam(k) * 0.86;
    return Array.from({ length: 9 }, (_, j) => [(j / 4 - 1) * b, y, HALF - k * HALF * 2, k * 2.4, 0.5 + (j / 8) * 0.5]);
  }), WOOD, 1, { shade: (p, r, c) => 0.55 + 0.35 * Math.sin(c * Math.PI) });
  for (const k of [0.27, 0.70])
    P.grid([0, 1].map((e) => Array.from({ length: 5 }, (_, j) => [(j / 2 - 1) * beam(k) * 0.93, 0.76, HALF - k * HALF * 2 + 0.17 - e * 0.34, j * 0.3, 0.02 + e * 0.1])), WOOD, 1);
  P.bar([[0, keel(0.9), HALF - 0.9 * 2 * HALF], [0, 1.5, -HALF - 0.12], [0, 2.35, -HALF - 0.42], [0, 2.72, -HALF - 0.30]], (k) => 0.10 - 0.035 * k, DARK, 1, 8);
  P.bar([[0, keel(0.02), HALF - 0.1], [0, 1.0, HALF + 0.12], [0, 1.72, HALF + 0.34]], 0.08, DARK, 1, 8);
  // mast, stays, the tiller and the rudder
  const MZ = -0.95, TOP = 7.9;
  P.bar([[0, 0.2, MZ], [0, 3, MZ], [0, 6, MZ + 0.04], [0, TOP, MZ + 0.10]], (k) => 0.115 - 0.055 * k, WOOD, 1, 10);
  for (const [x, z] of [[1.28, 0.3], [-1.28, 0.3], [0, -HALF - 0.36]])
    P.bar([[x, z < -4 ? 2.5 : 1.05, z], [x * 0.5, z < -4 ? 4.8 : 4.3, (z + MZ) / 2], [0, TOP - 0.35, MZ + 0.1]], 0.013, ROPE, 5, 4);
  P.bar([[0.05, 1.18, HALF + 0.25], [0.28, 1.24, HALF - 0.75], [0.42, 1.22, HALF - 1.35]], 0.038, WOOD, 1, 6);
  P.grid([[[0, 1.25, HALF + 0.22], [0, 1.1, HALF + 0.72]], [[0, -0.55, HALF + 0.02], [0, -0.62, HALF + 0.80]]], DARK, 1);
  // a coil of rope, two baskets, a rolled mat
  for (let i = 0; i < 4; i++)
    P.bar(Array.from({ length: 17 }, (_, j) => {
      const a = j / 16 * Math.PI * 2, r = 0.27 - i * 0.02;
      return [-0.55 + Math.cos(a) * r, 0.47 + i * 0.055, -2.55 + Math.sin(a) * r];
    }), 0.033, ROPE, 5, 6);
  P.lathe([[0.01, 0], [0.24, 0.0], [0.30, 0.20], [0.28, 0.40], [0.24, 0.42], [0.21, 0.36], [0.01, 0.34]], 0.52, 0.42, -2.25, ROPE, 5, 20);
  // the lantern at the bow: four posts, a small hipped roof, the glass
  const LX = 0, LY = 2.16, LZ = -HALF - 0.62;
  P.bar([[0, 2.68, -HALF - 0.31], [0, 2.84, -HALF - 0.5], [0, 2.76, LZ]], 0.026, IRON, 5, 6);
  P.lathe([[0.02, 0.60], [0.05, 0.55], [0.21, 0.42], [0.235, 0.385], [0.19, 0.38]], LX, LY, LZ, IRON, 5, 18);
  P.lathe([[0.19, 0.03], [0.21, 0.0], [0.15, -0.05], [0.02, -0.07]], LX, LY, LZ, IRON, 5, 18);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    P.bar([[LX + Math.cos(a) * 0.185, LY, LZ + Math.sin(a) * 0.185], [LX + Math.cos(a) * 0.185, LY + 0.4, LZ + Math.sin(a) * 0.185]], 0.012, IRON, 5, 5);
  }
  P.lathe([[0.13, 0.03], [0.16, 0.13], [0.16, 0.28], [0.12, 0.38]], LX, LY, LZ, [0.8, 0.5, 0.25], 4, 18);
  // the keeper: a dark linen coat, sitting, one arm along the tiller, a palm-leaf hat
  const KX = 0.10, KY = 0.66, KZ = HALF - 1.75, COAT = [0.045, 0.062, 0.085], SKIN = [0.42, 0.24, 0.15];
  P.lathe([[0.02, 0], [0.33, 0.01], [0.36, 0.10], [0.29, 0.30], [0.25, 0.50], [0.255, 0.66], [0.21, 0.78], [0.09, 0.85], [0.075, 0.93]], KX, KY, KZ, COAT, 5, 22);
  P.bar([[KX + 0.21, KY + 0.70, KZ], [KX + 0.35, KY + 0.52, KZ + 0.10], [0.40, 1.27, HALF - 1.3]], (k) => 0.085 - 0.03 * k, COAT, 5, 9);
  P.bar([[KX - 0.21, KY + 0.70, KZ], [KX - 0.32, KY + 0.44, KZ - 0.06], [KX - 0.20, KY + 0.25, KZ - 0.32]], (k) => 0.085 - 0.03 * k, COAT, 5, 9);
  for (const s of [-1, 1])
    P.bar([[KX + s * 0.13, KY + 0.10, KZ - 0.05], [KX + s * 0.17, KY + 0.16, KZ - 0.46], [KX + s * 0.17, KY - 0.24, KZ - 0.56]], (k) => 0.115 - 0.035 * k, [0.07, 0.06, 0.05], 5, 9);
  P.lathe([[0.02, -0.14], [0.085, -0.12], [0.115, -0.02], [0.11, 0.08], [0.05, 0.13]], KX, KY + 1.03, KZ, SKIN, 5, 16);
  P.lathe([[0.42, 0], [0.425, 0.012], [0.28, 0.115], [0.14, 0.225], [0.012, 0.335]], KX, KY + 1.06, KZ, (p, r, c) => {
    const k = 0.9 + 0.1 * Math.sin(r * 60);
    return [0.62 * k, 0.50 * k, 0.29 * k];
  }, 5, 30);
  P.lathe([[0.415, 0.004], [0.27, 0.10], [0.02, 0.31]], KX, KY + 1.055, KZ, [0.25, 0.18, 0.10], 5, 30, { flip: false });
  const hullMat = mat(plank), hull = new THREE.Mesh(P.build(), hullMat);
  hull.frustumCulled = false;
  group.add(hull);

  // the sail swings round the mast: a fanned shape, seven battens and the yard
  const S = new Pieces(), W = 4.3, B = 1.55, HT = 6.2, V = 40, C = 22;
  const luff = (v) => -0.62 - 0.10 * v, leech = (v) => W * (1 - 0.30 * v * v) + 0.35 * Math.sin(v * Math.PI),
    foot = (u, v) => B + v * HT + u * (0.42 + 1.05 * v) * (1 - v * 0.15);
  const cloth = (u, v) => {
    const z = luff(v) + (leech(v) - luff(v)) * u;
    return [0, foot(u, v), z, u, v];
  };
  S.grid(Array.from({ length: V + 1 }, (_, i) => Array.from({ length: C + 1 }, (_, j) => cloth(j / C, i / V))), [1, 1, 1], 2);
  const SP = new Pieces();
  for (let b = 0; b <= 8; b++) {
    const v = b / 8;
    SP.bar([0, 0.25, 0.5, 0.75, 1].map((u) => {
      const p = cloth(u, v);
      return [0.03, p[1], p[2] + (u === 1 ? 0.12 : u === 0 ? -0.12 : 0)];
    }), b === 0 || b === 8 ? 0.05 : 0.028, ROPE, 5, 6);
    const e = cloth(1, v);
    SP.bar([[0, e[1], e[2] + 0.1], [0, 1.5 + b * 0.05, 4.2]], 0.007, ROPE, 5, 3);
  }
  const sailMat = mat(sailPicture(), { CLOTH: 1 }), sail = new THREE.Mesh(S.build(), sailMat), spars = new THREE.Mesh(SP.build(), hullMat);
  sail.frustumCulled = spars.frustumCulled = false;
  const rig = new THREE.Group();
  rig.position.set(0.14, 0, MZ);
  rig.add(sail, spars);
  group.add(rig);
  let swing = 0.6;
  return {
    group, hullMat, sailMat,
    lantern: new THREE.Vector3(LX, LY + 0.2, LZ),
    /** show the boat as it is now: b from sail.js, flame 0..1 */
    pose(b, y, flame, dt, time) {
      group.position.set(b.x, y, b.z);
      group.rotation.set(b.pitch, -b.yaw, -b.heel, 'YXZ');
      // which side the wind comes from decides the side the sail lies on
      const rx = Math.cos(b.yaw), rz = Math.sin(b.yaw), side = rx * b.wind[0] + rz * b.wind[1];
      const want = Math.sign(side || 1) * (0.16 + 1.05 * b.trim);
      swing += (want - swing) * Math.min(1, dt * 1.6);
      rig.rotation.y = swing;
      const v = Math.hypot(b.wind[0], b.wind[1]);
      sailMat.uniforms.uCloth.value.set(Math.sign(side || 1) * Math.min(1, v / 11) * 0.55, 0.05 + 0.25 * Math.max(0, -b.aft - 0.6), 0, 0);
      hullMat.uniforms.uGlass.value = Math.min(1, flame * 1.6) * (0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3));
    },
    dress(dye, figures) {
      const u = sailMat.uniforms.uArt;
      u.value.dispose();
      u.value = sailPicture(dye, figures);
    },
    drop() {
      hull.geometry.dispose();
      sail.geometry.dispose();
      spars.geometry.dispose();
      plank.dispose();
      sailMat.uniforms.uArt.value.dispose();
      hullMat.dispose();
      sailMat.dispose();
    },
  };
}
