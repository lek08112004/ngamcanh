// What stands in one region of the cloud sea: pillars and islands of stone, lamps, trees, the lines
// of light and everything that glows. Built when a region opens, thrown away when it is left.
import * as THREE from 'three';
import { solidVertex, solidFragment, glowVertex, glowFragment, lineVertex, lineFragment, LAMPS, ROCKS } from '../shaders/voyage.js';
import { Pieces } from './boat.js';

const TAU = Math.PI * 2;
export const seeded = (s) => () => {
  s |= 0;
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const h3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (v) => v * v * (3 - 2 * v), a = f(x - X),
    b = f(y - Y), c = f(z - Z), L = (p, q, k) => p + (q - p) * k;
  return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), a), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), a), b), L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), a), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), a), b), c) * 2 - 1;
}
const smooth = (a, b, v) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** one stone: a displaced column with a turfed crown. shape: 0 broad island, 1 pillar, 2 leaning horn. Returns places on the crown. */
function stone(P, R, fine) {
  const { x, z, r, h, s, shape = 0 } = R, NA = Math.round((shape === 1 ? 60 : 84) * fine),
    NS = Math.round((shape === 1 ? 54 : 44) * fine), NT = 14, rows = [], spots = [];
  const lean = shape === 2 ? 0.32 : 0.05, la = h3(s, 1, 2) * TAU, tone = 0.86 + 0.28 * h3(s, 5, 6);
  const wide = (k) => (shape === 0 ? 1.05 - 0.36 * Math.pow(k, 1.6) + 0.10 * Math.sin(k * 9 + s) * k : shape === 1 ? 0.86 + 0.18 * Math.sin(k * 5.2 + s) * (1 - k * 0.5) + 0.12 * smooth(0.6, 0.95, k) : 1.1 - 0.72 * k);
  const outline = (a) => 1 + 0.26 * noise(Math.cos(a) * 1.3 + s, Math.sin(a) * 1.3, s * 0.7) + 0.13 * noise(Math.cos(a) * 3.1, Math.sin(a) * 3.1 + s, 4.2);
  const put = (a, k, cap) => {
    const y0 = -16 + (h + 16) * k, base = r * wide(k) * outline(a), dirx = Math.cos(a), dirz = Math.sin(a), q = 1 / Math.max(6, r * 0.5);
    // buttresses down the face, ledges across it, then smaller breaks
    let d = 0.30 * r * 0.5 * noise(dirx * 2.6 + s, y0 * 0.018, dirz * 2.6) + 0.55 * Math.min(5, r * 0.16) * noise(dirx * r * 0.13 + s * 3, y0 * 0.055, dirz * r * 0.13);
    d += Math.min(1.5, r * 0.07) * noise(dirx * r * 0.36, y0 * 0.17 + s, dirz * r * 0.36);
    const led = y0 / 7.5 + 0.5 * noise(dirx * 2, y0 * q, dirz * 2 + s);
    d += Math.min(1.2, r * 0.06) * (smooth(0, 0.75, led - Math.floor(led)) - 0.5);
    const rr = Math.max(0.4, base + d) * (1 - cap), crown = cap > 0 ? (shape === 2 ? 0.15 : 0.11) * r * (1 - (1 - cap) * (1 - cap)) + 0.9 * noise((x + dirx * rr) * 0.14, s, (z + dirz * rr) * 0.14) * cap : 0;
    const rim = cap > 0 ? 0 : -1.2 * smooth(0.965, 1, k) * 0.4, off = lean * r * k * k * 1.4;
    return [x + dirx * rr + Math.cos(la) * off, y0 + crown + rim, z + dirz * rr + Math.sin(la) * off];
  };
  for (let i = 0; i <= NS; i++) rows.push(Array.from({ length: NA }, (_, j) => put(j / NA * TAU, Math.pow(i / NS, 0.92), 0)));
  for (let i = 1; i <= NT; i++) rows.push(Array.from({ length: NA }, (_, j) => put(j / NA * TAU, 1, Math.pow(i / NT, 0.8) * 0.999)));
  P.grid(rows, [0.30 * tone, 0.262 * tone, 0.232 * tone], 0, { wrap: true, flip: true, shade: (p) => 0.55 + 0.45 * smooth(-2, h * 0.55, p[1]) });
  for (let i = NS + 2; i < NS + NT; i++) for (let j = 0; j < NA; j += 2) spots.push([...rows[i][j], (i - NS) / NT]);
  return spots;
}

