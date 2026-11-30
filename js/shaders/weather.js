// Snowfall. A box of flakes that wraps around the walker, so it snows wherever you stand
// and costs the same wherever you go. Flakes fall at their own speeds and wander sideways.
export const SNOW_R = 22;
// (GLSL) 0 inside the tent's walls and under its roof, 1 elsewhere: rain and snow do not fall in it
const SHELTER = `
uniform float uShelterY;   // the tent's floor height
float outside(vec3 w){
  vec2 d = w.xz - uShelter.xy;
  vec2 l = vec2(uShelter.z * d.x - uShelter.w * d.y, uShelter.w * d.x + uShelter.z * d.y);
  float roof = 1.95 * (1.0 - abs(l.x) / 1.62);
  return (abs(l.x) < 1.62 && abs(l.y) < 1.98 && w.y - uShelterY < roof + 0.15) ? 0.0 : 1.0;
}`;
export { SHELTER };
export const snowVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uScale;
uniform float uAmount;     // 0 .. 1: how hard it is snowing
uniform vec3 uPlayer;
uniform vec4 uShelter;     // the tent: centre x, z, and its yaw's cos, sin (nothing falls inside it)
attribute vec4 aSeed;      // phase, speed, drift, size
varying float vA;
const float R = ${SNOW_R.toFixed(1)};
${SHELTER}
void main(){
  vec3 p = position;
  p.y -= uTime * (0.9 + aSeed.y * 1.1);
  p.x += sin(uTime * 0.6 + aSeed.x * 40.0) * (0.3 + aSeed.z) + uTime * 0.55;
  p.z += cos(uTime * 0.5 + aSeed.x * 23.0) * (0.3 + aSeed.z) + uTime * 0.20;
  vec3 rel = mod(p - uPlayer + R, 2.0 * R) - R;
  vec3 world = uPlayer + vec3(rel.x, rel.y * 0.6 + 6.0, rel.z);
  vec4 mv = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  vA = step(aSeed.x, uAmount) * (1.0 - smoothstep(R * 0.75, R, length(rel.xz))) * outside(world);
  gl_PointSize = vA < 0.01 ? 0.0 : clamp(uScale * uPixelRatio * (0.012 + 0.014 * aSeed.w) / -mv.z, 1.0, 14.0);
}
`;
export const snowFragment = /* glsl */ `
uniform vec3 uAmb;
uniform vec3 uSunCol;
uniform vec3 uGlow;        // warm lamplight and aurora at night
varying float vA;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float a = (1.0 - smoothstep(0.35, 1.0, length(q))) * vA;
  if (a < 0.02) discard;
  gl_FragColor = vec4((uAmb * 1.5 + uSunCol * 0.5 + uGlow) * 0.85, a * 0.9);
}
`;

// Rain: short streaks falling fast round the walker (the same wrapping box as the snow), leaning a
// little with the wind, thinner and fainter far off. Two vertices a drop (aEnd: 0 top, 1 bottom).
export const rainVertex = /* glsl */ `
uniform float uTime;
uniform float uAmount;     // 0 .. 1: how hard it is raining
uniform vec3 uPlayer;
uniform vec4 uShelter;
attribute vec4 aSeed;      // phase, speed, x drift, length
attribute float aEnd;
varying float vA;
const float R = ${(SNOW_R * 0.8).toFixed(1)};
${SHELTER}
void main(){
  vec3 p = position;
  float fall = uTime * (8.5 + aSeed.y * 3.0);
  p.y -= fall;
  p.x += uTime * 1.1;
  vec3 rel = mod(p - uPlayer + R, 2.0 * R) - R;
  vec3 head = uPlayer + vec3(rel.x, rel.y * 0.5 + 7.0, rel.z);
  vec3 tip = head + vec3(-0.06, -(0.35 + 0.35 * aSeed.w), 0.0);
  vec3 world = mix(head, tip, aEnd);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  vA = step(aSeed.x, uAmount) * (1.0 - smoothstep(R * 0.6, R, length(rel.xz))) * outside(head) * outside(tip) * (0.35 + 0.65 * aEnd);   // both ends: no tail through the roof
}
`;
export const rainFragment = /* glsl */ `
uniform vec3 uAmb;
uniform vec3 uSunCol;
varying float vA;
void main(){
  if (vA < 0.02) discard;
  gl_FragColor = vec4(uAmb * 1.1 + uSunCol * 0.12 + 0.06, vA * 0.32);
}
`;
