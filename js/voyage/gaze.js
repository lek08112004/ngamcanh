// "Ngắm cảnh": time to look at what has been lit. Night comes over the region, the camera leaves the
// boat and goes round the great lamp, the whole chain or the boat, and paper lanterns rise from every
// lamp that burns. It ends only when the player says so. No drawing here: numbers for voyage.js.
import { paint } from './light.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (k) => k * k * (3 - 2 * k), frac = (v) => v - Math.floor(v);
const LIFE = 48, PER_LAMP = 16, MOST = 220;        // seconds a lantern is in the air, how many a lamp sends, how many in all
export const VIEWS = [['sea', 'Toàn cảnh'], ['great', 'Đèn lớn'], ['boat', 'Trên thuyền']];

/** the region's own night: its sun becomes a low moon in the same quarter, a trace of its horizon stays */
const nightOf = (R) => ({ sky: { sun: [R.sky.sun[0], 24], sunCol: [0.24, 0.31, 0.52], zen: [0.010, 0.020, 0.075],
  hor: [0.05, 0.08, 0.17].map((v, i) => v + 0.07 * R.sky.hor[i]), glow: [0.10, 0.09, 0.15], amb: [0.050, 0.085, 0.165],
  haze: Math.max(R.sky.haze, 1900), night: 1, aurora: R.sky.aurora, exposure: 0.95 } });

