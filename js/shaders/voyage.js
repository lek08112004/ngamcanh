// GLSL for Thuyền Mây (js/voyage/): the air every surface shares, the sea of clouds, the solid
// things (rock, wood, cloth, leaves), the glowing things, and the last pass.
// The cloud surface is mirrored in js/voyage/sail.js (cloudH): change both, or the boat will not
// sit on the clouds that are drawn.
import { commonGLSL } from './common.js';
import { auroraGLSL } from './aurora.js';
import { milkyWayGLSL } from './milkyway.js';

export const LAMPS = 14, ROCKS = 28;       // sizes of the uniform arrays below

/** the air: palette, sky colour by direction, haze by distance, the colour that lit lamps give back */
export const airGLSL = /* glsl */ `
uniform vec3 uSun;          // toward the sun (or the moon)
uniform vec3 uSunCol;
uniform vec3 uZen;
uniform vec3 uHor;
uniform vec3 uGlowCol;      // the sky round the sun
uniform vec3 uAmb;          // light from the whole sky
uniform float uHaze;        // metres until the haze has taken two thirds
uniform float uTime;
uniform vec4 uLamp[${LAMPS}];   // x, z, how far its colour has spread (m), how bright (0..1)
uniform float uGrey;        // how grey the unlit world is
vec3 skyBase(vec3 d){
  float el = clamp(d.y, 0.0, 1.0), sd = max(dot(d, uSun), 0.0);
  float az = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-5)), normalize(uSun.xz));
  vec3 c = mix(uHor, uZen, 1.0 - exp(-el * 3.6));
  c += uGlowCol * (az * az * exp(-el * 6.0) * 0.55 + pow(sd, 6.0) * 0.35 + pow(sd, 60.0) * 0.5);
  return c;
}
vec3 inAir(vec3 col, vec3 rd, float dist){
  float f = 1.0 - exp(-pow(dist / uHaze, 1.35));
  return mix(col, skyBase(normalize(vec3(rd.x, max(rd.y, 0.012), rd.z))), f);
}
/** x: how much colour the lamps have given back here; y: their light on things near them */
vec2 lampAt(vec3 p){
  float w = 0.0, g = 0.0;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec4 L = uLamp[i];
    if (L.w <= 0.0) continue;
    float d = length(p.xz - L.xy);
    w = max(w, 1.0 - smoothstep(L.z * 0.72, L.z, d));
    g += L.w / (1.0 + d * d * 0.0032);
  }
  return vec2(w, g);
}
vec3 wash(vec3 c, float w){
  float l = dot(c, vec3(0.30, 0.55, 0.15));
  return mix(mix(c, vec3(l) * vec3(0.86, 0.95, 1.10), uGrey), c, w);
}
`;

/** the cloud surface (see cloudH in sail.js) */
export const cloudGLSL = /* glsl */ `
uniform sampler2D uTile;    // r: billows, g: small billows, b: soft noise, a: fibrous noise
uniform vec4 uSea;          // swell (m), billow height (m), small billow height (m), drift time (s)
float swell(vec2 p){
  float t = uSea.w;
  return uSea.x * (sin(dot(p, vec2(0.0210, 0.0110)) - t * 0.42) * 0.5
    + sin(dot(p, vec2(-0.0130, 0.0290)) - t * 0.55 + 1.7) * 0.32
    + sin(dot(p, vec2(0.0410, -0.0230)) - t * 0.72 + 4.1) * 0.18);
}
float billow(vec2 p, float lod){
  float t = uSea.w;
  return uSea.y * (textureLod(uTile, p / 460.0 + vec2(0.0011, 0.0007) * t, lod).r - 0.5)
    + uSea.z * (textureLod(uTile, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 170.0 + vec2(-0.0016, 0.0021) * t, lod + 1.4).r - 0.5);
}
float cloudH(vec2 p, float lod){ return swell(p) + billow(p, lod); }
`;

