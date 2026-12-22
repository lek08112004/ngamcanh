// The seven constellation figures over the valley's sky: an optional overlay (key C), drawn at night
// round the viewer. The shapes are real (constellations.js); where they hang is arranged to fit the
// view, not astronomically true. Also the one list of constellations sewn or woven (`woven`), read
// from the save each time, because Thuyền Mây adds to it.
import * as THREE from 'three';
import { glowVertex, glowFragment } from '../shaders/post.js';
import { store } from '../core/store.js';
import { CONSTELLATIONS } from './constellations.js';

const R = 400, DEG = Math.PI / 180;
function dirFrom(azDeg, elDeg, out) {
  const az = azDeg * DEG, el = elDeg * DEG;
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

export function createFigures({ scene, camera, pixelRatio, pitchDeg }) {
  const cons = CONSTELLATIONS.map((def) => ({ def, dirs: def.local.map(() => new THREE.Vector3()) }));
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const nStars = cons.reduce((s, c) => s + c.dirs.length, 0), nEdges = cons.reduce((s, c) => s + c.def.edges.length, 0);
  // two points a star (its body and a wide faint halo), one segment a line
  const pos = new Float32Array(nStars * 6), alpha = new Float32Array(nStars * 2), line = new Float32Array(nEdges * 6);
  const col = new Float32Array(nStars * 6), size = new Float32Array(nStars * 2);
  for (let i = 0; i < nStars; i++) { col.set([1.0, 0.95, 0.82, 0.55, 0.80, 1.0], i * 6); size.set([18, 42], i * 2); }
  const pg = new THREE.BufferGeometry(), lg = new THREE.BufferGeometry(), add = (g, n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k));
  add(pg, 'position', pos, 3); add(pg, 'aColor', col, 3); add(pg, 'aSize', size, 1); add(pg, 'aAlpha', alpha, 1).attributes.aAlpha.setUsage(THREE.DynamicDrawUsage);
  add(lg, 'position', line, 3);
  const glow = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: glowFragment, uniforms: { uPixelRatio: pixelRatio }, ...glow }));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color().setRGB(0.144, 0.204, 0.24, THREE.LinearSRGBColorSpace), ...glow }));
  points.frustumCulled = lines.frustumCulled = false; points.renderOrder = 21; lines.renderOrder = 20;
  group.add(points, lines);

  return {
    cons, group,
    byId: (id) => cons.find((c) => c.def.id === id),
    /** constellations sewn on the sail of Thuyền Mây, or woven in the old star game */
    get woven() { return new Set(store.get('game.woven', [])); },
    show(on) { group.visible = on; },
    /** place the figures inside the base field of view (whatever the zoom) */
    layout(baseFov) {
      const vHalf = baseFov / 2, hHalf = Math.atan(Math.tan(vHalf * DEG) * camera.aspect) / DEG, elMax = pitchDeg + vHalf - 9, n = cons.length;
      const wide = hHalf > 34, box = wide ? 11 : Math.min(9, hHalf * 0.85);
      cons.forEach((c, i) => {
        const az = wide ? THREE.MathUtils.lerp(-0.74, 0.74, i / (n - 1)) * hHalf : (i % 2 ? 1 : -1) * hHalf * 0.30;
        const el = Math.min(wide ? (i % 2 ? 15.5 : 25.5) : 10 + i * ((elMax - box / 2 - 10) / (n - 1)), elMax - box / 2);
        c.def.local.forEach(([x, y], k) => dirFrom(az + x * box / Math.cos(el * DEG), el + y * box, c.dirs[k]));
      });
      let p = 0, l = 0;
      for (const c of cons) {
        for (const d of c.dirs) for (let k = 0; k < 2; k++) { pos.set([d.x * R, d.y * R, d.z * R], p); p += 3; }
        for (const [a, b] of c.def.edges) for (const d of [c.dirs[a], c.dirs[b]]) { line.set([d.x * R, d.y * R, d.z * R], l); l += 3; }
      }
      pg.attributes.position.needsUpdate = lg.attributes.position.needsUpdate = true;
    },
    update(time) {
      if (!group.visible) return;
      group.position.copy(camera.position); let i = 0;
      for (const c of cons) c.dirs.forEach((d, k) => { alpha[i++] = 0.44 * (0.8 + 0.2 * Math.sin(time * 1.6 + k * 1.7)); alpha[i++] = 0.072; });
      pg.attributes.aAlpha.needsUpdate = true;
    },
  };
}
