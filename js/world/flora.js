// Flowers and trees: the seasonal beds in front of the camp, and the formal garden east of
// it with rose bushes, lavender, sunflowers, daisy edgings, a rose arch and cherry trees.
// Each flower is an instanced model built from smooth curved strips (petals, leaves)
// that carry UVs; the flower shader cuts their outlines per pixel and lights them.
import * as THREE from 'three';
import {
  tulipVertex, tulipFragment, cardVertex, cardFragment, flowerDepthFragment, butterflyVertex, butterflyFragment,
  petalVertex, petalFragment,
} from '../shaders/tulip.js';
import { terrainH, insideCabin, insideCamp, underTent, streamX, streamW } from './world.js';
import { GARDEN, CAMP } from '../core/layout.js';
import { bedFlowerAt, bedMiddle, bedWarp, patchTone, driftNoise, BED_STRIPE } from '../core/seasons.js';

/* ---------- mesh builder: position, (kind, open), uv; normals are computed smooth ---------- */
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.x = []; this.petals = 0; }
  get count() { return this.p.length / 3; }
  v(x, y, z, kind, open, u, vv) { this.p.push(x, y, z); this.n.push(kind, open); this.uv.push(u, vv); return this.count - 1; }
  /** a grid over u in [-1,1], v in [0,1] */
  strip(fn, nu, nv, kind, open) {
    const start = this.count;
    for (let j = 0; j < nv; j++) {
      const vv = j / (nv - 1);
      for (let i = 0; i < nu; i++) {
        const u = -1 + (2 * i) / (nu - 1);
        const q = fn(u, vv);
        this.v(q[0], q[1], q[2], kind, open * vv, u, vv);
      }
    }
    for (let j = 0; j < nv - 1; j++) {
      for (let i = 0; i < nu - 1; i++) {
        const a = start + j * nu + i, b = a + 1, c = a + nu, d = c + 1;
        this.x.push(a, b, d, a, d, c);
      }
    }
  }
  /** one petal or leaf growing from the stem axis toward azimuth `a` */
  petal({ a, y0, r0 = 0.01, R, rise, W, curl = 0, prof = 'open', droop = 0, open = 0, kind = 1, nu = 3, nv = 4, broad = false, roll = 0 }) {
    // Nothing on a living plant is evenly spaced or equally long. Every petal and leaf is
    // set a little off its ideal place and size (the same way each time, so far and close-up
    // models agree): this is what stops a bloom looking stamped out from its centre.
    const n = ++this.petals;
    kind += 0.4 * ((n * 0.618034) % 1);              // its own number, for the shader (see aInfo in tulip.js)
    const j1 = (Math.sin(n * 12.9898) * 43758.5453) % 1, j2 = (Math.sin(n * 78.233) * 24634.6345) % 1, j3 = (Math.sin(n * 39.425) * 13758.2931) % 1;
    const wild = kind < 0.5 ? 2.0 : 1.0;
    a += j1 * 0.085 * wild;
    R *= 1 + j2 * 0.075 * wild;
    rise *= 1 + j3 * 0.07;
    W *= 1 + j1 * j2 * 0.12;
    droop += Math.abs(R) * j3 * 0.06 * wild;
    const dx = Math.cos(a), dz = Math.sin(a);
    // 'egg' is the closed goblet of a tulip: widest two fifths of the way up, the tips nearly meeting
    const rOf = prof === 'cup'
      ? (v) => r0 + R * Math.sin(Math.min(v * 2.3, Math.PI))
      : prof === 'egg'
        ? (v) => r0 + R * Math.pow(Math.sin(Math.min(v * 2.62, Math.PI)), 0.75)
        : (v) => r0 + R * Math.pow(v, 0.8);
    // a rose petal is widest near its tip; the others swell in the middle
    const wOf = broad
      ? (v) => W * (0.40 + 0.60 * Math.sin(Math.PI * (0.15 + 0.60 * v)))
      : (v) => W * (0.55 + 0.45 * Math.sin(Math.PI * v));
    this.strip((u, v) => {
      const w = wOf(v);
      // `roll` turns the lip of the petal back outward, as an opened rose does
      const lip = roll * Math.max(0, v - 0.6) * Math.max(0, v - 0.6) * 6.0;
      const r = rOf(v) + curl * u * u * w + lip * W;
      return [dx * r - dz * u * w, y0 + rise * v - droop * v * v - lip * W * 0.5, dz * r + dx * u * w];
    }, nu, nv, kind, open);
  }
  /** the free edge of the petals added since `from` waves in and out like cloth: amp metres at the lip */
  ruffle(from, amp, waves) {
    for (let i = from; i < this.count; i++) {
      const u = this.uv[i * 2], v = this.uv[i * 2 + 1], x = this.p[i * 3], z = this.p[i * 3 + 2], r = Math.hypot(x, z) || 1;
      const w = amp * v * v * (Math.sin(u * waves + from) + 0.6 * Math.sin(u * waves * 1.9 + 2 + from));
      this.p[i * 3] += (x / r) * w * 0.6; this.p[i * 3 + 1] += w; this.p[i * 3 + 2] += (z / r) * w * 0.6;
    }
  }
  /** a stem: several rings up its length, so the shader can bend it into a curve; it tapers toward the top */
  tube(h, r, sides = 5, rings = 5) {
    const start = this.count;
    for (let j = 0; j < rings; j++) {
      const t = j / (rings - 1), rr = r * (1.12 - 0.30 * t);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        this.v(Math.cos(a) * rr, t * h, Math.sin(a) * rr, 0, 0, 0, t * 0.7);
      }
    }
    for (let j = 0; j < rings - 1; j++) {
      for (let s = 0; s < sides; s++) {
        const a = start + j * sides + s, b = start + j * sides + (s + 1) % sides;
        this.x.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
  }
  /** the seed disc of a daisy or sunflower: a low dome around +Y. Its UVs are the position on
      the disc (-1..1), which is what the shader needs to lay the florets out in spirals. */
  dome(cy, r, h, sides = 9, kind = 2, rings = 2) {
    const top = this.v(0, cy + h, 0, kind, 0, 0, 0);
    const start = this.count;
    for (let ri = 1; ri <= rings; ri++) {
      const rr = ri / rings, hh = Math.cos(rr * Math.PI / 2);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        this.v(Math.cos(a) * r * rr, cy + h * hh, Math.sin(a) * r * rr, kind, 0, Math.cos(a) * rr, Math.sin(a) * rr);
      }
    }
    for (let s = 0; s < sides; s++) {
      const a = start + s, b = start + (s + 1) % sides;
      this.x.push(top, b, a);
      for (let ri = 0; ri < rings - 1; ri++) {
        const a0 = a + ri * sides, b0 = b + ri * sides;
        this.x.push(a0, b0, b0 + sides, a0, b0 + sides, a0 + sides);
      }
    }
  }
  /** rigidly move every vertex added since `from` (used to tilt a sunflower's head) */
  transform(from, m) {
    const v = new THREE.Vector3();
    for (let i = from; i < this.count; i++) {
      v.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]).applyMatrix4(m);
      this.p[i * 3] = v.x; this.p[i * 3 + 1] = v.y; this.p[i * 3 + 2] = v.z;
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.n, 2));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.x);
    g.computeVertexNormals();
    return g;
  }
}
const TAU = Math.PI * 2;

