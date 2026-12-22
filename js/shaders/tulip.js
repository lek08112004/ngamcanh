// Flower shader. Every petal and leaf is a smooth curved strip carrying UVs:
// the silhouette (rounded petal tip, pointed leaf) is cut per pixel, so no polygon
// edges show; the surface gets a throat-to-rim gradient, veins, wrap lighting,
// and light glowing through the petal when the sun is behind it.
import { lightGLSL } from './light.js';

const windGLSL = /* glsl */ `
// A gust runs across the bed as a wave, but no two stems answer it at the same instant: a
// tall thin one is late and swings far, a stiff short one hardly moves. Each stem has its
// own stiffness (how late and how much) and its own natural sway, so the bed ripples
// instead of nodding all together.
// wind (weather.js, 0 calm .. 1 blustery) widens the sway and sends the same gust fronts across the
// beds as across the meadow (grass.js), each stem late by its own lag.
vec2 windBend(vec2 wp, float seed, float t, float wind){
  float lag = fract(seed * 17.31) * 1.1;
  float stiff = 0.65 + 0.70 * fract(seed * 5.77);
  float gust = sin(wp.x * 0.12 + (t - lag) * 0.9 + sin(wp.y * 0.10 + t * 0.3) * 2.0) * 0.5 + 0.5;
  float swell = sin(wp.x * 0.031 - wp.y * 0.045 + t * 0.35) * 0.5 + 0.5;
  float own = 1.7 + 1.5 * fract(seed * 9.13);
  float flutter = sin(t * own + seed * 40.0 + wp.x * 1.7) * (0.035 + 0.05 * gust) * (1.0 + 0.8 * wind);
  float along = dot(wp, vec2(0.86, 0.38)) + sin(dot(wp, vec2(-0.38, 0.86)) * 0.07) * 6.0;
  float front = pow(sin(along * 0.055 - (t - lag) * 1.25) * 0.5 + 0.5, 8.0) * smoothstep(0.15, 0.6, wind);
  vec2 dir = normalize(vec2(0.86, 0.38) + vec2(0.0, (fract(seed * 3.3) - 0.5) * 0.5));
  float amt = (0.06 + 0.26 * gust * (0.4 + 0.6 * swell)) * (1.0 + 0.7 * wind) + 0.30 * front;
  return dir * amt / stiff + vec2(-0.38, 0.86) * flutter * 0.6 + vec2(0.86, 0.38) * flutter;
}
`;

const outlineGLSL = /* glsl */ `
// The outline of a petal or leaf at v (0 base .. 1 tip), as a half width 0..1; the colour pass and the
// shadow map cut the same shapes. pet: this petal's own number, so no two lips are frayed alike.
float outlineAt(float kind, float u, float v, float pet){
  float w, wob = sin(v * 23.0 + pet * 40.0) * 0.6 + sin(v * 51.0 + pet * 90.0 + u * 3.0) * 0.4;
  if (kind > 6.5) {                                   // cosmos: a broad ray, pleated, its tip cut in three teeth
    w = mix(0.34, 1.0, smoothstep(0.0, 0.42, v)) * pow(max(1.0 - pow(max(v - 0.62, 0.0) / 0.38, 4.0), 0.0), 0.5);
    w *= 1.0 - smoothstep(0.86, 0.99, v) * (0.30 + 0.30 * cos(u * 9.4));
  } else if (kind > 5.5) {                            // poppy: broad tissue, its rim creased and nibbled
    w = mix(0.46, 1.0, smoothstep(0.0, 0.25, v)) * pow(max(1.0 - pow(max(v - 0.66, 0.0) / 0.34, 3.4), 0.0), 0.5);
    w *= 1.0 + 0.045 * wob * smoothstep(0.45, 1.0, v);
  } else if (kind > 3.5) {                            // sunflower, daisy: a parallel strap drawn to a blunt point
    w = mix(0.50, 1.0, smoothstep(0.0, 0.25, v)) * sqrt(max(1.0 - pow(max(v - 0.42, 0.0) / 0.58, 1.9 + pet), 0.0));
    w *= 1.0 + 0.03 * wob;
  } else if (kind > 2.5) {                            // rose: broad, the lip nearly square with a slight notch
    w = mix(0.50, 1.0, smoothstep(0.0, 0.22, v)) * pow(max(1.0 - pow(max(v - 0.68, 0.0) / 0.32, 3.6), 0.0), 0.5);
    w *= 1.0 - (0.06 + 0.10 * pet) * exp(-u * u * 18.0) * smoothstep(0.82, 1.0, v);
    w *= 1.0 + 0.030 * wob * smoothstep(0.4, 1.0, v);
  } else if (kind > 0.5) {                            // tulip: from a narrow claw to a rounded tip, the rim a little ruffled
    w = mix(0.30, 1.0, smoothstep(0.0, 0.32, v)) * sqrt(max(1.0 - pow(max(v - 0.58, 0.0) / 0.42, 1.8 + 0.7 * pet), 0.0));
    w *= 1.0 + 0.035 * wob * smoothstep(0.35, 1.0, v);
  } else {                                            // a leaf tapers to a point
    w = mix(0.25, 1.0, smoothstep(0.0, 0.25, v)) * pow(max(1.0 - v, 0.0), 0.55);
  }
  return w;
}
`;

