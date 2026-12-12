/**
 * The land of the 3D Banff scene: one height for every point of the world,
 * from the river at the viewer's feet to the peaks, and the meshes it is
 * drawn with.
 *
 * Near by, the river as the drawing has it (banffScene.js, SHORE): the water
 * across the foreground; on the left a gravel point sweeping out into it, the
 * bride and groom at its edge; beyond, a gravel bar and, behind it, a side
 * channel the footbridge crosses. The river bends round past the viewer to the
 * left. Beyond the flats the valley floor rises gently to the mountains.
 *
 * The mountains are the drawing's own: each range's crest is placed so that,
 * seen from the front, its skyline is exactly the drawing's (RIDGE, the photo's
 * range; FAR_RIDGE behind it; FOOTHILLS on the left). Away from the drawing,
 * to either side and behind, the ranges carry on as the valley's walls.
 */
import { FAR_RIDGE, FOOTHILLS, RIDGE, SHORE } from '../banffScene'
import { AHEAD, EYE, FOCAL, HORIZON, onGround } from './frame'
import { clamp, erodedNoise, fractalNoise, lerp, ridgedNoise, smoothstep } from './noise'

/* ── outlines ─────────────────────────────────────────────────────────── */

/** y of a polyline sorted by x, at x; null outside it. */
function heightOn(points, x) {
  if (x < points[0][0] || x > points[points.length - 1][0]) return null
  let index = 1
  while (index < points.length - 1 && points[index][0] < x) index += 1
  const [x0, y0] = points[index - 1]
  const [x1, y1] = points[index]
  return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}

/** The same, as a table at every whole unit, for speed. */
function outlineTable(points) {
  const from = Math.ceil(points[0][0])
  const to = Math.floor(points[points.length - 1][0])
  const table = Float32Array.from({ length: to - from + 1 }, (_, index) => heightOn(points, from + index))
  return {
    from,
    to,
    at(x) {
      if (x < from || x > to) return null
      const i = Math.min(table.length - 2, Math.floor(x - from))
      const t = x - from - i
      return table[i] + (table[i + 1] - table[i]) * t
    },
  }
}

/* ── the river ────────────────────────────────────────────────────────── */

/** Where the drawing's shore lies on the water: the point's edge (to its tip) and the far bar's (from it). */
const shoreAt = (point) => {
  const [x, , z] = onGround(point, 0)
  return [x, z]
}
const TIP = SHORE.findIndex(([x]) => x >= 1340)
export const POINT_EDGE = SHORE.slice(0, TIP + 1).map(shoreAt)
export const BAR_EDGE = SHORE.slice(TIP).map(shoreAt)

/**
 * The river's water, as a polygon on the ground (x, z): the far bar's edge
 * from upstream on the right to the tip of the point, the point's edge toward
 * us, the bend sweeping round past us to the left and behind, and its other
 * bank coming back.
 */
export const RIVER = [
  [1240, -470], [1150, -300], [1010, -170], [860, -95], [760, -66], [480, -58], [260, -50], [130, -44], [70, -40.5], [42, -37.5],
  ...[...BAR_EDGE].reverse(),
  ...[...POINT_EDGE].reverse().slice(1),
  [-11.2, -9], [-13.6, -4], [-16.6, 3], [-21, 14], [-28, 32], [-40, 60], [-62, 110], [-100, 190], [-160, 300], [-250, 440],
  [-200, 462], [-122, 336], [-68, 232], [-35, 152], [-15, 86], [-3.5, 40], [2.4, 14], [5, 3.2], [9, -0.8], [18, -2.4], [40, -3], [90, -4.6],
  [200, -9], [420, -18], [760, -30], [900, -62], [1060, -140], [1190, -270], [1290, -460],
]

/** The river's bounds, with room to spare: past them nothing need be measured. */
const RIVER_BOUNDS = RIVER.reduce(
  (box, [x, z]) => ({ left: Math.min(box.left, x - 60), right: Math.max(box.right, x + 60), near: Math.max(box.near, z + 60), far: Math.min(box.far, z - 60) }),
  { left: Infinity, right: -Infinity, near: -Infinity, far: Infinity },
)
/** Whether a point is anywhere near the river or its side channel. */
export const nearRiver = (x, z) => x > RIVER_BOUNDS.left && x < RIVER_BOUNDS.right && z < RIVER_BOUNDS.near && z > RIVER_BOUNDS.far

