/**
 * The spruces in the 3D landscapes, grown as the drawing draws them
 * (pencil.js spruce): a straight stem, its foot
 * bare, then bough upon bough to the very tip, each its own length out to the
 * drawing's outline (longest low down, as the pencil reaches them), drooping
 * as they reach out, their needles hanging from them.
 *
 * Each bough is a spray of needles painted on a canvas (its shape in the
 * alpha) and laid along the bough on a card folded down either side of it, as
 * a spruce's sprays hang: so the tree's outline is as ragged as the drawing's
 * and its needles are fine however large it is shown. Within the boughs, a
 * dark heart of foliage, so the crown is dense, not seen through. The boughs
 * stir in the wind. A tree is built a unit tall, as wide as `aspect`.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { between, random, smoothstep } from './pencil'

/** How far the drawing's boughs reach from the stem (a share of the tree's width), `t` of the way down its crown. */
const reachAt = (t) => 0.5 * (0.08 + 0.92 * t ** 0.85)
/** How much of the tree its crown takes, from the tip down: below it, the bare stem (as the drawing's). */
const CROWN = 0.93
/** How low the lowest needles hang (a share of the tree's height): just above the ground, as the drawing's. */
const HEM = 0.035

/** Vertices, each with its normal, colour and (for the boughs) place on the painted spray; and triangles. */
function parts() {
  const positions = []
  const normals = []
  const colours = []
  const uvs = []
  const indices = []
  return {
    indices,
    add(position, normal, colour, uv = [0, 0]) {
      positions.push(...position)
      const length = Math.hypot(...normal) || 1
      normals.push(normal[0] / length, normal[1] / length, normal[2] / length)
      colours.push(...colour)
      uvs.push(...uv)
      return positions.length / 3 - 1
    },
    geometry(withUv) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
      geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(normals), 3))
      geometry.setAttribute('color', new BufferAttribute(Float32Array.from(colours), 3))
      if (withUv) geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uvs), 2))
      geometry.setIndex(indices)
      geometry.computeBoundingSphere()
      return geometry
    },
  }
}