/* ---------- species ---------- */
// `fine` builds the close-up version: the same flower with enough facets that the curl of
// a petal is a curve, not a fold. It is only ever drawn for the few flowers beside you.
function tulipGeo(fine) {
  const g = new Geo();
  const nu = fine ? 7 : 3, nv = fine ? 9 : 4;
  g.tube(0.66, 0.0125, fine ? 8 : 5);
  // broad strap leaves that clasp the stem and arch outward, the way a tulip's do
  const ln = fine ? 5 : 3, lv = fine ? 8 : 4;
  g.petal({ kind: 0, a: 0.5, y0: 0.02, R: 0.20, rise: 0.50, W: 0.070, curl: -0.55, droop: 0.10, nu: ln, nv: lv });
  g.petal({ kind: 0, a: 3.4, y0: 0.02, R: 0.17, rise: 0.44, W: 0.062, curl: -0.55, droop: 0.06, nu: ln, nv: lv });
  if (fine) g.petal({ kind: 0, a: 1.9, y0: 0.16, R: 0.11, rise: 0.34, W: 0.040, curl: -0.6, droop: 0.02, nu: ln, nv: lv });
  // six tepals in two whorls of three, overlapping into a goblet
  for (let k = 0; k < 3; k++) {
    g.petal({ a: (k / 3) * TAU, y0: 0.655, r0: 0.010, R: 0.082, rise: 0.300, W: 0.086, curl: -0.62, prof: 'egg', open: 1, nu, nv });
    g.petal({ a: (k / 3) * TAU + TAU / 6, y0: 0.660, r0: 0.008, R: 0.070, rise: 0.292, W: 0.078, curl: -0.62, prof: 'egg', open: 1, nu, nv });
  }
  return g.build();
}
function roseGeo(fine) {
  const g = new Geo();
  g.tube(0.70, 0.0095, fine ? 8 : 5);
  g.petal({ kind: 0, a: 0.3, y0: 0.22, R: 0.14, rise: 0.05, W: 0.042 });
  g.petal({ kind: 0, a: 2.5, y0: 0.38, R: 0.13, rise: 0.05, W: 0.040 });
  g.petal({ kind: 0, a: 4.6, y0: 0.52, R: 0.12, rise: 0.04, W: 0.036 });
  if (!fine) {
    for (let k = 0; k < 5; k++) g.petal({ kind: 3, broad: true, roll: 0.7, a: (k / 5) * TAU, y0: 0.70, r0: 0.016, R: 0.082, rise: 0.105, W: 0.066, curl: 0.15, droop: 0.03, open: 0.3 });
    for (let k = 0; k < 5; k++) g.petal({ kind: 3, broad: true, roll: 0.4, a: (k / 5) * TAU + 0.63, y0: 0.71, r0: 0.012, R: 0.060, rise: 0.145, W: 0.056, curl: -0.3, open: 0.2 });
    for (let k = 0; k < 4; k++) g.petal({ kind: 3, broad: true, a: (k / 4) * TAU + 0.3, y0: 0.72, r0: 0.006, R: 0.038, rise: 0.165, W: 0.044, curl: -0.7, prof: 'egg', open: 0.1 });
    for (let k = 0; k < 3; k++) g.petal({ kind: 3, broad: true, a: (k / 3) * TAU + 1.1, y0: 0.73, r0: 0.003, R: 0.022, rise: 0.165, W: 0.032, curl: -0.9, prof: 'egg', open: 0.05, nv: 3 });
    return g.build();
  }
  // close up: more leaves, sepals, and the real thing: some thirty petals on a spiral, each
  // turned 137.5 degrees from the last. The heart is a furled bud; each petal further out
  // stands a little lower and leans a little more, and only the outermost lay their lips back.
  g.petal({ kind: 0, a: 1.4, y0: 0.30, R: 0.12, rise: 0.06, W: 0.040, nu: 4, nv: 5 });
  g.petal({ kind: 0, a: 3.6, y0: 0.45, R: 0.13, rise: 0.05, W: 0.040, nu: 4, nv: 5 });
  g.petal({ kind: 0, a: 5.6, y0: 0.60, R: 0.10, rise: 0.04, W: 0.034, nu: 4, nv: 5 });
  for (let k = 0; k < 5; k++) g.petal({ kind: 0, a: (k / 5) * TAU + 0.3, y0: 0.695, r0: 0.012, R: 0.050, rise: -0.012, W: 0.012, droop: 0.02, nu: 2, nv: 3 });
  const N = 30;
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1);                         // 0 at the heart .. 1 outermost
    g.petal({
      kind: 3, broad: true, a: k * 2.39996, y0: 0.728 - 0.022 * t, r0: 0.002 + 0.012 * t,
      // the furled heart sits a little below the cup of petals round it, as in a real bloom
      R: 0.014 + 0.030 * t + 0.050 * t * t, rise: 0.105 + 0.110 * t - 0.125 * t * t, W: 0.030 + 0.052 * t,
      curl: -0.95 + 0.85 * t, roll: 0.9 * t * t * t, droop: 0.02 * t * t, prof: t < 0.5 ? 'cup' : 'open',
      open: 0.05 + 0.25 * t, nu: t < 0.3 ? 4 : 6, nv: t < 0.3 ? 5 : 6,
    });
  }
  return g.build();
}
/** lavender: a bush of slim spikes leaning out from one root */
function lavenderGeo(stalks, fine) {
  const g = new Geo();
  for (let st = 0; st < stalks; st++) {
    const from = g.count;
    g.tube(0.56 + (fine ? 0.44 : 0.36), 0.0055, fine ? 4 : 3, fine ? 5 : 2);
    for (let k = 0; k < (fine ? 5 : 2); k++) g.petal({ kind: 0, a: 0.6 + st + k * 2.2, y0: 0.03 + k * 0.03, R: 0.15 - k * 0.008, rise: 0.18, W: fine ? 0.009 : 0.011, nu: 2, nv: fine ? 3 : 2 });
    // the spike: whorls of slim ribbed calyces, close together at the top and with a gap low down, each
    // pointing up and out; close by, small two-lipped flowers stand open here and there among them
    const whorls = fine ? 9 : 6;
    for (let k = 0; k < whorls; k++) {
      const t = k / (whorls - 1), y = 0.54 + (k === 0 ? 0 : 0.075) + 0.33 * Math.pow(t, 0.92), n = fine ? 6 : 3, big = 1 - 0.42 * t;
      for (let j = 0; j < n; j++) {
        const a = k * 0.83 + (j / n) * TAU;
        g.petal({ kind: 1, a, y0: y, r0: 0.004, R: 0.021 * big, rise: 0.040 * big, W: (fine ? 0.0086 : 0.0165) * big, curl: -1.1, nu: 2, nv: fine ? 3 : 2 });
        if (fine && (j * 5 + k * 3) % 7 < 2) g.petal({ kind: 6, a: a + 0.2, y0: y + 0.026 * big, r0: 0.016 * big, R: 0.016, rise: 0.006, W: 0.012, curl: 0.4, nu: 2, nv: 2 });
      }
    }
    if (st > 0) {
      const yaw = (st / (stalks - 1)) * TAU + 0.5 * (st % 2), tilt = 0.16 + 0.12 * (st % 3);
      g.transform(from, new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(1, 0.80 + 0.1 * (st % 3), 1)));
    }
  }
  return g.build();
}
function sunflowerGeo(fine) {
  const g = new Geo();
  g.tube(0.88, 0.021, fine ? 8 : 6);
  // big heart-shaped leaves, drooping under their own weight
  const ln = fine ? 5 : 3, lv = fine ? 6 : 4;
  g.petal({ kind: 0, a: 0.4, y0: 0.22, R: 0.30, rise: 0.07, W: 0.130, droop: 0.10, curl: 0.25, nu: ln, nv: lv });
  g.petal({ kind: 0, a: 2.7, y0: 0.40, R: 0.28, rise: 0.06, W: 0.120, droop: 0.09, curl: 0.25, nu: ln, nv: lv });
  g.petal({ kind: 0, a: 5.0, y0: 0.56, R: 0.24, rise: 0.05, W: 0.100, droop: 0.07, curl: 0.25, nu: ln, nv: lv });
  g.petal({ kind: 0, a: 1.6, y0: 0.70, R: 0.19, rise: 0.04, W: 0.080, droop: 0.05, curl: 0.25, nu: ln, nv: lv });
  const head = g.count;
  // green bracts behind the head, then two rows of rays, then the broad seed disc
  const nb = fine ? 21 : 9;
  for (let k = 0; k < nb; k++) g.petal({ kind: 0, a: (k / nb) * TAU + 0.1, y0: -0.018, r0: 0.07, R: 0.085, rise: -0.004, W: 0.030, nu: 2, nv: 3 });
  const nr = fine ? 17 : 13;
  for (let k = 0; k < nr; k++) g.petal({ kind: 4, a: (k / nr) * TAU, y0: 0, r0: 0.092, R: 0.150, rise: 0.004, W: 0.036, droop: 0.026, curl: 0.5, nu: fine ? 5 : 3, nv: fine ? 5 : 3 });
  for (let k = 0; k < nr; k++) g.petal({ kind: 4, a: ((k + 0.5) / nr) * TAU, y0: 0.006, r0: 0.088, R: 0.118, rise: 0.022, W: 0.032, curl: 0.5, nu: fine ? 5 : 3, nv: fine ? 5 : 3 });
  g.dome(0.004, 0.104, 0.026, fine ? 28 : 12, 2, fine ? 5 : 2);
  // the head nods forward to face the sun
  g.transform(head, new THREE.Matrix4().makeTranslation(0, 0.905, 0.03).multiply(new THREE.Matrix4().makeRotationX(1.13)));
  return g.build();
}
function daisyGeo(fine) {
  const g = new Geo();
  g.tube(0.90, 0.007, fine ? 6 : 4, 6);
  for (let k = 0; k < (fine ? 6 : 3); k++) g.petal({ kind: 0, a: 1.0 + k * 2.4, y0: 0.04 + k * 0.10, R: 0.20 - k * 0.018, rise: 0.09, W: 0.026 - k * 0.002, droop: 0.03, nu: fine ? 4 : 3, nv: fine ? 5 : 3 });
  const head = g.count;
  // two rows of rays, the back row a shade longer; they hang a little as the bloom ages
  const n = fine ? 13 : 9;
  for (let k = 0; k < n; k++) g.petal({ kind: 4, a: (k / n) * TAU, y0: 0, r0: 0.030, R: 0.128, rise: 0.012, W: fine ? 0.020 : 0.026, droop: 0.030, curl: 0.5, nu: fine ? 4 : 3, nv: fine ? 5 : 3 });
  for (let k = 0; k < n; k++) g.petal({ kind: 4, a: ((k + 0.5) / n) * TAU, y0: 0.005, r0: 0.030, R: 0.114, rise: 0.022, W: fine ? 0.018 : 0.024, droop: 0.026, curl: 0.5, nu: fine ? 4 : 3, nv: fine ? 5 : 3 });
  g.dome(0.004, 0.040, 0.026, fine ? 20 : 9, 5, fine ? 4 : 2);
  g.transform(head, new THREE.Matrix4().makeTranslation(0, 0.905, 0).multiply(new THREE.Matrix4().makeRotationX(0.30)));
  return g.build();
}

/** daffodil: six spreading tepals behind a trumpet, the whole head turned to look outward */
function daffodilGeo() {
  const g = new Geo();
  g.tube(0.74, 0.011, 5);
  for (const [a, R, rise] of [[0.4, 0.10, 0.62], [2.3, 0.08, 0.56], [4.4, 0.12, 0.50]]) g.petal({ kind: 0, a, y0: 0.01, R, rise, W: 0.020, curl: -0.4, droop: 0.05, nv: 5 });
  const head = g.count;
  for (let k = 0; k < 6; k++) g.petal({ kind: 4, a: (k / 6) * TAU, y0: 0, r0: 0.018, R: 0.120, rise: 0.018 + 0.012 * (k % 2), W: 0.052, curl: 0.25, nu: 4, nv: 4 });
  // the corona: a flared, frilled cup
  for (let k = 0; k < 7; k++) g.petal({ kind: 1, a: (k / 7) * TAU + 0.2, y0: 0.004, r0: 0.020, R: 0.022, rise: 0.105, W: 0.026, curl: -0.5, roll: 0.5, nu: 3, nv: 5 });
  g.dome(0.01, 0.014, 0.05, 6, 5, 2);
  g.transform(head, new THREE.Matrix4().makeTranslation(0, 0.745, 0.012).multiply(new THREE.Matrix4().makeRotationX(1.25)));
  return g.build();
}
/** field poppy: four tissue-thin petals in a shallow bowl round a dark heart, on a wiry stem */
function poppyGeo(fine) {
  const g = new Geo();
  g.tube(0.80, 0.0055, fine ? 6 : 4, 6);
  for (const [a, y] of fine ? [[0.8, 0.03], [2.1, 0.07], [2.9, 0.12], [4.2, 0.16], [5.0, 0.22], [6.0, 0.28]] : [[0.8, 0.06], [2.9, 0.12], [5.0, 0.20]]) g.petal({ kind: 0, a, y0: y, R: 0.16 - y * 0.2, rise: 0.12, W: 0.022, droop: 0.06, nu: 3, nv: 4 });
  const head = g.count, nu = fine ? 11 : 5, nv = fine ? 9 : 5;
  // two wide petals under two narrower ones, cupped, the lip of each waving in and out like cloth
  for (let k = 0; k < 4; k++) {
    const from = g.count, inner = k > 1;
    g.petal({ kind: 6, broad: true, a: k * Math.PI + (inner ? Math.PI / 2 + 0.15 : 0), y0: inner ? 0.006 : 0, r0: 0.008, R: inner ? 0.082 : 0.098, rise: inner ? 0.098 : 0.080, W: inner ? 0.094 : 0.112, curl: inner ? -0.42 : -0.32, roll: 0.35, open: 0.25, nu, nv });
    g.ruffle(from, 0.013, 7 + k * 2);
  }
  // the green seed box with its flat lid, in a ring of dark stamens
  g.dome(0.004, 0.017, 0.040, fine ? 12 : 7, 2, fine ? 3 : 2);
  if (fine) for (let k = 0; k < 18; k++) g.petal({ kind: 2, a: k * 2.39996, y0: 0.004, r0: 0.012, R: 0.024, rise: 0.034 + 0.008 * (k % 3), W: 0.0024, nu: 2, nv: 3 });
  g.transform(head, new THREE.Matrix4().makeTranslation(0, 0.80, 0).multiply(new THREE.Matrix4().makeRotationX(0.35)));
  // a bud still hanging its head on a side shoot
  const shoot = g.count;
  g.tube(0.30, 0.004, 3, 3);
  g.transform(shoot, new THREE.Matrix4().makeTranslation(0, 0.34, 0.01).multiply(new THREE.Matrix4().makeRotationZ(-0.26)));
  const bud = g.count;
  for (let k = 0; k < 3; k++) g.petal({ kind: 0, a: (k / 3) * TAU, y0: 0, r0: 0.004, R: 0.020, rise: 0.060, W: 0.022, curl: -0.7, prof: 'egg', nu: fine ? 4 : 3, nv: fine ? 6 : 4 });
  g.transform(bud, new THREE.Matrix4().makeTranslation(0.080, 0.63, 0.01).multiply(new THREE.Matrix4().makeRotationZ(-2.5)));
  return g.build();
}
/** cosmos: eight broad rays round a small gold eye, on thin branching stems with thread leaves */
function cosmosGeo(fine) {
  const g = new Geo();
  const bloom = (x, y, z, tilt, yaw, sc) => {
    const from = g.count;
    for (let k = 0; k < 8; k++) g.petal({ kind: 7, a: (k / 8) * TAU, y0: 0.003 * (k % 2), r0: 0.014, R: 0.096 * sc, rise: 0.026, W: 0.040 * sc, droop: 0.022, curl: -0.18, nu: fine ? 7 : 3, nv: fine ? 7 : 4 });
    if (fine) g.ruffle(from, 0.004, 5);
    g.dome(0.003, 0.016 * sc, 0.013, fine ? 16 : 7, 5, fine ? 3 : 2);
    g.transform(from, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(tilt)));
  };
  g.tube(0.92, 0.0052, fine ? 6 : 4, 6);
  // thread leaves in feathery tufts at the joints
  for (let k = 0; k < (fine ? 26 : 9); k++) g.petal({ kind: 0, a: k * 2.4, y0: 0.10 + (fine ? Math.floor(k / 3) * 0.075 : k * 0.07), R: 0.13 - (fine ? k * 0.002 : k * 0.006), rise: 0.05 + 0.02 * (k % 3), W: 0.0045, droop: 0.03, nu: 2, nv: fine ? 4 : 3 });
  bloom(0, 0.925, 0, 0.5, 0, 1);
  // a side shoot carrying a second, smaller flower
  const shoot = g.count;
  g.tube(0.34, 0.005, 3, 3);
  g.transform(shoot, new THREE.Matrix4().makeTranslation(0, 0.50, 0).multiply(new THREE.Matrix4().makeRotationZ(-0.55)));
  bloom(0.18, 0.80, 0, 0.7, 1.6, 0.85);
  // and a third on the other side, lower
  const low = g.count;
  g.tube(0.30, 0.0046, 3, 3);
  g.transform(low, new THREE.Matrix4().makeTranslation(0, 0.40, 0).multiply(new THREE.Matrix4().makeRotationY(2.3)).multiply(new THREE.Matrix4().makeRotationZ(-0.6)));
  bloom(-0.113, 0.655, -0.126, 0.6, 3.9, 0.74);
  return g.build();
}
/** garden chrysanthemum: a low bush, each stem ending in a pompon of rays laid in tiers */
function mumGeo(fine) {
  const g = new Geo();
  for (let st = 0; st < 4; st++) {
    const from = g.count, h = 0.62 + 0.10 * (st % 3);
    g.tube(h, 0.010, 4, 4);
    for (let k = 0; k < 4; k++) g.petal({ kind: 0, a: k * 2.2 + st, y0: 0.10 + k * 0.12, R: 0.10, rise: 0.04, W: 0.036, droop: 0.03, nv: 3 });
    for (const [n, R, rise, y] of fine
      ? [[17, 0.076, -0.010, 0], [17, 0.074, 0.012, 0.004], [16, 0.066, 0.030, 0.009], [14, 0.054, 0.044, 0.014], [12, 0.040, 0.052, 0.018], [9, 0.024, 0.052, 0.022], [6, 0.011, 0.046, 0.026]]
      : [[12, 0.078, 0.004, 0], [11, 0.066, 0.030, 0.008], [9, 0.046, 0.048, 0.014], [6, 0.024, 0.054, 0.018]]) {
      for (let k = 0; k < n; k++) g.petal({ kind: 4, a: (k / n) * TAU + R * 20, y0: h + y, r0: 0.006, R, rise, W: fine ? 0.0125 : 0.019, curl: -0.6, prof: rise > 0.04 ? 'egg' : 'open', nu: 2, nv: fine ? 3 : 2 });
    }
    if (st > 0) g.transform(from, new THREE.Matrix4().makeRotationY((st / 3) * TAU + 0.4).multiply(new THREE.Matrix4().makeRotationZ(0.36 + 0.07 * st)));
  }
  return g.build();
}
/** snowdrops: a clump of short arching stems, each hanging one white bell */
function snowdropGeo() {
  const g = new Geo();
  for (let st = 0; st < 3; st++) {
    const from = g.count;
    g.tube(0.72, 0.010, 4, 4);
    g.petal({ kind: 0, a: 0.6, y0: 0.0, R: 0.07, rise: 0.56, W: 0.026, curl: -0.3, droop: 0.04, nv: 4 });
    g.petal({ kind: 0, a: 3.5, y0: 0.0, R: 0.09, rise: 0.48, W: 0.024, curl: -0.3, droop: 0.06, nv: 4 });
    const bell = g.count;
    for (let k = 0; k < 3; k++) g.petal({ kind: 1, a: (k / 3) * TAU, y0: 0.02, r0: 0.012, R: 0.052, rise: 0.210, W: 0.062, curl: -0.5, prof: 'egg', nu: 4, nv: 5 });
    for (let k = 0; k < 3; k++) g.petal({ kind: 1, a: (k / 3) * TAU + TAU / 6, y0: 0.02, r0: 0.008, R: 0.024, rise: 0.110, W: 0.034, curl: -0.6, prof: 'egg', nv: 4 });
    // the bell hangs from the crook at the top of the stem
    g.transform(bell, new THREE.Matrix4().makeTranslation(0.05, 0.735, 0).multiply(new THREE.Matrix4().makeRotationZ(-2.55)));
    if (st > 0) g.transform(from, new THREE.Matrix4().makeRotationY(st * 2.3).multiply(new THREE.Matrix4().makeRotationZ(0.22 + 0.10 * st)).multiply(new THREE.Matrix4().makeScale(1, 0.82 + 0.1 * st, 1)));
  }
  return g.build();
}

