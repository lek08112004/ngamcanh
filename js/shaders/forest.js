import { commonGLSL } from './common.js';
import { lightGLSL } from './light.js';
import { curvesGLSL } from './terrain.js';

// The trees of the valley's sides (js/world/forest.js): spruce built of drooping boughs, birch
// of a white trunk and a crown of leaf cards. Needles and leaves are cut out per pixel.
// aPart.x: 0 spruce trunk, 1 spruce bough, 2 birch trunk, 3 birch leaves. aPart.yz: place on the
// piece (along 0..1, across -1..1), aPart.w: how open to the sky it is.
export const forestVertex = /* glsl */ `
attribute vec4 aPart;
attribute vec4 aPos;       // foot of the tree, height in metres
attribute vec4 aLook;      // turn, girth, seed, lean
uniform float uTime;
varying vec4 vPart;
varying vec3 vNrm;
varying vec3 vWorld;
varying float vSeed;
varying float vVis;
${lightGLSL}
void main(){
  float c = cos(aLook.x), s = sin(aLook.x);
  vec3 p = position * vec3(aLook.y, 1.0, aLook.y) * aPos.w;
  p.xz = mat2(c, -s, s, c) * p.xz;
  vec3 n = normal;
  n.xz = mat2(c, -s, s, c) * n.xz;
  float up = position.y;
  p.xz += vec2(aLook.w, fract(aLook.z * 7.0) * 0.06 - 0.03) * up * up * aPos.w;
  // the crown rocks slowly, the tips of the boughs a little on their own
  float gust = 0.35 + 0.65 * uWeather.y;
  p.x += (sin(uTime * 0.8 + aLook.z * 40.0) * 0.012 * up * up * aPos.w
        + sin(uTime * 2.1 + aLook.z * 90.0 + position.x * 30.0) * 0.05 * aPart.y * step(0.5, aPart.x)) * gust;
  vec3 w = aPos.xyz + p;
  vWorld = w;
  vNrm = n;
  vPart = aPart;
  vSeed = aLook.z;
  vVis = sunReachAt(w) * cloudShade(w.xz, uTime);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

export const forestFragment = /* glsl */ `
uniform vec3 uAmb;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform vec3 uAuroraTint;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec4 uSeason;
varying vec4 vPart;
varying vec3 vNrm;
varying vec3 vWorld;
varying float vSeed;
varying float vVis;
${commonGLSL}
void main(){
  float kind = floor(vPart.x + 0.5), u = vPart.y, v = vPart.z;
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec3 col;
  float alpha = 1.0, thin = 0.0, hold = 0.0;       // hold: how much snow lies on it
  float tone = vnoise(vec2(vSeed * 91.0 + u * 5.0, v * 3.0 + vWorld.y * 1.3));
  if (kind < 0.5) {
    col = mix(vec3(0.040, 0.030, 0.023), vec3(0.105, 0.082, 0.064), vnoise(vec2(v * 9.0, vWorld.y * 2.2)));
  } else if (kind < 1.5) {
    // a bough: a central twig with side twigs swept forward, longest a third of the way out
    float a = abs(v);
    float env = (1.0 - u) * (0.55 + 1.9 * u) * 1.15 + 0.05;
    float ph = u * 9.0 - a * 3.2;
    float twig = abs(fract(ph) - 0.5) * 2.0;
    float fw = fwidth(ph);
    twig = mix(twig, 0.5, smoothstep(0.35, 0.9, fw));
    float ragged = vnoise(vec2(u * 26.0 + vSeed * 50.0, v * 17.0));
    float d = env - a - 0.30 * a * twig - 0.22 * (ragged - 0.5);
    d = min(d, 0.30 + 0.9 * (1.0 - a / max(env, 0.05)) - twig * 0.42);
    // near by, the needles: fine lines off each twig that fray its edge and let the dark show between them
    float nl = u * 64.0 - a * 30.0 + ragged * 3.0, nf = 1.0 - smoothstep(0.25, 0.8, fwidth(nl));
    float needle = mix(0.5, abs(fract(nl) - 0.5) * 2.0, nf);
    d -= 0.20 * needle * nf * (0.4 + a);
    float w = max(fwidth(d), 0.02);
    alpha = smoothstep(-w, w, d);
    col = mix(vec3(0.010, 0.023, 0.013), vec3(0.042, 0.066, 0.030), clamp(tone * 0.7 + u * 0.35, 0.0, 1.0));
    col = mix(col, vec3(0.074, 0.104, 0.042), smoothstep(0.70, 1.0, u) * (0.30 * uSeason.x + 0.12));   // this year's tips
    col = mix(col, vec3(0.060, 0.058, 0.024), step(0.86, fract(vSeed * 13.7)) * 0.4);                   // now and then a yellower tree
    col *= (1.0 - 0.45 * (1.0 - twig) * a) * (1.45 - 0.90 * needle);
    thin = 0.30;
    hold = 1.0;
  } else if (kind < 2.5) {
    float bark = smoothstep(0.60, 0.72, vnoise(vec2(v * 2.4 + vSeed * 9.0, vWorld.y * 5.5)));
    col = mix(vec3(0.50, 0.48, 0.44), vec3(0.045, 0.040, 0.036), max(bark, smoothstep(0.10, 0.0, u) * 0.8));
  } else {
    // leaves: a scatter of small ovals over the card
    vec2 q = vec2(u, v * 0.5 + 0.5) * 6.5 + vSeed * 37.0;
    vec2 id = floor(q), f = fract(q) - 0.5;
    float hh = hash21(id);
    f -= (vec2(hash21(id + 3.1), hash21(id + 8.7)) - 0.5) * 0.5;
    float an = hh * 6.2832;
    f = mat2(cos(an), sin(an), -sin(an), cos(an)) * f;
    float d = 0.40 - length(f * vec2(1.0, 1.55));
    float round_ = 1.0 - length(vec2(u * 2.0 - 1.0, v));
    float w = max(fwidth(d), 0.03);
    alpha = smoothstep(-w, w, min(d, round_ * 1.4 - 0.5 * hh + 0.15));
    // autumn thins them, winter takes them
    alpha *= step(uSeason.w * 1.15 + uSeason.z * 0.18, hash21(id + 5.5) + 0.02);
    vec3 green = mix(vec3(0.050, 0.082, 0.024), vec3(0.110, 0.150, 0.046), hh);
    vec3 gold = mix(vec3(0.42, 0.20, 0.025), vec3(0.58, 0.40, 0.055), hh);
    col = mix(green * (1.0 + 0.35 * uSeason.x), gold, uSeason.z);
    thin = 0.75;
  }
  if (alpha < 0.35) discard;
  col *= 0.85 + 0.30 * fract(vSeed * 5.3);
  vec3 n = normalize(vNrm);
  float snow = uSeason.w * max(hold * smoothstep(0.10, 0.55, n.y + (tone - 0.5) * 0.7), 0.0);
  col = mix(col, vec3(0.62, 0.66, 0.72), snow * 0.85);
  float sky = vPart.w;
  float ndl = dot(n, uSunDir);
  float sun = max(mix(ndl, (ndl + 0.5) / 1.5, 0.5), 0.0) * mix(0.35, 1.0, sky);
  float back = pow(max(dot(-V, uSunDir), 0.0), 3.0) * thin;
  vec3 light = uAmb * (0.45 + 0.40 * n.y + 0.15) * mix(0.35, 1.0, sky)
    + uSunCol * vVis * (sun + back * 0.8 * sky) + uAuroraTint * (0.35 + 0.5 * max(n.y, 0.0)) * sky;
  vec3 outC = col * light;
  outC = mix(outC, uFogColor, 1.0 - exp(-dist * dist * uFogDensity * uFogDensity));
  gl_FragColor = vec4(outC, alpha);
}
`;

// The shade a tree throws on the ground. The sun's shadow map is fitted round the camp and never
// reaches these trees, so each gets a soft cone of shade laid over the land, away from the sun.
export const treeShadeVertex = /* glsl */ `
attribute vec4 aPos;
attribute vec4 aLook;
uniform float uTime;
uniform vec3 uSunDir;
varying vec2 vAt;
varying float vK;
varying float vDist;
${curvesGLSL}
${lightGLSL}
void main(){
  vec2 away = -normalize(uSunDir.xz + vec2(1e-5));
  float len = min(aPos.w * length(uSunDir.xz) / max(uSunDir.y, 0.05), aPos.w * 3.2) + 0.6;
  float t = position.y;
  vec2 q = aPos.xz + away * (t * len - 0.5) + vec2(-away.y, away.x) * position.x * aPos.w * aLook.y * 0.25 * (1.35 - 0.35 * t);
  vec3 w = vec3(q.x, terrainH(q) + 0.10, q.y);
  vAt = vec2(position.x, t);
  vK = sunReachAt(w) * cloudShade(q, uTime) * smoothstep(0.03, 0.10, uSunDir.y);
  vDist = distance(cameraPosition, w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
export const treeShadeFragment = /* glsl */ `
uniform float uDay;
uniform float uFogDensity;
varying vec2 vAt;
varying float vK;
varying float vDist;
void main(){
  float half_ = mix(1.0, 0.10, smoothstep(0.05, 1.0, vAt.y));
  float a = smoothstep(half_, half_ * 0.45, abs(vAt.x)) * smoothstep(0.0, 0.05, vAt.y) * smoothstep(1.0, 0.80, vAt.y);
  gl_FragColor = vec4(0.004, 0.006, 0.010, a * 0.52 * vK * uDay * exp(-vDist * vDist * uFogDensity * uFogDensity));
}
`;
