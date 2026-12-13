import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Group, Mesh, MeshStandardMaterial } from 'three'
import { drawnAt, drawnLength, nearnessAt, STILL_TROUT } from '../banffSchool'
import { EYE, FOCAL, HORIZON, onGround } from './frame'
import { NOISE } from './glsl'
import { lerp } from './noise'
import { POSED, troutGeometry, troutSkin } from './troutModel'
import { NOT_REFLECTED } from './Water'

/**
 * The trout in the river: the drawing's four (banffSchool.js), swimming as
 * they swim there, seen through the water. Each is modelled on the drawing's
 * own trout (troutModel.js): its body, its fins, its colours and spots; and
 * its spine is bent and swung by the wave that drives it as the drawing poses
 * it (in the vertex shader). Each is seen where the drawing draws
 * it, and as long: as deep under the water as it swims there, on the line of
 * sight to its place in the drawing. The drawing sees its trout from higher
 * over the water than the lens looks across the river, so their backs show:
 * seen from lower than that, each is tipped towards us to be seen so. From
 * the front, then, each is as it is drawn, where the eagle over the page
 * comes down to take one (banffHunt.js).
 */

/** About how long each trout is, in metres (as long as the drawing draws it in the middle of its stretch of river): for how deep it swims. */
const MIDDLE = 990
const metresLong = (length) => (length * nearnessAt(MIDDLE) * EYE) / (MIDDLE - HORIZON)
/** How deep it swims (metres to its spine): its back just under the surface at the drawing's depth 0, half a metre down by 1. */
const below = (depth, long) => 0.1 * long + 0.4 * depth


const SEEN_HEAD = /* glsl */ `
uniform float troutMurk;
uniform float troutTime;
uniform vec3 troutWater;
uniform vec3 troutLight;
varying vec3 vTroutWorld;
${NOISE}
`

/**
 * Seen through the water: light bent by the ripples wanders over its back,
 * and the deeper it swims the more of the water's own colour it takes. How
 * clearly it shows is the drawing's (its opacity, set in place).
 */
const SEEN_THROUGH = /* glsl */ `
{
  vec3 up = (vec4(normal, 0.0) * viewMatrix).xyz;
  vec2 p = vTroutWorld.xz * 7.0;
  float ripple = valueNoise(p + vec2(troutTime * 0.9, troutTime * 0.35)) * valueNoise(p * 0.63 - vec2(troutTime * 0.55, -troutTime * 0.2));
  gl_FragColor.rgb += troutLight * smoothstep(0.3, 0.62, ripple) * max(up.y, 0.0) * 0.35 * (1.0 - troutMurk);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, troutWater, troutMurk);
}
`

/** A trout's two surfaces: its depth alone, drawn first, and its colour over the water where it is nearest, so its far fins never show through it. */
function surfaces(skinMap, uniforms) {
  const make = (extra) => {
    const material = new MeshStandardMaterial({ map: skinMap, roughness: 0.5, metalness: 0, transparent: true, ...extra })
    material.defines = { TROUT_TIPPED: '' }
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${POSED}`)
        .replace('#include <beginnormal_vertex>', 'mat3 troutTipped = troutTipping();\nvec3 objectNormal = troutTipped * troutTurned(normal, along);\n#ifdef USE_TANGENT\n  vec3 objectTangent = vec3(tangent.xyz);\n#endif')
        .replace('#include <begin_vertex>', 'vec3 transformed = troutTipped * troutBent(position, along);')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vTroutWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${SEEN_HEAD}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${SEEN_THROUGH}`)
    }
    material.customProgramCacheKey = () => 'banff-trout'
    return material
  }
  return { depth: make({ colorWrite: false }), colour: make({ depthWrite: false }) }
}

/* ── the four ─────────────────────────────────────────────────────────── */

/** As the drawing has them when nothing moves. */
const STILL = STILL_TROUT.map((trout) => ({ rise: 0, amp: 0.8, presence: 1, mode: 'still', ...trout }))

/**
 * Put a trout where the drawing's is: as deep under the water as it swims, on
 * the line of sight to where the drawing draws it, and as long as it draws it
 * there; heading as it heads there (across the river, away from us, …), posed
 * as it is, and showing as clearly.
 */
function place(fish, trout) {
  const { heading, depth } = trout
  const deep = below(depth, fish.long)
  const at = onGround(drawnAt(trout), -deep)
  fish.root.visible = Boolean(at)
  if (!at) return
  fish.root.position.set(...at)
  const long = (drawnLength(trout) * -at[2]) / FOCAL
  fish.root.scale.setScalar(long)
  fish.root.rotation.set(0, heading, trout.rise ?? 0)
  const { uniforms } = fish
  uniforms.troutBend.value = trout.bend
  uniforms.troutPhase.value = trout.phase
  uniforms.troutAmp.value = trout.amp
  uniforms.troutSway.value = (0.0025 + 0.0085 * depth) / long
  uniforms.troutMurk.value = 0.03 + 0.12 * depth
  fish.colour.opacity = (trout.presence ?? 1) * lerp(0.94, 0.5, depth)
}

/**
 * The trout, from the drawing's life (`link`, see BanffSketch): each where the
 * drawing's is, as it swims there; still, as the drawing has them then. While
 * the drawing's trout have not yet come (its life not begun), none.
 */
export function Trout({ atmosphere, still, link }) {
  const parts = useMemo(() => {
    const geometry = troutGeometry()
    const skinMap = troutSkin()
    const shared = { troutTime: { value: 0 }, troutWater: { value: atmosphere.live.water }, troutLight: { value: atmosphere.live.sun } }
    const group = new Group()
    const fish = STILL_TROUT.map(({ length }) => {
      const uniforms = { ...shared, troutBend: { value: 0 }, troutPhase: { value: 0 }, troutAmp: { value: 0.8 }, troutSway: { value: 0 }, troutMurk: { value: 0 }, troutSag: { value: 0 } }
      const { depth, colour } = surfaces(skinMap, uniforms)
      const root = new Group()
      root.rotation.order = 'YZX'
      const solid = new Mesh(geometry, depth)
      const seen = new Mesh(geometry, colour)
      // After the water, which it is seen through: its depth, then its colour.
      solid.renderOrder = 2
      seen.renderOrder = 3
      for (const mesh of [solid, seen]) mesh.layers.set(NOT_REFLECTED)
      root.add(solid, seen)
      const long = metresLong(length)
      root.scale.setScalar(long)
      root.visible = false
      group.add(root)
      return { root, depth, colour, uniforms, long }
    })
    return { group, geometry, skinMap, shared, fish }
  }, [atmosphere])

  useEffect(
    () => () => {
      parts.geometry.dispose()
      parts.skinMap.dispose()
      for (const fish of parts.fish) {
        fish.depth.dispose()
        fish.colour.dispose()
      }
    },
    [parts],
  )

  useFrame((state) => {
    const school = link?.current.life?.river.school
    const members = school?.members ?? (still ? STILL : null)
    parts.shared.troutTime.value = still ? 0 : state.clock.elapsedTime
    parts.fish.forEach((fish, index) => {
      const trout = members?.[index]
      if (!trout || trout.mode === 'gone' || (trout.presence ?? 1) < 0.01) fish.root.visible = false
      else place(fish, trout)
    })
  })

  return <primitive object={parts.group} />
}