export const tulipVertex = /* glsl */ `
uniform float uTime;
uniform float uDay;
uniform float uGrow;      // 0 = not up this season .. 1 = full size
uniform vec4 uTint;       // rgb + amount: recolours the petals (roses become winter camellias)
uniform vec3 uSunDir;
attribute vec3 aOffset;
attribute vec3 aParams;   // x: height, y: yaw, z: seed
attribute vec3 aColor;
attribute vec2 aInfo;     // x: 0 leaf/stem, 1 tulip petal, 2 seed disc, 3 rose petal, 4 ray petal, 5 yellow disc, 6 poppy petal, 7 cosmos petal, plus the petal's own number 0..0.4; y: how much it opens
attribute vec2 aUv;       // x: across the petal (-1..1, 0 = no cut-out), y: base to tip
varying vec3 vCol;
varying vec3 vN;
varying vec3 vWorld;
varying vec2 vUv;
varying float vKind;
varying float vY;
varying float vSeed;
varying float vVis;
${windGLSL}
${lightGLSL}
void main(){
  if (uGrow < 0.03) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
#ifdef LOD_NEAR
  if (distance(aOffset.xz, cameraPosition.xz) > LOD_NEAR) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
#endif
#ifdef LOD_FAR
  if (distance(aOffset.xz, cameraPosition.xz) <= LOD_FAR) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
#endif
  vec3 p = position;
  // most blooms stay goblets by day; one here and there has opened wide to the sun
  float open = mix(0.42, 0.80 + 0.55 * aParams.z * aParams.z * aParams.z, uDay);
  // and no bloom opens evenly: one side of the cup spreads further than the other
  float lop = 1.0 + 0.16 * sin(atan(position.z, position.x) * 2.0 + aParams.z * 25.0) + 0.08 * sin(atan(position.z, position.x) * 3.0 + aParams.z * 61.0);
  p.xz *= mix(1.0, open * lop, aInfo.y);
  float c = cos(aParams.y);
  float s = sin(aParams.y);
  float size = aParams.x * uGrow;
  p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z) * size;
  vN = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
  float k = position.y * position.y * size;
  // No two stems stand alike: each leans its own way and curves as it rises (most a little,
  // one in a few a lot), and each nods to its own slow rhythm on top of the wind.
  float la = aParams.z * 37.0;
  vec2 lean = vec2(cos(la), sin(la));
  float much = fract(aParams.z * 13.7);
#ifdef DEPTH_ONLY
  const float windNow = 0.0;          // the shadow caster holds still (see the frozen uTime)
#else
  float windNow = uWeather.y;
#endif
  vec2 bend = windBend(aOffset.xz, aParams.z, uTime, windNow)
    + lean * (0.05 + 0.34 * much * much)
    + lean.yx * vec2(1.0, -1.0) * (sin(uTime * (0.6 + fract(aParams.z * 7.0)) + aParams.z * 30.0) * 0.024 + (fract(aParams.z * 5.3) - 0.5) * 0.16);
  // The stem is a curve, and whatever grows on it turns with it: a point out to one side of
  // the axis is carried down or up by the slope of the stem at its height, so a bloom on a
  // leaning stem faces the way the stem leans instead of staying level.
  vec2 slope = bend * 2.0 * position.y;
  p.y -= dot(p.xz, slope) + 0.5 * dot(bend, bend) * k * position.y;
  p.xz += bend * k;
  vN = normalize(vN + vec3(slope.x, 0.0, slope.y) * vN.y - vec3(0.0, dot(vN.xz, slope), 0.0));
  if (aInfo.x > 0.5) p += vec3(normal.x, 0.0, normal.z) * sin(uTime * 2.3 + aParams.z * 50.0 + position.y * 26.0) * 0.0022 * aUv.y * size;
  vec3 world = aOffset + p;
  vCol = aInfo.x > 2.5 && aInfo.x < 3.5 ? mix(aColor, uTint.rgb, uTint.a) : aColor;
  vUv = aUv;
  vKind = aInfo.x;
  vY = position.y;
  vSeed = aParams.z;
#ifdef DEPTH_ONLY
  vVis = 1.0;
#else
  // flowers stand in the shadow map themselves: look from just sunward of this point, so a
  // petal is shaded by its neighbours and by the cabin, not by itself
  vVis = sunShadowLite(world + uSunDir * 0.16) * cloudShade(aOffset.xz, uTime);
#endif
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

export const tulipFragment = /* glsl */ `
uniform float uTime;
uniform float uDay;
uniform vec3 uAmb;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform vec3 uAuroraTint;
uniform vec3 uCabinLight;
uniform vec4 uFireLight;
uniform vec4 uLampLight;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec3 vCol;
varying vec3 vN;
varying vec3 vWorld;
varying vec2 vUv;
varying float vKind;
varying float vY;
varying float vSeed;
varying float vVis;
${outlineGLSL}
float fhash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float fnoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fhash(i), fhash(i + vec2(1.0, 0.0)), f.x), mix(fhash(i + vec2(0.0, 1.0)), fhash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  float u = vUv.x;
  float v = vUv.y;
  float au = abs(u);
  float pet = fract(vKind) * 2.5;          // this petal's own number, 0..1
  bool rose = vKind > 2.5 && vKind < 3.5;
  bool ray = vKind > 3.5 && vKind < 4.5;
  bool poppy = vKind > 5.5 && vKind < 6.5;
  bool cosmos = vKind > 6.5;
  bool disc = (vKind > 1.5 && vKind < 2.5) || (vKind > 4.5 && vKind < 5.5);
  bool petal = vKind > 0.5 && !disc;

  float alpha = 1.0;
  if (au > 0.001 && !disc) {
    float w = outlineAt(vKind, u, v, pet);
    // the cut is as crisp as the pixels allow: razor-edged close up, soft only far away
    float ew = clamp(fwidth(au) * 1.6, 0.006, 0.10);
    alpha = 1.0 - smoothstep(w - ew, w, au);
    if (alpha < 0.02) discard;
  }

  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec3 L = uSunDir;
  float vBump = 0.0;
  float closeUp = 1.0 - smoothstep(2.5, 7.0, dist);        // fine surface detail only where it can be seen

  vec3 albedo;
  float thin = 0.0;                       // how much light passes through
  float gloss = 0.5;                      // how smooth the surface is here: 0 matte .. 1 waxy (varies, or it reads as plastic)
  // how old this bloom is: most are in their prime, one in a few is going over
  float old = smoothstep(0.72, 1.0, fract(vSeed * 7.77));
  // full-strength pigment is what looks like plastic: a petal is water and air, so its colour is broken
  // from bloom to bloom, from petal to petal and along each petal
  float pale = smoothstep(0.35, 0.75, min(vCol.r, min(vCol.g, vCol.b)));                    // a white or cream variety
  vec3 pig = mix(vec3(dot(vCol, vec3(0.30, 0.55, 0.15))), vCol, 0.86 + 0.10 * pet);
  pig *= mix(vec3(1.0), vec3(1.05, 0.95, 0.90) + 0.10 * vec3(fract(vSeed * 3.1), fract(vSeed * 5.3), fract(vSeed * 9.7)), 0.8);
  // tissue is never flat: low swells across it and a fine crepe on top, as relief for the light below
  vec2 q0 = vec2(u * 2.6 + pet * 31.0, v * 4.5 + vSeed * 17.0), q1 = vec2(u * 13.0 + pet * 57.0, v * 19.0 + vSeed * 29.0);
  float fineOn = closeUp * (1.0 - smoothstep(0.25, 0.7, max(fwidth(q1.x), fwidth(q1.y))));
  float swell = fnoise(q0), crepe = fnoise(q1);
  vec2 relief = vec2(fnoise(q0 + vec2(0.35, 0.0)) - swell, fnoise(q0 + vec2(0.0, 0.35)) - swell) * 0.55
    + vec2(fnoise(q1 + vec2(0.4, 0.0)) - crepe, fnoise(q1 + vec2(0.0, 0.4)) - crepe) * 0.30 * fineOn;
  if (cosmos) {
    // eight broad pleated rays, silk rather than wax: long furrows from the eye to the teeth
    float pl = cos(u * 14.0 + pet * 3.0), near = 1.0 - smoothstep(0.3, 0.9, fwidth(u * 14.0));
    albedo = pig * 0.31 * mix(vec3(0.80, 0.62, 0.72), vec3(1.05), smoothstep(0.0, 0.45, v));
    albedo *= 1.0 - 0.10 * (0.5 - 0.5 * pl) * near;
    vBump = -sin(u * 14.0 + pet * 3.0) * 0.20 * near;
    thin = 0.85; gloss = 0.12;
  } else if (poppy) {
    // crumpled silk: creases fan out from the heart, a black blotch at the base, the rim almost clear
    float fan = u * (7.0 + 5.0 * pet) + fnoise(vec2(u * 5.0 + pet * 20.0, v * 3.0)) * 3.2;
    float cr = sin(fan), near = 1.0 - smoothstep(0.3, 1.0, fwidth(fan));
    albedo = pig * 0.31 * mix(0.60, 1.12, smoothstep(0.05, 0.9, v)) * (0.90 + 0.16 * swell);
    albedo *= 1.0 - 0.14 * (0.5 - 0.5 * cr) * near * smoothstep(0.1, 0.5, v);
    albedo = mix(albedo, vec3(0.012, 0.007, 0.012), smoothstep(0.30, 0.16, v + 0.05 * sin(u * 11.0 + pet * 9.0)) * step(0.3, fract(vSeed * 4.7)));
    vBump = cos(fan) * 0.34 * near * smoothstep(0.05, 0.4, v);
    relief *= 1.7;
    thin = 1.0; gloss = 0.16;
  } else if (ray) {
    // warm and deep at the base, clear toward the tip, with the two long folds every ray has
    albedo = pig * vec3(0.27, 0.25, 0.26) * mix(mix(vec3(0.86, 0.60, 0.40), vec3(0.84, 0.86, 0.74), pale), vec3(1.0), smoothstep(0.0, 0.6, v));
    float fold = exp(-pow((au - 0.36) * 9.0, 2.0));
    albedo *= 1.0 - 0.13 * fold * (1.0 - 0.5 * v);
    albedo *= 0.92 + 0.14 * swell;
    vBump = sign(u) * (fold * 0.30 - exp(-u * u * 30.0) * 0.12);
    thin = 0.62;
    gloss = 0.16 + 0.16 * fold;
  } else if (rose) {
    // velvet: deep colour in the heart, paling toward the lip, hardly any veining
    float grad = mix(mix(0.42, 0.78, pale), 1.10, smoothstep(0.0, 0.95, v));
    albedo = pig * mix(0.30, 0.35, pale) * grad;
    albedo = mix(albedo * mix(0.35, 0.80, pale), albedo, smoothstep(0.0, 0.30, v));
    // a pale rose blushes: warm toward the heart, a breath of green outside, never grey
    albedo = mix(albedo, albedo * mix(vec3(1.10, 0.90, 0.72), vec3(1.0, 1.0, 0.95), smoothstep(0.1, 0.8, v)), pale);
    float veins = cos(u * 11.0 + sin(v * 5.0 + vSeed * 20.0) * 0.9);
    albedo *= 0.992 + 0.008 * veins * smoothstep(0.2, 0.8, v);
    albedo += vCol * 0.045 * smoothstep(0.80, 1.0, v);
    float mott = fnoise(vec2(u * 4.0 + vSeed * 30.0, v * 6.0));
    albedo *= 0.95 + 0.08 * mott;
    // the heart of the bloom holds a warmer, deeper tone than the open lips
    albedo = mix(albedo * vec3(1.06, 0.94, 0.86), albedo, smoothstep(0.0, 0.7, v));
    albedo *= 0.88 + 0.20 * pet;
    vBump = -sin(u * 11.0 + sin(v * 5.0 + vSeed * 20.0) * 0.9) * 0.04 * smoothstep(0.2, 0.8, v);
    thin = 0.70;
    gloss = 0.08;
  } else if (petal) {
    // a tulip tepal: satin, deepest in colour low down, a pale blotch at the very base,
    // fine parallel veins running to the tip, the rim thin enough to glow
    float grad = mix(0.62, 1.06, smoothstep(0.05, 0.95, v));
    albedo = pig * 0.30 * grad * (0.92 + 0.14 * pet);
    // the outside of a tepal carries a dull green flame up its middle, and the colour runs unevenly in long streaks
    albedo = mix(albedo, albedo * vec3(0.80, 0.90, 0.62), 0.55 * exp(-u * u * 9.0) * smoothstep(0.75, 0.05, v));
    albedo *= 0.90 + 0.20 * fnoise(vec2(u * 9.0 + pet * 40.0, v * 1.6 + vSeed * 6.0));
    vec3 blotch = mix(vec3(0.16, 0.15, 0.05), vec3(0.20, 0.19, 0.15), vSeed);
    albedo = mix(blotch, albedo, smoothstep(0.02, 0.20, v + 0.04 * sin(u * 9.0)));
    float vp = u * 44.0 + sin(v * 5.0 + vSeed * 20.0) * 0.5;
    float fineVeins = cos(vp);
    albedo *= 1.0 - 0.06 * (0.5 - 0.5 * fineVeins) * smoothstep(0.1, 0.5, v) * (0.3 + 0.7 * closeUp) * (1.0 - smoothstep(0.3, 0.8, fwidth(vp)));
    albedo *= 1.0 - 0.10 * exp(-u * u * 60.0) * (1.0 - v * 0.6);                              // midrib groove
    float mott = fnoise(vec2(u * 3.0 + vSeed * 30.0, v * 5.0));
    albedo *= 0.92 + 0.14 * mott;
    // some varieties are feathered: a paler flame licking up from the base
    float flame = step(0.80, fract(vSeed * 5.37)) * smoothstep(0.55, 0.15, au + 0.25 * fnoise(vec2(u * 6.0, v * 14.0 + vSeed * 9.0))) * smoothstep(0.9, 0.2, v);
    albedo = mix(albedo, albedo * 0.5 + vec3(0.20, 0.17, 0.10), flame * 0.55);
    albedo += vCol * 0.035 * smoothstep(0.75, 1.0, max(au, v));                               // paler, thinner rim
    vBump = -sin(vp) * 0.07 * closeUp * smoothstep(0.1, 0.5, v);
    vBump += exp(-u * u * 60.0) * sign(u) * 0.22 * (1.0 - v * 0.6);
    thin = 0.80 + 0.25 * smoothstep(0.6, 1.0, au);
    // the satin is uneven: glossier on the swell between veins and where the wax is thick,
    // dull in the vein grooves, at the thin rim and in the base blotch
    gloss = (0.22 + 0.34 * mott) * (0.78 + 0.22 * fineVeins * closeUp) * (1.0 - 0.55 * smoothstep(0.80, 1.0, max(au, v))) * smoothstep(0.02, 0.22, v);
  } else if (disc) {
    // the seed head: hundreds of florets on two families of spirals crossing each other
    // (21 one way, 34 the other), dark and tight at the centre, open and dusted with
    // pollen in a ring toward the rim
    float r = length(vUv);
    float a = atan(vUv.y, vUv.x);
    float lr = log(max(r, 0.03));
    float seeds = sin(a * 21.0 + lr * 34.0) * sin(a * 34.0 - lr * 21.0);
    // each floret is a soft bump, not a square: no checkerboard
    float floret = smoothstep(-0.9, 0.9, seeds) * (0.55 + 0.45 * closeUp) + 0.5 * (0.45 - 0.45 * closeUp);
    if (vKind > 4.5) {
      albedo = mix(vec3(0.20, 0.13, 0.012), vec3(0.42, 0.33, 0.035), floret) * (0.7 + 0.5 * r);
    } else {
      vec3 heart = mix(vec3(0.050, 0.060, 0.016), vec3(0.090, 0.085, 0.022), floret);          // unopened, greenish
      vec3 body = mix(vec3(0.018, 0.011, 0.005), vec3(0.085, 0.048, 0.016), floret);
      vec3 ring = mix(vec3(0.075, 0.042, 0.010), vec3(0.200, 0.118, 0.022), floret);            // florets in bloom
      albedo = mix(heart, body, smoothstep(0.10, 0.30, r));
      albedo = mix(albedo, ring, smoothstep(0.55, 0.78, r) * (1.0 - smoothstep(0.92, 1.0, r)));
    }
    vBump = (floret - 0.5) * 0.5 * closeUp;
    gloss = 0.10;
  } else {
    // leaves are not one green: some plants run blue-grey, some yellow; the young top is light, the foot dull
    // and here and there browned at the tip. A stem (no outline) is paler and a little ruddy at the base.
    float hue = fract(vSeed * 2.9 + pet * 0.35);
    vec3 deep = mix(vec3(0.030, 0.052, 0.026), vec3(0.034, 0.050, 0.013), hue), young = mix(vec3(0.078, 0.122, 0.060), vec3(0.108, 0.136, 0.036), hue);
    albedo = mix(deep, young, clamp(v * 0.75 + 0.30 * swell - 0.10, 0.0, 1.0));
    if (au < 0.001 && closeUp >= 0.0) albedo = mix(albedo, vec3(0.092, 0.110, 0.042), 0.45) * mix(vec3(1.08, 0.86, 0.72), vec3(1.0), smoothstep(0.0, 0.35, v));
    albedo = mix(albedo, vec3(0.130, 0.090, 0.035), smoothstep(0.80, 1.0, v + 0.25 * crepe) * step(0.62, fract(pet * 3.7 + vSeed * 5.1)) * step(0.001, au) * 0.75);
    albedo += vec3(0.020, 0.040, 0.008) * exp(-u * u * 70.0) * step(0.001, au);               // midrib
    float lv = sin(au * 30.0 - v * 22.0);                                                     // side veins sweeping to the tip
    albedo *= 1.0 - 0.11 * lv * closeUp * step(0.001, au) * (1.0 - smoothstep(0.5, 1.2, fwidth(au * 30.0 - v * 22.0)));
    vBump = lv * 0.12 * closeUp * sign(u) * step(0.001, au);
    thin = 0.60;
    gloss = 0.14 + 0.20 * swell;                    // a leaf is mostly matte, waxier in patches
  }

  if (petal) {
    // going over: the rim browns and dries first, and the whole bloom fades
    float rim = smoothstep(0.70, 1.0, max(au * 0.96, v) + 0.16 * (crepe - 0.5));
    albedo = mix(albedo, mix(vec3(dot(albedo, vec3(0.4))), albedo, 0.72) * vec3(1.04, 0.98, 0.90), old * 0.55);
    albedo = mix(albedo, vec3(0.115, 0.066, 0.028), rim * old * 0.62);
  }
  // tilt the normal along the veins and by the relief of the tissue
  vec3 T = normalize(cross(N, vec3(0.0, 1.0, 0.001))), B = cross(N, T);
  if (disc) relief = vec2(0.0);
  N = normalize(N + T * (vBump - relief.x * 1.25) - B * relief.y * 1.25);
  float nl = dot(N, L);
  // light goes into a thin petal and comes out of both faces: the thinner it is, the softer the turn from
  // lit to shaded. A hard turn on a smooth curve is what reads as moulded plastic.
  float wrap = 0.24 + 0.22 * clamp(thin, 0.0, 1.0);
  float diff = clamp(nl * (1.0 - wrap) + wrap, 0.0, 1.0);
  float through = pow(clamp(-nl, 0.0, 1.0), 1.4) * thin;
  // looking toward the sun through a petal the glow is strongest, and light that has passed
  // through tissue comes out deeper and more saturated than light bounced off it
  through *= 0.75 + 0.9 * pow(max(dot(-V, L), 0.0), 3.0);
  vec3 transCol = albedo * (1.0 + 1.6 * clamp(albedo - dot(albedo, vec3(0.333)), 0.0, 1.0) / max(dot(albedo, vec3(0.333)), 0.01));
  float sky = 0.55 + 0.45 * N.y;
  float ao = mix(0.42, 1.0, smoothstep(0.0, 0.55, vY));           // darker down among the stems
  if (rose) ao *= mix(0.45, 1.0, smoothstep(0.0, 0.6, v));        // and deep between the petals
  else if (petal) ao *= mix(0.62, 1.0, smoothstep(0.0, 0.55, v)); // the shaded well of the cup
  // light that has bounced from petal to petal fills those wells with the flower's own colour
  vec3 fill = petal ? albedo * (1.0 - ao) * 1.1 : vec3(0.0);
  vec3 light = uAmb * sky * ao * mix(vec3(1.0), vec3(0.86, 0.92, 1.05), (1.0 - vVis) * uDay)
    + uSunCol * diff * 0.95 * ao * vVis
    + uAuroraTint * (0.25 + 0.65 * max(N.y, 0.0));
  vec3 col = albedo * light + transCol * uSunCol * through * 0.85 * ao * vVis + fill * (uAmb * 0.6 + uSunCol * 0.22 * vVis);
  // soft sheen where the waxy surface catches the sun; a rose is velvet and glows at grazing angles instead
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  // satin: a broad soft sheen with a tighter glint inside it
  // the lobe widens and dims where the surface is rough, so one petal is never one even shine
  float specPow = mix(5.0, 44.0, gloss);
  col += uSunCol * (pow(nh, specPow * 0.25) * 0.016 + pow(nh, specPow) * 0.045 * gloss) * (rose || poppy || cosmos ? 0.25 : 1.0) * vVis;
  // fresnel: at grazing angles every leaf and petal mirrors a little sky (a thin cuticle, not a coat of varnish)
  float fres = pow(1.0 - abs(dot(N, V)), 4.0);
  col += uAmb * sky * fres * (0.05 + 0.10 * gloss) * ao;
  if (rose || poppy) col += albedo * (uAmb + uSunCol * 0.5 * vVis) * pow(1.0 - abs(dot(N, V)), 2.5) * 0.9;

  // morning dew: a few beads sitting on petals and leaves, each a tiny lens with one glint
  if (uDay > 0.01 && closeUp > 0.01 && !disc && au > 0.001) {
    vec2 cell = vec2(u * 3.2, v * (petal ? 11.0 : 15.0)) + vSeed * 13.0;
    vec2 id = floor(cell);
    float pick = fhash(id + 3.7);
    if (pick > 0.95) {
      vec2 c = vec2(0.3 + 0.4 * fhash(id), 0.3 + 0.4 * fhash(id + 9.1));
      vec2 q = fract(cell) - c;
      float rr = 0.10 + 0.13 * fhash(id + 5.3);
      float dd = length(q) / rr;
      float bead = (1.0 - smoothstep(0.82, 1.0, dd)) * closeUp * uDay;
      // darker toward the sun side, a bright crescent on the far side where it focuses the light
      float lens = mix(0.78, 1.30, smoothstep(-0.7, 0.9, q.y / rr));
      float tw = 0.75 + 0.25 * sin(uTime * 1.3 + pick * 60.0);
      vec2 gq = (q - vec2(-0.32, 0.36) * rr) / rr;
      float glint = exp(-dot(gq, gq) * 60.0) * tw;
      col = mix(col, col * lens, bead);
      col += (uSunCol * vVis + uAmb) * glint * bead * 0.8;
    }
  }
  if (petal) col *= mix(0.55, 1.0, uDay);                          // colours sleep at night

  vec3 lc = uCabinLight - vWorld;
  col += albedo * vec3(1.0, 0.52, 0.16) * (1.0 - 0.9 * uDay) * 26.0 / (1.0 + dot(lc, lc) * 0.55);
  vec3 lf = uFireLight.xyz - vWorld;
  col += albedo * vec3(1.0, 0.44, 0.12) * uFireLight.w * (1.0 - 0.6 * uDay) * 11.0 / (1.0 + dot(lf, lf) * 0.45);
  vec3 ll = uLampLight.xyz - vWorld;                                     // the bench lantern: a small warm pool
  col += albedo * vec3(1.0, 0.62, 0.26) * uLampLight.w * 4.5 / (1.0 + dot(ll, ll) * 1.6);

  float fog = 1.0 - exp(-dist * dist * uFogDensity * uFogDensity);
  col = mix(col, uFogColor, fog);
  gl_FragColor = vec4(col, alpha);
}
`;

// What a flower writes into the sun's shadow map: its depth, cut to the same outlines.
export const flowerDepthFragment = /* glsl */ `
#include <packing>
varying vec2 vUv;
varying float vKind;
${outlineGLSL}
void main(){
  float au = abs(vUv.x);
  bool disc = (vKind > 1.5 && vKind < 2.5) || (vKind > 4.5 && vKind < 5.5);
  if (au > 0.001 && !disc && au > outlineAt(vKind, vUv.x, vUv.y, fract(vKind) * 2.5)) discard;
  gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
}
`;

// Butterflies over the beds by day: a point each, its two wings drawn and beaten in the shader.
export const butterflyVertex = /* glsl */ `
uniform float uTime;
uniform float uDay;
uniform float uPixelRatio;
uniform float uScale;
attribute vec4 aSeed;     // phase, speed, range, height
attribute vec3 aColor;
varying vec3 vColor;
varying float vFlap;
varying float vA;
void main(){
  float t = uTime * (0.25 + aSeed.y * 0.35) + aSeed.x * 40.0;
  // a wandering loop that never quite repeats, with the little hops of a butterfly's flight
  vec3 p = position;
  p.x += (sin(t) + 0.5 * sin(t * 2.3 + 1.0)) * aSeed.z;
  p.z += (cos(t * 0.8) + 0.5 * sin(t * 1.9 + 2.0)) * aSeed.z;
  p.y += 0.25 * sin(t * 1.7) + 0.06 * sin(uTime * 9.0 + aSeed.x * 20.0) + aSeed.w;
  // it settles on a flower now and then, wings slowly opening and closing
  float rest = smoothstep(0.80, 0.90, sin(t * 0.37 + aSeed.x * 9.0));
  p.y -= rest * (0.25 * sin(t * 1.7) + aSeed.w * 0.6);
  vFlap = abs(sin(uTime * mix(17.0, 2.2, rest) + aSeed.x * 30.0));
  vColor = aColor;
  vA = uDay;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uDay < 0.05 ? 0.0 : clamp(uScale * uPixelRatio * 0.085 / -mv.z, 1.5, 46.0);
}
`;
export const butterflyFragment = /* glsl */ `
uniform vec3 uAmb;
uniform vec3 uSunCol;
varying vec3 vColor;
varying float vFlap;
varying float vA;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float open = 0.22 + 0.78 * vFlap;                 // wings seen folding toward edge-on
  vec2 q = vec2(abs(p.x) / open, p.y);
  if (q.x > 1.0) discard;
  // fore wing and hind wing as two overlapping lobes on each side of a thin body
  float fore = length((q - vec2(0.50, -0.22)) * vec2(1.0, 1.25));
  float hind = length((q - vec2(0.40, 0.38)) * vec2(1.25, 1.35));
  float wing = min(fore - 0.50, hind - 0.40);
  float body = max(abs(p.x) - 0.05, abs(p.y) - 0.55);
  if (wing > 0.0 && body > 0.0) discard;
  vec3 col = vColor * (0.55 + 0.45 * smoothstep(-0.35, 0.0, wing));     // paler toward the body
  col = mix(col, vec3(0.03, 0.025, 0.02), smoothstep(-0.07, 0.0, wing)); // dark margin
  if (body <= 0.0) col = vec3(0.03, 0.025, 0.02);
  gl_FragColor = vec4(col * (uAmb + uSunCol * 0.45) * vA, 1.0);
}
`;

// Blossom and foliage cards. A cherry crown is thousands of small quads, each a spray of
// flowers (or leaves), hung along the twigs. A card is not turned at random: it faces mostly
// outward from the middle of its crown (aNrm), as real sprays turn to the light, and every
// spray is drawn as two cards crossing, so from any side there is no gap to see through.
// uLeaf slides the spray from blossom to leaf as spring turns to summer.
export const cardVertex = /* glsl */ `
uniform float uTime;
uniform float uScale;      // 0 in winter: bare branches
uniform float uLeaf;
attribute vec3 aOffset;
attribute vec4 aSeed;     // x: spin, y: size, z: tone, w: tilt
attribute float aShade;   // 0 deep inside the crown .. 1 out in the light
attribute vec3 aNrm;      // which way the spray faces (outward from the crown), or zero
varying vec2 vUv;
varying float vTone;
varying float vShade;
varying vec3 vWorld;
varying vec3 vN;
void main(){
  if (uScale < 0.03) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float a = aSeed.x * 6.2831853;
  float tilt = (aSeed.w - 0.5) * 2.2;
  vec3 n0 = vec3(sin(a) * sin(tilt), cos(tilt), -cos(a) * sin(tilt));
  vec3 N = normalize(n0 + aNrm * 1.4);
  vec3 ref = abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 ax = normalize(cross(ref, N));
  vec3 ay = cross(N, ax);
  // turned in its own plane, so the flowers on neighbouring cards never line up
  float r = aSeed.z * 6.2831853;
  vec3 bx = ax * cos(r) + ay * sin(r), by = ay * cos(r) - ax * sin(r);
  vec3 p = (bx * position.x + by * position.y) * aSeed.y * uScale * (1.0 + 0.75 * uLeaf);   // leaves are bigger than flowers
  // the whole bough breathes with the wind, the sprays shiver on top of it, each on its own beat
  float bough = sin(uTime * 0.7 + aOffset.x * 0.35 + aOffset.z * 0.27);
  float shiver = sin(uTime * (2.0 + aSeed.w * 1.1) + aOffset.x * 3.1 + aSeed.z * 20.0);
  vec3 world = aOffset + p + vec3(bough * 0.050 + shiver * 0.012, shiver * 0.010, bough * 0.030);
  vUv = position.xy * 2.0;
  vTone = aSeed.z;
  vShade = aShade;
  vWorld = world;
  vN = N;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

export const cardFragment = /* glsl */ `
#ifdef DEPTH_ONLY
#include <packing>
#endif
uniform float uLeaf;       // 0 blossom .. 1 foliage
uniform vec3 uColA;        // the season's two tones for this crown
uniform vec3 uColB;
uniform vec3 uAmb;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform vec3 uAuroraTint;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec2 vUv;
varying float vTone;
varying float vShade;
varying vec3 vWorld;
varying vec3 vN;
float chash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
// One cherry flower: five petals, each notched at the tip, no two alike. Each petal has its
// own length and width, the flower is seen a little from the side (squashed), and the edge is
// cut as wide as a pixel, so a flower far off is a soft dot and not a jagged one.
// x: coverage, y: 0 at the heart .. 1 at the rim
vec2 flower(vec2 p, float r0, float rot, float seed){
  float sq = 0.72 + 0.28 * chash(seed + 3.1);
  float ca = cos(seed * 7.0), sa = sin(seed * 7.0);
  p = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
  p.y /= sq;
  float r = length(p) / r0;
  float a = atan(p.y, p.x) + rot;
  float k = a * 0.795775 + 0.5;
  float idx = mod(floor(k), 5.0);
  float seg = abs(fract(k) - 0.5) * 2.0;      // 0 along a petal's middle, 1 between petals
  float len = 0.86 + 0.24 * chash(seed * 13.0 + idx);
  float wid = 0.85 + 0.30 * chash(seed * 7.0 + idx + 2.0);
  float s2 = min(seg / wid, 1.0);
  float rim = (0.40 + 0.60 * sqrt(max(1.0 - s2 * s2, 0.0))) * (1.0 - 0.14 * exp(-seg * seg * 40.0)) * len;
  float ew = clamp(fwidth(r) * 1.2, 0.02, 0.35);
  return vec2(1.0 - smoothstep(rim - ew, rim + ew * 0.3, r), r / max(rim, 0.01));
}
float leaf(vec2 p, float ang, float len){
  float c = cos(ang), s = sin(ang);
  vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
  float t = q.x / len;
  if (t < 0.0 || t > 1.0) return 0.0;
  float w = 0.20 * sin(t * 3.14159) * (1.0 - 0.4 * t);
  float ew = clamp(fwidth(q.y) * 1.2, 0.01, 0.12);
  float vein = sin(t * 26.0 - abs(q.y) * 40.0);
  return (1.0 - smoothstep(w - ew, w + ew * 0.3, abs(q.y))) * (0.82 + 0.18 * smoothstep(0.0, 0.03, abs(q.y))) * (0.94 + 0.06 * vein);   // a darker midrib, faint side veins
}
void main(){
  vec2 p = vUv;
  float mLeaf = 0.0, mFlower = 0.0;
  vec3 leafCol = mix(uColA, uColB, vTone);
  vec3 flowerCol = leafCol;
  if (uLeaf > 0.01) {
    mLeaf = max(max(leaf(p + vec2(0.55, 0.1), 0.3, 0.9), leaf(p + vec2(0.1, 0.5), 1.5, 0.85)), leaf(p + vec2(0.2, -0.1), -0.9, 0.8));
  }
  if (uLeaf < 0.99) {
    // three flowers, sometimes four, placed a little differently on every card; flowers deep
    // in the crown are smaller, their petals not yet fully spread
    float sz = 0.84 + 0.16 * vShade;
    vec2 j = vec2(chash(vTone * 17.0), chash(vTone * 29.0)) - 0.5;
    vec2 c1 = p - vec2(-0.38, 0.30) - j * 0.16, c2 = p - vec2(0.40, 0.20) + j.yx * 0.16, c3 = p - vec2(0.02, -0.42) + j * 0.12;
    vec2 c4 = p - vec2(-0.48, -0.40) - j.yx * 0.10;
    vec2 f1 = flower(c1, 0.52 * sz, vTone * 6.0, vTone * 11.0 + 1.0);
    vec2 f2 = flower(c2, 0.48 * sz, vTone * 9.0 + 1.0, vTone * 11.0 + 2.0);
    vec2 f3 = flower(c3, 0.50 * sz, vTone * 4.0 + 2.0, vTone * 11.0 + 3.0);
    vec2 f = f1.x > f2.x ? f1 : f2;
    f = f3.x > f.x ? f3 : f;
    float d2 = min(min(dot(c1, c1), dot(c2, c2)), dot(c3, c3));
    if (chash(vTone * 41.0) > 0.55) {
      vec2 f4 = flower(c4, 0.30 * sz, vTone * 3.0, vTone * 11.0 + 4.0);      // a half-open one
      f = f4.x > f.x ? f4 : f;
      d2 = min(d2, dot(c4, c4) * 2.5);
    }
    mFlower = f.x;
    // near-white at the rim, a blush toward the heart, a ring of gold-tipped stamens
    vec3 rimCol = mix(uColB, vec3(0.86, 0.80, 0.82), 0.12);
    flowerCol = mix(mix(uColA, uColB, 0.3) * vec3(1.05, 0.70, 0.80), rimCol, smoothstep(0.05, 0.60, f.y));
    flowerCol *= 0.86 + 0.14 * smoothstep(0.0, 0.5, f.x);                 // petal edges sit a shade darker
    flowerCol *= 0.95 + 0.05 * sin(f.y * 30.0 + atan(p.y, p.x) * 3.0);     // fine veins running out to the rim
    flowerCol = mix(flowerCol, vec3(0.56, 0.22, 0.32), exp(-d2 * 150.0) * 0.55);
    flowerCol = mix(flowerCol, vec3(0.80, 0.62, 0.30), smoothstep(0.006, 0.002, abs(d2 - 0.012)) * 0.30);
  }
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  // a card seen edge-on would smear its flowers into streaks: it fades out, and the card
  // crossing it (which faces you there) carries the spray instead
  float m = mix(mFlower, mLeaf, uLeaf) * smoothstep(0.10, 0.32, abs(dot(N, V)));
  if (m < 0.03) discard;
#ifdef DEPTH_ONLY
  // in the sun's shadow map: the same sprays, cut the same way (a little fuller, as many
  // overlapping cards would be), so the shade under a crown is dappled, not a solid disc
  if (m < 0.35) discard;
  gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
  return;
#endif
  vec3 albedo = mix(flowerCol, leafCol * (0.80 + 0.20 * mLeaf), uLeaf);
  float nl = dot(N, uSunDir);
  // petals are thin: lit from behind they glow almost as much as from the front
  float lightAmt = clamp(nl * 0.5 + 0.5, 0.0, 1.0) + pow(clamp(-nl, 0.0, 1.0), 1.5) * 0.75;
  // deep in the crown little sky and less sun get through, and what does is filtered
  // green-brown by the twigs and the flowers in front
  float occ = 0.34 + 0.66 * vShade;
  vec3 inner = mix(vec3(0.80, 0.86, 0.80), vec3(1.0), vShade);
  vec3 col = albedo * inner * (uAmb * 0.95 * occ + uSunCol * lightAmt * 0.58 * occ * occ + uAuroraTint * 0.7);
  // looking up toward the sun through the crown, the outer petals glow warm pink
  float toward = pow(max(dot(-V, uSunDir), 0.0), 3.0);
  col += albedo * uSunCol * vec3(1.0, 0.78, 0.82) * toward * (0.35 - 0.20 * uLeaf) * vShade * vShade;
  col = mix(col, uFogColor, 1.0 - exp(-dist * dist * uFogDensity * uFogDensity));
  gl_FragColor = vec4(col, m);
}
`;

// What drifts down from the cherry trees: petals in spring, leaves in autumn. Each is a
// point that tumbles as it falls, seen edge-on half the time.
export const petalVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uScale;
uniform float uAmount;
attribute vec4 aSeed;
varying float vA;
varying float vSpin;
varying float vTone;
void main(){
  float life = fract(uTime * (0.040 + aSeed.y * 0.045) + aSeed.x);
  vec3 p = position;
  p.y -= life * (4.2 + aSeed.w);
  p.x += sin(life * 7.0 + aSeed.z * 30.0) * 0.7 + life * 2.0;
  p.z += cos(life * 5.0 + aSeed.w * 30.0) * 0.7 + life * 0.8;
  vA = smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.88, 1.0, life)) * step(aSeed.z, uAmount);
  vSpin = uTime * (1.5 + aSeed.y * 3.0) + aSeed.x * 40.0;
  vTone = aSeed.w;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vA < 0.02 ? 0.0 : clamp(uScale * uPixelRatio * 0.060 / -mv.z, 1.0, 22.0);
}
`;
export const petalFragment = /* glsl */ `
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uAmb;
uniform vec3 uSunCol;
uniform vec3 uAuroraTint;
varying float vA;
varying float vSpin;
varying float vTone;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float c = cos(vSpin), s = sin(vSpin);
  q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  q.y /= 0.25 + 0.75 * abs(sin(vSpin * 0.63));          // turning over as it falls
  // a petal: an ellipse with a notch
  float r = length(q * vec2(1.0, 0.75));
  if (r > 1.0 - 0.25 * exp(-q.x * q.x * 20.0) * step(0.0, q.y) || vA < 0.02) discard;
  vec3 col = mix(uColA, uColB, vTone) * (uAmb + uSunCol * 0.6 + uAuroraTint);
  gl_FragColor = vec4(col, 1.0);
}
`;
