/**
 * The shapes of the 3D Banff scene's trees, bushes and stones, made from a
 * few hundred triangles each (or fewer, far off) so thousands can stand at
 * once: a spruce of drooping tiers, a simpler spire for the distant forest, a
 * river stone; and, one at a time, a bare aspen and a bare bush, branching
 * (the willow scrub and the grass are painted: foliage.js). Each is a BufferGeometry with vertex colours, a unit high
 * (and, for the trees, a unit wide), standing on its origin.
 */
import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from './noise'

/** A geometry from plain arrays: positions, normals and colours (three a vertex), and indices. */
function build({ positions, normals, colours, indices }) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(normals), 3))
  geometry.setAttribute('color', new BufferAttribute(Float32Array.from(colours), 3))
  if (indices) geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

const colour = new Color()
/** An sRGB hex colour, darkened or lightened by `light`, as linear numbers. */
const shade = (hex, light = 1) => {
  colour.set(hex).multiplyScalar(light)
  return [colour.r, colour.g, colour.b]
}

/**
 * A spruce: a short trunk, then `tiers` skirts of branches from the ground
 * up, each a shallow cone with a ragged, drooping hem, narrowing to the tip.
 * Its normals lean out from the tree's axis, so it shades as a soft mass, as
 * a tree does, not as a cone.
 */
export function spruce({ tiers = 9, sides = 8, seed = 7, trunk = true } = {}) {
  const rand = random(seed)
  const parts = { positions: [], normals: [], colours: [], indices: [] }
  const add = (position, normal, rgb) => {
    parts.positions.push(...position)
    parts.normals.push(...normal)
    parts.colours.push(...rgb)
    return parts.positions.length / 3 - 1
  }
  const soft = (x, y, z) => {
    const n = new Vector3(x, (y - 0.42) * 0.55 + 0.25, z).normalize()
    return [n.x, n.y, n.z]
  }
  if (trunk) {
    const bark = shade('#4a3a2c', 0.9)
    for (let i = 0; i < 5; i += 1) {
      const a0 = (i / 5) * Math.PI * 2
      const a1 = ((i + 1) / 5) * Math.PI * 2
      const r = 0.035
      const quad = [
        [Math.cos(a0) * r, 0, Math.sin(a0) * r],
        [Math.cos(a1) * r, 0, Math.sin(a1) * r],
        [Math.cos(a1) * r * 0.6, 0.32, Math.sin(a1) * r * 0.6],
        [Math.cos(a0) * r * 0.6, 0.32, Math.sin(a0) * r * 0.6],
      ].map((p) => add(p, [p[0] / r, 0, p[2] / r], bark))
      parts.indices.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2])
    }
  }
  const bottom = 0.1
  for (let tier = 0; tier < tiers; tier += 1) {
    const u = tier / tiers
    const base = bottom + (1 - bottom) * u * 0.93
    const top = Math.min(1, base + ((1 - bottom) / tiers) * (tier === tiers - 1 ? 1.4 : 2.1))
    const radius = 0.5 * (1 - u) ** 0.95 * (0.88 + 0.24 * rand())
    const droop = radius * (0.32 + 0.16 * rand())
    const turn = rand() * Math.PI * 2
    const green = 0.8 + 0.3 * rand()
    const tip = add([0, top, 0], [0, 1, 0], shade('#3c4f35', green * 1.12))
    const ring = []
    const count = sides + (tier < tiers / 2 ? 1 : 0)
    for (let k = 0; k <= count; k += 1) {
      const angle = turn + (k / count) * Math.PI * 2
      const reach = radius * (k % 2 ? 0.78 + 0.12 * rand() : 1)
      const x = Math.cos(angle) * reach
      const z = Math.sin(angle) * reach
      const y = base - droop * (k % 2 ? 0.55 : 1)
      // The hem in its own shadow, darker; the branch tips catching the light.
      ring.push(add([x, y, z], soft(x, y, z), shade(k % 2 ? '#25321f' : '#30402a', green)))
    }
    for (let k = 0; k < count; k += 1) parts.indices.push(tip, ring[k + 1], ring[k])
    // The underside, dark, so the tier is not hollow from below.
    const under = add([0, base + (top - base) * 0.25, 0], [0, -1, 0], shade('#1b2417', green))
    for (let k = 0; k < count; k += 1) parts.indices.push(under, ring[k], ring[k + 1])
  }
  return build(parts)
}

/** A distant spruce: two narrow cones, enough for its spire against the land behind it. */
export function spire({ seed = 11 } = {}) {
  const rand = random(seed)
  const parts = { positions: [], normals: [], colours: [], indices: [] }
  const add = (position, normal, rgb) => {
    parts.positions.push(...position)
    parts.normals.push(...normal)
    parts.colours.push(...rgb)
    return parts.positions.length / 3 - 1
  }
  for (const [base, top, radius, light] of [
    [0.04, 0.72, 0.5, 0.92],
    [0.42, 1, 0.3, 1.1],
  ]) {
    const tip = add([0, top, 0], [0, 1, 0], shade('#3a4c33', light * 1.1))
    const ring = []
    const sides = 6
    const turn = rand() * Math.PI
    for (let k = 0; k <= sides; k += 1) {
      const angle = turn + (k / sides) * Math.PI * 2
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      const n = new Vector3(x, 0.45, z).normalize()
      ring.push(add([x, base, z], [n.x, n.y, n.z], shade('#26331f', light)))
    }
    for (let k = 0; k < sides; k += 1) parts.indices.push(tip, ring[k + 1], ring[k])
  }
  return build(parts)
}