export const fullVertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** the sky, drawn first over the whole frame */
export const skyDome = /* glsl */ `
uniform mat4 uInvVP;
uniform vec3 uEye;
uniform float uNight;       // 0 day .. 1 stars out
uniform sampler2D uTile;
varying vec2 vUv;
${commonGLSL}
${auroraGLSL}
uniform vec3 uGalN;
uniform vec3 uGalC;
${milkyWayGLSL}
${airGLSL}
uniform int uSteps;
/** banks of cumulus standing far off round the horizon: rgb, how much of it covers the sky */
vec4 bank(vec3 d, float turns, float tall, float row){
  float a = atan(d.x, -d.z) / 6.2831853, el = d.y;
  float ridge = (textureLod(uTile, vec2(a * 2.0 + row * 0.31, row * 0.173), 4.0).b - 0.30) * tall;
  vec2 q = vec2(a * turns + row * 0.17, el * turns * 0.16 + row * 0.41);
  float lod = max(0.0, log2(fwidth(el) * turns * 0.16 * 512.0));
  float r0 = textureLod(uTile, q, lod).r, g0 = textureLod(uTile, q * 3.0, lod + 1.6).g;
  float e = 0.010, rx = textureLod(uTile, q + vec2(e, 0.0), lod).r - r0, ry = textureLod(uTile, q + vec2(0.0, e), lod).r - r0;
  float top = ridge + (r0 - 0.5) * tall * 0.55 + (g0 - 0.5) * tall * 0.12;
  float m = smoothstep(0.0, 0.006 + tall * 0.02, top - el) * smoothstep(-0.02, 0.0, d.y);
  if (m <= 0.0) return vec4(0.0);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), d)), n = normalize(-side * rx * 26.0 - vec3(0.0, ry * 26.0, 0.0) - d * 0.8 + vec3(0.0, 0.25, 0.0));
  float lit = smoothstep(-0.35, 0.9, dot(n, uSun)), high = smoothstep(0.0, tall * 0.9, el);
  vec3 c = uAmb * (0.40 + 0.55 * high) + uSunCol * lit * (0.30 + 0.45 * high);
  c += uSunCol * smoothstep(0.10 * tall, 0.0, top - el) * pow(max(dot(d, uSun), 0.0), 4.0) * 0.5;
  return vec4(mix(c, uHor, 0.42 + 0.50 * exp(-el * 22.0)), m);
}
void main(){
  vec4 h = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(h.xyz / h.w - uEye);
  vec3 c = skyBase(d);
  float sd = max(dot(d, uSun), 0.0);
  if (uNight > 0.01 && d.y > 0.0) {
    c += (starLayer(d, 150.0, 0.24, 0.10, uTime) + starLayer(d, 260.0, 0.13, 0.18, uTime * 0.7) * 0.6) * uNight * smoothstep(0.02, 0.25, d.y) * 1.3;
    if (uSteps > 0) c += aurora(d, uAurTime, uSteps, 0.5) * uNight;
  }
  if (d.y > 0.0) {
    // high thin cloud, drawn out along the wind
    vec2 q = d.xz / (d.y + 0.16);
    float f = texture2D(uTile, q * vec2(0.11, 0.05) + vec2(uTime * 0.0006, 0.0)).a;
    float g = texture2D(uTile, q * vec2(0.035, 0.022) + 0.37).b;
    float m = smoothstep(0.50, 0.95, f * 0.62 + g * 0.55) * smoothstep(0.02, 0.22, d.y);
    c = mix(c, uSunCol * (0.16 + 0.30 * pow(sd, 3.0)) + uHor * 0.55, m * 0.62 * (1.0 - 0.6 * uNight));
  }
  if (d.y > -0.02 && d.y < 0.42) { vec4 b = bank(d, 6.0, 0.30, 1.0); c = mix(c, b.rgb, b.a * 0.85); b = bank(d, 9.0, 0.16, 5.0); c = mix(c, b.rgb, b.a * 0.9); }
  c += uSunCol * (smoothstep(0.99955, 0.99985, sd) * 7.0 + pow(sd, 900.0) * 1.2);
  gl_FragColor = vec4(c, 1.0);
}
`;

/** the sea of clouds: a walk along the view ray to the surface, then through its soft skin.
 *  Premultiplied colour, alpha. Reads the depth of what is already drawn, so rock and hull sink in. */