/** grape hyacinth: a clump of short spikes, each packed with tiny closed bells, among strap leaves */
function muscariGeo(fine) {
  const rings = fine ? 7 : 4, round = fine ? 3 : 2, nv = fine ? 3 : 2;
  const g = new Geo();
  for (let st = 0; st < 4; st++) {
    const from = g.count, h = 0.15 + 0.03 * (st % 3);
    g.tube(h, 0.006, fine ? 4 : 3, fine ? 3 : 2);
    g.petal({ kind: 0, a: 0.9 + st * 1.7, y0: 0.0, R: 0.09, rise: 0.10, W: 0.010, droop: 0.05, nu: 2, nv: fine ? 4 : 2 });
    // bells crowd the top of the stalk, the largest at the bottom
    // (from afar: fewer, larger ones, the same spike in the same colour)
    for (let k = 0; k < rings; k++) {
      const t = k * 6 / (rings - 1), y = h * 0.52 + t * h * 0.075, R = 0.014 * (1 - t * 0.09), big = 7 / rings;
      for (let j = 0; j < round; j++) g.petal({ kind: 1, a: k * 1.3 + (j / round) * TAU, y0: y, r0: 0.004, R, rise: 0.020 * big, W: 0.016 * (3 / round), curl: -0.6, prof: 'egg', nu: 2, nv });
    }
    if (st > 0) g.transform(from, new THREE.Matrix4().makeRotationY(st * 2.1).multiply(new THREE.Matrix4().makeTranslation(0.035 * st, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(0.10 * st)));
  }
  return g.build();
}
/** winter heath: a low dense mound of wiry shoots, dark needle leaves all along them and the
    top third crowded with small urn flowers */
function heatherGeo() {
  const g = new Geo();
  for (let st = 0; st < 8; st++) {
    const from = g.count;
    g.tube(0.55, 0.008, 3, 2);
    for (let k = 0; k < 4; k++) g.petal({ kind: 0, a: k * 2.3 + st, y0: 0.04 + k * 0.05, R: 0.045, rise: 0.035, W: 0.012, nu: 2, nv: 2 });
    for (let k = 0; k < 8; k++) {
      const y = 0.26 + k * 0.038, R = 0.042 * (1 - k * 0.055);
      for (let j = 0; j < 3; j++) g.petal({ a: k * 1.1 + (j / 3) * TAU, y0: y, r0: 0.008, R, rise: 0.022, W: 0.036, curl: -0.5, prof: 'egg', nu: 2, nv: 2 });
    }
    const yaw = (st / 8) * TAU + 0.3, tilt = st === 0 ? 0.08 : 0.45 + 0.35 * ((st * 7) % 4) / 3;
    g.transform(from, new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(1, 0.70 + 0.12 * (st % 3), 1)));
  }
  return g.build();
}

/* ---------- instancing ---------- */
// Flowers within `lod` metres of the camera (the tier's `flowerLod`; 0: never) swap to their
// close-up model. Both models share the same instance buffers; each one's vertex shader drops the
// flowers that belong to the other, so nothing is ever drawn twice.

/** the uniforms one planting shares between its meshes: how far up it is, and its tint */
const planting = () => ({ uGrow: { value: 1 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) } });

function flowerMaterial(shared, plant, side, lod) {
  const defines = {};
  if (lod) defines[side] = lod.toFixed(1);
  return new THREE.ShaderMaterial({
    vertexShader: tulipVertex,
    fragmentShader: tulipFragment,
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    defines,
    uniforms: {
      ...shared.light,
      ...plant,
      uTime: shared.uTime,
      uDay: shared.uDay,
      uAmb: shared.uAmb,
      uSunCol: shared.uSunCol,
      uSunDir: shared.uSunDir,
      uAuroraTint: shared.uAuroraTint,
      uCabinLight: shared.uCabinLight,
      uFireLight: shared.uFireLight, uLampLight: shared.uLampLight,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
    },
  });
}
// What a planting leaves in the sun's shadow map: its depth, cut to the same outlines and
// grown to the same height. The map is only redrawn when the sun or the season moves.
function depthMaterial(shared, plant) {
  return new THREE.ShaderMaterial({
    vertexShader: tulipVertex,
    fragmentShader: flowerDepthFragment,
    side: THREE.DoubleSide,
    defines: { DEPTH_ONLY: '' },
    // the wind is held still here: the map is only redrawn now and then, and a shadow caught in a
    // different gust each time would jump about between redraws instead of sliding with the sun
    uniforms: { ...shared.light, ...plant, uTime: { value: 0 }, uDay: { value: 1 }, uSunDir: shared.uSunDir },
  });
}

// A planting is cut into square plots, one mesh each, so that three.js can leave out whole plots
// that are off screen (or outside the sun's shadow camera) before the GPU sees a vertex. Measured
// in the garden on the 780M: the flowers' cost was nearly all vertex work (it hardly changed at
// half resolution), some 23 million vertices a frame in spring, most of them for plants behind
// the viewer or, for the close-up models, further away than their reach and thrown out one vertex
// at a time. THREE.BatchedMesh (per-plant culling) was tried on two plantings and was no faster.
const PLOT = 12;          // metres, far models
const PLOT_NEAR = 5;      // close-up models: only the few plots round the viewer are drawn at all

function instanceAttributes(list) {
  const n = list.length;
  const off = new Float32Array(n * 3), par = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let maxH = 0;
  list.forEach((f, i) => {
    off[i * 3] = f.x; off[i * 3 + 1] = f.y; off[i * 3 + 2] = f.z;
    par[i * 3] = f.h; par[i * 3 + 1] = f.yaw; par[i * 3 + 2] = f.seed;
    col[i * 3] = f.c[0]; col[i * 3 + 1] = f.c[1]; col[i * 3 + 2] = f.c[2];
    maxH = Math.max(maxH, f.h);
  });
  return { n, off, par, col, maxH };
}
/**
 * The plants of one planting sorted into plots of `size` metres (in their original order inside
 * each plot, so thinning a plot by its count still thins evenly). Each plot gets its own instance
 * buffers and a bounding sphere that holds every plant in it, standing and leaning.
 */
