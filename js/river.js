// The river's own things (the owner asked for a wider river with more character):
//  - a timber footbridge where the walk to the east hill crosses (trail.js), arched a little over the
//    water, planks across two stringers, posts and a handrail each side, log piles in the water.
//    You walk on it: heightAt(x, z) is its deck, main.js stands you on the higher of the deck and
//    the ground; its rails are walls (segments) so you leave it only at its ends.
//  - boulders in the riffle with a ring of white water round each, turning slowly.
// Everything is still (no sun shadow: outside the fitted map), made once at load.
import * as THREE from 'three';

function plankTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#7c6446'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${40 + (i % 3) * 10},${30 + (i % 4) * 6},20,${0.10 + (i % 5) * 0.03})`;
    g.beginPath(); const x = (i * 37) % 128; g.moveTo(x, 0); g.bezierCurveTo(x + 6, 80, x - 5, 170, x + 3, 256); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function foamTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 260; i++) {
    const a = (i * 2.399) % (Math.PI * 2), r = 34 + ((i * 53) % 26), s = 1.5 + (i % 5) * 0.9;
    g.fillStyle = `rgba(255,255,255,${0.25 + (i % 4) * 0.15})`;
    g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s * 1.8, s, a, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** { terrainH, streamX, streamW, bridgeZ } -> { group, heightAt(x, z), onBridge(x, z), walls, ends, update(t) } */
export function createRiver({ terrainH, streamX, streamW, bridgeZ = -44, rich = true }) {
  const group = new THREE.Group();
  group.name = 'river';
  const wood = new THREE.MeshStandardMaterial({ map: plankTex(), roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4a3622, roughness: 0.9 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x6f6d66, roughness: 0.92 });

  /* ---------------- the bridge ---------------- */
  const zb = bridgeZ, cx = streamX(zb), W = streamW(zb);
  const xA = cx - W - 2.2, xB = cx + W + 2.2, span = xB - xA, HALF = 1.0;
  const yA = terrainH(xA, zb) + 0.10, yB = terrainH(xB, zb) + 0.10;
  const deckY = (x) => { const t = (x - xA) / span; return yA + (yB - yA) * t + 0.85 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))); };
  // planks across, one instanced mesh
  const n = Math.ceil(span / 0.2);
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.05, HALF * 2), wood, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const x = xA + (i + 0.5) * span / n;
    const slope = (deckY(x + 0.05) - deckY(x - 0.05)) / 0.1;
    e.set((i % 3 - 1) * 0.01, 0, Math.atan(slope));
    p3.set(x, deckY(x) - 0.025, zb + ((i * 7) % 5 - 2) * 0.006);
    planks.setMatrixAt(i, m4.compose(p3, q.setFromEuler(e), s3.set(1, 1, 1)));
    const h = ((i * 2654435761) >>> 0) / 4294967296;                   // each plank weathered its own way
    planks.setColorAt(i, new THREE.Color().setRGB(0.62 + 0.30 * h, 0.58 + 0.26 * h, 0.52 + 0.22 * h * h));
  }
  group.add(planks);
  // stringers and handrails: tubes along the arch
  const curve = (dz, dy) => new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const x = xA + i * span / 12; return new THREE.Vector3(x, deckY(x) + dy, zb + dz); }));
  for (const dz of [-HALF + 0.1, HALF - 0.1]) group.add(new THREE.Mesh(new THREE.TubeGeometry(curve(dz, -0.12), 48, 0.07, 6), dark));
  for (const dz of [-HALF, HALF]) group.add(new THREE.Mesh(new THREE.TubeGeometry(curve(dz, 0.95), 48, 0.04, 6), wood));
  // posts every 1.4 m each side
  const nPost = Math.floor(span / 1.4) + 1;
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.05, 1.0, 6), dark, nPost * 2);
  let k = 0;
  for (let i = 0; i < nPost; i++) {
    const x = xA + 0.1 + i * (span - 0.2) / (nPost - 1);
    for (const dz of [-HALF, HALF]) posts.setMatrixAt(k++, m4.compose(p3.set(x, deckY(x) + 0.47, zb + dz), q.identity(), s3.set(1, 1, 1)));
  }
  group.add(posts);
  // log piles under the arch, standing in the water
  for (const t of [0.3, 0.5, 0.7]) {
    const x = xA + t * span, top = deckY(x) - 0.15, bottom = terrainH(x, zb) - 0.6, h = top - bottom;
    for (const dz of [-HALF + 0.15, HALF - 0.15]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, h, 8), dark);
      pile.position.set(x, bottom + h / 2, zb + dz); group.add(pile);
    }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, HALF * 2 + 0.1), dark);
    cap.position.set(x, top - 0.02, zb); group.add(cap);
  }
  // the deck you stand on, and the rails you cannot step over (only the ends are open)
  const onBridge = (x, z) => x > xA - 0.05 && x < xB + 0.05 && Math.abs(z - zb) < HALF + 0.05;
  const heightAt = (x, z) => (onBridge(x, z) ? deckY(x) : -Infinity);
  const walls = [];
  for (let i = 0; i < 6; i++) {
    const x0 = xA + 0.3 + i * (span - 0.6) / 6, x1 = xA + 0.3 + (i + 1) * (span - 0.6) / 6;
    walls.push([x0, zb - HALF - 0.05, x1, zb - HALF - 0.05, 0.28], [x0, zb + HALF + 0.05, x1, zb + HALF + 0.05, 0.28]);
  }

  /* ---------------- boulders in the riffle, foam round them ---------------- */
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex(), transparent: true, depthWrite: false, opacity: 0.8 });
  const foams = [];
  const geo = new THREE.IcosahedronGeometry(1, rich ? 3 : 1);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = p3.fromBufferAttribute(p, i); const f = 1 + 0.18 * Math.sin(v.x * 3.1 + v.z * 2.3) + 0.10 * Math.sin(v.y * 5.3 + v.x * 1.7); p.setXYZ(i, v.x * f, v.y * f * 0.62, v.z * f); } geo.computeVertexNormals(); }
  const ROCKS = [[-60, -0.55, 0.9], [-57, -0.3, 0.6], [-63.5, -0.7, 0.7], [-66, -0.15, 0.5], [-52, -0.6, 0.55]];
  for (const [z, side, size] of ROCKS) {
    const x = streamX(z) + side * streamW(z), y = terrainH(x, z);
    const r = new THREE.Mesh(geo, stone);
    r.scale.setScalar(size); r.position.set(x, y + size * 0.15, z); r.rotation.y = z * 1.7;
    group.add(r);
    const f = new THREE.Mesh(new THREE.RingGeometry(size * 0.7, size * 1.6, 24), foamMat);
    f.rotation.x = -Math.PI / 2; f.position.set(x, y + 0.03, z); f.renderOrder = 2;
    group.add(f); foams.push(f);
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });

  return {
    group, heightAt, onBridge, walls,
    ends: { west: { x: xA - 1.0, z: zb }, east: { x: xB + 1.0, z: zb } },
    bridge: { xA, xB, z: zb, half: HALF },
    snowable: [wood, dark, stone],
    /** t in seconds: the foam turns; frozen: no foam */
    update(t, frozen) { for (let i = 0; i < foams.length; i++) { foams[i].visible = !frozen; foams[i].rotation.z = t * (0.15 + 0.05 * i) * (i % 2 ? 1 : -1); } },
  };
}
