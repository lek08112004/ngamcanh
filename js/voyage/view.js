// How Thuyền Mây is drawn, with the valley's own renderer (one WebGL context, one loop): solid
// things into a picture with depth, the cloud sea at half size over it, the glowing things, then
// glow, film curve and grade. Its own quality ladder: the picture's scale moves with the frame time.
import * as THREE from 'three';
import { fullVertex, skyDome, seaFragment, blendFragment, softFragment, gradeFragment, LAMPS, ROCKS } from '../shaders/voyage.js';
import { bakeTile, TILE } from './sail.js';

const TIER = {
  low: { scale: 0.75, sea: 0.34, steps: 22, skin: 3, msaa: 0, aurora: 8, bloom: true },
  medium: { scale: 1, sea: 0.5, steps: 34, skin: 6, msaa: 4, aurora: 14, bloom: true },
  high: { scale: 1, sea: 0.5, steps: 48, skin: 9, msaa: 4, aurora: 24, bloom: true },
};
const v3 = (r, g, b) => new THREE.Vector3(r, g, b);

export function createView(renderer, tierName) {
  const Q = TIER[tierName] || TIER.medium;
  const tile = bakeTile(), n = TILE * TILE, half = new Uint16Array(n * 4), H = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < n; i++) {
    half[i * 4] = H(tile.r[i]);
    half[i * 4 + 1] = H(tile.g[i]);
    half[i * 4 + 2] = H(tile.b[i]);
    half[i * 4 + 3] = H(tile.a[i]);
  }
  const tileTex = new THREE.DataTexture(half, TILE, TILE, THREE.RGBAFormat, THREE.HalfFloatType);
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.magFilter = THREE.LinearFilter;
  tileTex.minFilter = THREE.LinearMipmapLinearFilter;
  tileTex.generateMipmaps = true;
  tileTex.anisotropy = 4;
  tileTex.needsUpdate = true;

  const camera = new THREE.PerspectiveCamera(56, 1, 0.3, 9000);
  const scene = new THREE.Scene(), glow = new THREE.Scene();
  // one set of uniform objects for everything of this place (never the valley's)
  const U = {
    uSun: { value: v3(0.4, 0.3, -0.8).normalize() }, uSunCol: { value: v3(3, 2.2, 1.5) }, uZen: { value: v3(0.1, 0.2, 0.5) }, uHor: { value: v3(0.8, 0.6, 0.5) },
    uGlowCol: { value: v3(1, 0.6, 0.3) }, uAmb: { value: v3(0.5, 0.6, 0.8) }, uHaze: { value: 1500 }, uTime: { value: 0 }, uGrey: { value: 0.7 },
    uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 1, 0)) }, uTile: { value: tileTex }, uSea: { value: new THREE.Vector4(3, 9, 3, 0) },
    uEye: { value: camera.position }, uInvVP: { value: new THREE.Matrix4() }, uDepth: { value: null }, uNF: { value: new THREE.Vector2(0.3, 9000) },
    uPx: { value: new THREE.Vector2() }, uTall: { value: 500 }, uNight: { value: 0 },
    uRock: { value: Array.from({ length: ROCKS }, () => new THREE.Vector4()) }, uBoat: { value: new THREE.Vector4() },
  };
  const aur = { uAurora: { value: 0 }, uAurTime: { value: 0 }, uAurTall: { value: 2.6 }, uAurLow: { value: v3(0.08, 1, 0.42) }, uAurMid: { value: v3(0.9, 0.22, 0.6) }, uAurHigh: { value: v3(0.42, 0.18, 0.95) },
    uGlow: { value: v3(0.3, 0.44, 0.1) }, uDay: { value: 0 }, uDusk: { value: 0 }, uGalN: { value: v3(0.3, 0.8, 0.5).normalize() }, uGalC: { value: v3(0.8, -0.3, 0).normalize() } };
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
  quad.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(quad);
  const flatCam = new THREE.Camera();
  const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: fullVertex, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
  const mSky = pass(skyDome, { ...U, ...aur, uSteps: { value: 0 } });
  const mSea = pass(seaFragment, { ...U, uPix: { value: 0.001 } }, { STEPS: Q.steps, SKIN: Q.skin });
  const mBlend = pass(blendFragment, { uFrame: { value: null }, uSeaTex: { value: null }, uDepth: U.uDepth, uSeaPx: { value: new THREE.Vector2() }, uNF: U.uNF });
  const mSoft = pass(softFragment, { uFrame: { value: null }, uDir: { value: new THREE.Vector2() }, uCut: { value: 0 } });
  const mGrade = pass(gradeFragment, { uFrame: { value: null }, uSoft1: { value: null }, uSoft2: { value: null }, uExposure: { value: 0.62 },
    uBloom: { value: 0.22 }, uVeil: { value: 0 }, uTexel: { value: new THREE.Vector2() } });
  // the sky goes first inside the solid scene, behind everything
  const skyMesh = new THREE.Mesh(quad.geometry, mSky);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  let rt = null, scale = Q.scale, w = 0, h = 0, slow = 0, quick = 0;
  const T = (W, HH, opt = {}) => new THREE.WebGLRenderTarget(Math.max(2, W | 0), Math.max(2, HH | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...opt });
  function drop() { if (rt) {
    for (const k in rt) rt[k].dispose();
    if (rt.solid.depthTexture) rt.solid.depthTexture.dispose();
    rt = null;
  } }
  function size() {
    const px = Math.min(renderer.getPixelRatio(), 1.5) * scale, W = Math.round(innerWidth * px), HH = Math.round(innerHeight * px);
    if (rt && W === w && HH === h) return;
    drop();
    w = W;
    h = HH;
    const depthTexture = new THREE.DepthTexture(W, HH, THREE.UnsignedIntType);
    rt = { solid: T(W, HH, { depthBuffer: true, depthTexture, samples: Q.msaa }), sea: T(W * Q.sea, HH * Q.sea), main: T(W, HH),
      a1: T(W / 4, HH / 4), b1: T(W / 4, HH / 4), a2: T(W / 12, HH / 12), b2: T(W / 12, HH / 12) };
    U.uDepth.value = depthTexture;
    U.uPx.value.set(W, HH);
    camera.aspect = W / HH;
  }
  const run = (m, target) => {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(flat, flatCam);
  };
  function blur(src, a, b, cut) {
    const u = mSoft.uniforms;
    u.uFrame.value = src.texture;
    u.uCut.value = cut;
    u.uDir.value.set(1 / a.width, 0);
    run(mSoft, a);
    u.uFrame.value = a.texture;
    u.uCut.value = 0;
    u.uDir.value.set(0, 1 / a.height);
    run(mSoft, b);
  }
  const _m = new THREE.Matrix4();
  return {
    camera, scene, glow, U, aur, grade: mGrade.uniforms, tier: tierName,
    get scale() { return scale; },
    render() {
      size();
      const keep = { auto: renderer.autoClear, target: renderer.getRenderTarget(), shadow: renderer.shadowMap.autoUpdate };
      renderer.autoClear = true;
      renderer.shadowMap.autoUpdate = false;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      U.uInvVP.value.copy(_m).invert();
      U.uTall.value = h / (2 * Math.tan(camera.fov * Math.PI / 360)) ;
      mSea.uniforms.uPix.value = 2 * Math.tan(camera.fov * Math.PI / 360) / rt.sea.height;
      mSky.uniforms.uSteps.value = aur.uAurora.value > 0.01 ? Q.aurora : 0;
      renderer.setRenderTarget(rt.solid);
      renderer.render(scene, camera);
      run(mSea, rt.sea);
      mBlend.uniforms.uFrame.value = rt.solid.texture;
      mBlend.uniforms.uSeaTex.value = rt.sea.texture;
      mBlend.uniforms.uSeaPx.value.set(rt.sea.width, rt.sea.height);
      run(mBlend, rt.main);
      renderer.autoClear = false;
      renderer.setRenderTarget(rt.main);
      renderer.render(glow, camera);
      renderer.autoClear = true;
      blur(rt.main, rt.a1, rt.b1, 1.1);
      blur(rt.b1, rt.a2, rt.b2, 0);
      const g = mGrade.uniforms;
      g.uFrame.value = rt.main.texture;
      g.uSoft1.value = rt.b1.texture;
      g.uSoft2.value = rt.b2.texture;
      run(mGrade, null);
      renderer.autoClear = keep.auto;
      renderer.shadowMap.autoUpdate = keep.shadow;
      renderer.setRenderTarget(keep.target);
    },
    /** the picture's own scale follows the frame time (seconds); a change waits until it is sure */
    pace(dt) {
      if (dt > 0.2) return;
      if (dt > 0.027) {
        slow += dt;
        quick = 0;
      } else if (dt < 0.0175) {
        quick += dt;
        slow = Math.max(0, slow - dt * 0.5);
      } else quick = 0;
      if (slow > 2 && scale > 0.6) {
        scale = Math.max(0.6, scale - 0.1);
        slow = 0;
      } else if (quick > 20 && scale < Q.scale) {
        scale = Math.min(Q.scale, scale + 0.1);
        quick = 0;
      }
    },
    /** build every shader before the first picture, behind the veil */
    async warm() {
      size();
      const all = new THREE.Scene();
      for (const m of [mSea, mBlend, mSoft, mGrade]) {
        const q = new THREE.Mesh(quad.geometry, m);
        q.frustumCulled = false;
        all.add(q);
      }
      renderer.setRenderTarget(rt.main);
      await Promise.all([renderer.compileAsync(all, camera), renderer.compileAsync(glow, camera), renderer.compileAsync(scene, camera)]);
      renderer.setRenderTarget(null);
    },
    drop,
  };
}