/** A lump of an icosahedron, pushed about by noise: a stone. */
function lump(radius, detail, seed, squash, tint) {
  const rand = random(seed)
  const geometry = new IcosahedronGeometry(radius, detail)
  const position = geometry.getAttribute('position')
  const offsets = new Map()
  for (let i = 0; i < position.count; i += 1) {
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`
    // Shared corners move together, so the surface stays closed.
    if (!offsets.has(key)) offsets.set(key, 0.78 + 0.4 * rand())
    const k = offsets.get(key)
    position.setXYZ(i, position.getX(i) * k, position.getY(i) * k * squash, position.getZ(i) * k)
  }
  geometry.computeVertexNormals()
  const colours = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i += 1) {
    const [r, g, b] = tint(position.getY(i) / (radius * squash), rand)
    colours.set([r, g, b], i * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3))
  return geometry
}

/** A river stone: rounded, flattish, grey with a little warmth. */
export function stone({ seed = 31 } = {}) {
  return lump(0.5, 0, seed, 0.6, (height, rand) => shade(rand() < 0.5 ? '#8d8a82' : '#a29e94', 0.75 + 0.3 * (height + 0.5) + 0.12 * rand()))
}

/**
 * A bare tree or bush, branching: a trunk (or stems), each branch splitting
 * into thinner ones, up to `depth` times. Each branch is a tapered, six-sided
 * tube. In metres, standing on its origin.
 */
export function branching({ height, spread, stems = 1, depth = 4, seed = 1, bark = '#d6d2c8', twig = '#7c6f62', lean = 0.12 }) {
  const rand = random(seed)
  const pieces = []
  const up = new Vector3(0, 1, 0)
  const tube = (from, to, r0, r1, hex) => {
    const axis = new Vector3().subVectors(to, from)
    const length = axis.length()
    if (length < 1e-4) return
    axis.normalize()
    const side = Math.abs(axis.y) > 0.9 ? new Vector3(1, 0, 0) : up.clone()
    const u = new Vector3().crossVectors(axis, side).normalize()
    const v = new Vector3().crossVectors(axis, u).normalize()
    const parts = { positions: [], normals: [], colours: [], indices: [] }
    const sides = r0 > 0.03 ? 6 : 4
    for (let end = 0; end < 2; end += 1) {
      const centre = end ? to : from
      const r = end ? r1 : r0
      const light = end ? 1.05 : 0.95
      for (let k = 0; k < sides; k += 1) {
        const angle = (k / sides) * Math.PI * 2
        const n = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
        const p = centre.clone().addScaledVector(n, r)
        parts.positions.push(p.x, p.y, p.z)
        parts.normals.push(n.x, n.y, n.z)
        parts.colours.push(...shade(hex, light))
      }
    }
    for (let k = 0; k < sides; k += 1) {
      const a = k
      const b = (k + 1) % sides
      parts.indices.push(a, b, sides + b, a, sides + b, sides + a)
    }
    pieces.push(build(parts))
  }
  const grow = (from, direction, length, radius, level) => {
    const to = from.clone().addScaledVector(direction, length)
    const tipRadius = radius * 0.62
    tube(from, to, radius, tipRadius, level <= 1 ? bark : twig)
    if (level >= depth) return
    const children = level === 0 ? 3 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 2)
    for (let c = 0; c < children; c += 1) {
      const along = level === 0 ? 0.45 + 0.5 * (c / children) + 0.08 * rand() : 0.55 + 0.45 * rand()
      const start = from.clone().lerp(to, along)
      const turn = rand() * Math.PI * 2
      const tilt = (level === 0 ? 0.55 : 0.4) + rand() * 0.5
      const out = new Vector3(Math.cos(turn) * Math.sin(tilt) * spread, Math.cos(tilt), Math.sin(turn) * Math.sin(tilt) * spread)
      const next = direction.clone().multiplyScalar(0.5).add(out).normalize()
      grow(start, next, length * (0.5 + 0.2 * rand()) * (level === 0 ? 0.75 : 1), radius * 0.55, level + 1)
    }
    // And the leader carries on up.
    if (level < depth - 1 && rand() < 0.8) grow(to, direction.clone().add(new Vector3((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3)).normalize(), length * 0.55, tipRadius, level + 1)
  }
  for (let s = 0; s < stems; s += 1) {
    const angle = (s / stems) * Math.PI * 2 + rand()
    const direction = new Vector3(Math.cos(angle) * lean * (stems > 1 ? 2.5 : 1), 1, Math.sin(angle) * lean * (stems > 1 ? 2.5 : 1)).normalize()
    grow(new Vector3(Math.cos(angle) * 0.05 * (stems - 1), 0, Math.sin(angle) * 0.05 * (stems - 1)), direction, height * (stems > 1 ? 0.5 : 0.48), height * (stems > 1 ? 0.012 : 0.017), 0)
  }
  const geometry = mergeGeometries(pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece)))
  pieces.forEach((piece) => piece.dispose())
  return geometry
}