/** The side channel behind the bar, under the footbridge: its middle, and half its width along it. */
export const CHANNEL = [
  [-5, -50.5, 1.2], [8, -49.6, 2.6], [25, -49.4, 3.3], [55, -50.6, 3.4], [95, -51.8, 3.3], [135, -50.2, 3.1], [168, -46.8, 2.9], [192, -44.2, 3],
]

/** Distance from a point to the segment a → b. */
function toSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax
  const dz = bz - az
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  const ex = ax + dx * t - px
  const ez = az + dz * t - pz
  return { distance: Math.hypot(ex, ez), t }
}

/** How far from the water's edge anything about the land changes: past it, every point is simply that far. */
const REACH = 70
const EDGES = RIVER.map((b, i) => {
  const a = RIVER[(i + RIVER.length - 1) % RIVER.length]
  return { ax: a[0], az: a[1], bx: b[0], bz: b[1], left: Math.min(a[0], b[0]) - REACH, right: Math.max(a[0], b[0]) + REACH, near: Math.max(a[1], b[1]) + REACH, far: Math.min(a[1], b[1]) - REACH }
})

/** How far a point is inside the river (positive) or out of it on the land (negative), in metres; no further than REACH. */
export function intoRiver(x, z) {
  let nearest = REACH * REACH
  let inside = false
  for (const edge of EDGES) {
    const { ax, az, bx, bz } = edge
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside
    if (x < edge.left || x > edge.right || z > edge.near || z < edge.far) continue
    const dx = bx - ax
    const dz = bz - az
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    const ex = ax + dx * t - x
    const ez = az + dz * t - z
    const squared = ex * ex + ez * ez
    if (squared < nearest) nearest = squared
  }
  const distance = Math.sqrt(nearest)
  return inside ? distance : -distance
}

/** How far a point is inside the side channel (positive) or out of it (negative). */
export function intoChannel(x, z) {
  let best = -Infinity
  for (let i = 1; i < CHANNEL.length; i += 1) {
    const [ax, az, aw] = CHANNEL[i - 1]
    const [bx, bz, bw] = CHANNEL[i]
    const { distance, t } = toSegment(x, z, ax, az, bx, bz)
    best = Math.max(best, lerp(aw, bw, t) - distance)
  }
  return best
}

/* ── the mountains ────────────────────────────────────────────────────── */

/**
 * A range of mountains: its crest runs across the world at `depth(x)` metres
 * ahead (or behind, for a range behind us), as high as its outline in the
 * drawing shows it, seen from the front; past the outline's ends, as high as
 * `beyond(x)`. Its slopes fall away `front` metres toward us and `back`
 * metres beyond, broken by `rugged` noise.
 */
