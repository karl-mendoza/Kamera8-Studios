import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { windGain } from '@/components/weather/wind'
import { random } from './noise'

/**
 * Painted foliage for the 3D Banff scene: bare willow stems and tufts of
 * last year's grass, each painted on a canvas (its shape in the alpha) and
 * stood up on crossed cards, so thousands can stand at once and still read
 * as stems and blades. In the drawing's early-spring colours: the willows
 * bare, red-brown and grey, with silver catkins; the grass straw, with the
 * first green coming through.
 */

/**
 * Upright cards crossing at the middle, a unit wide and high, standing on
 * the origin, each leaning out by `splay` (radians) the other way from the
 * last. Their normals lean out from the middle and up, so a clump shades as
 * one soft mass, lit on the side the light comes from.
 */
export function cards(count = 3, splay = 0) {
  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  for (let card = 0; card < count; card += 1) {
    const angle = (card / count) * Math.PI
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const lean = (card % 2 ? 1 : -1) * splay
    const first = positions.length / 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const across = u - 0.5
      const out = Math.sin(lean) * v
      const x = cos * across - sin * out
      const z = sin * across + cos * out
      const y = Math.cos(lean) * v
      positions.push(x, y, z)
      const normal = [x * 0.9, 0.55 + 0.45 * y, z * 0.9]
      const length = Math.hypot(...normal)
      normals.push(normal[0] / length, normal[1] / length, normal[2] / length)
      uvs.push(u, v)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(normals), 3))
  geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uvs), 2))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

/** A canvas painted by `paint`, as a texture; null where there is no document (tests, workers). */
function painted(size, paint) {
  if (typeof document === 'undefined') return null
  const element = document.createElement('canvas')
  element.width = size
  element.height = size
  const context = element.getContext('2d')
  context.lineCap = 'round'
  paint(context, size)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.anisotropy = 4
  return texture
}

/** The point a share `t` along a curve from `a` through `b` to `c`. */
const along = (a, b, c, t) => [
  (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0],
  (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1],
]

/** A stroke along a curve from `a` through `b` to `c`, tapering from `wide` to `narrow`. */
function taper(context, a, b, c, wide, narrow, steps = 10) {
  let last = a
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps
    const next = along(a, b, c, t)
    context.lineWidth = wide + (narrow - wide) * (t - 0.5 / steps)
    context.beginPath()
    context.moveTo(...last)
    context.lineTo(...next)
    context.stroke()
    last = next
  }
}