export const seaFragment = /* glsl */ `
uniform mat4 uInvVP;
uniform vec3 uEye;
uniform sampler2D uDepth;
uniform float uPix;         // the angle one pixel of this pass covers
uniform vec4 uBoat;         // x, z, heading, how much of a wake
uniform vec4 uRock[${ROCKS}]; // x, z, radius, height: soft shadows on the cloud
varying vec2 vUv;
${airGLSL}
${cloudGLSL}
/** the hollow the hull presses into the cloud */
float dip(vec2 p){
  vec2 q = p - uBoat.xy, f = vec2(sin(uBoat.z), -cos(uBoat.z));
  float al = dot(q, f), si = q.x * f.y - q.y * f.x;
  return 2.6 * exp(-(al * al * al * al / 480.0 + si * si / 2.6));
}
float rockShade(vec3 p){
  float s = 1.0; vec2 a = normalize(uSun.xz); float k = uSun.y / max(length(uSun.xz), 0.05);
  for (int i = 0; i < ${ROCKS}; i++) {
    vec4 R = uRock[i];
    if (R.w <= 0.0) continue;
    vec2 q = R.xy - p.xz;
    float al = dot(q, a), side = abs(q.x * a.y - q.y * a.x);
    if (al < 0.0) continue;
    float top = R.w - p.y - al * k;
    float soft = 2.0 + al * 0.10;
    s *= 1.0 - 0.72 * smoothstep(R.z + soft, R.z - soft, side) * smoothstep(-soft, soft * 1.5, top);
  }
  return s;
}
void main(){
  vec4 far = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(far.xyz / far.w - uEye);
  float z = texture2D(uDepth, vUv).x;
  float tMax = 1e5;
  if (z < 1.0) { vec4 h = uInvVP * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); tMax = length(h.xyz / h.w - uEye); }
  float top = uSea.x + (uSea.y + uSea.z) * 0.5 + 2.6;
  float t = uEye.y > top ? (rd.y < -1e-4 ? (top - uEye.y) / rd.y : 1e6) : 0.05;
  if (t > min(tMax, 9000.0)) { gl_FragColor = vec4(0.0); return; }
  float flat_ = length(rd.xz);
  float lod = 0.0, skin = 2.2, d = 0.0, h = 0.0;
  vec3 p;
  float a = 0.0, t1 = t; vec3 acc = vec3(0.0), body = vec3(0.0);
  // a crest is soft: what its thin edge lets through is the next cloud behind it, so look twice
  for (int hit = 0; hit < 2; hit++) {
  // 1. down to the skin
  for (int i = 0; i < STEPS; i++) {
    p = uEye + rd * t;
    lod = log2(max(1.0, t * uPix * 512.0 / 460.0));
    skin = 2.0 + t * 0.006;
    h = cloudH(p.xz, lod) - (t < 90.0 ? dip(p.xz) : 0.0);
    d = p.y - h;
    if (d < skin || t > tMax || t > 9000.0) break;
    t += max((d - skin * 0.6) / (max(-rd.y, 0.0) + 0.55 * flat_ + 0.02), 0.25 + t * 0.010);
  }
  if (d > skin && rd.y < 0.0) { t = clamp(uEye.y / -rd.y, t, 9000.0); p = uEye + rd * t; lod = log2(max(1.0, t * uPix * 512.0 / 460.0)); h = cloudH(p.xz, lod); d = 0.0; if (t > tMax) break; }   // far off: the mean surface will do
  if (t > tMax || (d > skin && t > 6000.0) || (d > skin && rd.y > 0.0)) break;
  // back to where the skin begins, so that neighbouring rays start alike
  if (d < skin && t < 1200.0) {
    float hi = t, lo = max(t - max(1.0, (skin - d) * 3.0 / (max(-rd.y, 0.0) + 0.3)), hit == 0 ? 0.05 : t - 2.0);
    for (int i = 0; i < 4; i++) { float m = 0.5 * (lo + hi); vec3 pm = uEye + rd * m; if (pm.y - cloudH(pm.xz, lod) + (m < 90.0 ? dip(pm.xz) : 0.0) < skin) hi = m; else lo = m; }
    t = hi; p = uEye + rd * t; h = cloudH(p.xz, lod);
  }
  if (hit == 0) t1 = t;
  // the light at the place we came down
  float e = 1.6 + t * 0.012;
  float hx = cloudH(p.xz + vec2(e, 0.0), lod), hz = cloudH(p.xz + vec2(0.0, e), lod);
  // small curls: only near, faded before they are finer than a pixel
  float nearK = 1.0 - smoothstep(60.0, 420.0, t);
  vec2 q1 = p.xz / 58.0 + vec2(0.0040, -0.0030) * uSea.w;
  float s0 = textureLod(uTile, q1, lod + 1.0).g;
  vec2 ds = vec2(textureLod(uTile, q1 + vec2(0.012, 0.0), lod + 1.0).g, textureLod(uTile, q1 + vec2(0.0, 0.012), lod + 1.0).g) - s0;
  vec3 n = normalize(vec3(-(hx - h) / e * 1.7 - ds.x * 7.0 * nearK, 1.0, -(hz - h) / e * 1.7 - ds.y * 7.0 * nearK));
  float facing = dot(n, uSun);
  float lit = smoothstep(-0.55, 0.95, facing);
  // higher cloud toward the sun keeps the light off
  vec2 sx = uSun.xz / max(length(uSun.xz), 0.05); float slope = uSun.y / max(length(uSun.xz), 0.05);
  float sh = 0.0;
  for (int i = 1; i <= 3; i++) { float L = 7.0 * float(i * i); sh = max(sh, (cloudH(p.xz + sx * L, lod + 0.6) - h - L * slope) / (3.0 + L * 0.25)); }
  float sunK = lit * (1.0 - 0.78 * smoothstep(0.0, 1.0, sh)) * rockShade(p);
  float rise = clamp(0.5 + (h - swell(p.xz)) / max(uSea.y, 0.5) + (s0 - 0.5) * 0.35 * nearK, 0.0, 1.0);   // 0 trough .. 1 crest
  float sd = max(dot(rd, uSun), 0.0);
  float graz = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
  vec2 L = lampAt(p);
  // cloud passes light on inside itself: the troughs are blue, never black; crests against the sun glow
  body = uAmb * (0.20 + 0.62 * pow(rise, 1.4)) + uSunCol * sunK * (0.34 + 0.50 * rise);
  body += uSunCol * (0.55 * graz + 0.20) * pow(sd, 3.0) * smoothstep(0.35, 0.95, rise) * (1.0 - 0.6 * smoothstep(0.0, 1.0, sh));
  body = wash(body, L.x);
  body += vec3(1.0, 0.52, 0.20) * L.y * (0.30 + 0.40 * rise);
  // the boat: its shade, its wake drawn as a furrow of brighter cloud
  vec2 bq = p.xz - uBoat.xy; vec2 bf = vec2(sin(uBoat.z), -cos(uBoat.z));
  float along = dot(bq, bf), side = bq.x * bf.y - bq.y * bf.x;
  float hullShade = exp(-(along * along / 18.0 + side * side / 3.2));
  body *= 1.0 - 0.40 * hullShade;
  if (uBoat.w > 0.0 && along < 2.0) {
    float back = 2.0 - along, wide = 1.2 + back * 0.17;
    float edge = exp(-pow((abs(side) - wide) / (0.7 + back * 0.05), 2.0)), mid = exp(-side * side / (wide * wide));
    float fade = exp(-back / 34.0) * uBoat.w;
    body += (uSunCol * 0.42 * (0.4 + 0.6 * sunK) + uAmb * 0.22) * edge * fade;
    body *= 1.0 - 0.16 * mid * fade;
  }
  // 2. through the skin: thin wisps first, then solid
  float dt = skin * 0.42; bool out_ = false;
  for (int i = 0; i < SKIN; i++) {
    float left = tMax - t;
    if (left <= 0.0 || a > 0.98) break;
    float stepL = min(dt, left);
    p = uEye + rd * (t + stepL * 0.5);
    float w = textureLod(uTile, p.xz / 31.0 + vec2(p.y * 0.021, uSea.w * 0.004), lod + 1.0).g;
    float dd = p.y - cloudH(p.xz, lod) + (0.5 - w) * 1.7 * nearK + (t < 90.0 ? dip(p.xz) : 0.0);
    float rho = clamp(1.0 - dd / skin, 0.0, 1.0);
    float ai = 1.0 - exp(-rho * rho * stepL * (1.5 / skin) * 2.2);
    acc += (1.0 - a) * ai * body * (1.04 - 0.10 * rho);
    a += (1.0 - a) * ai;
    t += stepL; dt *= 1.35;
    out_ = dd > skin * 0.45 && i > 1;
    if (out_ && hit == 0) break;
  }
  if (t >= tMax || a > 0.97) break;
  if (hit == 1 || !out_) { acc += (1.0 - a) * body * 0.96; a = 1.0; break; }        // nothing in the way: the cloud goes on down
  }
  // at the very edge the sea dissolves into the air: crests there come and go by whole rows of pixels
  { float k = mix(1.0, smoothstep(0.004, -0.007, rd.y), smoothstep(350.0, 1100.0, t1)); acc *= k; a *= k; }
  // mist lies against the foot of whatever stands far off, where rays this flat find the cloud only by rows
  if (tMax < 5000.0 && a < 0.98) {
    vec3 s = uEye + rd * tMax;
    float m = smoothstep(70.0, 240.0, tMax) * (1.0 - smoothstep(0.0, 3.0 + tMax * 0.014, s.y - swell(s.xz) - 0.5));
    if (a <= 0.0) t1 = tMax;
    acc += (1.0 - a) * m * wash(uAmb * 0.62 + uSunCol * 0.36, lampAt(s).x); a += (1.0 - a) * m;
  }
  if (a <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 col = a > 0.001 ? acc / a : body;
  gl_FragColor = vec4(inAir(col, rd, t1) * a, a);
}
`;

