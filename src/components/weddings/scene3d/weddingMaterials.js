/**
 * The finishes of the Weddings scene's people and setting in 3D: three's
 * standard lit material, coloured vertex by vertex, each vertex with its own
 * roughness (`rough`, weddingBody.js paint), so skin, cloth, hair, painted
 * wood and glass can share one; with the air (weddingSpace.js) over it, and
 * the grain of cloth and wood worked in, finer than a vertex, where it is near
 * enough to be seen.
 */
import { DoubleSide, MeshStandardMaterial } from 'three'
import { withAir } from './weddingSpace'

const FINISH = /* glsl */ `
uniform vec3 airBounce;
varying float vRough;
varying vec3 vGrainAt;
float grainHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grainNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grainHash(i), grainHash(i + vec3(1, 0, 0)), f.x), mix(grainHash(i + vec3(0, 1, 0)), grainHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(grainHash(i + vec3(0, 0, 1)), grainHash(i + vec3(1, 0, 1)), f.x), mix(grainHash(i + vec3(0, 1, 1)), grainHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`

/**
 * The finish worked into three's standard material: each vertex's roughness,
 * the grain, and the light thrown back onto things by the sunlit meadow and
 * the sky behind us (`airBounce`, weddingSpace.js), on the sides of them
 * turned to us; or, for sheer things (`through`), light coming through them
 * from every side, as it does through a veil.
 */
const finishing = (through) => {
  const inject = (shader) => finish(shader, through)
  inject.key = through ? 'finish-sheer' : 'finish'
  return inject
}

function finish(shader, through) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float rough;\nvarying float vRough;\nvarying vec3 vGrainAt;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough = rough;\nvGrainAt = position;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FINISH}`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        // The weave of cloth, the grain of wood: a fine mottle, only where it is large enough on screen not to shimmer.
        float fine = 1.0 - smoothstep(0.004, 0.012, length(fwidth(vGrainAt)));
        float grain = grainNoise(vGrainAt * 160.0) * 0.6 + grainNoise(vGrainAt * 47.0) * 0.4;
        diffuseColor.rgb *= 1.0 + (grain - 0.5) * 0.09 * fine * step(0.5, vRough);
      }`,
    )
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vRough;')
    .replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse += airBounce * BRDF_Lambert(material.diffuseColor) * ${through ? '0.85' : '(0.3 + 0.7 * max(normal.z, 0.0))'};`,
    )
}
const SOLID = finishing(false)
const SHEER = finishing(true)

/**
 * The finish for solid things: people and lanterns, seen fading in and out
 * (`opacity`), so blended; or, not `blended`, the setting, which is always
 * there (the chairs, the arbour, the runner), drawn first and solid.
 */
export function surfaceMaterial(air, { both = false, blended = true } = {}) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: blended })
  if (both) material.side = DoubleSide
  return withAir(material, air, 1, SOLID)
}

/** The finish for sheer things: a veil, tulle, a lantern's glass. Light shows through it, so it is never shadowed by itself. */
export function sheerMaterial(air, opacity) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: true, opacity, depthWrite: false, side: DoubleSide })
  material.userData.opacity = opacity
  return withAir(material, air, 1, SHEER)
}