function plots(inst, size) {
  const bins = new Map();
  for (let i = 0; i < inst.n; i++) {
    const key = `${Math.floor(inst.off[i * 3] / size)},${Math.floor(inst.off[i * 3 + 2] / size)}`;
    let b = bins.get(key);
    if (!b) bins.set(key, (b = []));
    b.push(i);
  }
  const out = [];
  for (const idx of bins.values()) {
    const n = idx.length;
    const off = new Float32Array(n * 3), par = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    idx.forEach((s, j) => {
      for (let c = 0; c < 3; c++) {
        off[j * 3 + c] = inst.off[s * 3 + c]; par[j * 3 + c] = inst.par[s * 3 + c]; col[j * 3 + c] = inst.col[s * 3 + c];
      }
      lo.min(_v.set(off[j * 3], off[j * 3 + 1], off[j * 3 + 2]));
      hi.max(_v);
    });
    const centre = lo.clone().add(hi).multiplyScalar(0.5);
    centre.y += inst.maxH * 0.5;
    const radius = hi.clone().sub(lo).length() * 0.5 + inst.maxH * 1.3 + 0.3;
    out.push({
      n, sphere: new THREE.Sphere(centre, radius),
      aOffset: new THREE.InstancedBufferAttribute(off, 3),
      aParams: new THREE.InstancedBufferAttribute(par, 3),
      aColor: new THREE.InstancedBufferAttribute(col, 3),
    });
  }
  return out;
}
const _v = new THREE.Vector3();
function instanced(geometry, material, plot, caster) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = geometry.index;
  for (const name of ['position', 'normal', 'aInfo', 'aUv']) geo.setAttribute(name, geometry.attributes[name]);
  geo.setAttribute('aOffset', plot.aOffset);
  geo.setAttribute('aParams', plot.aParams);
  geo.setAttribute('aColor', plot.aColor);
  geo.instanceCount = plot.n;
  geo.boundingSphere = plot.sphere;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = true;            // by the plot's sphere: in the view and in the sun's shadow camera
  if (caster) { mesh.castShadow = true; mesh.customDepthMaterial = caster; }
  return mesh;
}
/**
 * One planting: a species set out at the places in `list`. Returns its meshes (a far model,
 * plus a close-up model when `lod` is on, each cut into plots) and the uniforms that grow and
 * tint it. A close-up plot carries `userData.near` (its sphere): main.js shows it only while the
 * viewer is within reach of it.
 */
function plant(shared, makeGeo, list, lod) {
  const u = planting();
  const inst = instanceAttributes(list);
  const caster = shared.flowerShadows ? depthMaterial(shared, u) : null;
  // the far model casts for both, so its plots are never hidden for being near
  const farGeo = makeGeo(false), farMat = flowerMaterial(shared, u, 'LOD_FAR', lod);
  const meshes = plots(inst, PLOT).map((p) => instanced(farGeo, farMat, p, caster));
  if (lod) {
    const nearGeo = makeGeo(true), nearMat = flowerMaterial(shared, u, 'LOD_NEAR', lod);
    for (const p of plots(inst, PLOT_NEAR)) {
      const m = instanced(nearGeo, nearMat, p);
      m.userData.near = p.sphere;
      meshes.push(m);
    }
  }
  return { meshes, u };
}

/* ---------- cherry trees ---------- */
/**
 * Thousands of small blossom (or leaf) cards; `u` holds the season's scale, shape and colours.
 * Each entry is [x, y, z, size, shade, nx, ny, nz]: shade 0 deep in the crown .. 1 in the light,
 * n the way the spray faces (optional). With `cross` every spray gets a second card standing
 * across the first, so it has body seen from the side too.
 */
function cards(shared, list, u, cross = false) {
  if (cross) {
    const more = [];
    for (const c of list) {
      const nx = c[5] || 0, nz = c[7] || 0, l = Math.hypot(nx, nz);
      // across the first card: turned a quarter round the vertical, and tipped up a little
      more.push([c[0] + (Math.random() - 0.5) * 0.06, c[1] + (Math.random() - 0.5) * 0.06, c[2] + (Math.random() - 0.5) * 0.06, c[3] * 0.88, c[4],
        l > 1e-3 ? -nz / l * 0.8 : 0, 0.35, l > 1e-3 ? nx / l * 0.8 : 0]);
    }
    list = list.concat(more);
  }
  const n = list.length;
  const off = new Float32Array(n * 3), seed = new Float32Array(n * 4), shade = new Float32Array(n), nrm = new Float32Array(n * 3);
  list.forEach((c, i) => {
    off[i * 3] = c[0]; off[i * 3 + 1] = c[1]; off[i * 3 + 2] = c[2];
    seed[i * 4] = Math.random(); seed[i * 4 + 1] = c[3]; seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random();
    shade[i] = c[4] === undefined ? 1 : c[4];
    nrm[i * 3] = c[5] || 0; nrm[i * 3 + 1] = c[6] || 0; nrm[i * 3 + 2] = c[7] || 0;
  });
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  geo.setAttribute('aShade', new THREE.InstancedBufferAttribute(shade, 1));
  geo.setAttribute('aNrm', new THREE.InstancedBufferAttribute(nrm, 3));
  geo.instanceCount = n;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: cardVertex,
    fragmentShader: cardFragment,
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    uniforms: {
      ...u,
      uTime: shared.uTime,
      uAmb: shared.uAmb,
      uSunCol: shared.uSunCol,
      uSunDir: shared.uSunDir,
      uAuroraTint: shared.uAuroraTint,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
    },
  }));
  mesh.frustumCulled = false;
  // crowns and clipped box balls cast into the sun's shadow map too, through the same cut-outs
  if (shared.flowerShadows) {
    mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.ShaderMaterial({
      vertexShader: cardVertex, fragmentShader: cardFragment, side: THREE.DoubleSide,
      defines: { DEPTH_ONLY: '' }, uniforms: { ...mesh.material.uniforms, uTime: { value: 0 } },   // still air, as above
    });
  }
  return mesh;
}
const crownUniforms = (leaf) => ({
  uScale: { value: 1 }, uLeaf: { value: leaf },
  uColA: { value: new THREE.Vector3(0.66, 0.30, 0.42) }, uColB: { value: new THREE.Vector3(0.84, 0.66, 0.72) },
});

