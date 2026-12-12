/**
 * Shader code shared by the 3D Banff scene's materials: the air between us
 * and everything (aerial perspective), cheap noise, and the rainbow's colours.
 */
import { ShaderChunk } from 'three'

/**
 * The air: everything fades toward the colour of the sky at the horizon the
 * further off it is, exponentially, as real haze does (so the near meadow
 * stays clear and the range 6 km off is half lost in it). It replaces three's
 * squared exponential fog for this scene's FogExp2; this scene is the only
 * user of three on the page.
 */
let airInstalled = false
export function installAir() {
  if (airInstalled) return
  airInstalled = true
  ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`
}

/** Hash and value noise, for detail that needs no texture. */
export const NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
`

/** sRGB colour constants to the linear light the shaders work in. */
export const LINEAR = /* glsl */ `
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
`
