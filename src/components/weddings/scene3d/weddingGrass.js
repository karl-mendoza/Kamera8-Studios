/**
 * The meadow's grass in the 3D view: the drawing's tufts, each where the
 * drawing has it, and the meadow's own texture near us.
 *
 * The drawing draws each tuft as a fan of blades from one foot (sketch/
 * pencil.js tuft), straight into its strokes (weddingScene.js: the meadow's
 * tufts, in ochre); so each is read back from them (where its foot is, how
 * tall it is drawn) and stood on the meadow there, on the line of sight
 * through its foot, as tall as it is drawn: the drawing's own tuft, its
 * blades fanning from one foot in the drawing's ochre, painted and stood on
 * crossed cards as the About scene's grass is (about/banff3d/foliage.js),
 * stirring in the wind.
 */
import { CanvasTexture, ClampToEdgeWrapping, InstancedMesh, Object3D, SRGBColorSpace } from 'three'
import { cards, foliageMaterial } from '../../about/banff3d/foliage'
import { between, random } from '../../sketch/pencil'
import { CAMERA } from '../weddingScene'
import { withAir } from './weddingSpace'

const { focal: FOCAL, horizon: HORIZON, eye: EYE } = CAMERA
/** The colour the drawing gives its tufts. */
const TUFT_INK = 'var(--sk-ochre)'
const BLADE = /M(-?[\d.]+) (-?[\d.]+)Q(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)/g
/** The painted tuft: its canvas, and how tall its tallest blade is on it (pixels). */
const PAINT = { width: 128, height: 72, tallest: 68 }

/**
 * The drawing's tuft (sketch/pencil.js tuft), painted: blades from one foot,
 * each leaning its own way and curving over as it climbs, tapering to its
 * tip, in the drawing's ochre (--sk-ochre), some lighter, some darker. Null
 * without a canvas (tests, workers).
 */
export function tuftTexture() {
  if (typeof document === 'undefined') return null
  const element = document.createElement('canvas')
  element.width = PAINT.width
  element.height = PAINT.height
  const context = element.getContext('2d')
  if (!context) return null
  context.lineCap = 'round'
  const rand = random(6151)
  const size = PAINT.tallest
  const foot = PAINT.height - 2
  const inks = ['#a3854c', '#b0925a', '#97793f', '#b89c66', '#8d7038']
  for (let blade = 0; blade < 9; blade += 1) {
    const lean = between(rand, -1, 1)
    const height = size * between(rand, 0.55, 1)
    const bx = PAINT.width / 2 + between(rand, -size * 0.3, size * 0.3)
    const bend = [bx + lean * height * 0.15, foot - height * 0.6]
    const tip = [bx + lean * height * 0.6, foot - height]
    context.strokeStyle = inks[Math.floor(rand() * inks.length)]
    let last = [bx, foot]
    for (let step = 1; step <= 8; step += 1) {
      const t = step / 8
      const next = [(1 - t) ** 2 * bx + 2 * (1 - t) * t * bend[0] + t * t * tip[0], (1 - t) ** 2 * foot + 2 * (1 - t) * t * bend[1] + t * t * tip[1]]
      context.lineWidth = 3 - 2.2 * (t - 1 / 16)
      context.beginPath()
      context.moveTo(...last)
      context.lineTo(...next)
      context.stroke()
      last = next
    }
  }
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.anisotropy = 4
  return texture
}

/** The drawing's tufts (its meadow's strokes in ochre): for each, where its foot is in the drawing, and how tall it is drawn. */
export function tuftsOf(scene) {
  const tufts = []
  for (const item of scene.meadow?.items ?? []) {
    if (item.type !== 'strokes') continue
    for (const line of item.list) {
      if (line.color !== TUFT_INK) continue
      let tuft = null
      for (const [, bx, by, , , , ey] of line.d.matchAll(BLADE)) {
        const x = Number(bx)
        const y = Number(by)
        // Every blade of a tuft grows from its foot: a new foot, a new tuft.
        if (!tuft || tuft.y !== y) {
          tuft = { x: 0, y, size: 0, blades: 0 }
          tufts.push(tuft)
        }
        tuft.x += x
        tuft.blades += 1
        tuft.size = Math.max(tuft.size, y - Number(ey))
      }
    }
  }
  return tufts.map(({ x, y, size, blades }) => ({ x: x / blades, y, size }))
}

