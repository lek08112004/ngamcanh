// One continuous skin over an animal's bones. The body is described by simple solids (round cones and
// ellipsoids) that melt into each other where they meet; the surface where they end is then found on
// a grid (surface nets) and pulled exactly onto it. The result has no seams at the shoulders, the
// neck or the cheeks, which is what makes a model put together from capsules look like a toy.
// Each point of the skin is tied to the bones of the solids nearest to it, and takes its colour
// from them the same way. Runs once, when the page loads.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** a cone with round ends from a (radius ra) to b (radius rb); k: how widely it melts into its neighbours (metres) */
export const cone = (bone, part, a, ra, b, rb, k, weight = null) => ({ bone, part, a, ra, b, rb, k, weight });
/** an ellipsoid with half-axes r round c, turned by q (a quaternion) if given */
export const egg = (bone, part, c, r, k, weight = null, q = null) => ({ bone, part, c, r, k, weight, inv: q && q.clone().invert() });

const _v = new THREE.Vector3();
function solid(s, x, y, z) {
  if (s.c) {
    let dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2];
    if (s.inv) { _v.set(dx, dy, dz).applyQuaternion(s.inv); dx = _v.x; dy = _v.y; dz = _v.z; }
    const [rx, ry, rz] = s.r;
    const k0 = Math.hypot(dx / rx, dy / ry, dz / rz), k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  }
  const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], ez = s.b[2] - s.a[2], px = x - s.a[0], py = y - s.a[1], pz = z - s.a[2];
  const t = clamp((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  return Math.hypot(px - ex * t, py - ey * t, pz - ez * t) - (s.ra + (s.rb - s.ra) * t);
}
/** signed distance to the melted body: negative inside */
export function field(solids, x, y, z) {
  let d = 1e3;
  for (const s of solids) {
    const e = solid(s, x, y, z), h = Math.max(s.k - Math.abs(d - e), 0) / s.k;
    d = Math.min(d, e) - h * h * s.k * 0.25;
  }
  return d;
}
function slope(solids, x, y, z, out) {
  const e = 0.0012;
  return out.set(
    field(solids, x + e, y, z) - field(solids, x - e, y, z),
    field(solids, x, y + e, z) - field(solids, x, y - e, z),
    field(solids, x, y, z + e) - field(solids, x, y, z - e)).normalize();
}
/** where a ray from inside the body comes out through the skin */
export function onSkin(solids, from, dir) {
  const d = new THREE.Vector3(...dir).normalize(), p = new THREE.Vector3(...from);
  for (let i = 0; i < 60; i++) { const f = field(solids, p.x, p.y, p.z); if (f > -1e-5) break; p.addScaledVector(d, Math.max(-f * 0.8, 2e-5)); }
  return p;
}

/**
 * The skin of the solids as arrays: positions, normals, colours, skin indices and weights, triangles, and
 * fur (how long the coat is there). index: Map bone -> number; coat(p, part, out) colours; furOf[part] 0..1; cell: metres.
 */
export function sculpt(solids, { cell, index, coat, furOf, soft = 0.010 }) {
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const s of solids) {
    for (const [c, r] of s.c ? [[s.c, Math.max(...s.r)]] : [[s.a, s.ra], [s.b, s.rb]]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r - cell * 3); hi[i] = Math.max(hi[i], c[i] + r + cell * 3); }
  }
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell / B) * B + 1);
  const [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k);
  const F = new Float32Array(nx * ny * nz).fill(1);
  // whole blocks far from the skin keep one sign; only the blocks it passes through are worked out
  const reach = cell * B * 0.87 * 1.6;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const mid = field(solids, lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell);
    const near = Math.abs(mid) < reach;
    if (!near && mid > 0) continue;
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) {
      F[at(a, b, c)] = near ? field(solids, lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell) : Math.min(F[at(a, b, c)], -1e-6);
    }
  }
  const id = new Int32Array(F.length).fill(-1), P = [], N = [], C = [], SI = [], SW = [], FUR = [], IDX = [];
  const g = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), one = new THREE.Color();
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k);
    let inside = 0;
    for (const c of corner) if (F[o + c] < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      const fa = F[o + corner[a]], fb = F[o + corner[b]];
      if ((fa < 0) === (fb < 0)) continue;
      const t = fa / (fa - fb);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
    }
    p.set(lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell);
    slope(solids, p.x, p.y, p.z, g);
    p.addScaledVector(g, -clamp(field(solids, p.x, p.y, p.z), -cell, cell));
    slope(solids, p.x, p.y, p.z, g);
    if (!(g.lengthSq() > 0.5)) g.set(0, 1, 0);
    id[o] = P.length / 3;
    P.push(p.x, p.y, p.z);
    N.push(g.x, g.y, g.z);
    // the solids nearest to this point share it
    const ds = solids.map((s) => solid(s, p.x, p.y, p.z)), dm = Math.min(...ds), bones = new Map();
    let sum = 0, fur = 0;
    col.setRGB(0, 0, 0);
    solids.forEach((s, q) => {
      const w = Math.exp(-(ds[q] - dm) / soft);
      if (w < 0.02) return;
      sum += w; fur += w * (furOf[s.part] ?? 1);
      coat(p, s.part, one);
      col.r += one.r * w; col.g += one.g * w; col.b += one.b * w;
      for (const [b, x2] of s.weight ? s.weight(p) : [[s.bone, 1]]) bones.set(b, (bones.get(b) || 0) + x2 * w);
    });
    C.push(col.r / sum, col.g / sum, col.b / sum);
    FUR.push(fur / sum);
    const top = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), tw = top.reduce((a, b) => a + b[1], 0);
    for (let q = 0; q < 4; q++) { SI.push(top[q] ? index.get(top[q][0]) : 0); SW.push(top[q] ? top[q][1] / tw : 0); }
  }
  // two triangles across every grid edge the skin crosses
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) IDX.push(a, c, b, a, d, c); else IDX.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k), s = F[o] < 0;
    if (s !== F[o + 1] < 0) quad(id[o - nx - nx * ny], id[o - nx * ny], id[o], id[o - nx], !s);
    if (s !== F[o + nx] < 0) quad(id[o - 1 - nx * ny], id[o - 1], id[o], id[o - nx * ny], !s);
    if (s !== F[o + nx * ny] < 0) quad(id[o - 1 - nx], id[o - nx], id[o], id[o - 1], !s);
  }
  return { P, N, C, SI, SW, FUR, IDX };
}

