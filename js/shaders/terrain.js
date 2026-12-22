import { commonGLSL } from './common.js';
import { auroraGLSL } from './aurora.js';
import { waterGLSL } from './water.js';
import { CABIN, CAMP, GARDEN } from '../core/layout.js';
import { lightGLSL } from './light.js';

// Curves shared (by formula) with js/world.js — keep both in sync.
export const curvesGLSL = /* glsl */ `
float streamX(float z){
  return 4.0 + 9.0 * sin(z * 0.028 + 0.4) + 3.0 * sin(z * 0.071 + 2.0) + 70.0 * exp(min((z + 18.0) * 0.11, 6.0));
}
float streamW(float z){
  float d = (z + 95.0) / 18.0;
  return (6.0 + 1.5 * sin(z * 0.05 + 1.0)) * smoothstep(0.0, 1.0, (-z - 26.0) / 12.0) + 8.0 * exp(-d * d);
}
float pathX(float z){
  return 24.0 + 12.0 * sin(z * 0.024 + 2.2) + 4.0 * sin(z * 0.063 + 0.5);
}
float sat01(float t){ return smoothstep(0.0, 1.0, t); }
float terrainH(vec2 p){
  float x = p.x;
  float z = p.y;
  float r = 1.2 * sin(x * 0.031 + 1.3) * cos(z * 0.027 - 0.4)
    + 0.7 * sin(x * 0.058 + z * 0.043 + 2.0)
    + 0.3 * sin(x * 0.13 - 0.7) * sin(z * 0.11 + 0.5);
  float hill = 9.5 * sat01((z + 58.0) / 62.0);
  float side = 18.0 * sat01((abs(x - 4.0) - 55.0) / 130.0);
  float far = 16.0 * sat01((-z - 170.0) / 220.0);
  float back = 12.0 * sat01((z - 45.0) / 110.0);
  float dv = abs(x - streamX(z));
  float level = sat01((dv - max(2.0, 0.75 * streamW(z))) / 14.0);
  float inValley = 1.0 - sat01((z + 50.0) / 25.0);
  r *= 1.0 - inValley * (1.0 - level);
  return r + hill + side + far + back - 0.6 * inValley * (1.0 - level);
}
// ---- the meadow, described once for the ground and for every grass blade ----
uniform vec4 uSeason;      // how much of spring, summer, autumn, winter is showing (sums to 1)
float chash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float cnoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(chash(i), chash(i + vec2(1.0, 0.0)), f.x), mix(chash(i + vec2(0.0, 1.0)), chash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// colour of the grass at a spot: lush hollows, sun-dried rises, dark clover
vec3 meadowColor(vec2 p, float y){
  // one lookup per term: this runs for every vertex of every blade
  float big = cnoise(p * 0.045);
  float pat = cnoise(p * 0.085 + 31.0);
  vec3 c = mix(vec3(0.040, 0.061, 0.022), vec3(0.074, 0.093, 0.034), smoothstep(0.15, 0.85, big));
  float dry = clamp(smoothstep(0.50, 0.82, pat) * 0.85 + smoothstep(9.0, 30.0, y) * 0.40, 0.0, 1.0);
  c = mix(c, vec3(0.108, 0.103, 0.050), dry * 0.56);
  float clover = smoothstep(0.62, 0.84, cnoise(p * 0.13 + 53.0));
  c = mix(c, vec3(0.032, 0.053, 0.026), clover * 0.6);
  // the same meadow through the year: lush, then deep and sun-dried, then tawny, then withered
  vec3 summer = mix(c * vec3(0.78, 0.90, 0.70), vec3(0.120, 0.112, 0.044), dry * 0.30);
  vec3 autumn = mix(c * vec3(1.15, 0.92, 0.60), vec3(0.165, 0.108, 0.034), 0.45 + 0.40 * pat);
  vec3 winter = mix(c, vec3(0.095, 0.085, 0.050), 0.65);
  return c * uSeason.x + summer * uSeason.y + autumn * uSeason.z + winter * uSeason.w;
}
// 0..1 where bare rock breaks through the turf (kept away from the camp and the flower beds)
// soft: how much wider the edge is drawn (the ground shader widens it with distance, so a
// far outcrop has a soft rim and not a staircase of pixels)
float rockMaskSoft(vec2 p, float soft){
  float keep = max(smoothstep(-64.0, -86.0, p.y), max(smoothstep(38.0, 60.0, p.y), smoothstep(112.0, 134.0, abs(p.x))));
  if (keep <= 0.0) return 0.0;
  float n = cnoise(p * 0.045 + 90.0) * 0.62 + cnoise(p * 0.17 + 40.0) * 0.38;
  return smoothstep(0.68 - soft, 0.74 + soft, n) * keep;
}
float rockMask(vec2 p){ return rockMaskSoft(p, 0.0); }
// how far a bed has wandered sideways at z (the same curve as bedWarp in seasons.js)
float bedWarp(float z){
  return 1.25 * sin(z * 0.093 + 0.6) + 0.55 * sin(z * 0.231 + 2.1);
}
// 0..1 inside the tilled flower beds (same ribbons as createBeds in flora.js)
float tulipBed(vec2 p){
  float d = 8.0 - p.y;
  if (d < 4.5 || d > 50.0) return 0.0;
  float edge = 9.0 + d * 1.55 - abs(p.x);
  if (edge < 0.0) return 0.0;
  if (p.x > 10.5 && p.y > -7.0) return 0.0;
  float lane = fract((p.x + bedWarp(p.y) + 1000.0) / 3.6);
  float bed = smoothstep(0.13, 0.18, lane) * smoothstep(1.0, 0.96, lane);
  bed *= smoothstep(50.0, 16.0, d) * smoothstep(4.5, 6.5, d) * smoothstep(0.0, 3.0, edge);
  bed *= smoothstep(6.0, 8.5, distance(p, vec2(${(CABIN.x + 0.86).toFixed(2)}, ${(CABIN.z + 0.68).toFixed(2)})));
  bed *= smoothstep(3.6, 5.2, distance(p, vec2(${CAMP.fire.x.toFixed(2)}, ${CAMP.fire.z.toFixed(2)})));
  bed *= smoothstep(2.3, 3.6, distance(p, vec2(${CAMP.tent.x.toFixed(2)}, ${CAMP.tent.z.toFixed(2)})));
  return bed * smoothstep(3.2, 4.6, distance(p, vec2(0.0, 8.0)));
}
`;

