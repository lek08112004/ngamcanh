// "Dạo vườn": the camera takes an unhurried walk through the beds on its own, pausing now and then
// to look down at the flowers alongside. Any key, drag or scroll hands the walk back to you, exactly
// where you are standing. Split out of main.js: the valley comes in through ctx.
import { GARDEN } from '../core/layout.js';
import { GARDEN_ARCH } from '../world/flora.js';

const DEG = Math.PI / 180;
const wrapYaw = (y) => ((y + 180) % 360 + 360) % 360 - 180;

/** the path, in world metres: from the camp down the flower walk, through the arch, round the garden */
export const STROLL = [
  [0, 6], [-1.5, -3], [-0.9, -11], [-0.9, -19], [6, -14], [13, -4], [19, 6], [GARDEN_ARCH.x - 2.5, GARDEN.z],
  [GARDEN_ARCH.x + 2, GARDEN.z], [GARDEN.x - 4.9, GARDEN.z + 4.9], [GARDEN.x, GARDEN.z + 7], [GARDEN.x + 4.9, GARDEN.z + 4.9],
  [GARDEN.x + 9, GARDEN.z + 9.6], [GARDEN.x + 15, GARDEN.z + 9.6], [GARDEN.x + 18.5, GARDEN.z + 2], [GARDEN.x + 18.6, GARDEN.z - 9],
  [GARDEN.x + 11, GARDEN.z - 4.4], [GARDEN.x + 4.9, GARDEN.z - 4.9], [GARDEN.x, GARDEN.z - 7], [GARDEN.x - 4.9, GARDEN.z - 4.9],
  [GARDEN.x - 7, GARDEN.z], [GARDEN.x - 2.9, GARDEN.z + 1.2],
];

export function createStroll(ctx) {
  const { $, walker, camBase, terrainH, view, trek, audio, clock, toast, indoor, setTour, menu, time, baseFov } = ctx;   // (ctx.storyAcc is read when used: it is made later)
  const stroll = { on: false, i: 0, pause: 0, look: 0 };

  function set(on) {
    if (stroll.on === on || (on && indoor.on)) return;
    stroll.on = on;
    const m = menu();
    if (m && m.open) m.refresh();
    if (!on) return;
    setTour(false);
    if (!walker.on) {
      walker.on = true;
      walker.x = camBase.x; walker.z = camBase.z;
      walker.eye = camBase.y - terrainH(camBase.x, camBase.z);
      [...$('spots').children].forEach((c) => c.setAttribute('aria-pressed', 'false'));
    }
    // start from the nearest point of the path, not from the beginning
    let best = 1e9;
    STROLL.forEach(([x, z], k) => { const d = Math.hypot(x - walker.x, z - walker.z); if (d < best) { best = d; stroll.i = k; } });
    stroll.pause = 0;
    if (clock.phase.id === 'night') toast('Dạo vườn ban đêm cũng được, nhưng hoa đẹp nhất khi còn nắng (phím N)');
    else toast('Cứ thả lỏng. Bấm phím bất kỳ hoặc kéo chuột để tự đi tiếp');
  }

  function update(dt) {
    const [tx, tz] = STROLL[stroll.i];
    const dx = tx - walker.x, dz = tz - walker.z, d = Math.hypot(dx, dz);
    if (stroll.pause > 0) {
      // a moment to stand and look: the gaze drifts down to the flowers alongside
      stroll.pause -= dt;
      view.pitchT = -14;
      view.yawT = view.yaw + wrapYaw(stroll.look - view.yaw) * 0.5;
      return;
    }
    if (d < 0.5) {
      stroll.i = (stroll.i + 1) % STROLL.length;
      if (stroll.i % 3 === 0) {
        stroll.pause = 5.5;
        stroll.look = view.yaw + (stroll.i % 2 ? 55 : -55);
      }
      return;
    }
    const sp = 0.95;
    const step = Math.min(d, sp * dt);
    walker.x += (dx / d) * step; walker.z += (dz / d) * step;
    walker.speed = sp;
    walker.bob += step * 2.1;
    trek.dist += step;
    ctx.storyAcc.walked += step;
    walker.stepAcc += step;
    if (walker.stepAcc > 0.86) { walker.stepAcc = 0; audio.step(false); }
    // look a little ahead of where the feet are going, and slightly down
    const t = time();
    const heading = Math.atan2(dx, -dz) / DEG;
    view.yawT = view.yaw + wrapYaw(heading + Math.sin(t * 0.21) * 16 - view.yaw);
    view.pitchT = -5 + Math.sin(t * 0.13) * 3;
    view.fovT = baseFov();
  }

  return { state: stroll, set, update };
}