function range({ outline, depth, beyond, front, back, rugged, seed, behind = false }) {
  const table = outline ? outlineTable(outline) : null
  const form = erodedNoise(seed, 7)
  const edges = ridgedNoise(seed + 1, 5)
  const spurs = fractalNoise(seed + 2, 3)
  /**
   * The drawing's skyline at a point's own place in the drawing, as a height
   * at its depth. Past the outline's ends it carries on from them, rising
   * steadily, so the land there climbs to its own heights rather than standing
   * up in a wall along the line of sight through the end (unseen from the
   * front, plain from anywhere else).
   */
  const cone = (x, ahead) => {
    if (!table || ahead <= 1) return Infinity
    const at = AHEAD + (x / ahead) * FOCAL
    const end = clamp(at, table.from, table.to)
    const y = table.at(end) - PAST_END * Math.abs(at - end)
    return EYE + ((HORIZON - y) / FOCAL) * ahead
  }
  const crest = (x) => {
    const ahead = depth(x)
    const drawn = table ? table.at(AHEAD + (x / ahead) * FOCAL) : null
    if (drawn !== null) return EYE + ((HORIZON - drawn) / FOCAL) * ahead
    // Past the outline: carry on from its end, easing into the range's own heights.
    if (!table) return beyond(x)
    const end = x < 0 ? table.from : table.to
    const endX = ((end - AHEAD) / FOCAL) * ahead
    const endHeight = EYE + ((HORIZON - table.at(end)) / FOCAL) * ahead
    return lerp(endHeight, beyond(x), smoothstep(0, 1800, Math.abs(x - endX)))
  }
  return {
    crest,
    heightAt(x, z) {
      const along = behind ? z : -z
      const ahead = depth(x)
      const offset0 = along - ahead
      if (Math.abs(offset0) > 2.8 * Math.max(front, back)) return 0
      const top = crest(x)
      // Spurs reach out toward us, and gullies cut back, where the noise says.
      const reach = (behind ? back : front) * (1 + 0.3 * spurs(x / 2600, 3.1))
      const offset = along - ahead
      const fall = offset < 0 ? reach : back * (1 + 0.25 * spurs(x / 2100, 7.7))
      // Down to the valley floor, and no further: the slope has a foot.
      const shape = (Math.exp(-((Math.abs(offset) / fall) ** 1.5)) - FOOT) / (1 - FOOT)
      if (shape <= 0) return 0
      const nx = x / 1700
      const nz = z / 1700
      const swell = form(nx, nz)
      const relief = (swell > 0 ? swell * 0.55 : swell) * 0.36 * shape ** 0.55 * (1 - 0.55 * shape) + (edges(x / 620, z / 620) - 0.45) * 0.2 * shape ** 0.8
      // Close to the crest it keeps to its line, so the skyline is the drawing's.
      const nearCrest = Math.exp(-((offset / 220) ** 2))
      const height = top * (shape + rugged * relief * (1 - nearCrest) + 0.035 * nearCrest)
      return Math.min(height, cone(x, -z))
    },
  }
}

/** Where a range's slope meets the valley floor: its shape there. */
const FOOT = 0.05
/** How steeply a range's skyline may rise past its outline's ends: drawing units up for each across. */
const PAST_END = 0.7

/** Heights the ranges carry on at past the drawing, from a seed: rolling between `low` and `high` metres. */
const rolling = (seed, low, high, wavelength) => {
  const noise = fractalNoise(seed, 3)
  return (x) => lerp(low, high, clamp(0.5 + 0.6 * noise(x / wavelength, 0.37), 0, 1))
}

const RANGE_ON = rolling(41, 700, 1650, 3600)

/** The photo's range, its crest some 6.3 km ahead and turning a little away to the right. */
export const MAIN = range({
  outline: RIDGE,
  depth: (x) => 6300 + 0.12 * x,
  beyond: (x) => (x < 0 ? lerp(360, 1550, smoothstep(-4400, -8600, x)) : RANGE_ON(x)),
  front: 2500,
  back: 2100,
  rugged: 1,
  seed: 3,
})

/** The paler range behind it, 13 km off. */
export const FAR = range({
  outline: FAR_RIDGE,
  depth: (x) => 13000 + 0.08 * x,
  beyond: rolling(57, 1300, 2300, 5200),
  front: 3600,
  back: 3000,
  rugged: 1,
  seed: 9,
})

/** The forested hills along the left of the valley, 2.4 km off, falling away to the right. */
export const HILLS = range({
  outline: FOOTHILLS,
  depth: (x) => 2400 - 0.1 * x,
  beyond: (x) => (x > 0 ? 0 : lerp(190, 320, clamp(-x / 6000, 0, 1))),
  front: 950,
  back: 1300,
  rugged: 0.6,
  seed: 21,
})

/** The valley's other wall, behind us: seen only when looking along the valley. */
export const BEHIND = range({
  outline: null,
  depth: (x) => 5600 - 0.05 * x,
  beyond: rolling(77, 900, 1700, 3000),
  front: 2400,
  back: 2400,
  rugged: 1,
  seed: 33,
  behind: true,
})

const RANGES = [MAIN, FAR, HILLS, BEHIND]

/** The drawing's whole skyline, at every unit across: the lowest of its ranges' outlines. */
const SKYLINE = (() => {
  const outlines = [RIDGE, FAR_RIDGE, FOOTHILLS].map(outlineTable)
  const from = -60
  const to = 2470
  const table = Float32Array.from({ length: to - from + 1 }, (_, index) => Math.min(...outlines.map((o) => o.at(from + index) ?? Infinity)))
  return { from, to, table }
})()