/** cherry bark: dark, satiny, ringed with pale lenticels */
function cherryBark(rng) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#4a3029';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? '18,10,8' : '120,84,70'},${0.10 + rng() * 0.22})`;
    g.fillRect(rng() * 128, rng() * 128, 6 + rng() * 34, 1 + rng() * 2);
  }
  for (let i = 0; i < 46; i++) {
    g.fillStyle = `rgba(190,160,140,${0.25 + rng() * 0.3})`;
    g.fillRect(rng() * 128, rng() * 128, 5 + rng() * 14, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Grow one cherry tree: a short leaning trunk that breaks into four scaffold limbs, each
 * forking twice more, every limb curved and tapering. Returns the wood as one geometry (in
 * the tree's own frame) and the points along the outer twigs where sprays of blossom hang.
 */
function growCherry(rng) {
  const pos = [], uv = [], idx = [];
  const sprays = [];                               // [x, y, z, weight]
  const SIDES = 7, RINGS = 6;
  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3(), bin = new THREE.Vector3();
  const limb = (p0, dir, len, r0, depth) => {
    // a gentle S: out along `dir`, lifting first, then weighed down toward the tip
    const side = new THREE.Vector3(rng() - 0.5, 0, rng() - 0.5).normalize();
    const p1 = p0.clone().addScaledVector(dir, len * 0.5).addScaledVector(side, len * 0.12).add(new THREE.Vector3(0, len * 0.08, 0));
    const p2 = p0.clone().addScaledVector(dir, len).add(new THREE.Vector3(0, -len * 0.10 * depth, 0));
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const r1 = r0 * (depth === 0 ? 0.72 : 0.55);
    const start = pos.length / 3;
    for (let j = 0; j <= RINGS; j++) {
      const t = j / RINGS;
      const c = curve.getPoint(t), tan = curve.getTangent(t);
      nrm.set(tan.z, 0, -tan.x);
      if (nrm.lengthSq() < 1e-4) nrm.set(1, 0, 0);
      nrm.normalize();
      bin.crossVectors(tan, nrm).normalize();
      // the trunk flares where it meets the ground
      const r = (r0 + (r1 - r0) * t) * (depth === 0 ? 1 + 0.6 * Math.pow(1 - t, 4) : 1);
      for (let s = 0; s <= SIDES; s++) {
        const a = (s / SIDES) * TAU;
        tmp.copy(c).addScaledVector(nrm, Math.cos(a) * r).addScaledVector(bin, Math.sin(a) * r);
        pos.push(tmp.x, tmp.y, tmp.z);
        uv.push((s / SIDES) * Math.max(1, Math.round(r0 * 12)), t * len * 1.6);
      }
    }
    for (let j = 0; j < RINGS; j++) {
      for (let s = 0; s < SIDES; s++) {
        const a = start + j * (SIDES + 1) + s, b = a + 1, c = a + SIDES + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    if (depth >= 2) for (let k = 0, n = depth === 2 ? 3 : 5; k < n; k++) sprays.push([...curve.getPoint(0.30 + 0.70 * (k / (n - 1))).toArray(), depth === 3 ? 1 : 0.6]);
    if (depth >= 3) return;
    const kids = depth === 0 ? 4 : 3, turn = rng() * TAU;
    for (let k = 0; k < kids; k++) {
      const a = turn + (k / kids) * TAU + (rng() - 0.5) * 0.6;
      // scaffold limbs reach out wide and a little up; the forks after them spread and droop
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const child = depth === 0
        ? out.multiplyScalar(0.80).add(new THREE.Vector3(0, 0.62, 0))
        : dir.clone().multiplyScalar(0.62).addScaledVector(out, 0.62).add(new THREE.Vector3(0, 0.10 - 0.10 * depth, 0));
      // forks leave the parent near its end, not all from one point
      const from = curve.getPoint(depth === 0 ? 0.86 + 0.14 * (k / kids) : 0.62 + 0.38 * (k / (kids - 1)));
      limb(from, child.normalize(), len * (depth === 0 ? 0.98 : 0.66 + rng() * 0.12), r1 * (depth === 0 ? 0.62 : 0.80), depth + 1);
    }
  };
  limb(new THREE.Vector3(0, -0.15, 0), new THREE.Vector3((rng() - 0.5) * 0.22, 1, (rng() - 0.5) * 0.22).normalize(), 2.25, 0.20, 0);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, sprays };
}

const TULIPS = [
  [0.86, 0.04, 0.05], [0.98, 0.70, 0.05], [0.95, 0.28, 0.46], [0.42, 0.10, 0.62],
  [0.92, 0.88, 0.80], [0.98, 0.36, 0.04], [0.80, 0.06, 0.22], [1.00, 0.86, 0.30],
];
// crimson, old-rose pink, cream, yellow, salmon, deep red
const ROSES = [[0.78, 0.03, 0.07], [0.92, 0.22, 0.38], [0.96, 0.88, 0.74], [0.98, 0.74, 0.16], [0.98, 0.46, 0.32], [0.50, 0.015, 0.08]];
const LAVENDERS = [[0.44, 0.28, 0.86], [0.36, 0.26, 0.80], [0.56, 0.36, 0.88], [0.40, 0.22, 0.70]];
// cúc hoạ mi is white with a yellow eye; a bed here and there is planted pink or gold
const DAFFODILS = [[1.00, 0.80, 0.06], [1.00, 0.86, 0.22], [0.99, 0.93, 0.62], [1.00, 0.70, 0.04]];
const POPPIES = [[0.90, 0.07, 0.03], [0.95, 0.16, 0.04], [0.84, 0.04, 0.05], [0.98, 0.36, 0.10]];
const COSMOS = [[0.92, 0.40, 0.63], [0.78, 0.13, 0.43], [0.93, 0.58, 0.76], [0.58, 0.05, 0.20], [0.90, 0.87, 0.87]];
const MUMS = [[0.99, 0.74, 0.05], [0.86, 0.36, 0.06], [0.97, 0.92, 0.70], [0.74, 0.30, 0.52], [0.99, 0.82, 0.16]];
const SNOWDROP = [0.93, 0.95, 0.92];
// grape hyacinth: cobalt to violet-blue, now and then white; winter heath: rose, magenta, white
const MUSCARI = [[0.16, 0.20, 0.78], [0.22, 0.24, 0.86], [0.30, 0.22, 0.80], [0.14, 0.16, 0.66], [0.90, 0.92, 0.95]];
const HEATHERS = [[0.86, 0.30, 0.56], [0.74, 0.16, 0.46], [0.92, 0.52, 0.70], [0.95, 0.92, 0.94]];
const DAISIES = [[0.96, 0.96, 0.92], [0.96, 0.96, 0.92], [0.96, 0.96, 0.92], [0.96, 0.62, 0.76], [0.98, 0.88, 0.40]];

export const GARDEN_TREES = [[GARDEN.x, GARDEN.z], [GARDEN.x - 5.5, GARDEN.z + 9.5], [GARDEN.x + 10, GARDEN.z - 1.5]];
export const GARDEN_ARCH = { x: GARDEN.x - 8.5, z: GARDEN.z };
export const GARDEN_BENCH = { x: GARDEN.x - 1.6, z: GARDEN.z + 1.7, yaw: -1.75 };   // its back to the cherry trunk, looking west down the walk to the arch

/* ---------- the flower walk: the approach to the arch, the arch itself, the foot of the trees ---------- */
// The way into the garden is the part everyone sees first, so it is planted to overflow in
// every season: deep borders both sides of the walk from the camp to the rose arch, a
// crescent of flowers in front of the arch, and a carpet round the foot of each cherry tree.
// Every place carries a plant in all four seasons. Low kinds edge the walk, taller ones
// stand behind them in drifts.
const WALK_A = [3.0, 9.5];
const WALK_B = [GARDEN.x - 7.0, GARDEN.z];
function segDist(x, z, a, b) {
  const bx = b[0] - a[0], bz = b[1] - a[1], px = x - a[0], pz = z - a[1];
  const t = Math.max(0, Math.min(1, (px * bx + pz * bz) / (bx * bx + bz * bz)));
  return [Math.hypot(px - bx * t, pz - bz * t), t];
}
/** on a gravel walk of the garden (the same shapes the ground shader draws) */
function onWalk(x, z, margin = 0) {
  const gx = x - GARDEN.x, gz = z - GARDEN.z, r = Math.hypot(gx, gz);
  if (Math.abs(r - 2.75) < 0.85 + margin || Math.abs(r - 7.0) < 0.9 + margin) return true;
  if (r < 7.4 + margin && Math.min(Math.abs(gx), Math.abs(gz)) < 0.85 + margin) return true;
  return segDist(x, z, WALK_A, WALK_B)[0] < 1.0 + margin;
}
/** the bench in its own frame: [along the seat, forward from it] */
function benchLocal(x, z) {
  const dx = x - GARDEN_BENCH.x, dz = z - GARDEN_BENCH.z, c = Math.cos(GARDEN_BENCH.yaw), s = Math.sin(GARDEN_BENCH.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
/** a point given in the bench's frame, in the world */
function benchWorld(lx, lz) {
  const c = Math.cos(GARDEN_BENCH.yaw), s = Math.sin(GARDEN_BENCH.yaw);
  return [GARDEN_BENCH.x + lx * c + lz * s, GARDEN_BENCH.z - lx * s + lz * c];
}
export const BENCH_LANTERN = [1.42, 0.10];            // beside the right arm of the bench, in its frame
export const BENCH_NOOK = 2.5;
/** the nook round the bench: flowers to both ends and behind it; the seat, the feet and the view kept clear */
function benchNook(x, z) {
  const r = Math.hypot(x - GARDEN_BENCH.x, z - GARDEN_BENCH.z);
  if (r > BENCH_NOOK) return -1;
  const [lx, lz] = benchLocal(x, z);
  if (Math.abs(lx) < 1.12 && lz > -0.50 && lz < 1.25) return 0;            // the seat and where your feet go
  if (lz >= 1.25 && Math.abs(lx) < 0.45) return 0;                          // a narrow way up to it through the flowers
  if (Math.hypot(lx - BENCH_LANTERN[0], lz - BENCH_LANTERN[1]) < 0.30) return 0;
  return 0.62 + 0.36 * (1 - r / BENCH_NOOK);                                // low kinds hug the bench
}
/** where the flower walk is planted: 0 outside, else how close to its edge (1 = right by the walk) */
function walkBed(x, z) {
  const nook = benchNook(x, z);
  if (nook >= 0) return nook;
  if (onWalk(x, z)) return 0;
  const ax = GARDEN_ARCH.x, cz = GARDEN.z;
  // borders along the walk to the arch
  const [d, t] = segDist(x, z, WALK_A, WALK_B);
  if (t > 0.12 && d < 4.6 && x < ax - 0.7) return Math.max(0.02, 1 - (d - 1.0) / 3.6);
  // the crescent in front of the arch and the run of the rose borders
  if (x > ax - 4.6 && x < ax - 0.7 && Math.abs(z - cz) < 10.5) return Math.max(0.02, 1 - (ax - 0.7 - x) / 3.9);
  // a carpet round the foot of each cherry tree
  for (const [tx, tz] of GARDEN_TREES) {
    const r = Math.hypot(x - tx, z - tz);
    if (r <= 0.75) return 0;                                                  // the trunk
    if (r < (tx === GARDEN.x ? 2.05 : 2.6)) return 0.9;
  }
  // The rest of the garden's open ground is planted too (a bare garden read as unfinished,
  // a lawn with a few beds): low kinds under the roses of the ring bed, and wide drifts of the
  // same four-season mix everywhere outside the ring that is not a walk, the lavender block or
  // the sunflower field. Low kinds edge the walks there as well.
  const gx = x - GARDEN.x, gz = z - GARDEN.z, r = Math.hypot(gx, gz);
  if (Math.abs(gx) > GARDEN.hx - 0.6 || Math.abs(gz) > GARDEN.hz - 0.6) return 0;
  if (r > 3.6 && r < 6.1) return 0.95;                                       // under the roses
  if (r < 8.7) return 0;                                                      // the daisy edging and the walks round the ring
  if (gx > 2.1 && gx < 17.9 && gz > 4.2 && gz < 15.7) return 0;              // the lavender block
  if (gx > 4.0 && gx < 19.0 && gz > -16.0 && gz < -4.1) return 0;           // the sunflower field
  if (x > ax - 0.6 && x < ax + 1.4 && Math.abs(z - cz) < 2.0) return 0;      // under the arch
  // outside the ring: beds that curve with it, with ribbons of mown grass between them. Each bed
  // is low at both edges and tall down its middle, so every flower in it can be seen from the grass
  const e = r - LAWN_IN - 0.35 * Math.sin(Math.atan2(gz, gx) * 5 + 1.3);
  if (e < 0) return 0;
  const s = e % (BED_WIDE + LAWN_WIDE);
  if (s > BED_WIDE) return 0;
  return 1 - Math.min(s, BED_WIDE - s) / 2.4;
}
const LAWN_IN = 9.7;        // the first ribbon of grass runs from the daisy edging out to here
const BED_WIDE = 3.7;
const LAWN_WIDE = 1.25;
// Season by season, in three tiers from the edge back: a low edging, the middle, and the tall
// kinds behind. A tier with two kinds changes from one to the other in long drifts.
const WALK_PLAN = [
  { edge: ['muscari'], mid: ['tulip', 'daffodil'], back: ['tulip'] },
  { edge: ['lavender'], mid: ['poppy', 'lavender'], back: ['cosmos'] },
  { edge: ['mum'], mid: ['daisy', 'mum'], back: ['cosmos', 'daisy'] },
  { edge: ['heather'], mid: ['snowdrop', 'heather'], back: ['heather', 'snowdrop'] },
];
function walkKind(season, x, z, near) {
  const plan = WALK_PLAN[season];
  const e = near + 0.10 * (driftNoise(x * 0.5, z * 0.5 + 9) - 0.5);        // the tiers' borders wander a little
  const tier = e > 0.80 ? plan.edge : e > 0.44 ? plan.mid : plan.back;
  return tier[driftNoise(x * 0.17 + season * 13, z * 0.17 + 5) < 0.56 ? 0 : tier.length - 1];
}
/** the kind in flower on the flower walk at a point in season 0..3, or '' (the flower book asks) */
export function walkFlowerAt(season, x, z) {
  const near = walkBed(x, z);
  return near > 0 ? walkKind(season, x, z, near) : '';
}
/** the garden bench: within reach of it */
export const nearBench = (x, z, r = 1.6) => Math.hypot(x - GARDEN_BENCH.x, z - GARDEN_BENCH.z) < r;

/* ---------- the beds in front of the camp: winding ribbons planted in drifts ---------- */
// The same ground is replanted through the year. Where each kind grows is decided by
// bedFlowerAt() in seasons.js (the flower book asks the same function): a low kind edges
// each bed in broken runs, the middle carries long drifts of taller kinds, damp-loving ones
// down toward the stream and sun-lovers up by the camp. Clipped evergreens and a few mossy
// stones sit among the beds, so from the hill the slope reads as a planted garden and not
// as ruled stripes. Returns the group; its userData.grow maps planting names (see GROW in
// seasons.js) to their uniforms.
export function createBeds(shared, rng, count, lod) {
  const ROW = 0.44;
  const P = { tulip: [], daffodil: [], muscari: [], lavender: [], poppy: [], cosmos: [], daisy: [], mum: [], snowdrop: [], heather: [] };
  let guard = 0, placed = 0;
  while (placed < count && guard++ < count * 8) {
    const dist = 4.5 + 60 * Math.pow(rng(), 1.2);
    const z = 8 - dist + (rng() - 0.5) * 0.30;
    // rows follow the winding bed, a little irregular as hand planting is
    const w = bedWarp(z);
    let xw = (rng() - 0.5) * 2 * (9 + dist * 1.55);
    xw = Math.round(xw / ROW) * ROW + (rng() - 0.5) * 0.14;
    const x = xw - w;
    if (bedMiddle(x, z) < 0) continue;                           // grassy aisle between beds
    if (insideCabin(x, z, 1.4) || insideCamp(x, z)) continue;
    if (Math.hypot(x - CAMP.fire.x, z - CAMP.fire.z) < 3.6) continue;
    if (Math.hypot(x, z - 8) < 3.2) continue;                    // where you stand
    if (x > 10.5 && z > -7) continue;                            // the flower garden begins here
    if (z < -26 && Math.abs(x - streamX(z)) < streamW(z) + 1.4) continue;   // nothing in the stream or on its pebbles
    const far = 1 + Math.min(1, dist / 62) * 0.8;
    const tone = 0.84 + rng() * 0.32;
    const pt = patchTone(x, z);                                  // one colour to a drift, mostly
    const pickC = (list) => list[Math.floor((rng() < 0.82 ? pt : rng()) * list.length * 0.999)];
    const at = (h, c) => ({ x, y: terrainH(x, z) - 0.02, z, h: h * far, yaw: rng() * TAU, seed: rng(), c: [c[0] * tone, c[1] * tone, c[2] * tone] });
    const i = placed++;
    // spring: every place has its bulb
    const sp = bedFlowerAt(0, x, z);
    if (sp === 'tulip') P.tulip.push(at(0.46 + rng() * 0.20, pickC(TULIPS)));
    else if (sp === 'daffodil') P.daffodil.push(at(0.40 + rng() * 0.16, pickC(DAFFODILS)));
    else P.muscari.push(at(0.85 + rng() * 0.35, pickC(MUSCARI)));
    // the other seasons use the same places; bushy kinds take more room, so fewer of them
    const su = bedFlowerAt(1, x, z);
    if (su === 'lavender' && i % 2 === 0) P.lavender.push(at(0.50 + rng() * 0.16, pickC(LAVENDERS)));
    if (su === 'poppy' && i % 3 !== 2) P.poppy.push(at(0.50 + rng() * 0.26, POPPIES[Math.floor(rng() * POPPIES.length)]));
    if (su === 'cosmos' && i % 3 !== 1) P.cosmos.push(at(0.72 + rng() * 0.32, pickC(COSMOS)));
    const au = bedFlowerAt(2, x, z);
    if (au === 'daisy' && i % 2 === 0) P.daisy.push(at(0.56 + rng() * 0.22, DAISIES[rng() < 0.85 ? 0 : 3 + Math.floor(rng() * 2)]));
    if (au === 'cosmos' && i % 3 === 0) P.cosmos.push(at(0.70 + rng() * 0.30, pickC(COSMOS)));
    if (au === 'mum' && i % 2 === 1) P.mum.push(at(0.42 + rng() * 0.14, pickC(MUMS)));
    const wi = bedFlowerAt(3, x, z);
    // snowdrops come up in drifts, not rows
    if (wi === 'snowdrop') P.snowdrop.push({ ...at(0.24 + rng() * 0.08, SNOWDROP), x: x + (rng() - 0.5) * 0.5 });
    if (wi === 'heather' && i % 3 !== 2) P.heather.push(at(0.55 + rng() * 0.20, pickC(HEATHERS)));
  }
  // nothing grows inside the tent: its corners reach a little past the round clearing round it
  // (filtered here, after the beds are laid out, so every other plant stays where it was)
  for (const k of Object.keys(P)) P[k] = P[k].filter((f) => !underTent(f.x, f.z));
  const group = new THREE.Group();
  group.userData.grow = {};
  group.userData.meshes = {};
  const add = (name, p) => { group.add(...p.meshes); group.userData.grow[name] = p.u; group.userData.meshes[name] = p.meshes; };
  add('bedTulip', plant(shared, tulipGeo, P.tulip, lod));
  add('bedDaffodil', plant(shared, daffodilGeo, P.daffodil, false));
  add('bedMuscari', plant(shared, muscariGeo, P.muscari, lod));
  add('bedLavender', plant(shared, (fine) => lavenderGeo(fine ? 7 : 6, fine), P.lavender, lod));
  add('bedPoppy', plant(shared, poppyGeo, P.poppy, lod));
  add('bedDaisy', plant(shared, daisyGeo, P.daisy, lod));
  add('bedCosmos', plant(shared, cosmosGeo, P.cosmos, lod));
  add('bedMum', plant(shared, mumGeo, P.mum, lod));
  add('bedSnowdrop', plant(shared, snowdropGeo, P.snowdrop, false));
  add('bedHeather', plant(shared, heatherGeo, P.heather, false));

  // clipped evergreens (box and juniper) standing in the middle of a bed now and then, and
  // mossy stones at the ends of runs: they break the long view down the slope
  const scale = Math.min(1, count / 20000);
  const shrubCards = [], stones = [];
  const base = Math.ceil(1000 / BED_STRIPE) * BED_STRIPE - 1000;
  for (let z = 2; z > -50; z -= 0.9) {
    for (let b = -14; b <= 14; b++) {
      const x = (b + 0.565) * BED_STRIPE + base - bedWarp(z);
      const edge = 9 + (8 - z) * 1.55;
      if (Math.abs(x) > edge - 1 || (x > 10.5 && z > -7) || insideCabin(x, z, 1.6) || insideCamp(x, z)) continue;
      if (Math.hypot(x - CAMP.fire.x, z - CAMP.fire.z) < 4.5 || Math.hypot(x, z - 8) < 4) continue;
      const n = driftNoise(x * 0.31 + 5, z * 0.37 + b * 2.3);
      if (n > 0.78 && rng() < 0.6 * Math.max(scale, 0.35)) {
        const r = 0.34 + rng() * 0.26, cy = terrainH(x, z) + r * 0.72;
        for (let k = 0, m = Math.round(70 * r / 0.45); k < m; k++) {
          const v = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
          const depth = Math.pow(rng(), 0.5);
          shrubCards.push([x + v.x * r * depth, cy + v.y * r * 0.8 * depth, z + v.z * r * depth, 0.16 + rng() * 0.10, 0.25 + 0.75 * depth * (0.6 + 0.4 * Math.max(v.y, 0)), v.x * depth, v.y * depth, v.z * depth]);
        }
      } else if (n < 0.06 && rng() < 0.25) {
        stones.push([x + (rng() - 0.5) * 1.2, z, 0.22 + rng() * 0.26]);
      }
    }
  }
  const evergreen = crownUniforms(1);
  evergreen.uColA.value.set(0.016, 0.050, 0.020);
  evergreen.uColB.value.set(0.050, 0.105, 0.040);
  for (let i = shrubCards.length - 1; i >= 0; i--) if (underTent(shrubCards[i][0], shrubCards[i][2], 0.4)) shrubCards.splice(i, 1);
  for (let i = stones.length - 1; i >= 0; i--) if (underTent(stones[i][0], stones[i][1], 0.4)) stones.splice(i, 1);
  if (shrubCards.length) {
    group.add(cards(shared, shrubCards, evergreen));
    group.userData.grow.bedShrub = { uGrow: evergreen.uScale, uTint: { value: new THREE.Vector4() } };
  }
  if (stones.length) {
    const sg = new THREE.IcosahedronGeometry(1, 3), spos = sg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < spos.count; i++) {
      v.fromBufferAttribute(spos, i);
      const r = 1 + 0.16 * Math.sin(v.x * 4.1 + v.z * 2.3) + 0.10 * Math.sin(v.y * 6.7 - v.x * 3.1) + 0.05 * Math.sin(v.z * 11 + v.y * 7);
      v.multiplyScalar(r); v.y *= 0.62;
      if (v.y < -0.2) v.y = -0.2;
      spos.setXYZ(i, v.x, v.y, v.z);
    }
    sg.computeVertexNormals();
    const sm = new THREE.MeshStandardMaterial({ color: 0x6a6d68, roughness: 0.95 });
    for (const [x, z, r] of stones) {
      const m = new THREE.Mesh(sg, sm);
      m.position.set(x, terrainH(x, z) + r * 0.05, z);
      m.scale.set(r * (0.9 + rng() * 0.5), r, r * (0.8 + rng() * 0.5));
      m.rotation.y = rng() * TAU;
      group.add(m);
    }
  }
  return group;
}

/* ---------- clipped hedges ---------- */
// Low box hedges, knee high, that frame the borders of the flower walk. Each run is a solid dark
// core that follows the ground, dressed in leaf cards. You can step over them: they are no wall.
const HEDGE = { w: 0.36, h: 0.40, off: 4.95 };
function hedges(shared, rng, scale) {
  const ax = GARDEN_ARCH.x, runs = [];
  const len = Math.hypot(WALK_B[0] - WALK_A[0], WALK_B[1] - WALK_A[1]);
  const ux = (WALK_B[0] - WALK_A[0]) / len, uz = (WALK_B[1] - WALK_A[1]) / len;
  // both sides of the walk, with a gap to step through now and then
  for (const side of [-1, 1]) for (const [a, b] of [[0.17, 0.42], [0.49, 0.72]]) {
    runs.push([0, 1].map((k) => { const t = (k ? b : a) * len; return [WALK_A[0] + ux * t - uz * side * HEDGE.off, WALK_A[1] + uz * t + ux * side * HEDGE.off]; }));
  }
  // and behind the crescent, either side of the walk
  for (const side of [-1, 1]) runs.push([[ax - 4.85, GARDEN.z + side * 5.3], [ax - 4.85, GARDEN.z + side * 10.3]]);
  const leaves = [], pos = [], idx = [];
  for (const [[x0, z0], [x1, z1]] of runs) {
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, n = Math.ceil(L / 0.5), first = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const x = x0 + dx * L * i / n, z = z0 + dz * L * i / n, y = terrainH(x, z), w = HEDGE.w * 0.40;
      for (const [s, h] of [[-1, -0.1], [-1, HEDGE.h * 0.88], [1, HEDGE.h * 0.88], [1, -0.1]]) pos.push(x - dz * s * w, y + h, z + dx * s * w);
      if (i) for (let k = 0; k < 3; k++) { const a = first + (i - 1) * 4 + k, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    for (const e of [first, first + n * 4]) idx.push(e, e + 1, e + 2, e, e + 2, e + 3);
    for (let k = 0, m = Math.round(L * 420 * Math.max(scale, 0.4)); k < m; k++) {
      const t = rng() * (L + 0.24) - 0.12, a = rng() * Math.PI * 1.15 - Math.PI * 0.075, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));   // round the clipped, square section
      const nx = Math.cos(a), ny = Math.max(Math.sin(a), 0);
      const x = x0 + dx * t - dz * nx * sq * HEDGE.w * 0.5, z = z0 + dz * t + dx * nx * sq * HEDGE.w * 0.5;
      const up = ny * sq > 0.98 ? HEDGE.h : rng() * HEDGE.h;
      leaves.push([x, terrainH(x, z) + up, z, 0.085 + rng() * 0.04, 0.45 + 0.55 * up / HEDGE.h, -dz * nx, ny + 0.1, dx * nx]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const core = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1d2b12, roughness: 1, side: THREE.DoubleSide }));
  core.castShadow = true;
  const u = crownUniforms(1);
  u.uColA.value.set(0.020, 0.044, 0.018);
  u.uColB.value.set(0.056, 0.094, 0.036);
  return { meshes: [core, cards(shared, leaves, u)], u };
}

/* ---------- the garden ---------- */
// A formal garden, laid out on its walks: a ring of rose bushes round the middle cherry tree
// (camellias in winter), rose borders either side of the arch, a block of lavender to the
// south, a sunflower field to the north, and daisies edging the walks and framing the two
// blocks. Nothing is scattered. `userData` carries what the seasons change.
export function createGarden(shared, rng, scale, lod) {
  const group = new THREE.Group();
  const cx = GARDEN.x, cz = GARDEN.z;
  const grow = (group.userData.grow = {});
  const tone = (c) => { const t = 0.82 + rng() * 0.36; return [c[0] * t, c[1] * t, c[2] * t]; };
  const place = (x, z, h, c, yaw) => ({ x, y: terrainH(x, z) - 0.02, z, h, yaw: yaw === undefined ? rng() * TAU : yaw, seed: rng(), c: tone(c) });
  const meshes = (group.userData.meshes = {});
  const add = (name, p) => { group.add(...p.meshes); grow[name] = p.u; meshes[name] = p.meshes; };

  /* --- roses: bushes in a ring bed round the central tree, cut by four paths --- */
  // A handful of canes from one root, one variety to a bush, blooms at different heights and
  // a bud or two still to open.
  const roses = [];
  const bush = (bx, bz, c, canes) => {
    for (let k = 0; k < canes; k++) {
      const a = rng() * TAU, r = 0.06 + rng() * 0.30;
      const f = place(bx + Math.cos(a) * r, bz + Math.sin(a) * r, (0.50 + rng() * 0.36) * (rng() < 0.2 ? 0.72 : 1), c);
      if (rng() < 0.2) f.seed *= 0.3;                // a bud
      roses.push(f);
    }
  };
  // two neat rings of bushes, evenly spaced, each quarter of the bed its own colour
  // (planted close, bushes nearly touching, for a fuller ring)
  for (const [r, n] of [[3.85, Math.round(50 * scale)], [4.75, Math.round(62 * scale)], [5.70, Math.round(75 * scale)]]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      if (Math.abs(Math.sin(2 * a)) < 0.20) continue;                       // the four walks
      bush(cx + Math.cos(a) * r, cz + Math.sin(a) * r, ROSES[(Math.floor((a / TAU) * 4) * 2 + (r > 5 ? 1 : 0)) % 6], 4 + Math.floor(rng() * 3 * scale));
    }
  }
  const ax = GARDEN_ARCH.x;
  for (const side of [-1, 1]) {                                            // a border either side of the arch
    for (let i = 0, n = Math.round(9 * Math.sqrt(scale)); i < n; i++) {
      for (const row of [0, 1]) bush(ax - 0.5 + row * 1.0, cz + side * (2.6 + (i / n) * 7.2), ROSES[row ? 2 : 1], 4 + Math.floor(rng() * 2));
    }
  }
  const baseY = terrainH(ax, cz);
  const archPoint = () => {
    if (rng() < 0.3) return [cz + (rng() < 0.5 ? -1 : 1) * 1.4, rng() * 1.45];
    const t = rng() * Math.PI;
    return [cz + Math.cos(t) * 1.4, 1.45 + Math.sin(t) * 1.3];
  };
  for (let i = 0, n = Math.floor(520 * scale); i < n; i++) {               // climbing roses
    const [z, y] = archPoint();
    const h = 0.18 + rng() * 0.12;
    roses.push({
      x: ax - 0.15 + rng() * 0.9, y: baseY + y - h * 0.8 + (rng() - 0.5) * 0.2, z: z + (rng() - 0.5) * 0.3,
      h, yaw: rng() * TAU, seed: rng(), c: tone(ROSES[rng() < 0.6 ? 1 : rng() < 0.5 ? 0 : 2]),
    });
  }
  add('ring', plant(shared, roseGeo, roses, lod));

  /* --- lavender: a block of straight rows --- */
  const lav = [];
  for (let row = 0; row < 11; row++) {
    const z = cz + 5.2 + row * 0.95;
    for (let x = cx + 3; x < cx + 17; x += 0.30 / Math.max(scale, 0.4)) {
      lav.push(place(x + (rng() - 0.5) * 0.12, z + (rng() - 0.5) * 0.10, 0.52 + rng() * 0.22, LAVENDERS[row % 2]));
    }
  }
  add('lavender', plant(shared, (fine) => lavenderGeo(fine ? 7 : 6, fine), lav, lod));

  /* --- sunflowers, sown in rows and all turned to the morning sun --- */
  const sunYaw = Math.atan2(-0.52, 0.72);
  const sf = [];
  const sfStep = 0.5 / Math.sqrt(Math.max(scale, 0.3));
  for (let z = cz - 15; z < cz - 5; z += 0.78) {
    for (let x = cx + 5; x < cx + 18; x += sfStep) {
      if (rng() < 0.05) continue;
      sf.push(place(x + (rng() - 0.5) * 0.18, z + (rng() - 0.5) * 0.16, 1.35 + rng() * 0.60, [1.0, 0.56 + rng() * 0.10, 0.02], sunYaw + (rng() - 0.5) * 0.45));
    }
  }
  add('sunflower', plant(shared, sunflowerGeo, sf, lod));

  /* --- daisies: an edging, two plants deep, along the outer walk and round the two blocks --- */
  const dz = [];
  const edge = (x, z, c) => dz.push(place(x + (rng() - 0.5) * 0.08, z + (rng() - 0.5) * 0.08, 0.30 + rng() * 0.14, c));
  const step = 0.30 / Math.sqrt(Math.max(scale, 0.3));
  for (const r of [7.95, 8.30]) {
    for (let a = 0; a < TAU; a += step / r) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.min(Math.abs(x), Math.abs(z)) < 1.0) continue;               // where the walks leave the ring
      edge(cx + x, cz + z, DAISIES[0]);
    }
  }
  const frame = (x0, z0, x1, z1, c) => {
    for (let x = x0; x <= x1; x += step) { edge(x, z0, c); edge(x, z1, c); }
    for (let z = z0; z <= z1; z += step) { edge(x0, z, c); edge(x1, z, c); }
  };
  frame(cx + 2.4, cz + 4.5, cx + 17.6, cz + 15.4, DAISIES[3]);               // round the lavender
  frame(cx + 4.3, cz - 15.7, cx + 18.7, cz - 4.4, DAISIES[4]);               // round the sunflowers
  add('border', plant(shared, daisyGeo, dz, lod));

  /* --- the flower walk, full in every season --- */
  {
    const P = { tulip: [], daffodil: [], muscari: [], lavender: [], poppy: [], cosmos: [], daisy: [], mum: [], snowdrop: [], heather: [] };
    const H = { tulip: [0.46, 0.20], daffodil: [0.40, 0.16], muscari: [0.95, 0.35], lavender: [0.50, 0.16], poppy: [0.52, 0.24], cosmos: [0.78, 0.34], daisy: [0.56, 0.22], mum: [0.42, 0.14], snowdrop: [0.26, 0.08], heather: [0.55, 0.20] };
    const COL = { tulip: TULIPS, daffodil: DAFFODILS, muscari: MUSCARI, lavender: LAVENDERS, poppy: POPPIES, cosmos: COSMOS, daisy: DAISIES.slice(0, 3).concat([DAISIES[3]]), mum: MUMS, snowdrop: [SNOWDROP], heather: HEATHERS };
    // bushy kinds take more ground than a single stem: keep only some of their places
    const SPARE = { lavender: 2, mum: 2, heather: 2 };
    // (the whole garden is sown now, not only the walk: about 9 plants a square metre on high)
    const want = Math.round(16000 * scale);
    const bx0 = Math.min(WALK_A[0], GARDEN_ARCH.x - 5) - 5, bx1 = GARDEN.x + GARDEN.hx, bz0 = GARDEN.z - GARDEN.hz, bz1 = GARDEN.z + GARDEN.hz;
    const zLo = Math.min(WALK_A[1] - 5, bz0);
    let got = 0, tries = 0;
    while (got < want && tries++ < want * 30) {
      const x = bx0 + rng() * (bx1 - bx0), z = zLo + rng() * (bz1 - zLo);
      const near = walkBed(x, z);
      if (near <= 0) continue;
      const i = got++;
      const pt = patchTone(x * 0.62, z * 0.62);                              // one colour to a drift some metres long
      for (let se = 0; se < 4; se++) {
        const kind = walkKind(se, x, z, near);
        const edging = near > 0.8;                                            // an edging stands shoulder to shoulder
        if (!edging && SPARE[kind] && i % SPARE[kind]) continue;
        const [h0, hv] = H[kind];
        // the taller kinds stand back from the walk, the short ones lean out over its edge
        const back = 0.85 + 0.30 * (1 - near);
        const list = COL[kind];
        const c = list[Math.floor((rng() < 0.94 ? pt : rng()) * list.length * 0.999)];
        P[kind].push(place(x + (rng() - 0.5) * 0.12, z + (rng() - 0.5) * 0.12, (h0 + rng() * hv) * back, c));
        // (a single stem gets a neighbour; a bush fills its place by itself)
        if (edging && !SPARE[kind]) P[kind].push(place(x + (rng() - 0.5) * 0.34, z + (rng() - 0.5) * 0.34, (h0 + rng() * hv) * back * 0.86, c));
      }
    }
    // the nook round the bench is planted closer still: it is the view from the seat
    for (let k = 0, n = Math.round(1400 * scale); k < n; k++) {
      const a = rng() * TAU, rr = BENCH_NOOK * Math.sqrt(rng());
      const x = GARDEN_BENCH.x + Math.cos(a) * rr, z = GARDEN_BENCH.z + Math.sin(a) * rr;
      const near = benchNook(x, z);
      if (near <= 0) continue;
      const i = got++;
      const pt = patchTone(x * 2.1, z * 2.1);
      for (let se = 0; se < 4; se++) {
        const kind = walkKind(se, x, z, near);
        if (SPARE[kind] && i % SPARE[kind]) continue;
        const [h0, hv] = H[kind];
        const list = COL[kind];
        const c = list[Math.floor((rng() < 0.85 ? pt : rng()) * list.length * 0.999)];
        P[kind].push(place(x + (rng() - 0.5) * 0.08, z + (rng() - 0.5) * 0.08, (h0 + rng() * hv) * (0.80 + 0.25 * (1 - near)), c));
      }
    }
    add('gTulip', plant(shared, tulipGeo, P.tulip, lod));
    add('gDaffodil', plant(shared, daffodilGeo, P.daffodil, false));
    add('gMuscari', plant(shared, muscariGeo, P.muscari, lod));
    add('gLavender', plant(shared, (fine) => lavenderGeo(fine ? 7 : 6, fine), P.lavender, lod));
    add('gPoppy', plant(shared, poppyGeo, P.poppy, lod));
    add('gCosmos', plant(shared, cosmosGeo, P.cosmos, lod));
    add('gDaisy', plant(shared, daisyGeo, P.daisy, lod));
    add('gMum', plant(shared, mumGeo, P.mum, lod));
    add('gSnowdrop', plant(shared, snowdropGeo, P.snowdrop, false));
    add('gHeather', plant(shared, heatherGeo, P.heather, false));
  }

  /* --- the hedges that frame the walk --- */
  {
    const h = hedges(shared, rng, scale);
    group.add(...h.meshes);
    grow.gHedge = { uGrow: h.u.uScale, uTint: { value: new THREE.Vector4() } };
  }

  /* --- rose arch, leafed over --- */
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a5138, roughness: 1 });
  for (const ox of [0.0, 0.6]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.045, 8, 28, Math.PI), wood);
    arc.rotation.y = Math.PI / 2;
    arc.position.set(ax + ox, baseY + 1.45, cz);
    group.add(arc);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.9, 8), wood);
      post.position.set(ax + ox, baseY + 0.5, cz + s * 1.4);
      group.add(post);
    }
  }
  const foliage = crownUniforms(1);
  const leaves = [];
  for (let i = 0, n = Math.floor(900 * scale); i < n; i++) {
    const [z, y] = archPoint();
    leaves.push([ax - 0.1 + rng() * 0.8, baseY + y + (rng() - 0.5) * 0.3, z + (rng() - 0.5) * 0.36, 0.26 + rng() * 0.22, 0.6 + rng() * 0.4]);
  }
  group.add(cards(shared, leaves, foliage));

  /* --- cherry trees: real boughs, blossom hung along the twigs, petals drifting down --- */
  const bark = new THREE.MeshStandardMaterial({ map: cherryBark(rng), roughness: 0.75 });
  const crown = crownUniforms(0);
  const blossom = [];
  const petalPos = [], petalSeed = [];
  const shades = [];
  for (const [tx, tz] of GARDEN_TREES) {
    const ty = terrainH(tx, tz);
    const { geo, sprays } = growCherry(rng);
    const tree = new THREE.Mesh(geo, bark);
    tree.position.set(tx, ty, tz);
    tree.rotation.y = rng() * TAU;
    tree.updateMatrixWorld(true);
    group.add(tree);
    // where the crown is, and how big: sprays near its skin get the light
    const mid = new THREE.Vector3(), v = new THREE.Vector3();
    const pts = sprays.map(([x, y, z, w]) => { const q = new THREE.Vector3(x, y, z).applyMatrix4(tree.matrixWorld); mid.add(q); return [q, w]; });
    mid.multiplyScalar(1 / pts.length);
    let reach = 0;
    for (const [q] of pts) reach = Math.max(reach, q.distanceTo(mid));
    const per = Math.max(3, Math.round((3400 * scale) / pts.length));
    for (const [q, w] of pts) {
      for (let i = 0, n = Math.round(per * w * 1.25); i < n; i++) {
        // a spray: flowers crowd the twig and thin out away from it
        const rad = 0.42 * Math.pow(rng(), 0.7);
        v.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize().multiplyScalar(rad).add(q);
        const out = v.distanceTo(mid) / reach;
        const light = Math.min(1, 0.55 * smooth01((out - 0.35) / 0.6) + 0.45 * smooth01((v.y - mid.y + reach * 0.5) / reach));
        // sprays face out from the crown, the outer ones more so
        const o = v.clone().sub(mid).normalize().multiplyScalar(0.3 + 0.7 * Math.min(1, out));
        blossom.push([v.x, v.y, v.z, 0.20 + rng() * 0.24, light, o.x, o.y + 0.25, o.z]);
      }
    }
    // the crown's shadow: an unseen shape standing in for all those sprays
    const shade = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ colorWrite: false, depthWrite: false }));
    shade.position.copy(mid);
    shade.scale.set(reach * 0.62, reach * 0.34, reach * 0.62);
    shade.userData.shadowOnly = true;
    shades.push(shade);
    group.add(shade);
    for (let i = 0, n = Math.floor(150 * scale); i < n; i++) {
      const a = rng() * TAU, rr = rng() * reach * 0.9;
      petalPos.push(mid.x + Math.cos(a) * rr, mid.y + (rng() - 0.3) * reach * 0.4, mid.z + Math.sin(a) * rr);
      petalSeed.push(rng(), rng(), rng(), rng());
    }
  }
  group.add(cards(shared, blossom, crown, true));
  const drift = { uAmount: { value: 1 }, uColA: { value: new THREE.Vector3(0.70, 0.42, 0.50) }, uColB: { value: new THREE.Vector3(0.84, 0.70, 0.74) } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(petalPos, 3));
  pg.setAttribute('aSeed', new THREE.Float32BufferAttribute(petalSeed, 4));
  const petals = new THREE.Points(pg, new THREE.ShaderMaterial({
    vertexShader: petalVertex,
    fragmentShader: petalFragment,
    uniforms: {
      ...drift,
      uTime: shared.uTime, uPixelRatio: shared.uPixelRatio, uScale: shared.uPointScale,
      uAmb: shared.uAmb, uSunCol: shared.uSunCol, uAuroraTint: shared.uAuroraTint,
    },
  }));
  petals.frustumCulled = false;
  group.add(petals);
  Object.assign(group.userData, { crown, foliage, drift, shades });

  /* --- butterflies working the beds by day --- */
  {
    const n = Math.max(12, Math.floor(90 * scale));
    const bp = new Float32Array(n * 3), bs = new Float32Array(n * 4), bc = new Float32Array(n * 3);
    const wings = [[0.95, 0.90, 0.78], [0.98, 0.62, 0.10], [0.95, 0.82, 0.20], [0.55, 0.70, 0.98], [0.98, 0.98, 0.95]];
    for (let i = 0; i < n; i++) {
      // most over the garden, some over the beds by the camp
      const home = rng() < 0.7
        ? [cx + (rng() * 2 - 1) * (GARDEN.hx - 1), cz + (rng() * 2 - 1) * (GARDEN.hz - 1)]
        : [(rng() * 2 - 1) * 26, -4 - rng() * 30];
      const tall = home[0] > cx + 4 && home[1] < cz - 4 ? 1.5 : 0;          // above the sunflowers
      bp[i * 3] = home[0]; bp[i * 3 + 1] = terrainH(home[0], home[1]) + 0.75 + tall; bp[i * 3 + 2] = home[1];
      bs[i * 4] = rng(); bs[i * 4 + 1] = rng(); bs[i * 4 + 2] = 1.0 + rng() * 2.2; bs[i * 4 + 3] = rng() * 0.5;
      const w = wings[Math.floor(rng() * wings.length)];
      bc[i * 3] = w[0]; bc[i * 3 + 1] = w[1]; bc[i * 3 + 2] = w[2];
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    bg.setAttribute('aSeed', new THREE.Float32BufferAttribute(bs, 4));
    bg.setAttribute('aColor', new THREE.Float32BufferAttribute(bc, 3));
    const flies = new THREE.Points(bg, new THREE.ShaderMaterial({
      vertexShader: butterflyVertex,
      fragmentShader: butterflyFragment,
      uniforms: {
        uTime: shared.uTime, uDay: shared.uDay, uPixelRatio: shared.uPixelRatio, uScale: shared.uPointScale,
        uAmb: shared.uAmb, uSunCol: shared.uSunCol,
      },
    }));
    flies.frustumCulled = false;
    group.userData.butterflies = flies;
    group.add(flies);
  }

  /* --- round the bench: clipped box balls at its ends, petals fallen on the ground in spring --- */
  {
    const box = crownUniforms(1);
    box.uColA.value.set(0.018, 0.052, 0.020);
    box.uColB.value.set(0.055, 0.112, 0.042);
    const leaves = [];
    for (const [lx, lz, r] of [[-1.55, -0.55, 0.42], [1.66, -0.62, 0.36], [-2.05, 0.15, 0.30], [0.4, -1.35, 0.34]]) {
      const [x, z] = benchWorld(lx, lz);
      const cy = terrainH(x, z) + r * 0.78;
      for (let k = 0, m = Math.round(95 * r / 0.45); k < m; k++) {
        const v = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
        const depth = Math.pow(rng(), 0.5);
        leaves.push([x + v.x * r * depth, cy + v.y * r * 0.85 * depth, z + v.z * r * depth, 0.15 + rng() * 0.09, 0.25 + 0.75 * depth * (0.6 + 0.4 * Math.max(v.y, 0)), v.x * depth, v.y * depth, v.z * depth]);
      }
    }
    group.add(cards(shared, leaves, box));
    grow.gShrub = { uGrow: box.uScale, uTint: { value: new THREE.Vector4() } };

    // petals lying where they fell: thickest under the crowns and round the bench, a few on the seat
    const pm = new THREE.MeshStandardMaterial({ map: petalTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
    const pgeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const n = Math.round(2600 * scale);
    const fallen = new THREE.InstancedMesh(pgeo, pm, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let x, z;
      if (i % 3 === 0) { const a = rng() * TAU, rr = 2.6 * Math.sqrt(rng()); x = GARDEN_BENCH.x + Math.cos(a) * rr; z = GARDEN_BENCH.z + Math.sin(a) * rr; }
      else { const [tx, tz] = GARDEN_TREES[i % GARDEN_TREES.length]; const a = rng() * TAU, rr = 4.2 * Math.pow(rng(), 0.65); x = tx + Math.cos(a) * rr; z = tz + Math.sin(a) * rr; }
      const [lx, lz] = benchLocal(x, z);
      const onSeat = Math.abs(lx) < 0.88 && lz > -0.22 && lz < 0.18;
      pos.set(x, terrainH(GARDEN_BENCH.x, GARDEN_BENCH.z) * (onSeat ? 1 : 0) + (onSeat ? 0.48 : terrainH(x, z) + 0.012 + rng() * 0.006), z);
      e.set((rng() - 0.5) * 0.5, rng() * TAU, (rng() - 0.5) * 0.5);
      q.setFromEuler(e);
      const s = 0.022 + rng() * 0.018;
      sc.set(s, 1, s * (1.15 + rng() * 0.3));
      fallen.setMatrixAt(i, m4.compose(pos, q, sc));
      const w = rng();
      col.setRGB(0.98, 0.80 + 0.14 * w, 0.86 + 0.10 * w).multiplyScalar(rng() < 0.25 ? 0.82 : 1);       // some browning already
      fallen.setColorAt(i, col);
    }
    fallen.receiveShadow = true;
    group.add(fallen);
    grow.gFallen = { uGrow: { value: 1 }, uTint: { value: new THREE.Vector4() } };
    group.userData.meshes = group.userData.meshes || {};
    group.userData.meshes.gFallen = [fallen];
  }

  /* --- a lantern on a short post by the bench, lit at dusk --- */
  {
    const [x, z] = benchWorld(BENCH_LANTERN[0], BENCH_LANTERN[1]);
    const y = terrainH(x, z);
    const lantern = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({ color: 0x23201c, roughness: 0.55, metalness: 0.6 });
    const timber = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.85 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.82, 10), timber);
    post.position.y = 0.41;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 4), iron);
    plate.position.y = 0.83; plate.rotation.y = Math.PI / 4;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.19, 4, 1), glass);
    core.position.y = 0.94; core.rotation.y = Math.PI / 4;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
    flame.position.y = 0.93; flame.scale.y = 1.7;
    lantern.add(post, plate, core, flame);
    for (let k = 0; k < 4; k++) {                                   // corner bars
      const a = Math.PI / 4 + k * Math.PI / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.21, 0.014), iron);
      bar.position.set(Math.cos(a) * 0.066, 0.94, Math.sin(a) * 0.066);
      lantern.add(bar);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 4), iron);
    roof.position.y = 1.085; roof.rotation.y = Math.PI / 4;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12), iron);
    ring.position.y = 1.15;
    lantern.add(roof, ring);
    lantern.position.set(x, y, z);
    lantern.rotation.y = GARDEN_BENCH.yaw;
    const light = new THREE.PointLight(0xffb066, 0, 7, 2);
    light.position.set(0, 0.94, 0);
    lantern.add(light);
    group.add(lantern);
    group.userData.lantern = { glass, flame, light, pos: new THREE.Vector3(x, y + 0.94, z) };
  }

  /* --- a bench under the blossom: slatted seat and back on turned legs --- */
  const bench = new THREE.Group();
  const plank = (w, h, d, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); m.rotation.x = rx; bench.add(m); };
  for (let i = 0; i < 4; i++) plank(1.8, 0.035, 0.105, 0, 0.46, -0.18 + i * 0.125);
  for (let i = 0; i < 3; i++) plank(1.8, 0.11, 0.03, 0, 0.62 + i * 0.14, -0.27 - i * 0.03, -0.2);
  for (const sx of [-0.8, 0.8]) {
    plank(0.07, 0.46, 0.07, sx, 0.23, 0.20);
    plank(0.07, 1.0, 0.07, sx, 0.5, -0.24, -0.1);
    plank(0.06, 0.05, 0.50, sx, 0.42, -0.02);
    plank(0.06, 0.04, 0.50, sx, 0.66, -0.02);                                // arm rest
  }
  bench.position.set(GARDEN_BENCH.x, terrainH(GARDEN_BENCH.x, GARDEN_BENCH.z), GARDEN_BENCH.z);
  bench.rotation.y = GARDEN_BENCH.yaw;
  // a book left on the seat
  {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.23), new THREE.MeshStandardMaterial({ color: 0x5a2a22, roughness: 0.8 }));
    cover.position.set(0.48, 0.495, 0.0);
    cover.rotation.y = 0.3;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.215), new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.9 }));
    pages.position.set(0.485, 0.497, 0.0);
    pages.rotation.y = 0.3;
    bench.add(cover, pages);
  }
  group.add(bench);

  return group;
}
const smooth01 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** a cherry petal drawn once on a canvas: a notched oval, white at the tip, blush at the base */
function petalTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.translate(32, 34);
  g.beginPath();
  g.moveTo(0, 26);
  g.bezierCurveTo(-20, 16, -22, -14, -7, -26);
  g.lineTo(0, -19);                                   // the notch at the tip
  g.lineTo(7, -26);
  g.bezierCurveTo(22, -14, 20, 16, 0, 26);
  const gr = g.createLinearGradient(0, 26, 0, -26);
  gr.addColorStop(0, '#f0a8bc'); gr.addColorStop(0.45, '#fbe3ea'); gr.addColorStop(1, '#fff7f8');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(220,150,170,0.35)'; g.lineWidth = 0.8;
  for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, 24); g.quadraticCurveTo(k * 5, 0, k * 4, -20); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- trail signposts ---------- */
export function createSignposts(places) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
  const cap = new THREE.MeshStandardMaterial({ color: 0xc8a35a, roughness: 0.9, emissive: 0x4a3410, emissiveIntensity: 0.5 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x6a6e70, roughness: 1 });
  for (const p of places) {
    if (p.sign === false) continue;
    const [sx, sz] = p.signAt || [p.x + 1.6, p.z + 1.2];
    const y = terrainH(sx, sz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 8), wood);
    post.position.set(sx, y + 0.95, sz);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.05), wood);
    board.position.set(sx, y + 1.62, sz);
    board.rotation.y = Math.atan2(p.x - sx, p.z - sz) + Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), cap);
    tip.position.set(sx, y + 1.98, sz);
    group.add(post, board, tip);
    for (let k = 0; k < 4; k++) {                 // a small cairn beside it
      const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 - k * 0.035, 2), stone);
      st.position.set(sx + 0.55, y + 0.12 + k * 0.2, sz + 0.2);
      st.rotation.set(k, k * 2, 0);
      st.scale.y = 0.7;
      group.add(st);
    }
  }
  return group;
}
