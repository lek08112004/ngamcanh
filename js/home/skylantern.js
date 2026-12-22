// "Thả đèn trời": a paper lantern with a small flame under it, let go from where you stand once it is
// dark. It fills, lifts, and drifts ahead of you on the wind; a few seconds later others go up from
// all over the valley in answer (nobody real: the scene says so by being quiet about it). Pure
// scenery: what you wished is main.js's business (it writes it in the save), never this file's.
// One instanced paper body and one cloud of glow points for all of them, two draw calls, and nothing
// at all is worked out or drawn while the sky is empty.
import * as THREE from 'three';

const LIFE = 105, FADE = 14, FILL = 3.2;       // seconds: in the air, going out at the end, filling in your hands
const H = 0.92;                                // metres, mouth to crown

const paperVertex = /* glsl */ `
attribute vec2 aLamp;          // how lit, its own number
varying vec3 vP; varying vec2 vLamp; varying vec3 vN; varying vec3 vV;
void main(){
  vP = position; vLamp = aLamp;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const paperFragment = /* glsl */ `
uniform float uTime; uniform float uDay;
varying vec3 vP; varying vec2 vLamp; varying vec3 vN; varying vec3 vV;
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main(){
  float t = clamp(vP.y / ${H.toFixed(2)}, 0.0, 1.0), a = atan(vP.z, vP.x);
  float flick = 0.90 + 0.07 * sin(uTime * 7.0 + vLamp.y * 40.0) + 0.05 * sin(uTime * 17.0 + vLamp.y * 90.0);
  // the flame sits in the mouth: the paper is brightest just over it and goes red toward the crown
  float glow = (0.22 + 1.05 * exp(-pow((t - 0.16) / 0.34, 2.0))) * flick * vLamp.x;
  vec3 warm = mix(vec3(1.0, 0.62, 0.20), vec3(0.92, 0.24, 0.07), smoothstep(0.1, 1.0, t + 0.25 * (vLamp.y - 0.5)));
  float fibre = 0.93 + 0.07 * h2(floor(vec2(a * 46.0, t * 60.0)));
  float seam = 1.0 - 0.34 * smoothstep(0.985, 1.0, abs(cos(a * 2.0)));
  float hoop = 1.0 - 0.45 * smoothstep(0.03, 0.0, t);
  float thin = 0.72 + 0.28 * abs(dot(normalize(vN), vV));          // seen edge on the light goes through more paper
  vec3 paper = vec3(0.62, 0.50, 0.38) * (0.03 + 0.34 * uDay);
  gl_FragColor = vec4((paper + warm * glow * 1.35) * fibre * seam * hoop * thin, 1.0);
}`;
const glowVertex = /* glsl */ `
uniform float uPx;             // pixels a metre covers at one metre
attribute vec2 aLamp;
varying vec2 vLamp;
void main(){
  vLamp = aLamp;
  vec4 v = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * v;
  gl_PointSize = clamp(uPx * 4.2 / max(0.5, -v.z), 9.0, 420.0);
}`;
const glowFragment = /* glsl */ `
varying vec2 vLamp;
void main(){
  float r = length(gl_PointCoord * 2.0 - 1.0);
  if (r > 1.0) discard;
  float g = exp(-r * r * 26.0) * 0.42 + exp(-r * r * 5.0) * 0.11;
  gl_FragColor = vec4(vec3(1.0, 0.56 - 0.08 * vLamp.y, 0.20) * g * (1.0 - r) * vLamp.x, 1.0);
}`;

/** the paper: a round-cornered bag, open and a little drawn in at the mouth, domed at the crown */
function bag(rich) {
  const pts = [[0.27, 0], [0.31, 0.10], [0.36, 0.28], [0.405, 0.48], [0.41, 0.62], [0.37, 0.76], [0.27, 0.86], [0.13, 0.91], [0.001, H]].map(([r, y]) => new THREE.Vector2(r, y));
  const curve = new THREE.SplineCurve(pts).getPoints(rich ? 18 : 9);
  const g = new THREE.LatheGeometry(curve, rich ? 28 : 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {                      // four soft corners: it is folded from four sheets
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.055 * Math.cos(4 * a);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** opt: { rich (medium/high), answers (how many reply), ground(x, z), calm (no swaying) } */
export function createSkyLanterns({ rich, answers, ground, calm }) {
  const MAX = answers * 2 + 8, group = new THREE.Group(), flying = [];
  const uTime = { value: 0 }, uDay = { value: 0 }, uPx = { value: 800 };
  const lampA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
  const geo = bag(rich); geo.setAttribute('aLamp', lampA);
  const paper = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: paperVertex, fragmentShader: paperFragment, uniforms: { uTime, uDay }, side: THREE.DoubleSide }), MAX);
  const pg = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage), lampB = new THREE.BufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
  pg.setAttribute('position', at); pg.setAttribute('aLamp', lampB);
  const glow = new THREE.Points(pg, new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: glowFragment, uniforms: { uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.renderOrder = 5;
  for (const o of [paper, glow]) { o.frustumCulled = false; group.add(o); }
  group.visible = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3();

  return {
    group,
    /** yours still in the air (null once it is far up), and how many there are in all */
    mine: null,
    get count() { return flying.filter((l) => l.t >= 0).length; },
    /** from (x, eye height y, z), facing yaw degrees; false when the sky is still full */
    release(x, y, z, yaw) {
      if (flying.length + answers + 1 > MAX) return false;
      const a = yaw * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a);
      this.mine = { x: x + dx * 2.6, y: Math.max(y - 0.75, ground(x + dx * 2.6, z + dz * 2.6) + 0.7), z: z + dz * 2.6, dx, dz, up: 1.0, speed: 1.25, t: 0, seed: Math.random(), mine: true };
      flying.push(this.mine);
      for (let i = 0; i < answers; i++) {
        const b = a + (Math.random() - 0.5) * 1.75, d = 20 + 150 * Math.pow(Math.random(), 1.2), px = x + Math.sin(b) * d, pz = z - Math.cos(b) * d;
        flying.push({ x: px, y: ground(px, pz) + 1.2, z: pz, dx: dx * 0.8 + (Math.random() - 0.5) * 0.5, dz: dz * 0.8 + (Math.random() - 0.5) * 0.5, up: 1.3 + Math.random() * 1.2, speed: 0.7 + Math.random() * 0.6, t: -(5 + 22 * Math.random()), seed: Math.random() });
      }
      return true;
    },
    clear() { flying.length = 0; this.mine = null; group.visible = false; },
    /** wind 0..1, day 0..1; view: pixels a metre covers at one metre from the camera */
    update(dt, wind, day, px) {
      if (!flying.length) return;
      uTime.value += dt; uDay.value = day; uPx.value = px;
      let n = 0;
      for (let i = flying.length - 1; i >= 0; i--) {
        const l = flying[i];
        l.t += dt;
        if (l.t > LIFE) { if (l === this.mine) this.mine = null; flying.splice(i, 1); continue; }
        if (l.t < 0) continue;
        const fill = l.mine ? Math.min(1, l.t / FILL) : 1, go = l.mine ? Math.min(1, Math.max(0, (l.t - FILL) / 5)) : Math.min(1, l.t / 3);
        const push = l.speed * (0.7 + 1.1 * wind) * go;
        l.x += l.dx * push * dt; l.z += l.dz * push * dt; l.y += (l.up * go + (l.mine ? 0.05 * fill : 0)) * dt;
        const s = calm ? 0 : Math.sin(l.t * 0.8 + l.seed * 20) * 0.09 * go, lit = (l.mine ? fill * fill : Math.min(1, l.t / 2.5)) * Math.min(1, (LIFE - l.t) / FADE);
        const k = (l.mine ? 0.82 + 0.18 * fill : 0.9 + 0.3 * l.seed);
        q.setFromEuler(e.set(s, l.seed * 6 + l.t * 0.10, s * 0.7));
        paper.setMatrixAt(n, m.compose(v.set(l.x, l.y, l.z), q, one.set(k * (0.62 + 0.38 * fill), k, k * (0.62 + 0.38 * fill))));
        lampA.setXY(n, lit, l.seed); lampB.setXY(n, lit * (0.93 + 0.07 * Math.sin(uTime.value * 9 + l.seed * 50)), l.seed); at.setXYZ(n, l.x, l.y + 0.16, l.z);
        n++;
      }
      paper.count = n; pg.setDrawRange(0, n);
      paper.instanceMatrix.needsUpdate = lampA.needsUpdate = lampB.needsUpdate = at.needsUpdate = true;
      group.visible = n > 0;
    },
  };
}
