/**
 * The 3D Banff scene's heavy geometry, built off the page's main thread (see
 * worldWorker.js): the land near by and far off, the river's surface, and
 * where every tree, bush and stone stands. It all comes back as typed arrays,
 * ready for the GPU, so it can be handed over from the worker without copying.
 *
 * The vegetation keeps the drawing's look seen from the front: willow flats
 * along the river, rising into young spruce and then the dark forest along
 * the horizon, never taller than the drawing's forest line where the drawing
 * sees it (banffScene.js, forestTopAt). Away from the drawing's view it grows
 * to its natural height.
 */
import { forestTopAt, rangeTone } from '../banffScene'
import { AHEAD, EYE, FOCAL, HORIZON } from './frame'
import { detailData } from './detail'
import { BAR_EDGE, CHANNEL, farLand, gridIndices, heightAt, intoWater, nearGround, nearRiver, POINT_EDGE, spread } from './land'
import { clamp, fractalNoise, lerp, random, smoothstep } from './noise'

/** The middle of everything near by: the bride and groom, the bridge and the river between them. */
export const CENTRE = [4, -34]

/* ── normals ──────────────────────────────────────────────────────────── */

/** Smooth vertex normals for an indexed mesh: each face's normal, weighted by its area, summed at its corners. */
export function vertexNormals(positions, indices) {
  const normals = new Float32Array(positions.length)
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k] * 3
    const b = indices[k + 1] * 3
    const c = indices[k + 2] * 3
    const ux = positions[b] - positions[a]
    const uy = positions[b + 1] - positions[a + 1]
    const uz = positions[b + 2] - positions[a + 2]
    const vx = positions[c] - positions[a]
    const vy = positions[c + 1] - positions[a + 1]
    const vz = positions[c + 2] - positions[a + 2]
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    for (const i of [a, b, c]) {
      normals[i] += nx
      normals[i + 1] += ny
      normals[i + 2] += nz
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    // Faces wound either way: the normal always points up, out of the land.
    const sign = normals[i + 1] < 0 ? -1 : 1
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) * sign || 1
    normals[i] /= length
    normals[i + 1] /= length
    normals[i + 2] /= length
  }
  return normals
}

/* ── the river's surface ──────────────────────────────────────────────── */

/**
 * The water: a flat grid at the river's level over the river and its side
 * channel, fine about the middle. Each vertex carries how far it is into the
 * water (`depth`: + in it, − on the land), for its shallows and its edge; only
 * cells in the water or at its edge are kept.
 */
export function waterSurface(detail = 1) {
  const xs = spread(Math.round(220 * detail), -290, 1330, CENTRE[0], 6)
  const zs = spread(Math.round(190 * detail), -500, 480, CENTRE[1], 6)
  const columns = xs.length
  const rows = zs.length
  const positions = new Float32Array(columns * rows * 3)
  const depth = new Float32Array(columns * rows)
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const i = r * columns + c
      positions[i * 3] = xs[c]
      positions[i * 3 + 2] = zs[r]
      depth[i] = nearRiver(xs[c], zs[r]) ? intoWater(xs[c], zs[r]).depth : -70
    }
  }
  const all = gridIndices(columns, rows, positions)
  const kept = []
  for (let k = 0; k < all.length; k += 3) {
    if (Math.max(depth[all[k]], depth[all[k + 1]], depth[all[k + 2]]) > -1.5) kept.push(all[k], all[k + 1], all[k + 2])
  }
  return { positions, indices: Uint32Array.from(kept), depth }
}

/* ── where things grow ────────────────────────────────────────────────── */

/** Each instance: x, y, z (its foot), height, width, turn (radians), tint (0 … 1), lean (radians). */
export const STRIDE = 8

/**
 * How tall anything standing at (x, z) may grow, seen from the front: its top
 * under the drawing's forest line, less `allowance` units. Away from what the
 * drawing shows, the limit lifts.
 */
function heightLimit(x, z, ground, allowance) {
  const depth = -z
  if (depth < 25) return Infinity
  const across = AHEAD + (x / depth) * FOCAL
  const outside = Math.max(-60 - across, across - 2470)
  if (outside > 420) return Infinity
  const line = forestTopAt(clamp(across, -60, 2470)) - allowance
  const limit = EYE + ((HORIZON - line) / FOCAL) * depth - ground
  return limit + 60 * smoothstep(0, 420, outside)
}

/** Places kept open: the gravel point and the meadow where the bride and groom stand and the deer graze; the bar. */
function openGround(x, z) {
  if (x > -34 && x < 4 && z > -50 && z < -8) return 'meadow'
  if (x > -6 && x < 46 && z > -50 && z < -33) return 'bar'
  return null
}

/**
 * A willow thicket at the meadow's far end, which the doe and her yearling
 * come out of and go back into (x, z, height, width). It stands off the
 * drawing's left edge, so seen from the front it is out of sight.
 */
