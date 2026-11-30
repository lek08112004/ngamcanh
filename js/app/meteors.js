// Shooting stars on the valley's night sky: one at a time, somewhere ahead of where you look, every
// 5-16 s while it is dark. The streak itself is drawn by the sky shader (uMetHead, uMetTail, uMetColor);
// this only moves it. `meteor` is shared: the story counts one you were looking at, a wish catches one.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createMeteors({ skyMat, audio, game, uDay, view }) {
  const meteor = { active: false, t: 0, dur: 1, a: new THREE.Vector3(), b: new THREE.Vector3(), head: new THREE.Vector3(), wait: 5, caught: false };
  const _t = new THREE.Vector3();
  const dirFrom = (azDeg, elDeg, out) => {
    const az = azDeg * DEG, el = elDeg * DEG;
    return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  };
  function spawn(playing) {
    const az = view.yaw + (Math.random() * 2 - 1) * 36;
    const el = clamp(view.pitch + 10 + Math.random() * 22, 16, 78);
    dirFrom(az, el, meteor.a);
    const sweep = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 14);
    dirFrom(az + sweep, Math.max(8, el - 7 - Math.random() * 10), meteor.b);
    meteor.t = 0;
    meteor.dur = playing ? 1.25 + Math.random() * 0.6 : 0.65 + Math.random() * 0.6;
    meteor.active = true;
    meteor.caught = false;
    skyMat.uniforms.uMetColor.value.set(0.80, 0.93, 1.0);
    audio.meteor();
  }
  /** each frame; mode: the valley's mode ('play' makes them slower and rarer) */
  function update(dt, mode) {
    const u = skyMat.uniforms;
    if (!meteor.active) {
      game.meteorDir = null;
      meteor.wait -= dt;
      if (meteor.wait <= 0 && uDay.value < 0.2) {
        spawn(mode === 'play');
        meteor.wait = mode === 'play' ? 8 + Math.random() * 8 : 5 + Math.random() * 11;
      }
      u.uMetHead.value.w = 0;
      return;
    }
    meteor.t += dt / meteor.dur;
    if (meteor.t >= 1) { meteor.active = false; game.meteorDir = null; u.uMetHead.value.w = 0; return; }
    const p = meteor.t;
    meteor.head.copy(meteor.a).lerp(meteor.b, p).normalize();
    _t.copy(meteor.a).lerp(meteor.b, Math.max(0, p - 0.32)).normalize();
    u.uMetHead.value.set(meteor.head.x, meteor.head.y, meteor.head.z, Math.pow(Math.sin(Math.PI * p), 0.6) * (meteor.caught ? 2.2 : 1));
    u.uMetTail.value.copy(_t);
    game.meteorDir = meteor.caught ? null : meteor.head;
  }
  return { meteor, update };
}
