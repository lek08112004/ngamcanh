// The three quality tiers (low / medium / high), and which one this device gets.
// Chosen from the device unless the visitor picks one (settings.quality, or ?q= in the address).
// Within a tier the image stays sharp; if frames drop, main.js's adaptQuality() sheds detail step by
// step (aurora → lens → grass → flowers → resolution) and gives it back.
// Anything new that costs frame time must have a value here, and a fallback on `low`.

/** per tier: aurora steps, grass counts, roof turf, terrain detail, flower LOD, counts, pixel ratio range, MSAA, lens taps, shadow map, mountain detail */
export function tiersFor(dpr) {
  return {
    low: { steps: 14, grassNear: 9000, grass: 24000, grassFar: 0, roof: 2500, terrainQ: 0, flowerLod: 0, snow: 1200, sharp: 0, tulips: 5000, garden: 0.3, trees: 110, rain: 700, stars: 1400, flies: 30, maxPR: 1, minPR: 0.7, msaa: 0, lens: 0, shadow: 0, mountains: 0.4, mtnMap: 256, mtnQ: 0 },
    medium: { steps: 20, grassNear: 30000, grass: 60000, grassFar: 26000, roof: 6000, terrainQ: 1, flowerLod: 4.5, snow: 3000, sharp: 0.22, tulips: 11000, garden: 0.6, trees: 260, rain: 1500, stars: 2400, flies: 50, maxPR: Math.min(dpr, 1.25), minPR: 0.85, msaa: 2, lens: 12, shadow: 2048, mountains: 0.66, mtnMap: 512, mtnQ: 1 },
    high: { steps: 32, grassNear: 50000, grass: 110000, grassFar: 50000, roof: 12000, terrainQ: 1, flowerLod: 7, snow: 6000, sharp: 0.32, tulips: 20000, garden: 1, trees: 420, rain: 2600, stars: 3200, flies: 80, maxPR: Math.min(dpr, 2), minPR: Math.min(dpr, 1), msaa: 4, lens: 22, shadow: 4096, mountains: 1, mtnMap: 1024, mtnQ: 2 },
  };
}

/** touch or a small screen: treated as a weak device */
export const isCoarse = () => matchMedia('(pointer: coarse)').matches;
export const isLowPower = () => isCoarse() || Math.min(innerWidth, innerHeight) < 560;

/** the tier this device gets in automatic mode: software GL → low, integrated or mobile GPU → medium */
export function detectTier() {
  if (isLowPower()) return 'low';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low';
    // integrated and mobile-class chips
    if (/intel|uhd|iris|hd graphics|mali|adreno|powervr|radeon\(tm\) graphics|radeon\(tm\) \d{3}m\b|vega \d/i.test(gpu) && !/arc\b/i.test(gpu)) return 'medium';
  } catch (e) { return 'medium'; }
  if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) return 'medium';
  return 'high';
}

/** the pixel-ratio range for a tier, kept within a pixel budget (4K at 200 % would be far too many pixels) */
export function pixelRange(tier, base, dpr) {
  const budget = Math.sqrt((tier === 'high' ? 4.6e6 : 2.6e6) / Math.max(1, innerWidth * innerHeight));
  const maxPR = Math.max(Math.min(base.maxPR, budget), Math.min(dpr, tier === 'low' ? 0.8 : 1));
  return { maxPR, minPR: Math.min(base.minPR, maxPR) };
}