const THICKET = [
  [-22.2, -26, 1.5, 2],
  [-23.4, -27.4, 1.8, 2.4],
  [-22, -28.6, 1.3, 1.8],
  [-24.6, -26.2, 1.6, 2.2],
  [-25.2, -28.6, 1.9, 2.6],
  [-23.6, -29.6, 1.4, 2],
  [-26.4, -27.2, 1.7, 2.3],
  [-21.9, -24.8, 1.1, 1.6],
]

/** The trees already placed one by one (layout.js), around which nothing else grows. */
const PLACED = [
  [-8.9, -13.2, 3.5],
  [21, -34.5, 5],
]

/**
 * Where the trees, bushes and stones stand: willow scrub along the river,
 * young spruce behind it, the forest beyond; and stones along the water's
 * edges. Seeded, so the same every visit. `detail` thins it all out (0.4 …
 * 1.2), for slower devices.
 */
export function vegetation(detail = 1) {
  const rand = random(2016)
  const spruces = []
  const firs = []
  const willows = []
  const stones = []
  const thin = clamp(detail, 0.3, 1.4)

  const consider = (x, z, near) => {
    let ashore = 70
    if (nearRiver(x, z)) {
      const water = intoWater(x, z)
      ashore = -water.depth
      // Stones along the edges, a few under the shallows.
      if (water.depth > -6 && water.depth < 1.2 && near && rand() < 0.5) {
        stones.push(x, 0, z, 0, 0, 0, 0, water.depth)
      }
      if (water.depth > -5) return
    }
    if (PLACED.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r)) return
    const ground = heightAt(x, z)
    if (ground > 260) return
    const open = openGround(x, z)
    const fromCentre = Math.hypot(x - CENTRE[0], z - CENTRE[1])
    // Spruce, with willow along the water's edge and here and there on the flats.
    const willowy = ashore < 22 ? 0.6 : fromCentre < 450 ? 0.07 : 0.02
    const tall = rand() < 0.14
    const limit = heightLimit(x, z, ground, tall ? 24 : 10)
    if (open === 'meadow') {
      if (rand() < 0.04) willows.push(x, ground, z, lerp(0.5, 1.1, rand()), lerp(0.8, 1.8, rand()), rand() * 6.283, rand(), 0)
      return
    }
    if (open === 'bar') {
      if (x > 30 && rand() < 0.25) willows.push(x, ground, z, Math.min(lerp(0.6, 1.4, rand()), limit), lerp(1, 2.2, rand()), rand() * 6.283, rand(), 0)
      return
    }
    if (rand() < willowy) {
      // Willow and dwarf birch on the flats: knee- to head-high.
      const height = Math.min(lerp(0.7, 2.6, rand() ** 1.5), limit)
      if (height > 0.35) willows.push(x, ground, z, height, height * lerp(1.1, 1.9, rand()), rand() * 6.283, rand(), 0)
      return
    }
    // Spruce, young near the river and grown beyond; never over the forest line where the drawing sees it.
    const natural = lerp(lerp(5, 12, smoothstep(150, 700, fromCentre)), lerp(17, 29, rand()), smoothstep(400, 1300, fromCentre)) * lerp(0.75, 1.15, rand())
    const height = Math.min(natural, limit)
    if (height < 1.2) return
    const width = height * lerp(0.3, 0.42, rand())
    const tree = [x, ground - 0.15, z, height, width, rand() * 6.283, rand(), (rand() - 0.5) * 0.06]
    if (fromCentre < 130) spruces.push(...tree)
    else firs.push(...tree)
  }

  // Near by, all round: about every 4 m close in, sparser further out.
  for (let ring = 6; ring < 460; ) {
    const spacing = clamp(ring * 0.03, 3.6, 40) / Math.sqrt(thin)
    const count = Math.max(6, Math.round((2 * Math.PI * ring) / spacing))
    const offset = rand() * 6.283
    for (let k = 0; k < count; k += 1) {
      const angle = offset + (k / count) * 2 * Math.PI + (rand() - 0.5) * (5 / count)
      const r = ring + (rand() - 0.5) * spacing * 0.9
      consider(CENTRE[0] + Math.cos(angle) * r, CENTRE[1] + Math.sin(angle) * r, r < 160)
    }
    ring += spacing
  }
  // Ahead, as the drawing sees it, out to the forest along the horizon: as dense as it looks, the further the finer.
  for (let depth = 460; depth < 3200; ) {
    const step = (depth * 0.012) / Math.sqrt(thin)
    const turn = (step / depth) * 1.05
    for (let bearing = -0.86 + rand() * turn; bearing < 0.86; bearing += turn * lerp(0.75, 1.25, rand())) {
      const d = depth + (rand() - 0.5) * step
      consider(Math.sin(bearing) * d, -Math.cos(bearing) * d, false)
    }
    depth += step
  }

  const thicket = random(31)
  for (const [x, z, height, width] of THICKET) willows.push(x, heightAt(x, z), z, height, width, thicket() * 6.283, thicket(), 0)

  // Stones along the water's edges: thick on the point and the bar, where the drawing has its pebbles, thinning away.
  const edges = [POINT_EDGE, BAR_EDGE, CHANNEL.map(([x, z]) => [x, z + 3]), CHANNEL.map(([x, z]) => [x, z - 3])]
  for (const edge of edges) {
    for (let i = 1; i < edge.length; i += 1) {
      const [ax, az] = edge[i - 1]
      const [bx, bz] = edge[i]
      const length = Math.hypot(bx - ax, bz - az)
      const count = Math.round(length * 9 * thin)
      for (let k = 0; k < count; k += 1) {
        const t = rand()
        const x = lerp(ax, bx, t) + (rand() - 0.5) * 7
        const z = lerp(az, bz, t) + (rand() - 0.5) * 7
        const water = intoWater(x, z)
        if (water.depth > 1.4 || water.depth < -6) continue
        if (rand() > 1 - smoothstep(1, 5.5, Math.abs(water.depth + 1))) continue
        stones.push(x, 0, z, 0, 0, 0, 0, water.depth)
      }
    }
  }

  return {
    spruces: Float32Array.from(spruces),
    firs: Float32Array.from(firs),
    willows: Float32Array.from(willows),
    stones: placeStones(Float32Array.from(stones), rand),
    grass: tufts(thin),
  }
}

