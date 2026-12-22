// The boat on the clouds: the shape of the cloud sea as numbers, the wind, and how the boat moves.
// Pure (no three.js, no DOM), so tests run it in Node. cloudH mirrors `cloudH` in
// js/shaders/voyage.js: change both, or the boat will not sit on the clouds that are drawn.

export const TILE = 512;
const wrap = (v, n) => ((v % n) + n) % n;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 974634777);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** rounded heads of cloud packed side by side, n across the tile */
function heads(out, n, gain, seed) {
  const N = TILE, cx = new Float32Array(n * n), cy = new Float32Array(n * n), cr = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0;
    cx[i] = hash(x, y, seed);
    cy[i] = hash(x, y, seed + 1);
    cr[i] = 0.72 + 0.5 * hash(x, y, seed + 2);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x / N * n, py = y / N * n, ix = px | 0, iy = py | 0;
    let top = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = wrap(iy + j, n) * n + wrap(ix + i, n), dx = ix + i + cx[c] - px, dy = iy + j + cy[c] - py;
      const v = 1 - (dx * dx + dy * dy) / (cr[c] * cr[c]);
      if (v > top) top = v; else if (v > 0) top += v * v * 0.06;        // heads that touch swell a little
    }
    out[y * N + x] += gain * Math.min(1.1, Math.sqrt(top));
  }
}
/** soft noise that repeats over the tile; fold: ridged, for fibres and stone */
function soft(out, n0, octaves, fold, seed, sx = 1) {
  const N = TILE;
  for (let o = 0, n = n0, g = 0.5; o < octaves; o++, n *= 2, g *= 0.5) {
    const nx = Math.max(1, Math.round(n * sx)), v = new Float32Array(nx * n);
    for (let i = 0; i < v.length; i++) v[i] = hash(i % nx, (i / nx) | 0, seed + o * 7);
    for (let y = 0; y < N; y++) {
      const py = y / N * n, iy = py | 0;
      let fy = py - iy;
      fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const r0 = iy * nx, r1 = ((iy + 1) % n) * nx;
      for (let x = 0; x < N; x++) {
        const px = x / N * nx, ix = px | 0, i1 = (ix + 1) % nx;
        let fx = px - ix;
        fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
        const a = mix(mix(v[r0 + ix], v[r0 + i1], fx), mix(v[r1 + ix], v[r1 + i1], fx), fy);
        out[y * N + x] += g * (fold ? 1 - Math.abs(a * 2 - 1) : a);
      }
    }
  }
}
const even = (a) => {
  let lo = 1e9, hi = -1e9;
  for (const v of a) {
    if (v < lo)
      lo = v;
    if (v > hi)
      hi = v;
  }
  const k = 1 / (hi - lo);
  for (let i = 0; i < a.length; i++)
    a[i] = (a[i] - lo) * k;
  return a;
};

let baked = null;
/** the four pictures everything is made from: billows, small billows, soft noise, fibres (0..1 each) */
export function bakeTile() {
  if (baked) return baked;
  const n = TILE * TILE, r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n), a = new Float32Array(n);
  heads(r, 8, 0.56, 1);
  heads(r, 17, 0.27, 11);
  heads(r, 37, 0.13, 21);
  soft(r, 5, 3, false, 31);
  heads(g, 13, 0.5, 41);
  heads(g, 29, 0.3, 51);
  heads(g, 61, 0.2, 61);
  soft(b, 6, 5, false, 71);
  soft(a, 5, 6, true, 91);
  even(r);
  even(g);
  even(b);
  even(a);
  // the second layer is read one size down on the graphics card: the same here
  const H = TILE / 2, half = new Float32Array(H * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < H; x++) {
      const i = y * 2 * TILE + x * 2;
      half[y * H + x] = (r[i] + r[i + 1] + r[i + TILE] + r[i + TILE + 1]) / 4;
    }
  return (baked = { r, g, b, a, half });
}
function look(t, N, u, v) {
  const x = u * N - 0.5, y = v * N - 0.5, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const x0 = wrap(ix, N), x1 = (x0 + 1) % N, y0 = wrap(iy, N) * N, y1 = wrap(iy + 1, N) * N;
  return mix(mix(t[y0 + x0], t[y0 + x1], fx), mix(t[y1 + x0], t[y1 + x1], fx), fy);
}
/** height of the cloud at x, z; sea = [swell, billow, small billow, drift time] */
export function cloudH(x, z, sea) {
  const T = bakeTile(), t = sea[3];
  const s = sea[0] * (Math.sin(x * 0.0210 + z * 0.0110 - t * 0.42) * 0.5 + Math.sin(-x * 0.0130 + z * 0.0290 - t * 0.55 + 1.7) * 0.32 + Math.sin(x * 0.0410 - z * 0.0230 - t * 0.72 + 4.1) * 0.18);
  return s + sea[1] * (look(T.r, TILE, x / 460 + 0.0011 * t, z / 460 + 0.0007 * t) - 0.5)
    + sea[2] * (look(T.half, TILE / 2, (x * 0.8 - z * 0.6) / 170 - 0.0016 * t, (x * 0.6 + z * 0.8) / 170 + 0.0021 * t) - 0.5);
}