/** a lamp tower of stone, height t; returns where its flame stands */
function tower(P, x, y, z, t, great) {
  const S = [0.36, 0.335, 0.31], D = [0.13, 0.12, 0.115], w = great ? 2.5 : 1.25, sides = great ? 40 : 28;
  P.lathe([[w * 1.75, -1.4], [w * 1.72, 0.18 * w], [w * 1.40, 0.20 * w], [w * 1.38, 0.42 * w], [w * 1.08, 0.46 * w]], x, y, z, S, 5, sides);
  P.lathe([[w * 1.06, 0.44 * w], [w * 0.84, t * 0.3], [w * 0.70, t * 0.62], [w * 0.64, t * 0.80], [w * 0.80, t * 0.835], [w * 1.12, t * 0.85], [w * 1.12, t * 0.872], [w * 0.55, t * 0.876]], x, y, z, S, 5, sides);
  const g0 = t * 0.876, g1 = t * 0.876 + w * 1.15;
  P.lathe([[w * 0.42, g0], [w * 0.58, g0 + w * 0.3], [w * 0.58, g1 - w * 0.25], [w * 0.44, g1]], x, y, z, [0.8, 0.5, 0.26], 4, 26);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, r = w * 0.68;
    P.bar([[x + Math.cos(a) * r, y + g0, z + Math.sin(a) * r], [x + Math.cos(a) * r, y + g1, z + Math.sin(a) * r]], w * 0.045, D, 5, 6);
  }
  P.lathe([[w * 0.70, g1], [w * 1.22, g1 + w * 0.02], [w * 1.26, g1 + w * 0.09], [w * 0.92, g1 + w * 0.28], [w * 0.52, g1 + w * 0.66], [w * 0.20, g1 + w * 1.02], [w * 0.10, g1 + w * 1.10], [w * 0.16, g1 + w * 1.22], [w * 0.12, g1 + w * 1.36], [0.01, g1 + w * 1.62]], x, y, z, [0.075, 0.085, 0.10], 5, sides);
  return y + (g0 + g1) / 2;
}

function leafPicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), rnd = seeded(5);
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 102, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d,
      L = 15 + rnd() * 13, t = 100 + rnd() * 120 | 0;
    g.save();
    g.translate(x, y);
    g.rotate(a + (rnd() - 0.5) * 1.8);
    g.fillStyle = `rgb(${t},${t},${t})`;
    g.beginPath();
    g.moveTo(-L * 0.5, 0);
    g.quadraticCurveTo(0, -L * 0.34, L * 0.6, 0);
    g.quadraticCurveTo(0, L * 0.34, -L * 0.5, 0);
    g.fill();
    g.strokeStyle = 'rgba(20,20,20,0.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-L * 0.4, 0);
    g.lineTo(L * 0.5, 0);
    g.stroke();
    g.restore();
  }
  // the clear part keeps a leaf's colour, or the edges of the leaves would go dark when the picture shrinks
  const im = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < im.data.length; i += 4)
    if (im.data[i + 3] < 8) {
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 150;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** a crown of leaf sprays over a few round masses, lit as one soft body */
function crown(seed, cards) {
  const P = new Pieces(), rnd = seeded(seed),
    lumps = Array.from({ length: 5 }, (_, i) => {
      const a = i / 5 * TAU + rnd(), d = i ? 0.55 : 0;
      return [Math.cos(a) * d, 0.15 * rnd() + (i ? 0 : 0.28), Math.sin(a) * d, i ? 0.52 + 0.2 * rnd() : 0.72];
    });
  const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const L = lumps[i % 5], u = rnd() * 1.7 - 0.7, t = rnd() * TAU, q = Math.sqrt(Math.max(0, 1 - u * u));
    n.set(Math.cos(t) * q, u, Math.sin(t) * q);
    const c = [L[0] + n.x * L[3], L[1] + n.y * L[3] * 0.62, L[2] + n.z * L[3]], s = 0.30 + 0.16 * rnd();
    a.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize();
    b.crossVectors(n, a);
    a.addScaledVector(n, 0.5 * (rnd() - 0.5)).multiplyScalar(s);
    b.addScaledVector(n, 0.5 * (rnd() - 0.5)).multiplyScalar(s);
    const base = P.p.length / 3, sh = 0.42 + 0.58 * smooth(-0.35, 0.95, c[1]);
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      P.p.push(c[0] + a.x * e + b.x * f, c[1] + a.y * e + b.y * f, c[2] + a.z * e + b.z * f);
      const m = [c[0], c[1] + 0.25, c[2]], l = Math.hypot(...m) || 1;
      P.n.push((m[0] / l + n.x) / 2, (m[1] / l + n.y) / 2 + 0.15, (m[2] / l + n.z) / 2);
      P.c.push(1, 1, 1);
      P.m.push(3, sh, (e + 1) / 2, (f + 1) / 2);
    }
    P.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return P.build();
}

