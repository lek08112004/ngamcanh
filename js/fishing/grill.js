// A kept fish on a green stick over the camp fire: put it on, turn it when the first side is done,
// take it off and eat. It cooks only while the fire burns, faster over a good blaze, and waits if
// the fire dies. Nothing is spoiled for good: left too long it only comes off a little charred.
// The fish leaves the creel (the save) when it is eaten, so a reload in the middle loses nothing.
import * as THREE from 'three';
import { CAMP } from '../core/layout.js';
import { fishById } from './fishdata.js';
import { buildFish } from './fishmodel.js';

/** where the stick is planted: east of the fire, clear of the logs, the stool and the kettle */
export const GRILL = { x: CAMP.fire.x + 1.12, z: CAMP.fire.z - 0.5 };
const SIDE = 18, CHAR = 45;        // seconds over a good fire for one side; how long until it chars
const RAW = new THREE.Color(1, 1, 1), DONE = new THREE.Color(0.62, 0.36, 0.15), BURNT = new THREE.Color(0.16, 0.1, 0.07);

export function createGrill({ terrainH, audio, shadows = false }) {
  const group = new THREE.Group();
  group.name = 'grill';
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d5a34, roughness: 0.9 });
  // from the ground up over the edge of the flames; the fish lies along its upper end
  const foot = new THREE.Vector3(GRILL.x, terrainH(GRILL.x, GRILL.z) - 0.05, GRILL.z);
  const dir = new THREE.Vector3(CAMP.fire.x - GRILL.x, 0, CAMP.fire.z - GRILL.z).normalize().multiplyScalar(0.72).setY(0.72).normalize();
  const stick = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 1.15, 7), wood);
  shaft.position.y = 0.575; shaft.castShadow = shadows; stick.add(shaft);
  stick.position.copy(foot);
  // turned so that the fish's side, not its back, faces up and out toward whoever tends it
  const out = new THREE.Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
  stick.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, out), dir, out));
  stick.visible = false;
  group.add(stick);

  const S = { state: 'off', id: '', cm: 0, t: 0, over: 0, hiss: 0 };
  let fish = null, skins = [];
  function clear() {
    if (fish) { stick.remove(fish); for (const m of skins) m.dispose(); }
    fish = null; skins = []; stick.visible = false; S.state = 'off';
  }
  const tint = new THREE.Color();
  function paint() {
    const k = S.state === 'first' ? 0.5 * Math.min(1, S.t / SIDE) : S.state === 'turn' ? 0.5 : S.state === 'second' ? 0.5 + 0.5 * Math.min(1, S.t / SIDE) : 1;
    tint.copy(RAW).lerp(DONE, k).lerp(BURNT, 0.7 * Math.min(1, S.over / CHAR));
    for (const m of skins) m.color.copy(tint);
  }
  return {
    group, state: S,
    get active() { return S.state !== 'off'; },
    /** put a fish over the fire */
    start(id, cm) {
      if (S.state !== 'off') return false;
      const f = fishById(id);
      if (!f) return false;
      fish = buildFish(f, Math.min(0.5, cm / 100));
      // its own plain skins, to brown without touching the live fish of the same species
      const own = new Map();
      fish.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (!own.has(m)) own.set(m, new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.6, transparent: m.transparent, side: m.side, depthWrite: m.depthWrite }));
        o.material = own.get(m); o.castShadow = shadows && !m.transparent;
      });
      skins = [...own.values()];
      fish.rotation.z = Math.PI / 2;                                 // skewered lengthwise, snout up the stick
      fish.position.y = 0.82;
      stick.add(fish); stick.visible = true;
      Object.assign(S, { state: 'first', id, cm, t: 0, over: 0, hiss: 0 });
      paint();
      return true;
    },
    turn() { if (S.state !== 'turn') return false; S.state = 'second'; S.t = 0; stick.rotateY(Math.PI); return true; },
    /** take it off the stick: { id, cm, charred } */
    eat() {
      if (S.state !== 'done') return null;
      const out = { id: S.id, cm: S.cm, charred: S.over > CHAR * 0.5 };
      clear();
      return out;
    },
    /** 0..1 of the side now cooking */
    get progress() { return Math.min(1, S.t / SIDE); },
    update(dt, fire, near, pan) {
      if (S.state === 'off' || fire < 0.06) return '';
      const heat = 0.55 + 0.75 * fire;
      S.hiss -= dt;
      if (S.hiss <= 0) { S.hiss = 0.5 + Math.random() * 0.8; if (near > 0) audio.sizzle(pan, near); }
      let ev = '';
      if (S.state === 'first' || S.state === 'second') {
        S.t += dt * heat;
        if (S.t >= SIDE) { S.state = S.state === 'first' ? 'turn' : 'done'; ev = S.state; }
      } else S.over = Math.min(CHAR, S.over + dt * heat);
      paint();
      return ev;
    },
  };
}