/** The height no land at a point may pass, seen from the front: the drawing's skyline there. Infinity outside the drawing. */
function underSkyline(x, z) {
  if (z > -200) return Infinity
  const across = AHEAD + (x / -z) * FOCAL - SKYLINE.from
  if (across < 0 || across > SKYLINE.to - SKYLINE.from - 1) return Infinity
  const i = Math.floor(across)
  const y = SKYLINE.table[i] + (SKYLINE.table[i + 1] - SKYLINE.table[i]) * (across - i)
  return EYE + ((HORIZON - y) / FOCAL) * -z
}

/* ── the whole land ───────────────────────────────────────────────────── */

const roll = fractalNoise(5, 4)
const pebbles = fractalNoise(13, 3)

/**
 * The height of the land above the water (metres, negative under it) at a
 * point of the ground. The water itself lies at 0.
 */
export function heightAt(x, z) {
  const far = Math.hypot(x, z + 30)
  let height = valleyRise(x, z) * smoothstep(250, 600, far)
  if (nearRiver(x, z)) {
    const water = intoWater(x, z)
    if (water.depth > 0) {
      // Under water: shelving down from the edge, deepest in the middle of the river.
      height = water.river ? -(0.2 + 1.5 * smoothstep(0, 10, water.depth)) : -(0.1 + 0.55 * smoothstep(0, 2.8, water.depth))
      return height
    }
    height += bank(x, z, -water.depth) * (1 - smoothstep(900, 1400, far))
  } else if (far < 1400) {
    height += bank(x, z, 60) * (1 - smoothstep(900, 1400, far))
  }
  // The mountains keep well away from the river and its flats.
  if (far < 600) return height
  let mountains = 0
  for (const each of RANGES) mountains = Math.max(mountains, each.heightAt(x, z))
  return Math.max(height, Math.min(mountains * smoothstep(600, 1300, far), underSkyline(x, z)))
}

/** How far a point is into the water (`depth`: positive in it, negative on land), and whether that is the river or its side channel. */
export function intoWater(x, z) {
  const river = intoRiver(x, z)
  const channel = intoChannel(x, z)
  return river >= channel ? { depth: river, river: true } : { depth: channel, river: false }
}

/** The bank, `ashore` metres from the water: rising from its edge, gravel and then grass, in low swells. */
function bank(x, z, ashore) {
  const swell = 0.22 * roll(x / 38, z / 38) + 0.05 * pebbles(x / 4, z / 4)
  return Math.min(1.6, Math.min(0.08 * ashore, 0.24 + 0.022 * ashore) + Math.max(0, swell) * smoothstep(1.5, 8, ashore))
}

/**
 * The valley floor's rise away from the river: gentle, a few metres over the
 * first kilometre and some more toward the mountains, in long undulations. It
 * stays low enough that, seen from the front, the forest on it is the
 * drawing's band along the horizon.
 */
function valleyRise(x, z) {
  const across = Math.abs(z + 24)
  return 0.004 * Math.max(0, across - 300) + 4 * (roll(x / 900, z / 900) + 0.5) * smoothstep(600, 2000, across)
}

/* ── meshes ───────────────────────────────────────────────────────────── */

/** `count` positions from −reach … reach about 0, close together in the middle and spreading out (sinh). */
export function spread(count, from, to, focus, closest) {
  const a = Math.asinh((from - focus) / closest)
  const b = Math.asinh((to - focus) / closest)
  return Float64Array.from({ length: count }, (_, i) => focus + closest * Math.sinh(lerp(a, b, i / (count - 1))))
}

/** Index a grid of `columns` × `rows` vertices as triangles, each cell cut along its shorter diagonal. */
export function gridIndices(columns, rows, positions) {
  const indices = new Uint32Array((columns - 1) * (rows - 1) * 6)
  let k = 0
  const y = (i) => positions[i * 3 + 1]
  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < columns - 1; c += 1) {
      const a = r * columns + c
      const b = a + 1
      const d = a + columns
      const e = d + 1
      // Cut along the diagonal whose ends differ least in height: ridges and gullies stay crisp.
      if (Math.abs(y(a) - y(e)) < Math.abs(y(b) - y(d))) {
        indices.set([a, d, e, a, e, b], k)
      } else {
        indices.set([a, d, b, b, d, e], k)
      }
      k += 6
    }
  }
  return indices
}