/** A colour from a hex value, scaled by `k`, as linear values for the vertices. */
function shade(hex, k = 1) {
  const value = Number.parseInt(hex.slice(1), 16)
  const linear = (c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return [linear(value >> 16) * k, linear((value >> 8) & 255) * k, linear(value & 255) * k]
}

/**
 * One spruce: `body` (the stem, and the dark heart of the crown) and `boughs` (the painted sprays), a unit tall and
 * `aspect` wide at the widest of the drawing's outline; `whorls` tiers of boughs, about `around` boughs in each.
 */
export function spruceTree({ seed = 71, aspect = 0.3, whorls = 40, around = 6, simplified = false } = {}) {
  const rand = random(seed)
  const body = parts()
  const boughs = parts()
  const width = aspect
  // Where the crown stands at `t` of the way down it (0 at the tip, 1 at its foot).
  const heightAt = (t) => 1 - 0.012 - t * (CROWN - 0.012)

  // The stem, from the foot to the tip, tapering, its bark grey-brown.
  const SIDES = 7
  const stemAt = (y) => width * (0.04 - 0.034 * y)
  for (let k = 0; k < SIDES; k += 1) {
    const a0 = (k / SIDES) * Math.PI * 2
    const a1 = ((k + 1) / SIDES) * Math.PI * 2
    const bark = shade(k % 2 ? '#4a3c2e' : '#3f3428', between(rand, 0.85, 1.1))
    const ring = [
      [a0, 0],
      [a1, 0],
      [a1, 1],
      [a0, 1],
    ].map(([a, y]) => body.add([Math.cos(a) * stemAt(y), y, Math.sin(a) * stemAt(y)], [Math.cos(a), 0.1, Math.sin(a)], bark))
    body.indices.push(ring[0], ring[2], ring[1], ring[0], ring[3], ring[2])
  }

  // The heart of the crown: dark foliage within the boughs, so nothing shows through it.
  const RINGS = simplified ? 4 : 16
  const AROUND = simplified ? 5 : 9
  const heart = []
  for (let r = 0; r <= RINGS; r += 1) {
    const t = 0.03 + (r / RINGS) * 0.97
    const y = heightAt(t) - 0.006
    const row = []
    for (let k = 0; k < AROUND; k += 1) {
      const a = (k / AROUND) * Math.PI * 2
      const radius = width * reachAt(t) * 0.28 * between(rand, 0.82, 1.15)
      row.push(body.add([Math.cos(a) * radius, y, Math.sin(a) * radius], [Math.cos(a), 0.35, Math.sin(a)], shade('#2c3c26', between(rand, 0.85, 1.15))))
    }
    heart.push(row)
  }
  const tip = body.add([0, 1, 0], [0, 1, 0], shade('#2a3a22'))
  for (let k = 0; k < AROUND; k += 1) body.indices.push(tip, heart[0][(k + 1) % AROUND], heart[0][k])
  for (let r = 0; r < RINGS; r += 1) {
    for (let k = 0; k < AROUND; k += 1) {
      const a = heart[r][k]
      const b = heart[r][(k + 1) % AROUND]
      const c = heart[r + 1][k]
      const d = heart[r + 1][(k + 1) % AROUND]
      body.indices.push(a, b, c, b, d, c)
    }
  }
  // Its underside, closing it onto the stem.
  const under = body.add([0, heightAt(1) - 0.02, 0], [0, -1, 0], shade('#19231a'))
  for (let k = 0; k < AROUND; k += 1) body.indices.push(under, heart[RINGS][k], heart[RINGS][(k + 1) % AROUND])

  // The boughs, tier by tier from the tip down, each tier turned from the last.
  const segments = simplified ? 1 : 4
  for (let w = 0; w < whorls; w += 1) {
    const t = Math.min(1, (w + 0.35 + 0.3 * rand()) / whorls)
    const y = heightAt(t)
    const count = Math.max(3, Math.round(around * (0.6 + 0.55 * t) * between(rand, 0.85, 1.15)))
    const turn = rand() * Math.PI * 2
    // Higher up, more of the sky's light on them; each tier a little lighter or darker than the next.
    const tier = (0.84 + 0.22 * (1 - t)) * between(rand, 0.9, 1.1)
    const boughsOf = []
    for (let k = 0; k < count; k += 1) {
      const angle = turn + ((k + 0.7 * (rand() - 0.5)) / count) * Math.PI * 2
      const reach = width * reachAt(t) * between(rand, 0.62, 1.1)
      boughsOf.push([angle, reach, y + between(rand, -0.004, 0.004)])
      if (!simplified && reach > width * 0.1 && rand() < 0.5) boughsOf.push([angle + between(rand, -0.5, 0.5), reach * between(rand, 0.45, 0.75), y - (CROWN / whorls) * 0.45])
    }
    for (const [angle, reach, root] of boughsOf) {
      const out = [Math.cos(angle), 0, Math.sin(angle)]
      const across = [-out[2], 0, out[0]]
      const start = stemAt(root) * 0.6
      const length = reach - start
      if (length < width * 0.02) continue
      const half = length * between(rand, 0.4, 0.5) + width * 0.018
      const fold = between(rand, 0.6, 0.85)
      // The lowest boughs droop no lower than the drawing's lowest needles: their sprays end just above the ground.
      const fit = Math.min(1, (root - HEM) / (length * 0.42 + half * Math.sin(fold + 0.3)))
      const sag = length * (0.1 + 0.22 * t) * between(rand, 0.7, 1.3) * fit
      const tint = tier * between(rand, 0.88, 1.12)
      const rows = []
      for (let i = 0; i <= segments; i += 1) {
        const s = i / segments
        const from = start + length * s
        const cx = out[0] * from
        const cz = out[2] * from
        const cy = root - sag * s ** 1.7
        // The spray folds down more towards its tip, its needles hanging from the twig.
        const angleDown = fold + 0.3 * s
        const level = half * Math.cos(angleDown)
        const drop = half * Math.sin(angleDown) * fit
        const light = tint * (0.72 + 0.4 * s)
        const row = [-1, 0, 1].map((side) => {
          const edge = Math.abs(side)
          const position = [cx + across[0] * level * side, cy - drop * edge, cz + across[2] * level * side]
          // Shaded as one mass with the crown: facing out from the stem and up to the sky, the hanging edges less so.
          const normal = [out[0] * 0.9 + across[0] * side * 0.25, 0.62 - 0.45 * edge, out[2] * 0.9 + across[2] * side * 0.25]
          const colour = [light * (1 - 0.16 * edge), light * (1 - 0.14 * edge), light * (1 - 0.1 * edge)]
          return boughs.add(position, normal, colour, [s, (side + 1) / 2])
        })
        rows.push(row)
      }
      for (let i = 0; i < segments; i += 1) {
        const [l0, c0, r0] = rows[i]
        const [l1, c1, r1] = rows[i + 1]
        boughs.indices.push(l0, c0, c1, l0, c1, l1, c0, r0, r1, c0, r1, c1)
      }
    }
  }
  return { body: body.geometry(false), boughs: boughs.geometry(true) }
}

/** A foreground spruce, rooted at the origin so the whole tree can sway about its foot. */
export function spruceModel({ width, height, seed, low }, materials) {
  const { body, boughs } = spruceTree({ seed, aspect: width / height, whorls: low ? 28 : 40, around: low ? 5 : 6 })
  const stem = new Mesh(body, materials.body)
  const sprays = new Mesh(boughs, materials.boughs)
  stem.castShadow = true
  stem.receiveShadow = true
  sprays.castShadow = true
  const tree = new Group()
  tree.scale.setScalar(height)
  tree.add(stem, sprays)
  return tree
}

/** A whole crown at a distance. Diffuse light and a lower alpha cutoff keep fine tips visible in the mipmaps. */
export function spruceForestMaterial(map) {
  return new MeshLambertMaterial({ map, side: DoubleSide, alphaTest: 0.4 })
}

/** A canvas `width` × `height` painted by `paint`, as a texture; null where there is none (tests, workers). */
function painted(width, height, paint) {
  if (typeof document === 'undefined') return null
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  const context = element.getContext('2d')
  if (!context) return null
  context.lineCap = 'round'
  paint(context, width, height)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.anisotropy = 4
  return texture
}

/**
 * A spray of spruce, seen from above: its twig down the middle (from the stem
 * at the left out to its tip at the right), side twigs leaning forward off it,
 * widest a third of the way out and narrowing to a point; needles all along
 * them, dark in the spray's own shade, lighter where the light reaches, and
 * the new growth at the twigs' ends blue-green.
 */
export function sprayTexture() {
  return painted(256, 128, (context, width, height) => {
    const rand = random(7243)
    const mid = height / 2
    const spread = (u) => height * 0.43 * (1 - u) ** 0.5 * (0.66 + 0.34 * smoothstep(0, 0.3, u))
    const twigs = [[[2, mid], [width - 9, mid + between(rand, -2, 2)]]]
    for (let x = 4; x < width * 0.93; x += between(rand, 4, 6.5)) {
      for (const side of [-1, 1]) {
        const length = spread(x / width) * between(rand, 0.72, 1)
        const angle = between(rand, 0.75, 1.05)
        twigs.push([[x, mid], [x + Math.cos(angle) * length * 1.1, mid + side * Math.sin(angle) * length]])
      }
    }
    context.strokeStyle = '#3b3326'
    for (const [[x0, y0], [x1, y1]] of twigs) {
      context.lineWidth = x0 < 3 ? 3 : 1.4
      context.beginPath()
      context.moveTo(x0, y0)
      context.lineTo(x1, y1)
      context.stroke()
    }
    const needles = (palette, share, [shortest, longest], from = 0) => {
      for (const [[x0, y0], [x1, y1]] of twigs) {
        const length = Math.hypot(x1 - x0, y1 - y0)
        const dx = (x1 - x0) / length
        const dy = (y1 - y0) / length
        for (let d = from * length; d < length; d += 1.6) {
          if (rand() > share) continue
          for (const side of [-1, 1]) {
            const turn = side * between(rand, 0.7, 1.2)
            const nx = dx * Math.cos(turn) - dy * Math.sin(turn)
            const ny = dx * Math.sin(turn) + dy * Math.cos(turn)
            const size = between(rand, shortest, longest) * (1 - 0.3 * (d / length))
            const px = x0 + dx * d
            const py = y0 + dy * d
            context.strokeStyle = palette[Math.floor(rand() * palette.length)]
            context.lineWidth = between(rand, 1.8, 2.6)
            context.beginPath()
            context.moveTo(px, py)
            context.lineTo(px + nx * size, py + ny * size)
            context.stroke()
          }
        }
      }
    }
    needles(['#253420', '#2b3c25', '#31432a'], 1, [5.5, 8.5])
    needles(['#3b5233', '#435d3a', '#4b6641'], 0.75, [4.5, 7.5])
    needles(['#5c7a5a', '#668564', '#71906c'], 0.6, [4, 6.5], 0.45)
  })
}

/**
 * The spruces' finishes: their stems and hearts, and their boughs: the painted
 * sprays, edges smoothed by the antialiasing (alpha to coverage), both sides
 * of a spray lit alike, thin needles kept from vanishing far off where the
 * texture's smaller copies thin them out, the sprays stirring in the wind
 * (`time`, seconds). `dispose` lets go of the painted spray.
 */
export function spruceMaterials(time = { value: 0 }) {
  const texture = sprayTexture()
  const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })
  const boughs = new MeshStandardMaterial({
    map: texture,
    vertexColors: true,
    alphaTest: texture ? 0.5 : 0,
    alphaToCoverage: Boolean(texture),
    side: DoubleSide,
    roughness: 0.9,
    metalness: 0,
  })
  boughs.onBeforeCompile = (shader) => {
    shader.uniforms.sprayTime = time
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float sprayTime;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{
  // Each spray stirs on its own, more towards its tip.
  float phase = sprayTime * 1.7 + position.x * 53.0 + position.z * 41.0 + position.y * 29.0;
  transformed.y += (sin(phase) + 0.35 * sin(phase * 2.3 + 1.3)) * 0.0022 * uv.x * uv.x;
}`,
    )
    if (!texture) return
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  vec2 texel = vMapUv * vec2(textureSize(map, 0));
  vec2 dx = dFdx(texel);
  vec2 dy = dFdy(texel);
  float level = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  diffuseColor.a *= 1.0 + level * 0.45;
}`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
  }
  boughs.customProgramCacheKey = () => `spruce-spray-${Boolean(texture)}`
  return {
    body,
    boughs,
    time,
    dispose() {
      texture?.dispose()
    },
  }
}