/* ---------- the wind ---------- */
const DEG = Math.PI / 180;
/** where the air goes at x, z (m/s): the region's own wind, slow bends, bells that turned it, the whirl */
export function windAt(R, x, z, t, turned = {}) {
  let a = R.wind[0] * DEG + 0.32 * Math.sin(x * 0.0031 + t * 0.021) + 0.26 * Math.sin(z * 0.0037 - t * 0.017 + 2);
  const v = R.wind[1] * (1 + 0.16 * Math.sin(x * 0.011 - z * 0.008 + t * 0.35));
  for (const b of R.bells || []) {
    const to = turned[b.id];
    if (to === undefined) continue;
    const k = 1 - smooth(b.r * 0.6, b.r, Math.hypot(x - b.x, z - b.z));
    let d = to * DEG - a;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    a += d * k;
  }
  let wx = Math.sin(a) * v, wz = -Math.cos(a) * v;
  const w = R.whirl;
  if (w) {
    const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz) || 1, k = smooth(w.r, w.r * 0.35, d) * smooth(20, 90, d);
    wx = mix(wx, -dz / d * w.v, k);
    wz = mix(wz, dx / d * w.v, k);
  }
  return [wx, wz];
}
/** how well the sail draws: 0 straight into the wind .. 1 across it (angle in radians) */
const DRAW = [[0, 0.22], [45, 0.6], [90, 1], [135, 0.92], [180, 0.75]];
export function draw(angle) {
  const d = clamp(Math.abs(angle) / DEG, 0, 180);
  for (let i = 1; i < DRAW.length; i++) if (d <= DRAW[i][0]) {
    const [a, p] = DRAW[i - 1], [b, q] = DRAW[i];
    return mix(p, q, (d - a) / (b - a));
  }
  return 0.75;
}

/* ---------- the boat ---------- */
export const G = 7, SUNK = -0.55;      // gravity up here; how deep the hull lies in the cloud (it rides high, on the skin)
export function newBoat(x, z, yaw = 0) {
  return { x, z, y: 0, vy: 0, yaw, u: 4, side: 0, turn: 0, heel: 0, pitch: 0, charge: 0, burst: 0, air: 0, glide: 0,
    carving: false, trim: 0.7, aft: 0, wind: [0, 0], onLine: 0 };
}
/**
 * One step of 1/60 s. want: { turn: -1..1, carve, trim: -1..1 }.
 * env: { R, sea, t, turned, relaxed, ups: { sail, keel, wings }, line: 0..1 (on a line of light, its
 * direction lineDir), push: [x, z] (a current), lift, rocks: [[x, z, r]] }.
 * Returns what happened: 'leap' | 'land' | 'clean' | 'bump' | ''.
 */