/**
 * The ground near by, as a grid: fine about the river and the bride and
 * groom, coarser toward its edges, out to where the mountains' mesh begins.
 * Each vertex also carries how far it is from the water (`shore`: + on land).
 */
export function nearGround(detail = 1) {
  const xs = spread(Math.round(300 * detail), -NEAR.x, NEAR.x, 2, 12)
  const zs = spread(Math.round(250 * detail), -NEAR.depth, NEAR.behind, -30, 11)
  const columns = xs.length
  const rows = zs.length
  const positions = new Float32Array(columns * rows * 3)
  const shore = new Float32Array(columns * rows)
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const i = r * columns + c
      const x = xs[c]
      const z = zs[r]
      positions[i * 3] = x
      positions[i * 3 + 1] = heightAt(x, z)
      positions[i * 3 + 2] = z
      shore[i] = nearRiver(x, z) ? -intoWater(x, z).depth : 999
    }
  }
  return { positions, indices: gridIndices(columns, rows, positions), shore }
}

/** The near ground's bounds: across, ahead and behind (metres). The mountains' mesh starts at its far edge. */
export const NEAR = { x: 2400, depth: 1500, behind: 420 }

/**
 * The mountains and the valley beyond the near ground, as a grid around the
 * eye: in columns by bearing (fine ahead, coarser to the sides) and rows by
 * distance, from the near ground's edge out to 22 km. Each vertex also
 * carries the photo's tone where the drawing shows the photo's range in front
 * of its crest (−1 elsewhere), which says where its rock and snow lie, and how
 * much say the photo has there (`photo`: 0 … 1, easing out toward its edges).
 */
export function farLand(detail = 1, tone = () => -1) {
  const bearings = []
  const fine = 0.0042 / detail
  const coarse = 0.009 / detail
  for (let b = -2.18; b < 2.18; b += Math.abs(b) < 0.8 ? fine : lerp(fine, coarse, smoothstep(0.8, 1.2, Math.abs(b)))) bearings.push(b)
  const rows = Math.round(230 * detail)
  const columns = bearings.length
  const positions = new Float32Array(columns * rows * 3)
  const tones = new Float32Array(columns * rows)
  const photo = new Float32Array(columns * rows)
  for (let c = 0; c < columns; c += 1) {
    const b = bearings[c]
    const sin = Math.sin(b)
    const cos = Math.cos(b)
    // Start where the near ground ends in this direction, a little inside it and lower: no seam shows.
    const toFront = cos > 0.01 ? NEAR.depth / cos : Infinity
    const toSide = Math.abs(sin) > 0.01 ? NEAR.x / Math.abs(sin) : Infinity
    const toBack = cos < -0.01 ? NEAR.behind / -cos : Infinity
    const start = Math.min(toFront, toSide, toBack) - 40
    for (let r = 0; r < rows; r += 1) {
      const i = r * columns + c
      const distance = start * (22000 / start) ** (r / (rows - 1))
      const x = sin * distance
      const z = -cos * distance
      positions[i * 3] = x
      positions[i * 3 + 1] = heightAt(x, z) - (r === 0 ? 6 : 0)
      positions[i * 3 + 2] = z
      tones[i] = -1
      if (cos > 0.2 && -z < MAIN_DEPTH(x) + 60) {
        const [dx, dy] = [AHEAD + (x / -z) * FOCAL, HORIZON - ((positions[i * 3 + 1] - EYE) / -z) * FOCAL]
        tones[i] = tone(dx, dy)
        if (tones[i] >= 0) {
          let inside = 0
          for (const [ox, oy] of AROUND) if (tone(dx + ox, dy + oy) >= 0) inside += 1
          photo[i] = smoothstep(0.35, 1, inside / AROUND.length)
        }
      }
    }
  }
  return { positions, indices: gridIndices(columns, rows, positions), tones, photo }
}

const MAIN_DEPTH = (x) => 6300 + 0.12 * x

/**
 * Places about a point of the drawing (in its units), beside and below it in
 * two rings: the share of them inside the photo's tones says how far inside
 * them the point is, so the photo's say eases out toward their edge rather
 * than stopping in a seam. (Not above: there the crest ends them, as it should.)
 */
const AROUND = [30, 60].flatMap((r) => [0, 1, 2, 3, 4].map((k) => [r * Math.cos((k * Math.PI) / 4), r * Math.sin((k * Math.PI) / 4)]))