export const terrainVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const terrainFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uAuroraTint;
uniform vec3 uAmb;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform vec3 uCabinLight;
uniform vec4 uFireLight;    // xyz: campfire position, w: flickering level
uniform vec4 uLampLight;    // xyz: the bench lantern, w: its level (0 by day)
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uGrassFar;   // how far out real blades are drawn
uniform float uRealFlowerShade;   // 1 when flowers cast real shadows (then the painted row shade steps aside)
varying vec3 vWorld;
varying vec3 vNormal;
${commonGLSL}
${lightGLSL}
${auroraGLSL}
${waterGLSL}
${curvesGLSL}
const vec2 CABIN_XZ = vec2(${CABIN.x.toFixed(2)}, ${CABIN.z.toFixed(2)});
const vec2 TENT_XZ = vec2(${CAMP.tent.x.toFixed(2)}, ${CAMP.tent.z.toFixed(2)});
const vec2 GARDEN_XZ = vec2(${GARDEN.x.toFixed(2)}, ${GARDEN.z.toFixed(2)});
float segDist(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
vec2 rot2(vec2 p){ return mat2(0.80, -0.60, 0.60, 0.80) * p; }
// 1 on the garden's gravel walks
float gardenPath(vec2 p){
  vec2 g = p - GARDEN_XZ;
  float r = length(g);
  float ring = 1.0 - smoothstep(0.55, 0.85, abs(r - 2.75));
  ring = max(ring, 1.0 - smoothstep(0.6, 0.9, abs(r - 7.0)));
  float cross = (1.0 - smoothstep(0.55, 0.85, min(abs(g.x), abs(g.y)))) * step(r, 7.4);
  float walk = 1.0 - smoothstep(0.7, 1.0, segDist(p, vec2(3.0, 9.5), GARDEN_XZ - vec2(7.0, 0.0)));
  return max(max(ring, cross), walk);
}

void main(){
  vec3 n = normalize(vNormal);
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 viewDir = -toCam / dist;
  vec2 xz = vWorld.xz;

  // ---- the meadow: same colour function the blades use, so sparse grass never shows a seam
  // (far off, where no blade hides it, the patches are looked up at a place shaken by a finer
  // noise: their edges break into tongues and islands instead of lying there as smooth blobs)
  float farS = smoothstep(uGrassFar * 0.45, uGrassFar, length(toCam));
  vec2 shake = farS > 0.0 ? (vec2(vnoise(xz * 0.21 + 5.0) + vnoise(xz * 0.57 + 2.0) * 0.6, vnoise(xz * 0.23 + 47.0) + vnoise(xz * 0.61 + 71.0) * 0.6) - 0.8) * 15.0 * farS : vec2(0.0);
  vec3 base = meadowColor(xz + shake, vWorld.y);
  float hRel = 0.0;          // relief finer than the mesh, in metres
  float clump = 0.5;
  float fibre = 0.5;
  float lB = 0.0;
  // detail fades out once it is smaller than a pixel: nothing shimmers in the distance
  // (px is the longer side of a pixel's footprint: on ground seen at a low angle that is its
  // depth. Every noise below is swapped for its mean, AA(cells per metre), before its cells
  // shrink to two pixels: that is what stops the far meadow crawling as you walk.)
  float px = max(length(dFdx(xz)), length(dFdy(xz)));
#define AA(f) (1.0 - smoothstep(0.28, 0.56, px * (f)))
  float lR = AA(1.5);
#if TERRAIN_Q > 0
  float lA = 1.0 - smoothstep(0.7, 2.6, px);
  lB = 1.0 - smoothstep(0.10, 0.34, px);
  float lC = 1.0 - smoothstep(0.006, 0.014, px);
  // hummocks: each octave is two lattices at an angle, averaged. Lit by the bump below, one
  // square lattice shows its cells as soft light and dark squares on far slopes; two do not.
  vec2 hq = mat2(0.80, -0.60, 0.60, 0.80) * xz;
  float hum = 0.5 + ((vnoise(xz * 0.16 + 3.0) + vnoise(hq * 0.181 + 17.0) - 1.0) * 0.65
                   + (vnoise(xz * 0.41 + 8.0) + vnoise(hq * 0.467 + 29.0) - 1.0) * 0.35) * 0.70;
  clump = mix(0.5, vnoise(xz * 1.7 + 9.0), lB);
  vec2 rq = mat2(0.8, -0.6, 0.6, 0.8) * xz;
  fibre = mix(0.5, vnoise(rq * vec2(46.0, 11.0)) * 0.6 + vnoise(xz * vec2(9.0, 41.0) + 3.0) * 0.4, lC);
  hRel = hum * 0.60 * lA + clump * 0.07 * lB;
#endif
  // grain you only see when you crouch: crumbs of soil, grit, the specks in a stone
  float lD = 1.0 - smoothstep(0.0014, 0.0036, px);
  float micro = 0.5;
  if (lD > 0.0) micro = mix(0.5, vnoise(xz * 150.0) * 0.55 + vnoise(mat2(0.6, 0.8, -0.8, 0.6) * xz * 290.0 + 3.0) * 0.45, lD);
  // near you the ground is the dim thatch between the blades; far off it stands for the whole sward
  float near = 1.0 - smoothstep(uGrassFar * 0.30, uGrassFar, dist);
  vec3 albedo = base * mix(1.04, 0.44, near);
  albedo *= (0.80 + 0.40 * clump) * (0.80 + 0.40 * fibre) * (0.82 + 0.36 * micro);
  // the meadow is never one even green: a broad swell of tone over tens of metres (every tier)
  albedo *= 0.88 + 0.24 * mix(0.5, vnoise(xz * 0.12 + 66.0) * 0.7 + vnoise(xz * 0.031 + 12.0) * 0.3, AA(0.12));
#if TERRAIN_Q > 0
  // and underfoot, between the blades: drifts of last year's thatch, now and then a scrap of bare soil
  {
    float th = mix(0.5, vnoise(xz * 0.33 + 17.0) * 0.6 + vnoise(xz * 0.9 + 5.0) * 0.4, AA(0.9));
    albedo = mix(albedo, vec3(0.100, 0.084, 0.046) * (0.7 + 0.6 * clump), smoothstep(0.55, 0.80, th) * 0.42 * near * (1.0 - uSeason.w));
    float bare = smoothstep(0.72, 0.88, mix(0.5, vnoise(xz * 2.2 + 41.0), AA(2.2)));
    albedo = mix(albedo, vec3(0.066, 0.050, 0.033) * (0.6 + 0.8 * micro), bare * 0.32 * near);
  }
#endif
  // the far sward: tussocks, and low scrub of heath and dwarf willow in loose colonies
  if (farS > 0.0) {
    float pxs = sqrt(px * max(min(length(dFdx(xz)), length(dFdy(xz))), 1e-4));      // between the two sides of the footprint
    float tus = mix(0.5, vnoise(rot2(xz) * 0.95 + 3.0), 1.0 - smoothstep(0.30, 0.75, pxs * 0.95)) * 0.5
      + mix(0.5, vnoise(xz * 0.37 + 19.0), 1.0 - smoothstep(0.30, 0.75, pxs * 0.37)) * 0.5;
    float colony = smoothstep(0.42, 0.72, vnoise(xz * 0.034 + 25.0) * 0.7 + vnoise(xz * 0.11 + 6.0) * 0.3);
    float scrub = smoothstep(0.50, 0.66, tus) * colony;
    albedo *= mix(1.0, 0.70 + 0.60 * tus, farS);
    albedo = mix(albedo, vec3(0.036, 0.043, 0.022), scrub * 0.62 * farS * (1.0 - uSeason.w));
  }
  float grassAmt = 1.0;

  // Looking straight down at your feet, the eye goes between the blades to the ground. In a
  // real sward what it finds there is more grass: short shoots, the lower parts of blades,
  // moss. So the near ground, seen from above, is painted as a dense undercoat of short
  // blades lying every which way, coloured like the grass round it (the dim thatch stays for
  // the low, sideways look, where it reads as depth). Only pixels near you looking down pay.
  float under = near * smoothstep(0.30, 0.80, -viewDir.y) * (1.0 - smoothstep(0.30, 0.70, px * 18.5));
  if (under > 0.01) {
    // three layers of cells, 2.3 to 4 cm; each cell holds one short shoot at its own place,
    // angle, length and tone, slightly curved and tapering to its tip. No lattice survives that.
    float shoots = 0.0, tone = 0.5;
    for (int L = 0; L < 3; L++) {
      vec2 cc = xz * (L == 0 ? 11.0 : (L == 1 ? 14.5 : 18.5)) + float(L) * 13.7;
      vec2 id = floor(cc), f = fract(cc) - 0.5;
      float hA = hash21(id + float(L) * 3.3);
      vec2 o = (vec2(hash21(id + 1.7), hash21(id + 9.1)) - 0.5) * 0.12;
      float an = hA * 6.2832;
      vec2 q = mat2(cos(an), sin(an), -sin(an), cos(an)) * (f - o);
      float len = 0.62 + 0.30 * hash21(id + 4.4);
      float t = clamp(q.x / len + 0.5, 0.0, 1.0);
      float dd = max(abs(q.y + t * t * 0.12) - 0.045 * (1.0 - 0.85 * t), abs(q.x) - len * 0.5);
      float aa = max(fwidth(dd), 1e-4);
      float m = (1.0 - smoothstep(-aa, aa, dd)) * step(0.18, hash21(id + 7.7));
      if (m > shoots) { shoots = m; tone = hA; }
    }
    float moss = vnoise(xz * 9.0 + 2.0);
    vec3 shootCol = base * (0.62 + 0.45 * tone) * vec3(0.95, 1.04, 0.88);
    vec3 sward = mix(base * (0.42 + 0.20 * moss), shootCol, shoots);
    albedo = mix(albedo, sward, under * 0.80 * (1.0 - 0.6 * uSeason.w));
  }

  // a dusting of far-off wildflowers by day
  float speck = mix(0.07, smoothstep(0.87, 0.93, vnoise(xz * 1.9 + 7.0)), AA(1.9)) * smoothstep(120.0, 30.0, dist) * smoothstep(8.0, 30.0, dist);
  vec3 bloomCol = mix(vec3(0.95, 0.85, 0.30), vec3(0.90, 0.45, 0.70), smoothstep(0.44, 0.56, vnoise(xz * 0.31)));
  albedo = mix(albedo, bloomCol * 0.16, speck * 0.55 * uDay);

  // thin seams of bare earth where the turf has slipped
  float vn = 1.0 - abs(2.0 * vnoise(xz * 0.05 + 70.0) - 1.0);
  float veinW = min(px * 0.10, 0.20);            // a seam thinner than a pixel is drawn wider and fainter
  float vein = smoothstep(0.93 - veinW, 0.985, vn) * (0.055 / (0.055 + veinW)) * smoothstep(0.45, 0.70, vnoise(xz * 0.03 + 8.0));
  albedo = mix(albedo, vec3(0.092, 0.066, 0.042) * (0.7 + 0.6 * clump), vein * 0.8);
  hRel -= vein * 0.14;
  grassAmt *= 1.0 - vein * 0.8;

  // bedrock breaking through on the hillsides
  float rk = rockMaskSoft(xz, min(px * 0.10, 0.30));
  if (rk > 0.0) {
    float rn = mix(mix(0.5, vnoise(xz * 0.21 + 20.0), AA(0.21)), fbm2(xz * 0.55 + 20.0), lR);
    float ledge = smoothstep(0.35, 0.75, rk + (rn - 0.5) * 0.9 + (clump - 0.5) * 0.3);
    float crack = pow(1.0 - abs(2.0 * vnoise(xz * 1.4 + rn * 2.0) - 1.0), 6.0) * AA(2.8);
    vec3 rockC = mix(vec3(0.040, 0.039, 0.040), vec3(0.150, 0.138, 0.122), rn);
    rockC = mix(rockC, vec3(0.090, 0.098, 0.044), smoothstep(0.50, 0.8, vnoise(xz * 0.9 + 4.0)) * 0.6 * lR);   // lichen
    rockC = mix(rockC, base * 0.8, mix(0.3, smoothstep(0.50, 0.72, vnoise(xz * 0.63 + 31.0)) * 0.75, lR));   // moss creeping over
    rockC *= 1.0 - 0.5 * crack * lB;
    albedo = mix(albedo, rockC, ledge);
    hRel += ledge * (0.25 + rn * 0.65 - crack * 0.10 * lB);
    grassAmt *= 1.0 - ledge;
  }

  // tilled earth between the tulip rows
  float bed = tulipBed(xz);
  float rowShade = 0.0;
  if (bed > 0.0) {
    // every row throws a ragged band of shade away from the low sun, and the earth is
    // darker right at the foot of the stems: without it the flowers seem to float
    float reach = uSunDir.x / max(uSunDir.y, 0.2) * 0.50;
    float bx = xz.x + bedWarp(xz.y);          // the beds wind a little on their way down the slope
    float toBand = abs(fract((bx + reach) / 0.44 + 0.5) - 0.5) * 0.44;
    // rows 44 cm apart: once a row is under three pixels wide its shade and its ridge are averaged
    float rowAA = 1.0 - smoothstep(0.14, 0.34, fwidth(bx) / 0.44);
    rowShade = mix(0.30, 1.0 - smoothstep(0.03, 0.12, toBand), rowAA) * smoothstep(0.22, 0.60, mix(0.5, vnoise(vec2(bx * 2.0, xz.y * 5.0 + 3.0)), AA(5.0))) * bed;
    float toStem = abs(fract(bx / 0.44 + 0.5) - 0.5) * 0.44 / 0.05;
    albedo *= 1.0 - 0.38 * mix(0.20, exp(-toStem * toStem), rowAA) * bed;
    float row = mix(0.5, 0.5 + 0.5 * cos(bx * 14.27997), rowAA);
    vec3 soil = vec3(0.060, 0.041, 0.028) * (0.70 + 0.60 * mix(0.5, vnoise(xz * 7.0), AA(7.0))) * (0.72 + 0.56 * row);
    soil *= 0.60 + 0.80 * micro;
    albedo = mix(albedo, soil, bed * 0.80);
    hRel += row * 0.07 * bed * lB;
    grassAmt *= 1.0 - bed * 0.8;
  }

  float gp = gardenPath(xz) * (0.75 + 0.25 * mix(0.5, vnoise(xz * 9.0), AA(9.0)));
  // gravel: two grids of pebbles laid across each other, so no lattice shows up close
  float gv = 0.5;
  if (gp > 0.0) gv = mix(0.5, vnoise(mat2(0.8, -0.6, 0.6, 0.8) * xz * 27.0), AA(27.0)) * 0.55 + mix(0.5, vnoise(mat2(0.6, 0.8, -0.8, 0.6) * xz * 41.0 + 7.0), AA(41.0)) * 0.45;
  vec3 gravel = mix(vec3(0.13, 0.115, 0.095), vec3(0.34, 0.31, 0.26), gv) * (0.85 + 0.3 * mix(0.5, vnoise(xz * 2.3), AA(2.3)));
  gravel *= 0.62 + 0.76 * micro;
  albedo = mix(albedo, gravel, gp * 0.92);
  grassAmt *= 1.0 - gp;
  // soft grounding under the cabin and the tent (the cast shadows do the rest by day)
  float sh = exp(-dot(xz - CABIN_XZ, xz - CABIN_XZ) / 26.0) * 0.50 + exp(-dot(xz - TENT_XZ, xz - TENT_XZ) / 7.0) * 0.45;
  albedo *= 1.0 - sh * mix(1.0, 0.45, uDay);

  // faint trail
  float pm = smoothstep(1.5, 0.5, abs(vWorld.x - pathX(vWorld.z)));
  pm *= smoothstep(-34.0, -50.0, vWorld.z) * smoothstep(-330.0, -200.0, vWorld.z);
  pm *= 0.55 + 0.45 * mix(0.5, vnoise(xz * 0.8), AA(0.8));
  albedo = mix(albedo, vec3(0.115, 0.090, 0.060) * (0.75 + 0.5 * clump), pm * 0.85);
  grassAmt *= 1.0 - pm * 0.8;

  // stream: pebbled banks, then water
  float sw = streamW(vWorld.z);
  float sd = abs(vWorld.x - streamX(vWorld.z));
  float zm = smoothstep(-24.0, -36.0, vWorld.z);
  float wm = smoothstep(sw, sw - 0.30, sd) * zm;
  float bank = smoothstep(sw + 1.7, sw + 0.25, sd + (clump - 0.5) * 0.9) * zm;
  float peb = mix(0.5, vnoise(xz * 5.5), AA(5.5)) * 0.6 + mix(0.5, vnoise(xz * 13.0 + 2.0), AA(13.0)) * 0.4;
  vec3 pebble = mix(vec3(0.075, 0.068, 0.058), vec3(0.230, 0.210, 0.180), peb);
  pebble *= mix(1.0, 0.55, smoothstep(sw + 0.9, sw, sd));          // wet near the waterline
  pebble *= 0.70 + 0.60 * micro;
  albedo = mix(albedo, pebble, bank);
  hRel += peb * 0.05 * bank * lB - bank * 0.05;
  grassAmt *= 1.0 - bank;

  // blossom under the cherry trees in spring, their leaves in autumn
  {
    float fall = uSeason.x + uSeason.z;
    if (fall > 0.01) {
      float dT = min(distance(xz, GARDEN_XZ), min(distance(xz, GARDEN_XZ + vec2(-5.5, 9.5)), distance(xz, GARDEN_XZ + vec2(10.0, -1.5))));
      float under = smoothstep(4.6, 1.2, dT);
      if (under > 0.0) {
        vec2 pq = mat2(0.8, -0.6, 0.6, 0.8) * xz;
        // single petals, each an oval at its own place and angle in a cell of 7 cm, two layers
        // offset: a thresholded value noise here drew square blocks of pink on the gravel
        float drift = smoothstep(0.30, 0.65, mix(0.5, vnoise(xz * 5.0 + 3.0), AA(5.0)) + under * 0.45);
        float pet = 0.0;
        for (int L = 0; L < 2; L++) {
          vec2 cc = pq * (L == 0 ? 14.0 : 19.0) + float(L) * 17.3;
          vec2 id = floor(cc), f = fract(cc) - 0.5;
          float keep = step(0.45, hash21(id + 5.1));
          vec2 o = (vec2(hash21(id), hash21(id + 7.3)) - 0.5) * 0.45;
          float an = hash21(id + 3.1) * 6.2832;
          vec2 q = mat2(cos(an), sin(an), -sin(an), cos(an)) * (f - o);
          float e = length(q * vec2(1.0, 1.45)) - 0.20 + 0.03 * q.y / max(length(q), 0.01);   // a notch at the tip
          float ew = max(fwidth(e), 0.01);
          pet = max(pet, keep * (1.0 - smoothstep(-ew, ew, e)));
        }
        pet = mix(0.11, pet, AA(19.0));               // smaller than a pixel: their mean cover
        float litter = pet * drift;
        vec3 litterCol = mix(vec3(0.62, 0.40, 0.46), mix(vec3(0.46, 0.17, 0.035), vec3(0.50, 0.33, 0.05), mix(0.5, vnoise(pq * 9.0), AA(9.0))), uSeason.z / fall);
        albedo = mix(albedo, litterCol * (0.8 + 0.4 * micro), litter * under * fall * 0.75);
      }
    }
  }
  // winter: snow lies over everything but the water, deeper in the hollows, pocked near your feet
  float snowCov = 0.0;
  if (uSeason.w > 0.001) {
    float sn = vnoise(xz * 0.31 + 5.0) * 0.6 + clump * 0.25 + micro * 0.15;
    snowCov = smoothstep(0.0, 0.35, uSeason.w * 1.5 - sn * 0.5) * (1.0 - 0.35 * bank);
    vec3 snowCol = vec3(0.50, 0.54, 0.60) * (0.94 + 0.12 * micro);
    albedo = mix(albedo, snowCol, snowCov);
    hRel = mix(hRel, hRel * 0.5 + (vnoise(xz * 0.9 + 2.0) * 0.16 + vnoise(xz * 3.1) * 0.035) * lB, snowCov);
    grassAmt *= 1.0 - snowCov;
  }

  // rain: wet ground darkens (bare earth, gravel and stone far more than the sward), and where the
  // walks, the trail and the bare soil dip, water stands in puddles once the ground is soaked
  float wetG = uWeather.x * (1.0 - snowCov);
  float puddle = 0.0;
  if (wetG > 0.001) {
    float bareAmt = clamp(1.0 - grassAmt, 0.0, 1.0);
    albedo *= 1.0 - wetG * (0.10 + 0.46 * bareAmt);
    float dip = mix(0.5, vnoise(xz * 0.85 + 33.0), AA(0.85)) * 0.7 + mix(0.5, vnoise(xz * 2.6 + 9.0), AA(2.6)) * 0.3;
    float onWalk = clamp(max(gp, pm) + bed * 0.2, 0.0, 1.0) * (1.0 - bank);   // the beds drain: few puddles there
    float pv = dip + 0.10 * wetG - 0.06, pw = smoothstep(0.35, 0.85, wetG) * onWalk;
    puddle = smoothstep(0.66, 0.70, pv) * pw;
    albedo = mix(albedo, albedo * 0.55, puddle);
    // (the bump relief is left alone: the reflection below uses the water's own flat normal. Letting
    // the relief down at the edge made a steep slope there, which caught the sky as a bright rim.)
  }

  // ---- light
  vec3 nb = n;
#if TERRAIN_Q > 0
  {
    vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld);
    float hx = dFdx(hRel), hy = dFdy(hRel);
    vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (hx * r1 + hy * r2);
    nb = normalize(abs(det) * n - grad);
  }
#endif
  vec3 L = normalize(vec3(-0.2, 0.55, -0.8));       // the aurora, a broad light ahead of the viewer
  float diff = max(dot(nb, L), 0.0);
  float vis = sunShadowSoft(vWorld) * cloudShade(xz, uTime) * (1.0 - 0.60 * rowShade * (1.0 - uRealFlowerShade * shadowCover(vWorld)));
#if TERRAIN_Q > 0
  // The sward shades the ground it grows from. Blades are not in the shadow map (far too many),
  // so the shade is worked out from the same clump field that sets their height: where the grass
  // between this spot and the sun stands tall, the spot is in its shade, broken into thin
  // stripes laid along the sun's direction, as the shadows of single blades are.
  if (near > 0.0 && uSunDir.y > 0.02) {
    vec2 sd = normalize(uSunDir.xz + vec2(1e-5));
    float fall = clamp(0.32 / max(uSunDir.y, 0.12), 0.0, 2.6);      // how far a knee-high sward throws its shade
    vec2 sp = xz + sd * fall * 0.5;
    float tall = cnoise(sp * 1.6 + 7.0) * 0.65 + cnoise(sp * 0.34 + 21.0) * 0.35;
    vec2 bq = vec2(dot(xz, vec2(-sd.y, sd.x)), dot(xz, sd));
    // two sets of short streaks, a little askew to each other, so no ruled lines show
    vec2 bq2 = mat2(0.97, 0.24, -0.24, 0.97) * bq;
    float blades = mix(0.5, vnoise(bq * vec2(30.0, 9.0)) * 0.5 + vnoise(bq2 * vec2(23.0, 7.0) + 5.0) * 0.5, AA(30.0));
    // no grass by the fire, the tent or the cabin
    float clear = smoothstep(1.9, 2.8, distance(xz, uFireLight.xz)) * smoothstep(2.3, 3.2, distance(xz, TENT_XZ)) * smoothstep(4.4, 5.6, distance(xz, CABIN_XZ));
    float gs = smoothstep(0.38, 0.82, tall * 0.72 + blades * 0.42) * grassAmt * near * clear * (1.0 - snowCov);
    vis *= 1.0 - 0.52 * gs;
  }
#endif
  float ndl = max(dot(nb, uSunDir), 0.0);
  // in shade only the sky lights the ground: a touch bluer, and a little less of it under a
  // caster that also hides part of the sky (flat grey shade is what makes a scene look pasted on)
  vec3 shadeSky = mix(vec3(1.0), vec3(0.84, 0.91, 1.06), (1.0 - vis) * uDay);
  vec3 light = uAmb * (0.5 + 0.5 * nb.y) * shadeSky + uAuroraTint * (0.30 + 1.2 * diff) + uSunCol * (0.05 + 0.95 * ndl) * vis;
  vec3 col = albedo * light;
  // looking toward the sun the sward glows: light passes through the blades
  float back = pow(max(dot(viewDir, uSunDir), 0.0), 2.0);
  col += albedo * uSunCol * vec3(0.96, 0.98, 0.50) * (0.10 + 0.45 * back) * vis * grassAmt * (1.0 - near * 0.5);

  // snow glitters: a few crystals at a time catch the sun, and change as you move
  if (snowCov > 0.0) {
    // only where a crystal is bigger than a pixel; further off it would be static
    float gl = pow(vnoise(xz * 170.0 + viewDir.xz * 9.0), 26.0) * smoothstep(40.0, 3.0, dist) * AA(170.0);
    col += uSunCol * vis * gl * snowCov * 5.0;
  }

  // amber spill from the cabin
  vec3 lc = uCabinLight - vWorld;
  float ld = dot(lc, lc);
  col += albedo * vec3(1.0, 0.52, 0.16) * (1.0 - 0.9 * uDay) * 26.0 / (1.0 + ld * 0.55);

  // campfire
  vec3 lf = uFireLight.xyz - vWorld;
  col += albedo * vec3(1.0, 0.44, 0.12) * uFireLight.w * (1.0 - 0.6 * uDay) * 9.0 / (1.0 + dot(lf, lf) * 0.45);
  vec3 ll = uLampLight.xyz - vWorld;                                     // the bench lantern: a small warm pool
  col += albedo * vec3(1.0, 0.62, 0.26) * uLampLight.w * 3.2 / (1.0 + dot(ll, ll) * 1.6);
  // trampled, scorched earth around the fire ring
  col *= mix(0.45, 1.0, smoothstep(0.5, 1.7, length(lf.xz)));

  // wet: stone and grit take a sheen at a grazing look; the puddles mirror the sky (grey under the
  // rain cloud, the aurora at night) and, while it rains, rings spread on them, each from its own
  // drop. Rings only where they are bigger than a few pixels.
  if (wetG > 0.001) {
    vec3 pn = vec3(0.0, 1.0, 0.0);
    float rAA = AA(9.0) * smoothstep(30.0, 12.0, dist);
    if (puddle > 0.01 && uWeather.w > 0.02 && rAA > 0.0) {
      for (int L = 0; L < 2; L++) {
        vec2 cc = xz * (L == 0 ? 3.1 : 4.3) + float(L) * 7.7;
        vec2 id = floor(cc), f = fract(cc) - 0.5;
        vec2 o = (vec2(hash21(id + 2.3), hash21(id + 8.9)) - 0.5) * 0.5;
        float ph = fract(uTime * (0.9 + 0.5 * hash21(id + 4.1)) + hash21(id));
        vec2 q = f - o;
        float rr = length(q);
        float ring = exp(-pow((rr - ph * 0.42) / 0.035, 2.0)) * (1.0 - ph) * step(0.35, hash21(id + 6.6));
        pn.xz += q / max(rr, 1e-3) * ring * 0.45 * uWeather.w * rAA;
      }
      pn = normalize(pn);
    }
    vec3 wn = normalize(mix(nb, pn, puddle));
    vec3 refl = skyReflect(reflect(viewDir, wn));
    refl *= 0.8;                     // a puddle is dark water over grit: it gives back less than the sky
    float fr = 0.02 + 0.98 * pow(1.0 - max(dot(-viewDir, wn), 0.0), 5.0);
    // the sheen on wet stone and grit: near only (far off, every outcrop turned to silver)
    float sheen = wetG * clamp(1.0 - grassAmt, 0.0, 1.0) * 0.30 * (1.0 - puddle) * smoothstep(70.0, 15.0, dist);
    col = mix(col, refl, puddle * (0.12 + 0.55 * fr) + sheen * fr);
  }

  if (wm > 0.001) {
    float depth = clamp((sw - sd) / 1.5, 0.0, 1.0);
    vec3 bedLit = pebble * 1.3 * (uAmb * 0.8 + uAuroraTint * 0.4 + uSunCol * 0.55 * vis);
    vec3 surf = uSeason.w < 0.999 ? waterColor(vWorld, viewDir, uTime, depth, bedLit, vis) : vec3(0.0);
    if (uSeason.w > 0.001) {
      // winter: the stream is frozen. Still, grey-blue ice, milky where it froze fast, darker
      // and clearer over the deep middle, snow blown onto it toward the banks, and cracks:
      // long ones that wander and a finer net of short ones. Its sheen is the sky, dull and steady.
      float ia = mix(0.5, vnoise(xz * 0.45 + 3.0), AA(0.45));
      vec3 ice = mix(vec3(0.15, 0.22, 0.27), vec3(0.30, 0.37, 0.42), ia) * mix(1.0, 0.72, depth);
      float milk = smoothstep(0.45, 0.85, mix(0.5, vnoise(xz * 1.7 + 11.0), AA(1.7)));
      ice = mix(ice, vec3(0.42, 0.47, 0.52), milk * 0.45);
      float drift = clamp(smoothstep(0.16, 0.0, depth) * 0.9 + (mix(0.5, vnoise(xz * 0.9 + 5.0), AA(0.9)) - 0.62) * 0.9, 0.0, 1.0);
      ice = mix(ice, vec3(0.50, 0.54, 0.60), drift * 0.85);
      float cr1 = pow(1.0 - abs(2.0 * vnoise(xz * 0.55 + vnoise(xz * 0.21) * 2.0) - 1.0), 22.0) * AA(1.6);
      float cr2 = pow(1.0 - abs(2.0 * vnoise(xz * 2.3 + 17.0) - 1.0), 26.0) * AA(5.0) * 0.6;
      float crack = max(cr1, cr2) * (1.0 - drift);
      ice = mix(ice, vec3(0.05, 0.08, 0.10), crack * 0.7);
      vec3 iceLit = ice * (uAmb * 1.05 + uAuroraTint * 0.5 + uSunCol * (0.25 + 0.75 * max(uSunDir.y, 0.0)) * vis);
      float fr = 0.03 + 0.45 * pow(1.0 - max(-viewDir.y, 0.0), 5.0);
      iceLit = mix(iceLit, skyReflect(reflect(viewDir, vec3(0.0, 1.0, 0.0))), fr * (1.0 - drift) * 0.6);
      // a few bright crystals in the sun on the snowy edges
      iceLit += uSunCol * vis * pow(mix(0.0, vnoise(xz * 140.0 + viewDir.xz * 7.0), AA(140.0)), 28.0) * drift * 3.0;
      surf = mix(surf, iceLit, uSeason.w);
    }
    col = mix(col, surf, wm);
  }

  float fog = 1.0 - exp(-dist * dist * uFogDensity * uFogDensity);
  col = mix(col, uFogColor, fog);
  gl_FragColor = vec4(col, 1.0);
}
`;
