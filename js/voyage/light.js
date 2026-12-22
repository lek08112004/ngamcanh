// The light of a region, laid on the shared uniforms; two regions' light can be blended (the last voyage).
const DEG = Math.PI / 180;
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
/** put a region's sky (sun: [bearing, height] in degrees) on the view; other, k: on the way to another */
export function paint(V, R, other = null, k = 0) {
  const s = other ? Object.fromEntries(Object.keys(R.sky).map((f) => [f, mix(R.sky[f], other.sky[f], k)])) : R.sky, U = V.U;
  const a = s.sun[0] * DEG, e = s.sun[1] * DEG;
  U.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  U.uSunCol.value.set(...s.sunCol);
  U.uZen.value.set(...s.zen);
  U.uHor.value.set(...s.hor);
  U.uGlowCol.value.set(...s.glow);
  U.uAmb.value.set(...s.amb);
  U.uHaze.value = s.haze;
  U.uNight.value = s.night;
  V.aur.uAurora.value = s.aurora;
  V.grade.uExposure.value = s.exposure;
}