/** Shade at the foot of what is painted, where a clump is in its own shadow (keeping its shape). */
function shadeFoot(context, size, strength) {
  context.globalCompositeOperation = 'source-atop'
  const gradient = context.createLinearGradient(0, size, 0, size * 0.45)
  gradient.addColorStop(0, `rgba(36, 30, 22, ${strength})`)
  gradient.addColorStop(1, 'rgba(36, 30, 22, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  context.globalCompositeOperation = 'source-over'
}

/**
 * A clump of bare willow: stems fanning up from the root, red-brown where
 * young and grey where old, a twig or two off each, and the silver catkins of
 * early spring near the tips. The stems behind are in shade.
 */
export function twigTexture() {
  return painted(256, (context, size) => {
    const rand = random(4417)
    const young = ['#8f5a40', '#9a6345', '#835140', '#97674a']
    const old = ['#6f5f50', '#7d6b58', '#665748']
    const tips = []
    for (let pass = 0; pass < 2; pass += 1) {
      for (let stem = 0; stem < 52; stem += 1) {
        const root = size / 2 + (rand() - 0.5) * size * 0.3
        const fan = (root - size / 2) / (size * 0.15)
        const height = size * (0.5 + 0.48 * rand())
        const lean = fan * 0.4 + (rand() - 0.5) * 0.5
        const foot = [root, size]
        const tip = [root + lean * height * 0.62, size - height]
        const bend = [root + lean * height * 0.22 + (rand() - 0.5) * 14, size - height * 0.55]
        const palette = rand() < 0.55 ? young : old
        context.strokeStyle = palette[Math.floor(rand() * palette.length)]
        context.globalAlpha = pass === 0 ? 0.75 : 1
        taper(context, foot, bend, tip, 2.6 + rand() * 1.2, 0.6)
        for (let twig = Math.floor(rand() * 3); twig > 0; twig -= 1) {
          const from = along(foot, bend, tip, 0.45 + 0.4 * rand())
          const side = rand() < 0.5 ? -1 : 1
          const length = height * (0.1 + 0.14 * rand())
          const end = [from[0] + side * length * 0.6, from[1] - length * 0.8]
          taper(context, from, [(from[0] + end[0]) / 2 + side * 2, (from[1] + end[1]) / 2], end, 1.3, 0.45, 4)
          tips.push(end)
        }
        if (pass === 1) tips.push(tip)
      }
      if (pass === 0) shadeFoot(context, size, 0.5)
    }
    context.globalAlpha = 1
    // Catkins: soft silver buds along the upper twigs.
    for (const [x, y] of tips) {
      if (rand() < 0.45) continue
      context.fillStyle = rand() < 0.5 ? '#dcd8cf' : '#c9c4b8'
      context.beginPath()
      context.ellipse(x + (rand() - 0.5) * 4, y + 3 + rand() * 6, 1.6, 2.6, (rand() - 0.5) * 0.6, 0, Math.PI * 2)
      context.fill()
    }
    shadeFoot(context, size, 0.35)
  })
}

/**
 * A tuft of grass after the winter: straw-coloured blades, some arching
 * over, a few green ones coming through, darker at the foot.
 */
export function grassTexture() {
  return painted(256, (context, size) => {
    const rand = random(5521)
    const straw = ['#cdbf95', '#bfb084', '#d6c9a2', '#b4a374', '#a99869']
    const green = ['#9aa473', '#8a9663', '#a6ae7e']
    for (let blade = 0; blade < 170; blade += 1) {
      const root = size / 2 + (rand() - 0.5) * size * 0.5 * (0.35 + 0.65 * rand())
      const fan = (root - size / 2) / (size * 0.25)
      const height = size * (0.3 + 0.66 * rand())
      const lean = fan * 0.45 + (rand() - 0.5) * 0.7
      const arch = rand() < 0.3 ? 0.32 : 0
      const foot = [root, size]
      const tip = [root + lean * height * (0.55 + arch), size - height * (1 - arch * 0.55)]
      const bend = [root + lean * height * 0.18, size - height * 0.82]
      const palette = rand() < 0.2 ? green : straw
      context.strokeStyle = palette[Math.floor(rand() * palette.length)]
      taper(context, foot, bend, tip, 2.4 + rand() * 1.6, 0.4, 8)
    }
    shadeFoot(context, size, 0.55)
  })
}

/**
 * The material for painted foliage: lit and shadowed, its cards' edges
 * smoothed by the antialiasing (alpha to coverage), swaying in the wind by
 * `sway` (a share of its width at the top; more as the weather's wind rises,
 * weather/wind.js) unless `time` stands still. Thin
 * stems are kept from vanishing far off, where the texture's smaller copies
 * thin them out; both sides of a card are lit alike.
 */
export function foliageMaterial(texture, time, sway) {
  const material = new MeshStandardMaterial({ map: texture, alphaTest: 0.5, alphaToCoverage: true, side: DoubleSide, roughness: 0.94, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time
    shader.uniforms.windGain = windGain
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;\nuniform float windGain;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 rooted = instanceMatrix[3].xyz;
#else
vec3 rooted = vec3(0.0);
#endif
float bend = position.y * position.y;
float phase = time * 1.3 + rooted.x * 0.37 + rooted.z * 0.29;
transformed.x += (sin(phase) + 0.4 * sin(phase * 2.3 + 1.1)) * ${sway.toFixed(4)} * windGain * bend;
transformed.z += cos(phase * 0.8) * ${(sway * 0.6).toFixed(4)} * windGain * bend;`,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  vec2 texel = vMapUv * vec2(textureSize(map, 0));
  vec2 dx = dFdx(texel);
  vec2 dy = dFdy(texel);
  float level = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  diffuseColor.a *= 1.0 + level * 0.3;
}`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
  }
  material.customProgramCacheKey = () => `foliage-${sway}`
  return material
}