const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
/**
 * An upright ear added to a skin: a cupped leaf with a back and an inside, on its own bone.
 * h, w: its height and half its width; point: how pointed the tip is (2 round .. 1.2 sharp); fur: [back, inside].
 */
export function ear(sk, bone, head, index, { h, w, cup, point, fur, coat }) {
  const nm = new THREE.Matrix3().getNormalMatrix(bone.matrixWorld), v = new THREE.Vector3(), nv = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), du = new THREE.Vector3(), c = new THREE.Color(), nu = 12, nw = 12;
  for (const inner of [false, true]) {
    const first = sk.P.length / 3;
    const at = (i, j, out) => {
      const u = i / nu, q = (j / nw) * 2 - 1, ww = w * Math.pow(1 - Math.pow(u, point), 0.62 + 0.25 * (2.6 - point)) * (0.88 + 0.22 * Math.sin(u * 2.4)) * (inner ? 0.80 : 1);
      const back = -cup * (1 - 0.55 * u) * (1 - q * q);
      return out.set(q * ww, u * h * (inner ? 0.95 : 1) - h * 0.06, inner ? back + cup * 0.38 * (1 - q * q * q * q) : back - cup * 0.35 * (1 - q * q) * (1 - u * 0.7));
    };
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
      at(i, j, v);
      du.copy(at(Math.min(i + 0.5, nu - 0.02), j, a)).sub(at(Math.max(i - 0.5, 0), j, b));
      at(Math.min(i, nu - 0.3), Math.min(j + 0.5, nw), a).sub(at(Math.min(i, nu - 0.3), Math.max(j - 0.5, 0), b));
      nv.crossVectors(a, du).normalize();
      if (!(nv.lengthSq() > 0.5)) nv.set(0, 0, 1);
      if ((nv.z > 0) !== inner) nv.negate();
      if (inner) nv.lerp(a.set(0, 0.35, 1), 0.5).normalize();            // (light finds its way into the cup)
      const k = 0.5 * (1 - smooth(0, h * 0.27, v.y));                  // the root moves half with the head
      v.applyMatrix4(bone.matrixWorld);
      nv.applyMatrix3(nm).normalize();
      sk.P.push(v.x, v.y, v.z);
      sk.N.push(nv.x, nv.y, nv.z);
      coat(v, inner ? 'earIn' : 'ear', c);
      sk.C.push(c.r, c.g, c.b);
      sk.SI.push(index.get(bone), index.get(head), 0, 0);
      sk.SW.push(1 - k, k, 0, 0);
      sk.FUR.push(fur[inner ? 1 : 0]);
      if (i && j) {
        const p = first + i * (nw + 1) + j, q = p - nw - 1;
        sk.IDX.push(...(inner ? [p, p - 1, q - 1, p, q - 1, q] : [p, q - 1, p - 1, p, q, q - 1]).reverse());
      }
    }
  }
}

/** the coat and its fur shells over a skeleton; the shells start hidden. Returns { skin, shells } */
export function dress(root, bones, sk, material, shellAt) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(sk.P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(sk.N, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(sk.C, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sk.SI, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sk.SW, 4));
  geo.setAttribute('furK', new THREE.Float32BufferAttribute(sk.FUR, 1));
  geo.setIndex(sk.IDX);
  const skeleton = new THREE.Skeleton(bones);
  const over = (mat) => {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.frustumCulled = false;                                            // (its bounds are those of the rest pose)
    root.add(m);
    m.bind(skeleton, new THREE.Matrix4());
    return m;
  };
  const skin = over(material), shells = shellAt.map(over);
  for (const m of shells) { m.userData.shell = true; m.visible = false; }
  return { skin, shells };
}