const CAP = 1500;          // glowing points at most
export function buildWorld(R, U, tier) {
  const scene = new THREE.Group(), glow = new THREE.Group(), trash = [],
    fine = tier === 'low' ? 0.62 : tier === 'high' ? 1.25 : 1, rnd = seeded(R.seed || 1);
  const solid = (defines = {}, art = null) => {
    const m = new THREE.ShaderMaterial({ vertexShader: solidVertex, fragmentShader: solidFragment, side: THREE.DoubleSide, defines,
      uniforms: { ...U, uArt: { value: art }, uGlass: { value: 0 }, uCloth: { value: new THREE.Vector4() } } });
    trash.push(m);
    return m;
  };
  const add = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    trash.push(geo);
    scene.add(m);
    return m;
  };
  // stone, then trees on it
  const P = new Pieces(), trees = [];
  const plant = (spots, n, size) => {
    for (let i = 0; i < n && spots.length; i++) {
      const p = spots[(rnd() * spots.length) | 0];
      if (trees.some((t) => Math.hypot(t[0] - p[0], t[2] - p[2]) < (t[3] + size) * 0.55))
        continue;
      trees.push([p[0], p[1] - 0.2, p[2], size * (0.7 + 0.6 * rnd())]);
    }
  };
  for (const r of R.rocks) {
    const spots = stone(P, r, fine);
    plant(spots.filter((p) => p[3] < 0.75), r.trees ?? Math.round(r.r * (r.shape === 1 ? 0.35 : 0.42)), Math.min(9.5, 3.2 + r.r * 0.16));
  }
  // loose blocks round the feet of the tall ones, half sunk
  for (const r of R.rocks)
    for (let i = 0, k = r.r > 22 ? 4 : 3; i < k; i++) {
      const a = rnd() * TAU, s = r.r * (0.16 + 0.2 * rnd());
      plant(stone(P, { x: r.x + Math.cos(a) * r.r * 1.12, z: r.z + Math.sin(a) * r.r * 1.12, r: s, h: 4 + s * (0.8 + 1.8 * rnd()),
        s: r.s * 31 + i, shape: i % 3 === 2 ? 2 : 0 }, fine * 0.42), s > 6 ? 2 : 0, 3);
    }
  // every lamp stands on a small stone of its own; the great one on a broad one
  const flames = {}, bases = [];
  const place = (id, x, z, t, great) => {
    const r = great ? 22 : 8.5, h = great ? 7 : 3.4,
      spots = stone(P, { x, z, r, h, s: id.charCodeAt(0) * 3 + id.length + (R.seed || 0), shape: 0 }, fine * 0.8),
      top = spots.filter((p) => Math.hypot(p[0] - x, p[2] - z) < (great ? 6 : 2.6)).reduce((a, p) => Math.min(a, p[1]), 1e9);
    flames[id] = [x, tower(P, x, top < 1e8 ? top : h, z, t, great), z];
    bases.push([x, z, r * 0.95]);
    plant(spots.filter((p) => {
      const d = Math.hypot(p[0] - x, p[2] - z);
      return d > (great ? 9 : 4.6);
    }), great ? 9 : 2, great ? 4.6 : 2.6);
  };
  for (const l of R.lamps) place(l.id, l.x, l.z, 9, false);
  if (R.great) place('great', R.great.x, R.great.z, 26, true);
  place('dock', R.dock.x, R.dock.z, 7, false);
  // wind bells: a post with an arm on a low stone, the bell under it
  for (const b of R.bells || []) {
    stone(P, { x: b.x, z: b.z, r: 6, h: 2.6, s: b.x, shape: 0 }, fine * 0.5);
    bases.push([b.x, b.z, 5]);
    const W = [0.09, 0.07, 0.06], Y = 2.4;
    P.bar([[b.x - 2.2, Y - 1, b.z], [b.x - 2.1, Y + 4, b.z], [b.x - 1.4, Y + 7.2, b.z], [b.x + 0.4, Y + 8, b.z], [b.x + 1.5, Y + 7.7, b.z]], (k) => 0.26 - 0.13 * k, W, 5, 9);
    P.lathe([[0.02, 1.75], [0.35, 1.7], [0.62, 1.45], [0.74, 0.9], [0.86, 0.35], [1.08, 0], [1.0, -0.04], [0.78, 0.3]], b.x + 0.4, Y + 5.5, b.z, [0.30, 0.20, 0.085], 5, 26);
    P.bar([[b.x + 0.4, Y + 7.2, b.z], [b.x + 0.4, Y + 8, b.z]], 0.04, W, 5, 5);
  }
  const stoneMat = solid(), rockMesh = add(P.build(), stoneMat);
  // trunks and crowns
  const leaf = leafPicture();
  trash.push(leaf);
  const T = new Pieces();
  T.bar([[0, -0.6, 0], [0.10, 0.5, 0.04], [0.02, 1.0, 0.12], [0.16, 1.55, 0.1]], (k) => 0.13 - 0.07 * k, [0.105, 0.075, 0.055], 5, 7);
  T.bar([[0.03, 0.9, 0.1], [-0.25, 1.25, 0.2], [-0.42, 1.5, 0.12]], (k) => 0.06 - 0.03 * k, [0.105, 0.075, 0.055], 5, 5);
  const N = trees.length, trunk = new THREE.InstancedMesh(T.build(), stoneMat, N),
    head = new THREE.InstancedMesh(crown(R.seed || 3, tier === 'low' ? 60 : tier === 'high' ? 170 : 110), solid({ LEAVES: 1 }, leaf), N),
    m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  trees.forEach(([x, y, z, s], i) => {
    e.set((rnd() - 0.5) * 0.16, rnd() * TAU, (rnd() - 0.5) * 0.16);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s * 0.5, s * 0.52, s * 0.5));
    trunk.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(x, y + s * 0.86, z), q, new THREE.Vector3(s * 0.62, s * (0.5 + 0.16 * rnd()), s * 0.62));
    head.setMatrixAt(i, m);
    const c = R.leaf[(rnd() * R.leaf.length) | 0], k = 0.8 + 0.4 * rnd();
    head.setColorAt(i, col.setRGB(c[0] * k, c[1] * k, c[2] * k));
  });
  trunk.frustumCulled = head.frustumCulled = false;
  trash.push(trunk.geometry, head.geometry, trunk, head);
  scene.add(trunk, head);

  // glass of lit lamps: small shells laid over the tower's own glass
  const shells = {};
  for (const id in flames) {
    const g = new Pieces(), [x, y, z] = flames[id], w = id === 'great' ? 1.5 : id === 'dock' ? 0.75 : 0.75;
    g.lathe([[w * 0.72, -w * 0.62], [w * 0.98, -w * 0.3], [w * 0.98, w * 0.3], [w * 0.72, w * 0.62]], x, y, z, [1, 0.6, 0.3], 4, 20);
    shells[id] = add(g.build(), solid());
  }

  // glowing points and lines
  const pos = new Float32Array(CAP * 3), dat = new Float32Array(CAP * 4), kin = new Float32Array(CAP), pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aGlow', new THREE.BufferAttribute(dat, 4));
  pg.setAttribute('aKind', new THREE.BufferAttribute(kin, 1));
  const gMat = (vertexShader, fragmentShader, extra = {}) => {
    const mm = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...extra }, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    trash.push(mm);
    return mm;
  };
  const points = new THREE.Points(pg, gMat(glowVertex, glowFragment));
  points.frustumCulled = false;
  glow.add(points);
  trash.push(pg);
  let n = 0;
  const lines = new Map();
  const ribbon = (path, wide, strength, tint) => {
    const g = new THREE.BufferGeometry(), a = [], b = [], c = [], ix = [];
    let along = 0;
    path.forEach((p, i) => {
      const nx = path[i + 1] || [2 * p[0] - path[i - 1][0], 2 * p[1] - path[i - 1][1], 2 * p[2] - path[i - 1][2]];
      if (i)
        along += Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]);
      for (const s of [-1, 1]) {
        a.push(...p);
        b.push(...nx);
        c.push(s, along, strength * Math.min(1, i / 2, (path.length - 1 - i) / 2 + 0.2), wide);
      }
      if (i) {
        const k = i * 2;
        ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    });
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a), 3));
    g.setAttribute('aNext', new THREE.BufferAttribute(new Float32Array(b), 3));
    g.setAttribute('aLine', new THREE.BufferAttribute(new Float32Array(c), 4));
    g.setIndex(ix);
    const l = new THREE.Mesh(g, gMat(lineVertex, lineFragment, { uTint: { value: new THREE.Vector3(...tint) } }));
    l.frustumCulled = false;
    glow.add(l);
    trash.push(g);
    return l;
  };
  // what drifts on the clouds: pages in paper lanterns, wicker baskets
  const drift = [], paper = new Pieces(), wicker = new Pieces();
  paper.lathe([[0.55, 0], [0.95, 0.3], [1.05, 0.9], [0.95, 1.5], [0.5, 1.85]], 0, 0, 0, [1.0, 0.62, 0.34], 4, 26);
  for (const y of [0, 1.85])
    paper.lathe([[0.56, y - 0.05], [0.6, y], [0.56, y + 0.05]], 0, 0, 0, [0.06, 0.05, 0.05], 5, 20);
  paper.lathe([[1.5, -0.16], [1.6, -0.02], [1.45, 0.05], [0.1, 0.02]], 0, 0, 0, [0.22, 0.16, 0.10], 5, 26);
  wicker.lathe([[0.1, 0], [0.95, 0.02], [1.25, 0.5], [1.32, 1.0], [1.26, 1.08], [1.1, 1.0]], 0, 0, 0, (p, r) => {
    const k = 0.75 + 0.25 * Math.sin(r * 40);
    return [0.36 * k, 0.26 * k, 0.14 * k];
  }, 5, 26);
  wicker.lathe([[1.15, 1.0], [0.8, 1.22], [0.05, 1.32]], 0, 0, 0, [0.30, 0.10, 0.09], 5, 26);
  wicker.bar([[-1.2, 0.95, 0], [-0.8, 1.9, 0], [0, 2.2, 0], [0.8, 1.9, 0], [1.2, 0.95, 0]], 0.06, [0.25, 0.18, 0.1], 5, 6);
  const pGeo = paper.build(), wGeo = wicker.build();
  for (const [kind, list, geo] of [['page', R.pages, pGeo], ['crate', R.crates, wGeo]])
    (list || []).forEach((p, i) => {
      const mm = solid();
      mm.uniforms.uGlass.value = 0.30;
      const o = add(geo, mm);
      o.position.set(p.x, 0, p.z);
      drift.push({ kind, i, x: p.x, z: p.z, mesh: o, gone: false });
    });
  // the cloud whale: a long body lofted once, drawn only while it is up
  let whale = null;
  if (R.whale) {
    const B = new Pieces(),
      wide = (k) => 3.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + 0.95 * Math.pow(k, 0.72))), 0.8) + 0.12,
      NN = 46,
      col = (p, r, c) => {
        const low = smooth(0.1, -0.5, Math.cos(c * TAU));
        return [0.10 + 0.36 * low, 0.15 + 0.36 * low, 0.23 + 0.32 * low];
      };
    B.grid(Array.from({ length: NN + 1 }, (_, i) => {
      const k = i / NN, w = wide(k);
      return Array.from({ length: 33 }, (_u, j) => {
        const a = j / 32 * TAU, y = Math.cos(a);
        return [Math.sin(a) * w, y * w * (y < 0 ? 0.92 : 0.74) + (y < 0 && k < 0.5 ? 0.07 * Math.sin(a * 30) : 0), -16 + k * 34];
      });
    }), col, 5, { flip: true });
    const fin = (pts, th) => {
      for (const s of [1, -1])
        B.grid(pts.map((row) => row.map(([x, y, z]) => [x, y + s * th, z])), [0.10, 0.15, 0.22], 5, { flip: s > 0 });
    };
    for (const s of [1, -1]) {
      fin([0, 0.25, 0.5, 0.75, 1].map((k) => [0, 0.5, 1].map((e) => [s * (2.6 + k * 7), -1.2 - k * 1.8, -7 + k * 5.5 + e * 2.9 * (1 - 0.75 * k)])), 0.13);
      fin([0, 0.3, 0.6, 1].map((k) => [0, 0.5, 1].map((e) => [s * k * 5.4, 0.25 + 0.5 * k * k, 16.6 + k * 2.3 + e * (3.0 - 2.4 * k)])), 0.10);
    }
    whale = add(B.build(), solid());
    whale.visible = false;
    whale.rotation.order = 'YXZ';
  }
  // stones for collision and for the shadows they lay on the cloud, nearest first
  const solids = [...R.rocks.map((r) => [r.x, r.z, r.r * (r.shape === 2 ? 1.0 : 0.94), r.h]), ...bases.map((b, i) => [...b, i === R.lamps.length && R.great ? 7 : 3.4])];
  return {
    scene, glow, flames, solids, drift, whale, rocks: solids.map((s) => s.slice(0, 3)), rockMesh,
    nearRocks(x, z) {
      const s = [...solids].sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - a[3] - Math.hypot(b[0] - x, b[1] - z) + b[3]);
      U.uRock.value.forEach((v, i) => (s[i] ? v.set(...s[i]) : v.set(0, 0, 0, 0)));
    },
    lampsShown(list) {
      U.uLamp.value.forEach((v, i) => (list[i] ? v.set(...list[i]) : v.set(0, 0, 1, 0)));
      if (list.length > LAMPS)
        console.warn('more lamps than the shaders hold', ROCKS);
    },
    glass(id, k) { if (shells[id]) shells[id].material.uniforms.uGlass.value = k; },
    begin() { n = 0; },
    point(x, y, z, r, g, b, size, kind = 0) {
      if (n >= CAP)
        return;
      pos[n * 3] = x;
      pos[n * 3 + 1] = y;
      pos[n * 3 + 2] = z;
      dat[n * 4] = r;
      dat[n * 4 + 1] = g;
      dat[n * 4 + 2] = b;
      dat[n * 4 + 3] = size;
      kin[n] = kind;
      n++;
    },
    end() {
      pg.setDrawRange(0, n);
      for (const k of ['position', 'aGlow', 'aKind']) pg.attributes[k].needsUpdate = true;
    },
    /** the line between two flames: it sags like a rope, low enough to sail along */
    link(key, a, b, tint = [1.0, 0.62, 0.28]) {
      if (lines.has(key))
        return;
      const A = flames[a], B = flames[b], d = Math.hypot(A[0] - B[0], A[2] - B[2]), sag = Math.min(6, d * 0.03),
        M = Math.max(12, Math.round(d / 9));
      lines.set(key, ribbon(Array.from({ length: M + 1 }, (_, i) => {
        const k = i / M;
        return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - sag * 4 * k * (1 - k), A[2] + (B[2] - A[2]) * k];
      }), 0.42, 1, tint));
    },
    unlink(key) {
      const l = lines.get(key);
      if (l) {
        glow.remove(l);
        l.geometry.dispose();
        lines.delete(key);
      }
    },
    ribbon,
    drop() {
      for (const t of trash) t.dispose();
      scene.removeFromParent();
      glow.removeFromParent();
    },
  };
}