/**
 * Tufts of last year's grass over the banks and the meadows, in the stretch
 * the front view sees and a little round it: about every half metre close in,
 * sparser further off, thick in some places and thin in others; none in the
 * water, and few on the gravel along it.
 */
function tufts(thin) {
  const rand = random(733)
  const patches = fractalNoise(91, 3)
  const list = []
  for (let z = -11; z > -140; ) {
    const step = clamp(0.012 * -z + 0.2, 0.5, 2.4) / Math.sqrt(thin)
    const reach = 0.75 * -z + 25
    for (let x = 10 - reach; x < 10 + reach; x += step * lerp(0.7, 1.3, rand())) {
      const px = x + (rand() - 0.5) * step
      const pz = z + (rand() - 0.5) * step
      if (nearRiver(px, pz) && intoWater(px, pz).depth > -4.5 + 2 * rand()) continue
      const thick = smoothstep(-0.4, 0.35, patches(px / 9, pz / 9))
      if (rand() > 0.18 + 0.82 * thick) continue
      const ground = heightAt(px, pz)
      if (ground > 40) continue
      const height = lerp(0.18, 0.55, rand() ** 1.4) * (0.75 + 0.35 * thick)
      list.push(px, ground - 0.03, pz, height, height * lerp(1.1, 1.8, rand()), rand() * 6.283, rand(), (rand() - 0.5) * 0.3)
    }
    z -= step
  }
  return Float32Array.from(list)
}

/** The stones: each sized, and set on the land or the bed where it lies. */
function placeStones(raw, rand) {
  for (let i = 0; i < raw.length; i += STRIDE) {
    const x = raw[i]
    const z = raw[i + 2]
    const big = rand() < 0.06
    const size = big ? lerp(0.35, 0.8, rand()) : lerp(0.05, 0.22, rand() ** 1.6)
    raw[i + 1] = heightAt(x, z) - size * 0.3
    raw[i + 3] = size * lerp(0.45, 0.8, rand())
    raw[i + 4] = size
    raw[i + 5] = rand() * 6.283
    raw[i + 6] = rand()
    raw[i + 7] = (rand() - 0.5) * 0.5
  }
  return raw
}

/* ── the whole world ──────────────────────────────────────────────────── */

/**
 * Everything heavy, at a `detail` (1 on a good desktop, about 0.6 on a phone):
 * the near ground (with how far each vertex is from the water), the far land
 * (with the photo's tone where the drawing shades the range), the water, and
 * the vegetation.
 */
export function buildWorld(detail = 1) {
  const near = nearGround(clamp(detail, 0.5, 1.3))
  const far = farLand(clamp(detail, 0.5, 1.3), rangeTone)
  const water = waterSurface(clamp(detail, 0.6, 1.2))
  return {
    near: { ...near, normals: vertexNormals(near.positions, near.indices) },
    far: { ...far, normals: vertexNormals(far.positions, far.indices) },
    water,
    plants: vegetation(detail),
    detail: detailData(),
  }
}

/** The typed arrays in a world, to hand over from the worker without copying. */
export function transferables(world) {
  const list = []
  const visit = (value) => {
    if (ArrayBuffer.isView(value)) list.push(value.buffer)
    else if (value && typeof value === 'object') Object.values(value).forEach(visit)
  }
  visit(world)
  return list
}
