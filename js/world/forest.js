import * as THREE from 'three';
import { terrainH, streamX, streamW } from './world.js';
import { GARDEN } from '../core/layout.js';
import { driftNoise } from '../core/seasons.js';
import { forestVertex, forestFragment, treeShadeVertex, treeShadeFragment } from '../shaders/forest.js';

// Woods on the sides of the valley: stands of spruce with birch along their edges, thicker toward
// the foot of the mountains, none near the camp, on the ways you walk, on the lookout hills or in
// the open view north to the range. Two models (one each), many instances, cut into square plots
// so the ones behind you are never sent to the graphics card.

const TAU = Math.PI * 2;
const PLOT = 80;

/** collects quads and tubes with the attributes the forest shader reads (see shaders/forest.js) */
class Parts {
  constructor() { this.pos = []; this.nrm = []; this.part = []; this.idx = []; }
  vert(p, n, part) { this.pos.push(...p); this.nrm.push(...n); this.part.push(...part); return this.pos.length / 3 - 1; }
  trunk(kind, height, r0, r1, sides, rings) {
    const first = this.pos.length / 3;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, r = r0 + (r1 - r0) * t;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * TAU, c = Math.cos(a), s = Math.sin(a);
        const v = this.vert([c * r, t * height, s * r], [c, 0, s], [kind, t, (k / sides) * 2 - 1, 0.55]);
        if (i && k) this.idx.push(v, v - 1, v - sides - 2, v, v - sides - 2, v - sides - 1);
      }
    }
    return first;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 4));
    g.setIndex(this.idx);
    return g;
  }
}

/** a spruce one unit high: whorls of boughs that hang lower and reach further toward the foot */
function spruceGeo(rng, rich) {
  const g = new Parts();
  g.trunk(0, 0.97, 0.020, 0.003, rich ? 7 : 5, 3);
  const whorls = rich ? 15 : 11, each = rich ? 7 : 6;
  for (let i = 0; i < whorls; i++) {
    const t = i / (whorls - 1), y = 0.10 + 0.86 * Math.pow(t, 0.92);
    const reach = 0.215 * Math.pow(1 - t, 0.80) + 0.018;
    for (let k = 0; k < (t > 0.85 ? each - 2 : each); k++) {
      const a = (k / each + i * 0.381 + (rng() - 0.5) * 0.09) * TAU, R = reach * (0.76 + rng() * 0.42);
      const c = Math.cos(a), s = Math.sin(a), wide = R * 0.44 + 0.010, y0 = y + (rng() - 0.5) * 0.02;
      const drop = R * (0.62 - 0.45 * t + rng() * 0.16);
      const rows = 2, first = g.pos.length / 3;
      for (let j = 0; j <= rows; j++) {
        const u = j / rows, r = R * u, yy = y0 - drop * (u * 1.25 - 0.30 * u * u);           // hangs, then lifts a little at the tip
        for (const v of [-1, 0, 1]) {
          const sag = Math.abs(v) * wide * 0.34;                                             // a bough is a low roof, not a flat board
          g.vert([c * r - s * v * wide, yy - sag, s * r + c * v * wide], normal(c * 0.75 - s * v * 0.45, 0.62, s * 0.75 + c * v * 0.45), [1, u, v, Math.min(1, 0.22 + 0.80 * u * (0.7 + 0.3 * t) + 0.25 * t)]);
        }
        if (j) for (const v of [0, 1]) { const n = first + j * 3 + v; g.idx.push(n, n + 1, n - 3, n + 1, n - 2, n - 3); }
      }
    }
  }
  return g.build();
}
function normal(x, y, z) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }

/** a birch one unit high: a slim white trunk, a few limbs, and a loose crown of leaf cards */
function birchGeo(rng, rich) {
  const g = new Parts();
  g.trunk(2, 0.94, 0.015, 0.003, 6, 4);
  for (let k = 0; k < (rich ? 9 : 5); k++) {                                              // bare limbs, seen in winter
    const a = k * 2.4, y = 0.34 + k * 0.058, R = 0.17 - k * 0.010, first = g.pos.length / 3;
    const c = Math.cos(a), s = Math.sin(a);
    for (const [r, h, w] of [[0, 0, 0.005], [R, R * 1.25, 0.0012]]) for (const q of [-1, 1]) g.vert([c * r - s * q * w, y + h, s * r + c * q * w], [c, 0.3, s], [2, 0.5, q, 0.7]);
    g.idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  for (let k = 0, n = rich ? 64 : 34; k < n; k++) {
    const h = Math.pow(rng(), 0.85), a = rng() * TAU, y = 0.33 + h * 0.66;
    const R = 0.185 * Math.sin(Math.PI * Math.min(1, 0.14 + 0.88 * h)) * Math.sqrt(0.25 + 0.75 * rng());
    const x = Math.cos(a) * R, z = Math.sin(a) * R, size = 0.050 + rng() * 0.035;
    const n3 = normal(x * 5, 0.45 + h * 0.6, z * 5);
    const p = rng() * TAU, tilt = (rng() - 0.5) * 1.5, ux = Math.cos(p), uz = Math.sin(p);
    const vx = -uz * Math.sin(tilt), vy = Math.cos(tilt), vz = ux * Math.sin(tilt), first = g.pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.vert([x + (ux * i + vx * j) * size, y + vy * j * size, z + (uz * i + vz * j) * size], n3, [3, i * 0.5 + 0.5, j, Math.min(1, 0.30 + R * 3.4 + 0.25 * h)]);
    }
    g.idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  return g.build();
}

const segD = (x, z, [ax, az], [bx, bz]) => {
  const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
};
// ways kept open: to the east hill, up the hill behind the camp, along the river's east bank
const WAYS = [[[-2, -22], [6, -46], 9], [[6, -46], [62, -52], 9], [[62, -52], [118, -58], 9], [[0, 20], [-4, 106], 16]];

/** may a tree stand here, and how gladly (0..1) */
function gladness(x, z, keepOff) {
  const d = Math.hypot(x, z - 8);
  if (d < 64) return 0;
  if (Math.abs(x - GARDEN.x) < GARDEN.hx + 9 && Math.abs(z - GARDEN.z) < GARDEN.hz + 9) return 0;
  if (z < -20 && Math.abs(x - streamX(z)) < streamW(z) + 5) return 0;
  if (z < 0 && Math.abs(x) < 34 - z * 0.16 && z > -210) return 0;                         // the view north from the camp
  for (const [a, b, w] of WAYS) if (segD(x, z, a, b) < w) return 0;
  for (const p of keepOff) if (Math.hypot(x - p.x, z - p.z) < p.r + 14) return 0;
  const stand = driftNoise(x * 0.021 + 7, z * 0.021 + 3) * 0.75 + driftNoise(x * 0.07, z * 0.07 + 40) * 0.25;
  const out = Math.min(1, (d - 64) / 130);
  return Math.max(0, Math.min(1, (stand - 0.62 + 0.24 * out) * 5));
}

export function createForest(shared, rng, { count, rich, shades, keepOff }) {
  const group = new THREE.Group();
  group.name = 'forest';
  const spruce = [], birch = [], trunks = [];
  for (let tries = 0; spruce.length + birch.length < count && tries < count * 120; tries++) {
    const x = (rng() - 0.5) * 470, z = -270 + rng() * 450, g = gladness(x, z, keepOff);
    if (g <= 0 || rng() > 0.25 + 0.75 * g) continue;
    if (trunks.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 2.6)) continue;
    const edge = g < 0.45 && rng() < 0.62;                                                 // birch likes the light at the edge of a stand
    const h = edge ? 5 + rng() * 4 : (5.5 + 8.5 * Math.pow(rng(), 0.8)) * (0.72 + 0.28 * g);
    (edge ? birch : spruce).push({ x, y: terrainH(x, z) - 0.12, z, h, yaw: rng() * TAU, girth: edge ? 1 + rng() * 0.5 : 0.82 + rng() * 0.42, seed: rng(), lean: (rng() - 0.5) * (edge ? 0.10 : 0.03) });
    trunks.push([x, z, 0.30 + h * 0.018]);
  }
  const uniforms = {
    ...shared.light, uTime: shared.uTime, uDay: shared.uDay, uAmb: shared.uAmb, uSunCol: shared.uSunCol, uSunDir: shared.uSunDir,
    uAuroraTint: shared.uAuroraTint, uFogColor: shared.uFogColor, uFogDensity: shared.uFogDensity, uSeason: shared.uSeason,
  };
  const wood = new THREE.ShaderMaterial({ vertexShader: forestVertex, fragmentShader: forestFragment, uniforms, side: THREE.DoubleSide, alphaToCoverage: true });
  const shade = shades && new THREE.ShaderMaterial({ vertexShader: treeShadeVertex, fragmentShader: treeShadeFragment, uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const cone = shades && new THREE.PlaneGeometry(2, 1, 4, 8).translate(0, 0.5, 0);

  const plant = (model, list, material, order) => {
    const cells = new Map();
    for (const t of list) {
      const key = Math.floor(t.x / PLOT) + ',' + Math.floor(t.z / PLOT);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(t);
    }
    for (const trees of cells.values()) {
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = model.index;
      for (const [name, at] of Object.entries(model.attributes)) geo.setAttribute(name, at);
      geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(trees.flatMap((t) => [t.x, t.y, t.z, t.h])), 4));
      geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(trees.flatMap((t) => [t.yaw, t.girth, t.seed, t.lean])), 4));
      geo.instanceCount = trees.length;
      const box = new THREE.Box3();
      for (const t of trees) box.expandByPoint(new THREE.Vector3(t.x, t.y, t.z)).expandByPoint(new THREE.Vector3(t.x, t.y + t.h, t.z));
      geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      geo.boundingSphere.radius += order ? 34 : 4;                                        // shade reaches a long way at a low sun
      const mesh = new THREE.Mesh(geo, material);
      mesh.renderOrder = order;
      group.add(mesh);
    }
  };
  plant(spruceGeo(rng, rich), spruce, wood, 0);
  plant(birchGeo(rng, rich), birch, wood, 0);
  if (shade) plant(cone, spruce.concat(birch), shade, 1);
  return { group, trunks };
}
