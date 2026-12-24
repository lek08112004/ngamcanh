// How often a frame is drawn. A 120, 144 or 240 Hz screen asks for a picture that many times a
// second, which keeps the graphics card at full power (heat, fan, battery) for a calm view that
// looks the same at half the rate. So by default every second, third... call is let through: a whole
// divisor of the screen's own rate, so frames stay evenly spaced, never under about 55 a second.
// A 60 to 90 Hz screen is left alone. "Tối đa" (settings.frames, this device only) lifts it.
const FLOOR = 1000 / 55;

export function createPacer(calm) {
  const gaps = [];
  let prev = 0, drawn = 0, period = 0;
  return {
    calm,
    /** what the screen's own interval was measured to be, and how many of them one frame takes */
    get state() { return { period, every: Math.max(1, Math.floor(FLOOR / (period || FLOOR))) }; },
    /** called with every requestAnimationFrame time: is this one drawn? */
    due(now) {
      const gap = now - prev; prev = now;
      if (gap > 1 && gap < 100) {
        gaps.push(gap);
        // the shortest tenth: a slow frame of ours lengthens a gap, nothing shortens one
        if (gaps.length === 60) { gaps.sort((a, b) => a - b); period = gaps[6]; gaps.length = 0; }
      }
      const { every } = this.state;
      if (this.calm && every > 1 && now - drawn < (every - 0.5) * period) return false;
      drawn = now;
      return true;
    },
  };
}
