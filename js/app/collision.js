// What the walker cannot walk through, outdoors. Two kinds of obstacle:
//   blocks: circles [x, z, r] (the cabin, the tent, the fire, trunks, boulders, props...)
//   walls:  segments [ax, az, bx, bz, r] (split-rail fences post to post, the sitting logs, the bench, the bridge rails)
// A position is pushed out of every circle, then off every wall. The animals keep their own lists
// (CAT_BLOCKS in main.js) and their own steering, so changing these never moves their routes.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** push (x, z) out of every circle it is inside */
export function offBlocks(blocks, x, z) {
  for (const [bx, bz, br] of blocks) {
    const ox = x - bx, oz = z - bz, d = Math.hypot(ox, oz);
    if (d < br && d > 1e-4) { x = bx + (ox / d) * br; z = bz + (oz / d) * br; }
  }
  return [x, z];
}

/** push (x, z) off every wall segment closer than its radius */
export function offWalls(walls, x, z) {
  for (const [ax, az, bx, bz, r] of walls) {
    const ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
    const px = ax + ex * t, pz = az + ez * t, ox = x - px, oz = z - pz, d = Math.hypot(ox, oz);
    if (d < r && d > 1e-4) { x = px + (ox / d) * r; z = pz + (oz / d) * r; }
  }
  return [x, z];
}

/**
 * The fixed walls and small round things of the valley, from where they stand in world.js / flora.js.
 * fenceRuns: lists of fence posts; seats: [x, z, yaw, len] logs; bench: { x, z, yaw }; lantern: [lx, lz] in the bench's frame.
 */
export function fixedObstacles({ fenceRuns, seats, bench, lantern }) {
  const walls = [], blocks = [];
  for (const run of fenceRuns) for (let i = 0; i < run.length - 1; i++) walls.push([...run[i], ...run[i + 1], 0.32]);
  for (const [x, z, yaw, len] of seats) {
    const c = Math.cos(yaw), s = Math.sin(yaw), h = len / 2;
    walls.push([x - c * h, z + s * h, x + c * h, z - s * h, 0.48]);
  }
  const c = Math.cos(bench.yaw), s = Math.sin(bench.yaw), at = (lx, lz) => [bench.x + lx * c + lz * s, bench.z - lx * s + lz * c];
  walls.push([...at(-0.9, -0.03), ...at(0.9, -0.03), 0.42]);
  blocks.push([...at(lantern[0], lantern[1]), 0.3]);
  return { walls, blocks };
}

/** one outdoor step: out of the circles, off the walls, inside the valley's bounds */
export function settleStep(x, z, { blocks, walls, bounds }) {
  [x, z] = offBlocks(blocks, x, z);
  [x, z] = offWalls(walls, x, z);
  return [clamp(x, bounds.minX, bounds.maxX), clamp(z, bounds.minZ, bounds.maxZ)];
}