/**
 * The drawing's tufts on the meadow (`groundAt`, metres high `X` across and `Z` ahead): each where the line of sight
 * through its foot meets the meadow, as tall and as wide as it is drawn, turned its own way. Null without a canvas
 * to paint the grass on.
 */
export function buildTufts(scene, air, groundAt) {
  const texture = tuftTexture()
  if (!texture) return null
  const tufts = tuftsOf(scene).filter(({ y }) => y > HORIZON + 4)
  const time = { value: 0 }
  const material = withAir(foliageMaterial(texture, time, 0.05), air, 1)
  const mesh = new InstancedMesh(cards(3, 0.22), material, tufts.length)
  mesh.name = 'tufts'
  const rand = random(5309)
  const model = new Object3D()
  tufts.forEach(({ x, y, size }, index) => {
    // Where the line of sight through its foot meets the meadow (which rises gently far off).
    let Z = (FOCAL * EYE) / (y - HORIZON)
    for (let k = 0; k < 4; k += 1) Z = (FOCAL * (EYE - groundAt(((x - CAMERA.x) * Z) / FOCAL, Z))) / (y - HORIZON)
    const X = ((x - CAMERA.x) * Z) / FOCAL
    const tall = (size * Z) / FOCAL
    model.position.set(X, groundAt(X, Z) - tall * 0.04, -Z)
    // Its tallest blade as tall as the drawing's, its blades as widely spread.
    const unit = tall / PAINT.tallest
    model.scale.set(unit * PAINT.width, unit * PAINT.height, unit * PAINT.width)
    model.rotation.set(0, rand() * Math.PI, 0)
    model.updateMatrix()
    mesh.setMatrixAt(index, model.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  return {
    mesh,
    time,
    dispose() {
      texture.dispose()
    },
  }
}

/**
 * The meadow's own texture, worked into its material (weddingLand.js): clumps
 * and swales a metre or two across, greener and drier by turns; nearer, tufts;
 * nearest, the blades themselves. Each only where it is large enough on screen
 * not to shimmer.
 */
export const meadowDetail = Object.assign(
  (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMeadow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeadow = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vMeadow;
float meadowHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float meadowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(meadowHash(i), meadowHash(i + vec2(1.0, 0.0)), f.x), mix(meadowHash(i + vec2(0.0, 1.0)), meadowHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 p = vMeadow;
  vec2 w = fwidth(p);
  float pixel = max(w.x, w.y);
  float clumps = meadowNoise(p * 0.55) * 0.55 + meadowNoise(p * 1.7 + 17.0) * 0.45;
  float tufts = meadowNoise(vec2(p.x * 5.0, p.y * 2.2) + 3.0);
  // The blades stand up from the meadow, so on it they show as streaks running away from us.
  float blades = meadowNoise(vec2(p.x * 38.0, p.y * 7.0) + 40.0) * 0.6 + meadowNoise(vec2(p.x * 71.0, p.y * 13.0) + 9.0) * 0.4;
  float seeClumps = 1.0 - smoothstep(0.25, 0.9, pixel);
  float seeTufts = 1.0 - smoothstep(0.06, 0.2, pixel);
  float seeBlades = 1.0 - smoothstep(0.012, 0.04, pixel);
  diffuseColor.rgb *= 1.0 + (clumps - 0.5) * 0.22 * seeClumps + (tufts - 0.5) * 0.2 * seeTufts + (blades - 0.5) * 0.3 * seeBlades;
  // Drier where the grass is thin: last year's straw showing through.
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, 1.05, 0.78), smoothstep(0.62, 0.85, clumps) * 0.5 * seeClumps);
}`,
      )
  },
  { key: 'meadow' },
)