/** ctx: { calm() } */
export function createGaze({ calm }) {
  let R = null, W = null, lamps = [], view = 'sea', dark = 0, wantDark = false, painted = false, age = 0, idle = 0, soon = false, lift = 0, boat = null, slow = 1.7;
  const NAMES = ['x', 'y', 'z', 'az', 'el', 'far'];                    // what is looked at, from which side, how high, log distance
  const now = {}, goal = {}, speed = {};
  /** how much stone stands between the eye and what it looks at */
  function hidden(p, az, el, dist) {
    const ex = p.x + Math.sin(az) * Math.cos(el) * dist, ey = p.y + Math.sin(el) * dist, ez = p.z - Math.cos(az) * Math.cos(el) * dist;
    let n = 0;
    for (const [x, z, r, h] of W.solids) {
      if (Math.hypot(x - p.x, z - p.z) < r + 5) continue;             // what the lamp itself stands on
      const dx = ex - p.x, dz = ez - p.z, k = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(p.x + dx * k - x, p.z + dz * k - z) < r + (k > 0.9 ? 16 : 5) && p.y + (ey - p.y) * k < h + 6) n++;
    }
    return n;
  }
  function look(id) {
    view = id;
    idle = 0;
    slow = 1.7;
    const [gx, gy, gz] = W.flames.great, on = lamps.length ? lamps : [boat];
    let mx = 0, mz = 0;
    for (const l of on) {
      mx += l.x / on.length;
      mz += l.z / on.length;
    }
    const wide = Math.max(130, ...on.map((l) => Math.hypot(l.x - mx, l.z - mz)));
    const p = id === 'great' ? { x: gx, y: gy - 3, z: gz } : id === 'boat' ? { x: boat.x, y: boat.y + 8, z: boat.z }
      : R.last ? { x: gx, y: gy, z: gz } : { x: mx, y: 34, z: mz };
    const el = id === 'sea' ? 0.17 : id === 'great' ? 0.04 : 0.03,
      dist = id === 'great' ? 84 : id === 'boat' ? 27 : R.last ? 300 : clamp(wide * 1.3, 220, 700);
    // from beyond the great lamp, looking back along the chain (the boat: with the great lamp ahead), or the nearest side with a clear view
    const want = R.last ? Math.PI : id === 'boat' ? Math.atan2(boat.x - gx, gz - boat.z) : Math.atan2(gx - mx, mz - gz);
    let best = want, least = 1e9;
    for (let i = 0; i < 32; i++) {
      const az = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 16, s = hidden(p, az, el, dist) + 0.5 * Math.abs(turnTo(az - want)) / Math.PI;
      if (s < least - 1e-6) {
        least = s;
        best = az;
      }
    }
    Object.assign(goal, p, { az: now.az + turnTo(best - now.az), el, far: Math.log(dist) });
    if (calm()) settle();
  }
  function settle() {
    for (const n of NAMES) {
      now[n] = goal[n];
      speed[n] = 0;
    }
  }
  /** a spring with no overshoot: starts gently, arrives gently, takes about 2 x `slow` seconds */
  function ease(n, dt) {
    const w = 2 / slow, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = now[n] - goal[n], v = (speed[n] + w * d) * dt;
    speed[n] = (speed[n] - w * v) * e;
    now[n] = goal[n] + (d + v) * e;
  }
  return {
    /** how far the night has come on, 0..1 */
    get depth() { return smooth(dark); },
    get view() { return view; }, get dark() { return wantDark; }, set dark(v) { wantDark = v; },
    /** region, world, the lamps that burn, the boat { x, y, z }, the camera as it stands; first: the great lamp was lit just now */
    start(region, world, lit, at, camera, first) {
      R = region;
      W = world;
      lamps = lit;
      boat = at;
      age = lift = 0;
      soon = first && !R.last;
      wantDark = !R.last;
      const c = camera.position, dx = c.x - at.x, dy = c.y - at.y - 4, dz = c.z - at.z, d = Math.max(4, Math.hypot(dx, dy, dz));
      Object.assign(now, { x: at.x, y: at.y + 4, z: at.z, az: Math.atan2(dx, -dz), el: Math.asin(clamp(dy / d, -1, 1)), far: Math.log(d) });
      for (const n of NAMES) speed[n] = 0;
      look(first ? 'great' : 'sea');
    },
    look(id) {
      soon = false;
      look(id);
    },
    turn(dx, dy) {
      soon = false;
      idle = 0;
      slow = 0.22;
      goal.az += dx;
      goal.el = clamp(goal.el + dy, -0.05, 1.25);
    },
    zoom(k) {
      soon = false;
      idle = 0;
      slow = 0.3;
      goal.far = clamp(goal.far + k, Math.log(16), Math.log(900));
    },
    /** the camera, while looking; seaAt(x, z): the height of the cloud there */
    camera(c, dt, seaAt) {
      age += dt;
      idle += dt;
      if (soon && age > 9) {
        soon = false;
        look('sea');
      }
      if (!calm() && idle > 4) goal.az += dt * 0.030 * Math.min(1, (idle - 4) / 3);
      for (const n of NAMES) ease(n, dt);
      const d = Math.exp(now.far), x = now.x + Math.sin(now.az) * Math.cos(now.el) * d, z = now.z - Math.cos(now.az) * Math.cos(now.el) * d;
      const y = Math.max(now.y + Math.sin(now.el) * d, seaAt(x, z) + 4);
      let need = 0;                                                    // over a stone, never through it
      for (const [sx, sz, r, h] of W.solids) need = Math.max(need, (h + 9 - y) * smooth(clamp((r + 34 - Math.hypot(sx - x, sz - z)) / 26, 0, 1)));
      lift += (need - lift) * Math.min(1, dt * 2.5);
      c.position.set(x, y + lift, z);
      c.up.set(0, 1, 0);
      c.lookAt(now.x, now.y, now.z);
      c.clearViewOffset();
      c.fov += ((innerWidth < innerHeight ? 68 : 48) - c.fov) * Math.min(1, dt * 1.2);
    },
    /** night coming on, or going when `on` is false; lays the light on the view while there is any to lay */
    light(V, region, on, dt) {
      dark = clamp(dark + (on && wantDark ? dt / 6 : -dt / 2.5), 0, 1);
      if (dark === 0 && !painted) return;
      paint(V, region, nightOf(region), smooth(dark));
      painted = dark > 0;
    },
    /** paper lanterns, drawn with the world's glowing points; thin: how many of them (0..1), eye: where they are seen from */
    lanterns(t, thin, eye) {
      const n = Math.round(Math.min(MOST, lamps.length * PER_LAMP) * thin);
      for (let i = 0; i < n; i++) {
        const l = lamps[i % lamps.length], a = frac(i * 0.61803), b = frac(i * 0.75488), at = age - 1 - a * 16;
        if (at < 0) continue;
        const s = at % LIFE, near = Math.min(1, s / 2) * Math.min(1, (LIFE - s) / 12), turn = b * 6.283 + s * 0.05, out = 2 + s * (0.6 + 1.5 * a);
        const g = near * (0.80 + 0.20 * Math.sin(t * (3 + 2 * b) + i)) * (l.great ? 1.15 : 1);
        const x = l.x + Math.cos(turn) * out, y = l.y + 1 + s * (1.5 + b), z = l.z + Math.sin(turn) * out;
        const far = Math.max(1, Math.hypot(x - eye.x, y - eye.y, z - eye.z) / 230);                 // far ones stay points of light, not less than a pixel
        W.point(x, y, z, 1.7 * g, 0.72 * g, 0.22 * g, (4.6 + 2 * a) * far);
      }
    },
    /** forget the night at once (another region is being opened) */
    reset() {
      dark = 0;
      painted = false;
    },
  };
}