/** the frame so far + the clouds (half size, brought up along the edges of what stands in them) */
export const blendFragment = /* glsl */ `
uniform sampler2D uFrame;
uniform sampler2D uSeaTex;
uniform sampler2D uDepth;
uniform vec2 uSeaPx;        // size of the cloud picture
uniform vec2 uNF;
varying vec2 vUv;
float lin(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
void main(){
  vec3 c = texture2D(uFrame, vUv).rgb;
  float z = lin(texture2D(uDepth, vUv).x);
  vec2 g = vUv * uSeaPx - 0.5, i = floor(g), f = g - i;
  vec4 s = vec4(0.0); float ws = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(float(k & 1), float(k >> 1));
    vec2 uv = (i + o + 0.5) / uSeaPx;
    float w = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y);
    float dz = abs(lin(texture2D(uDepth, uv).x) - z) / z;
    w *= 1.0 / (0.004 + dz * dz * 40.0);
    s += texture2D(uSeaTex, uv) * w; ws += w;
  }
  s /= max(ws, 1e-5);
  gl_FragColor = vec4(c * (1.0 - s.a) + s.rgb, 1.0);
}
`;

/* ---------- solid things ---------- */
export const solidVertex = /* glsl */ `
attribute vec3 aCol;
attribute vec4 aMat;        // x: kind (0 rock, 1 wood, 2 cloth, 3 leaves, 4 lamp glass, 5 stone), y: shade, zw: uv
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying vec4 vMat;
uniform float uTime;
uniform vec4 uCloth;        // how far the sail bellies, its flap, unused, unused
void main(){
  vec3 p = position; vec3 n = normal;
#ifdef CLOTH
  if (aMat.x > 1.5 && aMat.x < 2.5) {
    // battens hold it at each eighth; between them it bellies away from the wind
    float across = sin(aMat.z * 3.1416), panel = 0.62 + 0.38 * abs(sin(aMat.w * 25.13));
    float fl = sin(uTime * 7.0 + aMat.w * 9.0 + aMat.z * 5.0) * uCloth.y;
    p += normal * across * (uCloth.x * panel + fl * 0.12);
    n = normalize(n + vec3(0.0, -cos(aMat.w * 25.13) * sign(sin(aMat.w * 25.13)) * 0.30 * uCloth.x, 0.0));
  }
#endif
#ifdef USE_INSTANCING
  p = (instanceMatrix * vec4(p, 1.0)).xyz; n = mat3(instanceMatrix) * n;
#endif
#ifdef LEAVES
  p.xz += vec2(sin(uTime * 1.3 + p.x * 0.4), cos(uTime * 1.1 + p.z * 0.4)) * 0.10 * aMat.y;
#endif
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vCol = aCol; vMat = aMat;
#ifdef USE_INSTANCING_COLOR
  vCol *= instanceColor;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const solidFragment = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying vec4 vMat;
uniform vec3 uEye;
uniform sampler2D uArt;     // plank, cloth or leaf picture (by material)
uniform float uGlass;       // how bright the lamp glass burns
${airGLSL}
${cloudGLSL}
vec4 tri(vec3 p, vec3 w){ return texture2D(uTile, p.zy) * w.x + texture2D(uTile, p.xz) * w.y + texture2D(uTile, p.xy) * w.z; }
void main(){
  vec3 n = normalize(vN), v = uEye - vW; float dist = length(v); v /= dist;
  float kind = vMat.x; vec3 alb = vCol; float shade = vMat.y, through = 0.0, gloss = 0.0;
#ifdef LEAVES
  vec4 art = texture2D(uArt, vMat.zw);
  if (art.a < 0.42) discard;
  alb *= art.rgb * 1.7; through = 0.55;
#else
  if (!gl_FrontFacing) n = -n;
  if (kind < 0.5 || kind > 4.5) {
    vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
    vec4 a = tri(vW / 19.0, w), b = tri(vW / 5.3, w);
    float px = dist * 0.0012;
    float fine = 1.0 - smoothstep(0.10, 0.45, px);
    // relief: the slope of the stone's own height, as screen derivatives cannot be trusted at edges
    vec4 ax = tri((vW + vec3(0.35, 0.0, 0.0)) / 19.0, w), ay = tri((vW + vec3(0.0, 0.35, 0.0)) / 19.0, w), az = tri((vW + vec3(0.0, 0.0, 0.35)) / 19.0, w);
    vec3 g = vec3(ax.a - a.a, ay.a - a.a, az.a - a.a) * 9.0 + (vec3(ax.g, ay.g, az.g) - a.g) * 3.0 * fine;
    n = normalize(n - (g - n * dot(g, n)) * (kind > 4.5 ? 0.25 : 0.75));
    if (kind < 0.5) {
      float bed = vW.y * 0.42 + a.b * 3.4 + sin(vW.x * 0.02 + vW.z * 0.013) * 2.0;
      float str = 0.5 + 0.5 * sin(bed), str2 = 0.5 + 0.5 * sin(bed * 2.7 + 1.0);
      alb *= mix(vec3(0.74, 0.72, 0.76), vec3(1.16, 1.06, 0.95), str * 0.65 + str2 * 0.2) * (0.62 + 0.55 * a.a + 0.22 * (b.g - 0.5) * fine);
      float moss = smoothstep(0.42, 0.78, n.y * 0.72 + vN.y * 0.34 + (a.b - 0.5) * 0.9 + (b.b - 0.5) * 0.3);
      vec3 turf = mix(vec3(0.115, 0.170, 0.042), vec3(0.235, 0.260, 0.075), b.b * 0.7 + a.g * 0.4) * (0.72 + 0.5 * b.g * fine);
      alb = mix(alb, turf, moss);
      shade *= 0.72 + 0.42 * a.a;
    } else alb *= 0.72 + 0.5 * a.a + 0.25 * (b.g - 0.5);
  } else if (kind < 1.5) { alb *= texture2D(uArt, vMat.zw).rgb * 3.2; gloss = 0.25; }
  else if (kind < 2.5) { alb *= texture2D(uArt, vMat.zw).rgb * 1.25; through = 0.62; }
#endif
  float ndl = dot(n, uSun);
  float dif = mix(max(ndl, 0.0), smoothstep(-0.45, 1.0, ndl), kind < 0.5 ? 0.12 : 0.35);
  vec3 sky = uAmb * (0.62 + 0.38 * n.y);
  vec3 up = (uAmb * 0.55 + uSunCol * 0.20) * max(-n.y * 0.6 + 0.4, 0.0) * exp(-max(vW.y, 0.0) * 0.02);   // light sent back by the clouds
  vec3 c = alb * (uSunCol * dif * shade + (sky + up) * (0.45 + 0.55 * shade));
  c += alb * uSunCol * through * max(-ndl, 0.0) * 0.85;
  c += uSunCol * gloss * pow(max(dot(n, normalize(v + uSun)), 0.0), 40.0) * 0.6;
  c += uGlowCol * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.10 * max(dot(-v, uSun), 0.0);
  vec2 L = lampAt(vW);
  c = wash(c, max(L.x, vMat.x > 0.5 && vMat.x < 2.5 ? 0.75 : 0.0));
  c += alb * vec3(1.0, 0.50, 0.20) * L.y * 2.2;
  if (kind > 3.5 && kind < 4.5) c = mix(c, vec3(1.0, 0.62, 0.26) * 5.0, uGlass) + vec3(0.03);
  gl_FragColor = vec4(inAir(c, -v, dist), 1.0);
}
`;