export function stepBoat(b, want, env, dt) {
  const { ups } = env;
  let ev = '';
  const W = env.line ? [env.lineDir[0] * 11, env.lineDir[1] * 11] : windAt(env.R, b.x, b.z, env.t, env.turned);
  b.wind = W;
  const fx = Math.sin(b.yaw), fz = -Math.cos(b.yaw), v = Math.hypot(W[0], W[1]) || 1;
  const cosA = clamp((fx * W[0] + fz * W[1]) / v, -1, 1);
  const angle = Math.PI - Math.acos(cosA);                    // 0: into the wind, pi: wind astern
  b.aft = cosA;
  let d = draw(angle);
  if (env.relaxed) {
    d = Math.max(d, 0.62);
    b.trim += (0.35 + 0.65 * angle / Math.PI - b.trim) * Math.min(1, dt * 2);
  } else {
    b.trim = clamp(b.trim + want.trim * dt * 0.8, 0, 1);
    d *= 1 - 0.65 * Math.min(1, Math.abs(b.trim - (0.12 + 0.88 * angle / Math.PI)) * 1.6);       // sheets out as the wind comes aft
  }
  const was = b.carving, flying = b.air > 0;
  b.carving = !!want.carve && !flying && b.u > 5;
  if (b.carving) b.charge = Math.min(1, b.charge + dt * (0.35 + 0.65 * Math.abs(want.turn)) * (0.72 + 0.14 * ups.keel) );
  // drive and drag
  const push = 4 * d * (v / 10) * (1 + 0.08 * ups.sail) * (1 + 0.3 * (env.line || 0));
  b.u += (push - 0.10 * b.u - 0.0094 * b.u * b.u - (b.carving ? 0.5 : 0)) * dt * (flying ? 0.35 : 1);
  if (b.burst > 0) {
    b.burst -= dt;
    b.u += 2.4 * dt * Math.min(1, b.burst);
  }
  if (env.push) {
    b.u += Math.max(0, env.push[0] * fx + env.push[1] * fz) * dt;
    b.x += env.push[0] * dt * 0.35;
    b.z += env.push[1] * dt * 0.35;
  }
  b.u = clamp(b.u, 0, 36);
  // the helm
  const rate = mix(48, 28, clamp(b.u / 16, 0, 1)) * DEG * (b.carving ? 1.6 : 1) * (flying ? 0.55 : 1);
  b.turn += (want.turn * rate - b.turn) * Math.min(1, dt * 4.5);
  b.yaw += b.turn * dt;
  b.side += (-b.turn * b.u - b.side * (b.carving ? 0.9 : 3.2)) * dt * (flying ? 0.2 : 1);
  b.side = clamp(b.side, -9, 9);
  // over the cloud: the hull takes the mean of what lies under it
  const rx = -fz, rz = fx, sea = env.sea;
  const bow = cloudH(b.x + fx * 4, b.z + fz * 4, sea), stern = cloudH(b.x - fx * 4, b.z - fz * 4, sea);
  const lee = cloudH(b.x + rx * 1.6, b.z + rz * 1.6, sea), luv = cloudH(b.x - rx * 1.6, b.z - rz * 1.6, sea);
  const ground = (bow + stern + lee + luv) / 4 - SUNK, slope = (bow - stern) / 8;
  if (was && !b.carving && !flying) {
    if (b.charge > 0.25) {
      b.u += 6 * b.charge * 0.6;
      b.burst = 1.4 * b.charge;
      if (b.charge > 0.5 && slope > -0.02) {
        b.vy = 2.6 + 3.4 * b.charge + Math.max(0, slope) * b.u * 0.8;
        b.air = 0.001;
        ev = 'leap';
      }
    }
    b.charge = 0;
  }
  if (env.lift && !flying && b.u > 4) {
    b.vy = env.lift;
    b.air = 0.001;
    ev = 'leap';
  }
  if (b.air > 0) {
    b.air += dt;
    const g = want.carve && b.glide < 2.2 + 0.6 * ups.wings ? 2.6 : G;
    if (g < G) b.glide += dt;
    b.vy -= g * dt;
    b.y += b.vy * dt;
    b.pitch += (clamp(b.vy * 0.05, -0.3, 0.3) - b.pitch) * Math.min(1, dt * 3);
    if (b.y <= ground && b.air > 0.15) {
      const clean = Math.abs(b.side) < b.u * 0.36 && b.air > 0.8;
      if (clean) {
        b.u += 3;
        ev = 'clean';
      } else ev = 'land';
      b.y = ground;
      b.vy = clamp(b.vy * 0.3, -2.5, 0);
      b.air = 0;
      b.glide = 0;
    }
  } else {
    // a soft spring: the hull presses in and comes up again
    b.vy += ((ground - b.y) * 26 - b.vy * 8.5) * dt;
    b.y += b.vy * dt;
    b.pitch += (Math.atan(slope) * 0.8 - b.pitch) * Math.min(1, dt * 3.5);
  }
  const roll = clamp(-b.turn * b.u * 0.030, -0.42, 0.42) + (lee - luv) * 0.10 * (b.air > 0 ? 0 : 1) + 0.05 * (rx * W[0] + rz * W[1]) / 10;
  b.heel += (roll - b.heel) * Math.min(1, dt * 3.2);
  b.x += (fx * b.u + rx * b.side) * dt;
  b.z += (fz * b.u + rz * b.side) * dt;
  // stone turns the boat aside; it never breaks
  for (const [ox, oz, or] of env.rocks) {
    const dx = b.x - ox, dz = b.z - oz, r = or + 2.6, dd = Math.hypot(dx, dz);
    if (dd >= r || dd < 1e-6) continue;
    const nx = dx / dd, nz = dz / dd;
    b.x = ox + nx * r;
    b.z = oz + nz * r;
    const into = -(fx * nx + fz * nz);
    if (into > 0) {
      const s = Math.sign(fx * nz - fz * nx) || 1;             // the nearer way along the stone
      b.yaw += s * Math.min(1, into + 0.2) * dt * 3.6;
      if (into > 0.35 && b.u > 6) {
        b.u *= 0.6;
        ev = 'bump';
      }
    }
  }
  return ev;
}
