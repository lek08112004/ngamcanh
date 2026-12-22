// Fur up close: the skin drawn a few more times, each a little further out, with only the strands'
// cross-sections left (shell fur). One material per shell (its height in uShell); all share one
// program. Strands are hashed from the rest position, so they stay put as the animal moves; they
// lie back along the body and taper, and tufts of them are longer than their neighbours.
// The geometry needs furK (0..1, how long the coat is there); it must be skinned or still.

/** base: the coat's material; s: 0..1 how far out this shell is; len: metres; grain: strands to the metre */
export function furShell(base, s, len, grain) {
  const m = base.clone();
  m.userData.uShell = { value: s };
  m.userData.uLen = { value: len };
  m.userData.uGrain = { value: grain };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShell = m.userData.uShell;
    sh.uniforms.uLen = m.userData.uLen;
    sh.uniforms.uGrain = m.userData.uGrain;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uShell;\nuniform float uLen;\nuniform float uGrain;\nattribute float furK;\nvarying vec3 vFurP;\nvarying float vFurK;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 furN = objectNormal;')
      // combed: back along the body and down, more the further out, but never into the skin
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 comb = vec3(0.0, -0.45, -0.90) - furN * dot(vec3(0.0, -0.45, -0.90), furN);
transformed += (furN * uShell * (1.0 - 0.28 * uShell) + comb * 0.85 * uShell * uShell) * uLen * furK;
vFurP = position * uGrain;
vFurK = furK;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uShell;
varying vec3 vFurP;
varying float vFurK;
float furHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float furTuft(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(furHash(i), furHash(i + vec3(1,0,0)), f.x), mix(furHash(i + vec3(0,1,0)), furHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(furHash(i + vec3(0,0,1)), furHash(i + vec3(1,0,1)), f.x), mix(furHash(i + vec3(0,1,1)), furHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float strand = furHash(floor(vFurP));
float tuft = furTuft(vFurP * 0.13);
if (vFurK < 0.05 || strand * (0.72 + 0.50 * tuft) < 0.06 + 0.86 * uShell) discard;
diffuseColor.rgb *= mix(0.62, 1.10, uShell) * (0.86 + 0.28 * furHash(floor(vFurP) + 7.0)) * (0.90 + 0.20 * tuft);`)
      // (a zero normal would turn into NaN, and one such pixel blacks out the whole post chain)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) discard;');
  };
  m.customProgramCacheKey = () => 'fur-shell';
  return m;
}