/* ---------- glowing things: added over the clouds, hidden by what stands before them ---------- */
export const glowVertex = /* glsl */ `
attribute vec4 aGlow;       // colour, size (m)
attribute float aKind;      // 0 soft light, 1 mote
varying vec3 vC; varying float vK; varying float vZ;
uniform float uTall;        // half the picture height in pixels / tan(half fov)
void main(){
  vec4 mv = viewMatrix * vec4(position, 1.0);
  vC = aGlow.rgb; vK = aKind; vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aGlow.w * uTall / max(-mv.z, 0.1), 0.0, 900.0);
}
`;
export const glowFragment = /* glsl */ `
uniform sampler2D uDepth; uniform vec2 uPx; uniform vec2 uNF;
varying vec3 vC; varying float vK; varying float vZ;
float lin(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
  if (r > 1.0) discard;
  float a = vK > 0.5 ? exp(-r * 9.0) : exp(-r * 5.0) * 0.42 + exp(-r * 60.0) * 1.2;
  a *= (1.0 - r) * smoothstep(-1.5, 2.5, lin(texture2D(uDepth, gl_FragCoord.xy / uPx).x) - vZ);
  gl_FragColor = vec4(vC * a, 1.0);
}
`;
/** lines of light between lamps (and the currents of the last regions) */
export const lineVertex = /* glsl */ `
attribute vec3 aNext; attribute vec4 aLine;   // x: side, y: metres along, z: strength, w: half width
varying vec2 vL; varying float vS; varying float vZ;
uniform vec3 uEye;
void main(){
  vec3 dir = normalize(aNext - position), s = normalize(cross(dir, uEye - position));
  float d = length(uEye - position);
  vec4 mv = viewMatrix * vec4(position + s * aLine.x * (aLine.w + d * 0.0022), 1.0);
  vL = aLine.xy; vS = aLine.z; vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;
export const lineFragment = /* glsl */ `
uniform sampler2D uDepth; uniform vec2 uPx; uniform vec2 uNF; uniform float uTime; uniform vec3 uTint;
varying vec2 vL; varying float vS; varying float vZ;
float lin(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
void main(){
  float x = abs(vL.x), core = exp(-x * x * 40.0), halo = exp(-x * x * 5.0) * (1.0 - x);
  float run = 0.55 + 0.45 * sin(vL.y * 0.10 - uTime * 3.2);
  float a = (core * (0.7 + run) + halo * 0.32) * vS * smoothstep(-1.0, 2.0, lin(texture2D(uDepth, gl_FragCoord.xy / uPx).x) - vZ);
  gl_FragColor = vec4(uTint * a * (1.0 - smoothstep(900.0, 2200.0, vZ)), 1.0);
}
`;

/* ---------- the last passes ---------- */
export const softFragment = /* glsl */ `
uniform sampler2D uFrame; uniform vec2 uDir; uniform float uCut;
varying vec2 vUv;
vec3 get(vec2 uv){ vec3 c = min(texture2D(uFrame, uv).rgb, vec3(12.0)); float l = max(c.r, max(c.g, c.b)); return c * (uCut > 0.0 ? smoothstep(uCut, uCut * 2.6, l) : 1.0); }
void main(){
  vec3 c = get(vUv) * 0.2270;
  c += (get(vUv + uDir * 1.3846) + get(vUv - uDir * 1.3846)) * 0.3162;
  c += (get(vUv + uDir * 3.2308) + get(vUv - uDir * 3.2308)) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}
`;
export const gradeFragment = /* glsl */ `
uniform sampler2D uFrame; uniform sampler2D uSoft1; uniform sampler2D uSoft2;
uniform float uExposure; uniform float uBloom; uniform float uVeil; uniform vec2 uTexel;
varying vec2 vUv;
vec3 rrt(vec3 v){ return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); }
vec3 film(vec3 c){
  const mat3 a = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 b = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = clamp(b * rrt(a * c * uExposure / 0.6), 0.0, 1.0);
  return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}
void main(){
  vec3 c = texture2D(uFrame, vUv).rgb + (texture2D(uSoft1, vUv).rgb * 0.6 + texture2D(uSoft2, vUv).rgb * 0.8) * uBloom;
  c = film(c);
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(l), c, 1.10);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
  vec2 q = vUv - 0.5; c *= 1.0 - 0.34 * smoothstep(0.28, 0.85, length(q * vec2(1.0, 1.1)));
  c = mix(c, vec3(0.94, 0.91, 0.86), uVeil);
  // half a step of ordered dither: it hides banding in the sky and is far too small to see as grain
  c += (fract(dot(floor(gl_FragCoord.xy), vec2(0.7548777, 0.5698403))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;
