/**
 * The Weddings page's pencil sketch, as data: a ceremony in the Rockies,
 * drawn with the same pencil as the site's other sketches (sketch/pencil.js,
 * sketch/scenery.js). A great layered limestone peak, snow lying on its
 * ledges and cloud gathering about it, stands over a forest; below, on the
 * meadow, white chairs in rows either side of an aisle that leads to a wooden
 * arbour hung with greenery.
 *
 * Three moments take turns in that place (WeddingSketch.jsx), each drawn by
 * the pen as it comes in:
 *
 *   celebration  just married, the couple come back down the aisle, her bouquet held high and his fist in the
 *                air, the guests on their feet clapping and petals in the air (from the reference photo)
 *   golden       later, at golden hour: the chairs empty, lanterns lit along the aisle, the two of them alone
 *                at its end, holding each other, the peak glowing
 *   vows         earlier, the ceremony, seen from the back rows: the guests seated, the couple at the arbour
 *                hand in hand before the officiant, leaning in for the kiss
 *
 * The drawing is 2400 × 1100 units, its subject on the right where the page
 * leaves room beside its words; seeded, so it is the same on every visit. The
 * ceremony is laid out in metres and seen through a camera standing in the
 * aisle, so the chairs, the people and the arbour keep true perspective.
 */
import {
  between,
  buildCloud,
  clamp,
  heightTable,
  lengthOf,
  lerp,
  line,
  patches,
  pieces,
  random,
  randomFrom,
  round,
  skyline,
  smoothstep,
  stroke,
  towers,
  tremor,
  valueNoise,
  VIEW_H,
} from '../sketch/pencil'
import { area, buildBirds, buildForest, buildRange, buildSpruces, buildStars, buildStreak, grass, r2, rough, sample } from '../sketch/scenery'
import { C, drawLook, figurePen, oval, posy, standingLook } from './weddingFigures'

const FAR = 'var(--sk-distant)'
const WOOD = 'var(--wd-wood)'
const PAINT = 'var(--wd-chair)'

/**
 * When each part of the drawing begins, in beats (PACE turns them into
 * seconds): the far ridges, the peak and its shading, its clouds, the forest
 * and its spruces, the meadow and the aisle, the arbour, the chairs row by
 * row, the colour, and last what lives in it. The first moment's people are
 * drawn once the chairs are down; each later moment is drawn as it comes in.
 */
export const TIMING = {
  far: 0.2,
  peak: 0.5,
  clouds: 1.7,
  forest: 1.9,
  trees: 2.5,
  meadow: 2.6,
  arbour: 2.9,
  chairs: 3.2,
  washes: 4.1,
  people: 3.9,
  life: 4.8,
}

/** The three moments, in the order they take turns, and how many seconds each stays once drawn. */
export const MOMENTS = ['celebration', 'golden', 'vows']
export const HOLD = { celebration: 30, golden: 24, vows: 24 }

/* ── the camera ──────────────────────────────────────────────────────────── */

/**
 * The camera stands in the aisle, its eye 1.1 m above the meadow, looking up
 * the aisle to the arbour: `x` where straight ahead falls in the drawing,
 * `horizon` the height of its eye there, `focal` its focal length in units.
 */
export const CAMERA = { x: 1700, horizon: 752, eye: 1.1, focal: 1300 }

/** Where a point `X` metres across (right of the camera), `Z` metres ahead and `h` metres up falls in the drawing. */
export const project = (X, Z, h = 0) => [CAMERA.x + (CAMERA.focal * X) / Z, CAMERA.horizon + (CAMERA.focal * (CAMERA.eye - h)) / Z]

/** Units of the drawing to a metre, `Z` metres away. */
export const unitsAt = (Z) => CAMERA.focal / Z

/**
 * The ceremony's layout, in metres, shared by the drawing and its 3D view
 * (scene3d/): the aisle (its middle, how wide it is, and where the arbour
 * stands at its end), the rows of chairs, nearest first, and each one's chairs
 * across from the aisle (their middles).
 */
export const AISLE = { x: 0.1, half: 0.72 }
export const ARBOUR_Z = 15.2
export const ROWS = [6.2, 7.4, 8.6, 9.8, 11, 12.2, 13.4]
export const SEATS = { left: [-1.1, -1.64, -2.18, -2.72, -3.26], right: [1.3, 1.84, 2.38, 2.92, 3.46] }
/** Where the runner up the aisle begins, nearest us. */
export const RUNNER_FROM = 3.9

/** Where the forest along the meadow's far side stands in the drawing (its foot, hidden by the meadow's edge a little below). */
export const edgeAt = (x) => 734 + 5 * Math.sin(x / 160) + 3 * Math.sin(x / 47 + 1)

/**
 * What stands in the meadow and hides what is behind it, farthest first: the
 * arbour, then each row of chairs. A figure is drawn in the gap before the
 * first of them nearer than it is (its `slot`), so the chairs in front of it
 * hide its legs, as they would.
 */
export const DEPTHS = [ARBOUR_Z, ...[...ROWS].reverse()]
const slotOf = (Z) => {
  const index = DEPTHS.findIndex((depth) => depth < Z)
  return index < 0 ? DEPTHS.length : index
}

/* ── the peak ────────────────────────────────────────────────────────────── */

/**
 * The great peak's skyline, stepped as layered rock weathers (a run along a
 * bed, then a step of cliff, up to the summit block, its east face steep), the
 * gullies of snow down its face, where its foot lies in the drawing, and the
 * seed of its rock's noise.
 */
export const PEAK = {
  points: [
    [1010, 664], [1060, 646], [1098, 640], [1122, 612], [1170, 600], [1214, 590], [1236, 562], [1290, 548], [1336, 534], [1356, 504], [1410, 490],
    [1452, 478], [1474, 446], [1520, 432], [1566, 416], [1588, 384], [1632, 368], [1676, 352], [1694, 318], [1736, 300], [1770, 284], [1786, 248],
    [1818, 230], [1838, 196], [1856, 168], [1880, 150], [1904, 146], [1924, 156], [1940, 178], [1952, 214], [1970, 236], [2004, 252], [2024, 278],
    [2066, 290], [2120, 296], [2150, 314], [2208, 322], [2262, 330], [2280, 346], [2350, 352], [2440, 362],
  ],
  gullies: [
    { x: 1600, length: 230, width: 5, lean: -0.14 },
    { x: 1752, length: 270, width: 6, lean: -0.09 },
    { x: 1866, length: 210, width: 5, lean: 0.04 },
    { x: 2010, length: 170, width: 6, lean: 0.16 },
  ],
  foot: 748,
  seed: 61,
}

/**
 * The peak's bedding, in the drawing's units: the beds dip gently across its
 * face (`dip`, for each unit across) and are `bed` units deep, warped as real
 * strata are (`warp`: two scales of the rock's noise, each `k` strong over
 * `scale` units); the snow on each bed's ledge takes `low` of it at `bottom`
 * and `high` at `top` (heights in the drawing). The drawing hatches the peak
 * from them, and the 3D view's rock follows them too (scene3d/peakMaterial.js).
 */
export const STRATA = {
  dip: -0.2,
  bed: 50,
  warp: [
    { k: 0.55, scale: 260, shift: 0 },
    { k: 0.2, scale: 90, shift: 7 },
  ],
  ledge: { low: 0.16, high: 0.42, bottom: 640, top: 200 },
}

/** The far range and the nearer hill on the left, beyond the meadow: their skylines, feet and how the pen shades them. */
export const FAR_RANGE = { points: [[-40, 598], [180, 568], [380, 592], [580, 548], [780, 568], [960, 534], [1110, 566], [1260, 612]], foot: 760, strength: 0.24, seed: 63 }
export const HILL = { points: [[-40, 668], [220, 646], [440, 656], [660, 624], [880, 636], [1060, 616], [1210, 652], [1320, 700]], foot: 760, strength: 0.42, snow: 0.3, seed: 65 }

/** The tall spruces framing the ceremony: where each stands in the drawing (its foot), and how tall and wide it is drawn. */
export const SPRUCES = [
  { x: 1196, base: 772, height: 300, width: 92 },
  { x: 2252, base: 778, height: 400, width: 118 },
  { x: 2376, base: 790, height: 530, width: 148 },
]

/**
 * The great peak over the ceremony, as limestone in the Rockies stands: bed
 * upon bed of rock dipping gently across its face, each a band of cliff under
 * a ledge where the snow lies, the ledges wider the higher they climb. The
 * pen draws its skyline out from the summit, then the line of every ledge,
 * then hatches the cliffs down their fall, darkest on the west face, turned
 * from the light, and fading into the haze at its foot.
 */
function buildPeak(rand, { points, foot, at, seed, gullies = [], hiddenAt = () => Infinity }) {
  const outline = rough(rand, points, 0.035)
  const ridge = heightTable(outline)
  const noise = valueNoise(seed)
  const x0 = outline[0][0]
  const x1 = outline[outline.length - 1][0]
  const peak = outline.reduce((best, point) => (point[1] < best[1] ? point : best))
  // The bedding: which bed of rock a point is in (whole numbers part the beds), warped as real strata are.
  const DIP = STRATA.dip
  const BED = STRATA.bed
  const [w0, w1] = STRATA.warp
  const warp = (x, y) => w0.k * noise(x / w0.scale + w0.shift, y / w0.scale) + w1.k * noise(x / w1.scale + w1.shift, y / w1.scale)
  const bedding = (x, y) => (y - DIP * x) / BED + warp(x, y)
  // How much of each bed is snow lying on its ledge: more the higher it lies.
  const ledge = (y) => lerp(STRATA.ledge.low, STRATA.ledge.high, smoothstep(STRATA.ledge.bottom, STRATA.ledge.top, y))
  /** Where, at `x`, the bed `level` lies (whole numbers: its top, where its snow begins), `share(y)` of the way down it. */
  const depthOf = (x, level, share = () => 0) => {
    let y = level * BED + DIP * x
    for (let k = 0; k < 5; k += 1) y = (level + share(y) - warp(x, y)) * BED + DIP * x
    return y
  }
  // Gullies filled with snow, falling from just under the ridge: no cliff shows in them.
  const chutes = gullies.map((gully) => ({ ...gully, y: ridge(gully.x) + 5 }))
  const gullyAt = (x, y) =>
    chutes.some((gully) => {
      const down = y - gully.y
      return down > 0 && down < gully.length && Math.abs(x - (gully.x + gully.lean * down)) < gully.width * (0.6 + 0.4 * (down / gully.length)) + 1.5 * noise(x / 6, y / 9)
    })
  const haze = (y) => 1 - smoothstep(foot - 240, foot - 20, y)

  // Each cliff drawn as a curtain of short strokes hanging from the snow on its ledge, darkest just under it (in the
  // ledge's shadow) and thinning down the cliff; long on the west face, turned from the light, short on the sunlit east.
  const curtains = { west: [], east: [] }
  const ledges = []
  for (let x = x0 + 2; x < x1 - 2; x += x < peak[0] ? between(rand, 2.9, 3.8) : between(rand, 3.9, 5.2)) {
    const sky = ridge(x) + 2.5
    const bottom = Math.min(foot, hiddenAt(x) + 6)
    if (bottom <= sky + 4) continue
    const west = x < peak[0]
    for (let n = Math.floor(bedding(x, sky)) - 1; n <= Math.ceil(bedding(x, bottom)) + 1; n += 1) {
      const top = depthOf(x, n, ledge)
      const base = Math.min(bottom, depthOf(x, n + 1))
      if (top < sky || base - top < 3 || gullyAt(x, top + 2)) continue
      // Each cliff weathered in its own way: darker buttresses, paler slabs, here and there broken away under snow.
      const rock = smoothstep(0.12, 0.7, noise(x / 26 + n * 7.3, n * 1.7)) * (0.7 + 0.3 * noise(x / 7, n * 3.1))
      if (rock < 0.08) continue
      const reach = (base - top) * rock * (west ? between(rand, 0.55, 1.05) : between(rand, 0.2, 0.62)) * haze(top)
      if (reach < 2.2) continue
      const from = top + between(rand, 0.4, 1.8)
      curtains[west ? 'west' : 'east'].push([[x, from], [x + between(rand, -0.7, 0.7), from + reach]])
    }
  }
  // The line along the foot of each snowy ledge, where the cliff below it begins.
  const first = Math.floor(bedding(peak[0], peak[1])) - 2
  const last = Math.ceil(bedding(x0, foot)) + 2
  for (let n = first; n <= last; n += 1) {
    let run = []
    const runs = [run]
    for (let x = x0; x <= x1; x += 5) {
      const y = depthOf(x, n, ledge)
      if (y > ridge(x) + 4 && y < Math.min(foot - 60, hiddenAt(x) - 6) && !gullyAt(x, y)) run.push([x, y])
      else if (run.length) runs.push((run = []))
    }
    for (const run of runs) if (run.length > 3) ledges.push(run)
  }
  const order = (x, y) => clamp(Math.hypot((x - peak[0]) / 900, (y - peak[1]) / 520), 0, 1)
  const ledgeLines = ledges.flatMap((run) =>
    pieces(tremor(run, rand, { step: 10, amount: 0.6 }), rand, [70, 190], [5, 16])
      .filter((piece) => piece.length > 1)
      .map((piece) => {
        const [mx, my] = piece[piece.length >> 1]
        const high = smoothstep(640, 260, my)
        return stroke(line(piece), {
          width: lerp(0.5, 0.8, high),
          opacity: (mx < peak[0] ? 0.58 : 0.4) * lerp(0.5, 1, high) * haze(my) * between(rand, 0.85, 1.1),
          at: at + 0.5 + order(mx, my) * 1.3 + between(rand, 0, 0.12),
          dur: Math.max(0.2, lengthOf(piece) / 420),
        })
      }),
  )
  // The gullies' edges, a light line down either side.
  const gullyLines = chutes.flatMap((gully) =>
    [-1, 1].map((side) => {
      const points = sample(0, gully.length, 12, (down) => down).map(([down]) => [gully.x + gully.lean * down + side * gully.width * (0.6 + 0.4 * (down / gully.length)), gully.y + down])
      return stroke(line(tremor(points, rand, { step: 8, amount: 0.8 })), { width: 0.45, opacity: 0.3, at: at + 0.9 + order(gully.x, gully.y) * 1.2, dur: 0.5 })
    }),
  )
  const hatch = (lines, look) => patches(rand, lines, { cell: 72, dur: 0.55, jitter: 0.12, order, ...look })
  return {
    outline,
    ridge,
    peak,
    chutes,
    fill: `${line(outline)}L${round(x1)} ${foot + 80}L${round(x0)} ${foot + 80}Z`,
    strokes: [
      ...skyline(rand, outline, { start: peak[0], at, speed: 1000, weight: (x) => (x < peak[0] ? 0.85 : 0.45), width: [0.7, 1.4], opacity: [0.45, 0.85] }),
      ...ledgeLines,
      ...gullyLines,
      ...hatch(curtains.west, { at: at + 0.8, span: 1.5, width: 0.55, opacity: 0.6 }),
      ...hatch(curtains.east, { at: at + 0.9, span: 1.4, width: 0.5, opacity: 0.42 }),
    ],
  }
}

/* ── the arbour and the chairs ───────────────────────────────────────────── */

/** Leaves along a line through `points` (metres): a garland, thick with them, some catching the light. */
function garland(pen, points, { count, size, droop = 0 }) {
  const { rand } = pen
  pen.together(() => leaves(pen, rand, points, { count, size, droop }))
}

function leaves(pen, rand, points, { count, size, droop }) {
  for (let index = 0; index < count; index += 1) {
    const t = (index + between(rand, 0, 1)) / count
    const at = points[Math.min(points.length - 1, Math.floor(t * (points.length - 1)))]
    const a = between(rand, 0, Math.PI * 2) - droop * 0.6
    const length = size * between(rand, 0.7, 1.2)
    const base = [at[0] + between(rand, -size, size) * 0.3, at[1] + between(rand, -size, size) * 0.3]
    const tip = [base[0] + Math.cos(a) * length, base[1] + Math.sin(a) * length]
    const mid = [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2]
    const w = length * 0.26
    const leafShape = [base, [mid[0] - Math.sin(a) * w, mid[1] + Math.cos(a) * w], tip, [mid[0] + Math.sin(a) * w, mid[1] - Math.cos(a) * w]]
    pen.paint(leafShape, C.green)
    pen.line(leafShape, { closed: true, width: 0.42, opacity: 0.6 })
  }
}

/**
 * The arbour, in metres across from the aisle's middle and up from the
 * meadow, as the drawing has it from the front: each post's inner and outer
 * edge and its height, the brace in each corner (the left one; the right
 * mirrors it), the beam, the rafters' ends standing on it (their middles,
 * half-width and height), the garland along the beam (from, to, its height and
 * how it waves) and its leaves, the posies at its corners (where, how big,
 * their blooms and leaves and how many are blush), and the trail of greenery
 * hanging down the left post (from where it hangs, to where it ends).
 */
export const ARBOUR = {
  posts: [0.95, 1.08],
  height: 2.36,
  brace: [[0.95, 2.0], [0.95, 2.1], [0.68, 2.31], [0.56, 2.31]],
  beam: [[-1.34, 2.3], [1.34, 2.3], [1.36, 2.45], [-1.36, 2.45]],
  rafters: { at: [-1.14, -0.57, 0, 0.57, 1.14], half: 0.05, from: 2.45, to: 2.54 },
  garland: { from: -1.3, to: 1.05, h: 2.38, wave: 0.04, turn: 3.1, count: 52, size: 0.12 },
  posies: [
    { at: [-1.0, 2.36], r: 0.2, blooms: 9, leaves: 12, tint: 0.4 },
    { at: [-0.62, 2.42], r: 0.11, blooms: 5, leaves: 6, tint: 0.3 },
    { at: [0.86, 2.4], r: 0.13, blooms: 6, leaves: 8, tint: 0.45 },
  ],
  trail: { pivot: [-1.0, 2.3], top: 2.28, bottom: 1.05, count: 30, size: 0.1 },
}

/** Where the trail of greenery hangs, `t` (0 … 1) of the way down it: it curves out from the post a little as it falls. */
export const trailAt = (t) => [ARBOUR.trail.pivot[0] - 0.06 * Math.sin(t * 2.9) - 0.02 * t, lerp(ARBOUR.trail.top, ARBOUR.trail.bottom, t)]

/** Where the garland along the beam runs, at `gx` across. */
export const garlandAt = (gx) => ARBOUR.garland.h + ARBOUR.garland.wave * Math.sin(gx * ARBOUR.garland.turn)

/**
 * The arbour at the end of the aisle: two posts and a beam of rough timber,
 * braced at the corners, a garland of greenery along the beam with white and
 * blush flowers gathered at its corners, and a long trail of it hanging down
 * the left post, stirring in the breeze.
 */
function buildArbour(seed) {
  const rand = random(seed)
  const [x, y] = project(AISLE.x, ARBOUR_Z)
  const pen = figurePen({ x, y, k: unitsAt(ARBOUR_Z), at: TIMING.arbour, rand, speed: 800 })
  const [inner, outer] = ARBOUR.posts
  for (const side of [-1, 1]) {
    const post = [[side * inner, 0], [side * outer, 0], [side * outer, ARBOUR.height], [side * inner, ARBOUR.height]]
    pen.shape(post, { color: WOOD, width: 0.75, smooth: false })
    pen.hatch(post, { angle: Math.PI / 2, gap: 2.4, opacity: 0.32, smooth: false, inset: 0.04 })
    pen.shape(ARBOUR.brace.map(([bx, bh]) => [side * bx, bh]), { color: WOOD, width: 0.6, smooth: false })
  }
  const beam = ARBOUR.beam
  pen.shape(beam, { color: WOOD, width: 0.8, smooth: false })
  pen.hatch(beam, { angle: 0.03, gap: 2.4, opacity: 0.28, smooth: false, inset: 0.03 })
  const { half, from, to } = ARBOUR.rafters
  for (const rx of ARBOUR.rafters.at) pen.shape([[rx - half, from], [rx + half, from], [rx + half, to], [rx - half, to]], { color: WOOD, width: 0.55, smooth: false })

  // The garland along the beam, heaviest at the left corner, and the flowers gathered at its corners.
  garland(pen, sample(ARBOUR.garland.from, ARBOUR.garland.to, 0.05, garlandAt), { count: ARBOUR.garland.count, size: ARBOUR.garland.size })
  for (const { at: where, r, ...look } of ARBOUR.posies) posy(pen, where, r, look)

  // The trail hanging down the left post, swaying a little from where it hangs.
  pen.part({ id: 'trail', pivot: ARBOUR.trail.pivot, anim: 'sway', a: 1.4, p: 5.6 })
  const trail = Array.from({ length: 26 }, (_, index) => trailAt(index / 25))
  garland(pen, trail, { count: ARBOUR.trail.count, size: ARBOUR.trail.size })
  pen.rest()
  return pen.finish({ pad: 8, id: 'arbour', within: 1.5 })
}

/**
 * One white folding chair, in metres across from its middle, up from the
 * meadow and back from its back (the side towards us): its seat (its height,
 * its back and front edges, and how wide it is at each), its front legs (how
 * far back, and their inner and outer edges), the uprights at its back (inner
 * and outer edges, and how tall), the panel between them (from, to, and how
 * wide at each), the rail low between its back legs, and the slats down the
 * panel. The drawing and the 3D view make every chair from it.
 */
export const CHAIR = {
  seat: { h: 0.45, back: 0.03, front: 0.4, half: [0.21, 0.2] },
  legs: { dz: 0.38, x: [0.17, 0.19] },
  uprights: { x: [0.183, 0.215], h: 0.92 },
  panel: { h: [0.55, 0.92], half: [0.2, 0.218] },
  rail: 0.16,
  slats: { x: 0.066, h: [0.6, 0.86] },
}

/**
 * One white folding chair, its back to us: its back a broad panel of slats
 * between two uprights that run down into its back legs, the seat behind it
 * and its front legs. `fill` paints it white and `outline` is its pencil
 * line; `box` is where it lies in the drawing.
 */
function chair(X, Z, rand) {
  const p = (dx, h, dz = 0) => project(X + dx, Z + dz, h)
  const { seat, legs, uprights, panel, slats: slat } = CHAIR
  const quads = [
    [p(-seat.half[0], seat.h, seat.back), p(seat.half[0], seat.h, seat.back), p(seat.half[1], seat.h, seat.front), p(-seat.half[1], seat.h, seat.front)],
    [p(-legs.x[1], 0, legs.dz), p(-legs.x[0], 0, legs.dz), p(-legs.x[0], seat.h, legs.dz), p(-legs.x[1], seat.h, legs.dz)],
    [p(legs.x[0], 0, legs.dz), p(legs.x[1], 0, legs.dz), p(legs.x[1], seat.h, legs.dz), p(legs.x[0], seat.h, legs.dz)],
    [p(-uprights.x[1], 0), p(-uprights.x[0], 0), p(-uprights.x[0], uprights.h), p(-uprights.x[1], uprights.h)],
    [p(uprights.x[0], 0), p(uprights.x[1], 0), p(uprights.x[1], uprights.h), p(uprights.x[0], uprights.h)],
    [p(-panel.half[0], panel.h[0]), p(panel.half[0], panel.h[0]), p(panel.half[1], panel.h[1]), p(-panel.half[1], panel.h[1])],
  ]
  const fill = quads.map((quad) => `${line(quad)}Z`).join('')
  const jitter = (point) => [point[0] + between(rand, -0.25, 0.25), point[1] + between(rand, -0.25, 0.25)]
  const slats = [-slat.x, slat.x].map((dx) => line([p(dx, slat.h[0]), p(dx, slat.h[1])])).join('')
  const outline = quads.map((quad) => `${line(quad.map(jitter))}Z`).join('') + line([p(-uprights.x[0], CHAIR.rail), p(uprights.x[0], CHAIR.rail)]) + slats
  const xs = quads.flat().map(([x]) => x)
  const ys = quads.flat().map(([, y]) => y)
  const box = { x: Math.min(...xs) - 2, y: Math.min(...ys) - 2, w: Math.max(...xs) - Math.min(...xs) + 4, h: Math.max(...ys) - Math.min(...ys) + 4 }
  return { X, Z, fill, outline, box }
}

/**
 * The tulle tied to the chairs on the aisle, in metres from the upright it is
 * tied to: where it is tied, across from each aisle chair's middle (towards
 * the aisle), the knot's height, its two loops (how far out, how big and how
 * turned), its two tails, hanging to the grass (as on the left of the aisle;
 * on the right they mirror), and the posy at the knot, on rows nearer than
 * `posyWithin`.
 */
export const TULLE = {
  inset: 0.2,
  knot: 0.885,
  loop: { out: 0.06, rx: 0.065, ry: 0.035, turn: 0.3 },
  tails: [[0.05, 0.6], [0.03, 0.3], [0.08, 0.12], [-0.02, 0.1], [-0.04, 0.32], [-0.05, 0.62], [-0.02, 0.86]],
  top: 0.86,
  posy: { h: 0.88, r: 0.06, blooms: 4, leaves: 5, tint: 0.2 },
  posyWithin: 10,
}

/**
 * The tulle tied to the chair at the end of a row, on the aisle: a bow at the
 * top of its upright, two long tails hanging to the grass, and a posy of white
 * flowers at the knot.
 */
function tulle(X, Z, side, seed, at) {
  const [x, y] = project(X, Z)
  const pen = figurePen({ x, y, k: unitsAt(Z), at, rand: random(seed), speed: 900 })
  const tails = [[0.0, TULLE.top], ...TULLE.tails.map(([tx, th]) => [-tx * side, th])]
  pen.fill(tails, C.veil, { opacity: 0.72 })
  pen.line(tails, { closed: true, width: 0.45, opacity: 0.42 })
  const { loop: shape } = TULLE
  for (const dir of [-1, 1]) {
    const loop = oval([dir * shape.out, TULLE.knot], shape.rx, shape.ry, dir * shape.turn, 9)
    pen.fill(loop, C.veil, { opacity: 0.8 })
    pen.line(loop, { closed: true, width: 0.45, opacity: 0.45 })
  }
  // The flowers at the knot, where they are near enough to be made out.
  const { h, r, ...look } = TULLE.posy
  if (Z < TULLE.posyWithin) posy(pen, [0.0, h], r, look)
  return pen.finish({ pad: 4, id: 'tulle', within: 0.5 })
}

/** Every chair, row by row from the farthest, with tulle on the two at the aisle. */
function buildChairs(seed) {
  const rand = random(seed)
  const rows = [...ROWS].reverse().map((Z, index) => {
    const at = TIMING.chairs + index * 0.13
    const near = 1 - (Z - ROWS[0]) / (ROWS[ROWS.length - 1] - ROWS[0])
    const seats = [...SEATS.left, ...SEATS.right].map((X) => chair(X, Z, rand))
    const left = seats.filter((seat) => seat.X < 0)
    const right = seats.filter((seat) => seat.X > 0)
    // Further from the aisle the chairs fade into the paper, as a sketch leaves its edges.
    const fade = (seat) => 1 - smoothstep(380, 820, Math.abs(seat.box.x + seat.box.w / 2 - CAMERA.x - 40))
    const items = []
    for (const group of [left, right]) {
      const inner = group.filter((seat) => fade(seat) > 0.55)
      const outer = group.filter((seat) => fade(seat) <= 0.55)
      if (outer.length) {
        items.push({ type: 'fill', d: outer.map((seat) => seat.fill).join(''), color: PAINT, opacity: 0.6, at: at + 0.2, dur: 0.5 })
        items.push({ type: 'stroke', ...stroke(outer.map((seat) => seat.outline).join(''), { width: 0.5, opacity: lerp(0.22, 0.32, near), at: at + 0.2, dur: 0.55 }) })
      }
      if (inner.length) {
        items.push({ type: 'fill', d: inner.map((seat) => seat.fill).join(''), color: PAINT, opacity: 1, at, dur: 0.5 })
        items.push({ type: 'stroke', ...stroke(inner.map((seat) => seat.outline).join(''), { width: 0.55, opacity: lerp(0.4, 0.7, near), at, dur: 0.55 }) })
      }
    }
    const decor = [
      tulle(SEATS.left[0] + TULLE.inset, Z, -1, seed + index * 2 + 1, at + 0.35),
      tulle(SEATS.right[0] - TULLE.inset, Z, 1, seed + index * 2 + 2, at + 0.4),
    ]
    return { Z, items, decor }
  })
  return rows
}

/* ── people ──────────────────────────────────────────────────────────────── */

/**
 * Someone at `X` across and `Z` along the meadow, `height` metres tall, drawn
 * from beat `at` as their `look` has them (weddingFigures.js drawLook).
 * Figures are drawn for someone 1.7 m tall and scaled; the couple in true
 * metres (`scale: false`). `sway` sets the whole figure swaying a little from
 * its feet. `place` and `look` are kept with the figure for the 3D view, which
 * stands the same person in the same place (scene3d/weddingPeople.js).
 */
function person({ X, Z, height = 1.7, at, seed, look, scale = true, sway, speed = 900, within = 0.9 }) {
  const [x, y] = project(X, Z)
  const k = unitsAt(Z) * (scale ? height / 1.7 : 1)
  const pen = figurePen({ x, y, k, at, rand: random(seed), speed })
  drawLook(pen, look)
  const figure = pen.finish({ pad: 6, within })
  return { ...figure, Z, slot: slotOf(Z), feet: [round(x), round(y)], ...(sway ? { sway } : {}), place: { X, Z, height, scale, at }, look }
}


/** The wedding party at the arbour: bridesmaids in sage on the left with their posies, groomsmen in grey and fedoras on the right. */
function party(seed, { at, clapping }) {
  const bridesmaids = [
    { X: -1.5, hair: 'bun', hairColor: 'brown' },
    { X: -2.05, hair: 'long', hairColor: 'blond' },
    { X: -2.6, hair: 'bun', hairColor: 'dark' },
  ].map((spec, index) =>
    person({
      X: spec.X,
      Z: 15.5,
      height: 1.66 - index * 0.03,
      at: at + index * 0.12,
      seed: seed + index,
      sway: { a: 0.7, p: 6 + index * 0.8, pd: -index * 1.9 },
      look: standingLook({ dress: true, hem: 0.03, outfit: 'sage', hair: spec.hair, hairColor: spec.hairColor, pose: 'posy', holding: 'posy' }),
    }),
  )
  const groomsmen = [1.75, 2.3, 2.85].map((X, index) =>
    person({
      X,
      Z: 15.5,
      height: 1.8 + (index === 1 ? 0.04 : 0),
      at: at + 0.15 + index * 0.12,
      seed: seed + 10 + index,
      sway: clapping ? undefined : { a: 0.6, p: 6.4 + index, pd: -index * 2.3 },
      look: standingLook({ outfit: 'grey', hair: 'short', hairColor: index === 2 ? 'blond' : 'dark', hat: true, pose: clapping ? 'clap' : 'rest', clapPhase: -index * 0.21, tie: 'sage' }),
    }),
  )
  return [...bridesmaids, ...groomsmen]
}

const sorted = (figures) => [...figures].sort((a, b) => b.Z - a.Z)

/** When a moment's people are all drawn, and its life can begin. */
const drawnBy = (figures) => Math.max(...figures.map((figure) => figure.wash))

/**
 * The celebration, from the reference photo: just married, the bride lifts her
 * bouquet high and the groom punches the air as they come back down the aisle
 * hand in hand; the guests are up from their chairs, clapping (a mother with a
 * toddler on her hip, who waves; a red-haired guest filming on her phone),
 * the wedding party cheering at the arbour, petals drifting down over them.
 */
function celebration(seed) {
  const guests = [
    { X: -1.64, Z: 11.3, height: 1.62, at: 0.3, look: standingLook({ dress: true, hem: 0.35, outfit: 'dusty', hair: 'bob', hairColor: 'blond', pose: 'clap', clapPhase: -0.1 }) },
    { X: 1.3, Z: 12.5, height: 1.74, at: 0.25, look: standingLook({ outfit: 'beige', hair: 'short', hairColor: 'grey', pose: 'clap', clapPhase: -0.33, tie: 'burgundy' }) },
    { X: 1.84, Z: 11.3, height: 1.64, at: 0.4, look: standingLook({ dress: true, hem: 0.3, outfit: 'burgundy', hair: 'long', hairColor: 'dark', pose: 'clap', clapPhase: -0.45 }) },
    { X: -1.1, Z: 9.1, height: 1.8, at: 0.55, look: standingLook({ outfit: 'navy', hair: 'short', hairColor: 'brown', pose: 'clap', clapPhase: -0.27, tie: 'blush' }) },
    { X: 1.3, Z: 9.1, height: 1.77, at: 0.6, look: standingLook({ outfit: 'olive', hair: 'short', hairColor: 'dark', pose: 'clap', clapPhase: -0.05, tie: 'cream' }) },
    { X: -1.64, Z: 7.75, height: 1.64, at: 0.75, look: standingLook({ dress: true, hem: 0.3, outfit: 'mustard', hair: 'long', hairColor: 'dark', pose: 'hold', holding: 'toddler' }) },
    { X: 1.84, Z: 7.75, height: 1.68, at: 0.8, look: standingLook({ dress: true, hem: 0.32, outfit: 'olive', hair: 'curls', hairColor: 'red', pose: 'phone', holding: 'phone' }) },
  ].map((spec, index) => person({ ...spec, seed: seed + 100 + index }))
  const couple = person({ X: -0.26, Z: 7.4, at: 0.9, seed: seed + 200, scale: false, speed: 1000, within: 2.1, look: { kind: 'celebrating' } })
  const figures = sorted([...party(seed, { at: 0, clapping: true }), ...guests, couple])

  // Petals in the air over them, each drifting down on its own path, tumbling as it falls.
  const rand = randomFrom(seed, 1 << 16)
  const petals = Array.from({ length: 34 }, (_, index) => ({
    x: r2(between(rand, 1360, 2120)),
    y: r2(between(rand, 500, 700)),
    fall: r2(between(rand, 230, 380)),
    drift: r2(between(rand, -70, 50)),
    sway: r2(between(rand, 8, 22)),
    size: r2(between(rand, 15, 23)),
    period: r2(between(rand, 7.5, 12)),
    delay: r2(between(rand, 0, 12)),
    tint: index % 3 === 0 ? 'white' : 'blush',
  }))
  return { id: 'celebration', figures, petals, life: drawnBy(figures) }
}

/**
 * A lantern on the grass, in metres from its foot: its glass (half its width,
 * from, to, and the bar across it), its roof (half its width at its eaves and
 * at its top, from, to), the ring on top, the candle inside, and where its
 * flame burns. The two at the arbour are `big` times the size.
 */
export const LANTERN = {
  glass: { half: 0.075, from: 0.02, to: 0.25, bar: 0.13 },
  roof: { half: [0.095, 0.05], from: 0.25, to: 0.31 },
  ring: { h: 0.345, r: 0.03 },
  candle: { half: 0.018, from: 0.03, to: 0.09 },
  flame: 0.12,
  big: 1.5,
}

/**
 * Golden hour: the guests gone in to dinner and the chairs empty, the lanterns
 * along the aisle lit, the two of them alone at its end, holding each other
 * and swaying, her veil lifting in the evening air, while the peak glows.
 */
function golden(seed) {
  const couple = person({
    X: -0.16,
    Z: 12.9,
    at: 0.3,
    seed: seed + 1,
    scale: false,
    speed: 900,
    sway: { a: 1.1, p: 6.5, pd: 0 },
    within: 1.5,
    look: { kind: 'behind', embrace: true },
  })
  const lanterns = []
  const places = [...ROWS.flatMap((Z) => [[AISLE.x - AISLE.half + 0.12, Z + 0.55], [AISLE.x + AISLE.half - 0.12, Z + 0.55]]), [-1.25, ARBOUR_Z - 0.3], [1.45, ARBOUR_Z - 0.3]]
  places.forEach(([X, Z], index) => {
    const big = index >= ROWS.length * 2
    const size = big ? LANTERN.big : 1
    const [x, y] = project(X, Z)
    const at = 0.1 + (1 - (Z - 6) / 10) * 0.6 + (index % 2) * 0.05
    const pen = figurePen({ x, y, k: unitsAt(Z) * (big ? 1.5 : 1), at, rand: random(seed + 10 + index), speed: 700 })
    const { glass, roof, ring, candle } = LANTERN
    pen.shape([[-glass.half, glass.from], [glass.half, glass.from], [glass.half, glass.to], [-glass.half, glass.to]], { color: 'var(--wd-glass)', width: 0.6, smooth: false })
    pen.line([[-glass.half, glass.bar], [glass.half, glass.bar]], { width: 0.35, opacity: 0.4 })
    pen.line([[0, glass.from], [0, glass.to]], { width: 0.35, opacity: 0.35 })
    pen.shape([[-roof.half[0], roof.from], [roof.half[0], roof.from], [roof.half[1], roof.to], [-roof.half[1], roof.to]], { color: C.suit, width: 0.55, smooth: false })
    pen.line(oval([0, ring.h], ring.r, ring.r, 0, 9), { closed: true, width: 0.45, opacity: 0.7 })
    pen.shape([[-candle.half, candle.from], [candle.half, candle.from], [candle.half, candle.to], [-candle.half, candle.to]], { color: C.cream, width: 0.35, smooth: false })
    const [fx, fy] = project(X, Z, LANTERN.flame * (big ? 1.5 : 1))
    lanterns.push({
      ...pen.finish({ pad: 4, within: 0.45 }),
      Z,
      slot: slotOf(Z),
      flame: { x: r2(fx), y: r2(fy), size: r2(unitsAt(Z) * (big ? 1.5 : 1) * 0.9), period: r2(1.6 + (index % 5) * 0.37), delay: r2(-index * 0.53) },
      place: { X, Z, height: size, scale: true, at },
      look: { kind: 'lantern', big },
    })
  })
  const figures = sorted([couple, ...lanterns])
  const rand = randomFrom(seed, 1 << 16)
  const motes = Array.from({ length: 18 }, () => ({
    x: r2(between(rand, 1300, 2300)),
    y: r2(between(rand, 600, 980)),
    size: r2(between(rand, 1.8, 3.2)),
    wander: r2(between(rand, 12, 30)),
    period: r2(between(rand, 9, 15)),
    blink: r2(between(rand, 3, 6)),
    delay: r2(between(rand, 0, 10)),
  }))
  return { id: 'golden', figures, motes, flames: lanterns.map((lantern) => ({ ...lantern.flame, at: lantern.wash })), life: drawnBy(figures) }
}

/**
 * The vows, seen from the back rows: the guests seated, the officiant at the
 * arbour with the couple before him hand in hand, now and then leaning in to
 * each other, the wedding party either side.
 */
function vows(seed) {
  const rand = randomFrom(seed, 1 << 16)
  const outfits = ['navy', 'dusty', 'beige', 'burgundy', 'olive', 'cream', 'rose', 'mustard', 'grey', 'suit']
  const hairs = ['dark', 'brown', 'blond', 'grey', 'red']
  const guests = []
  ROWS.forEach((Z, row) => {
    for (const side of ['left', 'right']) {
      SEATS[side].slice(0, 3).forEach((X, j) => {
        if (rand() > (j === 0 ? 0.92 : 0.62)) return
        const woman = rand() < 0.55
        const index = guests.length
        guests.push(
          person({
            X,
            Z: Z + 0.12,
            height: woman ? between(rand, 1.58, 1.7) : between(rand, 1.72, 1.86),
            at: 0.1 + (1 - row / ROWS.length) * 0.5 + between(rand, 0, 0.2),
            seed: seed + 300 + index,
            within: 0.45,
            // Chosen after the height and the moment they are drawn, as they always have been, so each guest is who they were.
            look: {
              kind: 'seated',
              outfit: outfits[Math.floor(rand() * outfits.length)],
              hair: woman ? ['long', 'bun', 'bob'][Math.floor(rand() * 3)] : 'short',
              hairColor: hairs[Math.floor(rand() * hairs.length)],
              narrow: woman,
              sunhat: woman && rand() < 0.12,
              tilt: rand() < 0.3 ? r2(between(rand, 4, 8) * (rand() < 0.5 ? -1 : 1)) : 0,
              phase: r2(-between(rand, 0, 7)),
            },
          }),
        )
      })
    }
  })
  const officiant = person({
    X: AISLE.x + 0.02,
    Z: 16.1,
    height: 1.76,
    at: 0.2,
    seed: seed + 2,
    sway: { a: 0.5, p: 7, pd: -3 },
    look: standingLook({ outfit: 'navy', hair: 'short', hairColor: 'grey', pose: 'book', tie: 'sage', holding: 'book' }),
  })
  const couple = person({ X: -0.22, Z: 14.4, at: 0.7, seed: seed + 3, scale: false, within: 1.4, look: { kind: 'behind', embrace: false } })
  const figures = sorted([...party(seed + 50, { at: 0.05, clapping: false }), officiant, couple, ...guests])
  return { id: 'vows', figures, life: drawnBy(figures) }
}

/* ── the scene ───────────────────────────────────────────────────────────── */

let wedding = null

/**
 * The drawing, built once and kept for the visit: the same one for everything
 * that shows it or sounds it (WeddingSketch, useWeddingSound). With `build`
 * false, only if it already is.
 */
export function builtWedding(build = true) {
  if (!wedding && build) wedding = buildWedding()
  return wedding
}

/**
 * The whole drawing: the landscape and the ceremony's setting, drawn once,
 * and the three moments that take turns in it.
 */
export function buildWedding(seed = 5309, pace = 0.69) {
  const rand = random(seed)
  const forest = buildForest(rand, {
    x0: -40, x1: 2440, baseAt: edgeAt, heights: [24, 54], spacing: [5, 9.5], depth: 22,
    at: TIMING.forest, speed: 1600, width: 0.78, opacity: 0.64, shade: 0.48, fade: 46, weight: (x) => lerp(0.45, 1, smoothstep(500, 1400, x)),
  })
  const treeline = heightTable(forest.tips.map(({ x, y }) => [x, y]))
  const peak = buildPeak(randomFrom(seed, 1 << 17), { ...PEAK, at: TIMING.peak, hiddenAt: (x) => treeline(x) - 4 })
  const far = buildRange(randomFrom(seed, 1 << 18), {
    ...FAR_RANGE, at: TIMING.far, span: 0.8, color: FAR, hiddenAt: (x) => Math.min(x > 1010 ? peak.ridge(x) : Infinity, edgeAt(x) - 24),
  })
  const hill = buildRange(randomFrom(seed, 1 << 19), {
    ...HILL, at: TIMING.far + 0.5, span: 0.9, color: FAR, hiddenAt: (x) => edgeAt(x) - 24,
  })

  // The meadow, the aisle up it to the arbour, and grass in the foreground either side.
  const meadowTop = sample(-40, 2440, 40, (x) => edgeAt(x) + 14)
  const ground = randomFrom(seed, 1 << 20)
  const aisle = [project(AISLE.x - AISLE.half, ARBOUR_Z - 0.4), project(AISLE.x + AISLE.half, ARBOUR_Z - 0.4), project(AISLE.x + AISLE.half, RUNNER_FROM), project(AISLE.x - AISLE.half, RUNNER_FROM)]
  const aisleAt = (y) => {
    const Z = (CAMERA.focal * CAMERA.eye) / Math.max(1, y - CAMERA.horizon)
    return [project(AISLE.x - AISLE.half, Z)[0], project(AISLE.x + AISLE.half, Z)[0]]
  }
  const inAisle = (x, y) => {
    const [l, r] = aisleAt(y)
    return x > l - 16 && x < r + 16
  }
  const edges = [-1, 1].flatMap((side) => {
    const X = AISLE.x + side * AISLE.half
    const points = []
    for (let Z = ARBOUR_Z - 0.4; Z > RUNNER_FROM; Z -= 0.3) points.push(project(X, Z))
    return pieces(tremor(points, ground, { step: 12, amount: 0.6 }), ground, [30, 90], [6, 16]).map((piece) =>
      stroke(line(piece), { width: 0.5, opacity: 0.34, at: TIMING.meadow + 0.2 + (piece[0][1] - 840) / 500, dur: 0.4 }),
    )
  })
  // Petals strewn on the runner (and where each lies, for the 3D view).
  let strewn = ''
  const petalsDown = []
  for (let k = 0; k < 70; k += 1) {
    const Z = between(ground, 4.2, ARBOUR_Z - 0.6)
    const X = AISLE.x + between(ground, -AISLE.half, AISLE.half) * 0.92
    const [x, y] = project(X, Z)
    const s = unitsAt(Z) * 0.03
    strewn += `M${Math.round(x)} ${Math.round(y)}q${round(s)} ${round(-s * 0.6)} ${round(s * 2)} 0q${round(-s)} ${round(s * 0.6)} ${round(-s * 2)} 0`
    petalsDown.push([Math.round(X * 1000) / 1000, Math.round(Z * 1000) / 1000])
  }
  const tufts = grass(ground, { count: 110, x0: 900, x1: 2440, top: () => 990, at: TIMING.meadow + 0.6, clear: inAisle, scale: 1.1 })
  const sideTufts = grass(ground, { count: 50, x0: -40, x1: 900, top: (x) => edgeAt(x) + 20, at: TIMING.meadow + 0.4, scale: 0.8 })

  const arbour = buildArbour(seed + 7)
  const rows = buildChairs(seed + 11)
  const rest = randomFrom(seed, 1 << 21)
  const life = TIMING.life

  return {
    id: 'wedding',
    focus: { x: 1720, y: 640 },
    glow: { x: 1480, y: -320, w: 1300, h: 920 },
    planes: [
      {
        layer: 'far',
        className: 'wd-plane-far',
        items: [
          { type: 'paper', d: far.fill },
          { type: 'gradient', d: far.fill, stops: [[0.25, 'var(--sk-wash-far)', 0], [0.75, 'var(--sk-wash-far)', 0.2]], to: [0, 1], at: TIMING.washes - 0.4, dur: 2.2 },
          { type: 'strokes', list: far.strokes },
        ],
      },
      {
        layer: 'range',
        className: 'wd-plane-peak',
        items: [
          { type: 'paper', d: peak.fill },
          { type: 'gradient', d: peak.fill, stops: [[0.2, 'var(--sk-wash-rock)', 0], [0.85, 'var(--sk-wash-rock)', 0.22]], to: [0, 1], at: TIMING.washes, dur: 2.2 },
          { type: 'strokes', list: peak.strokes },
        ],
      },
      {
        layer: 'hill',
        className: 'wd-plane-hill',
        items: [
          { type: 'paper', d: hill.fill },
          { type: 'gradient', d: hill.fill, stops: [[0.2, 'var(--sk-wash-far)', 0], [0.8, 'var(--sk-wash-far)', 0.24]], to: [0, 1], at: TIMING.washes - 0.2, dur: 2.2 },
          { type: 'strokes', list: hill.strokes },
        ],
      },
    ],
    peakFill: peak.fill,
    forest: {
      className: 'wd-plane-forest',
      items: [{ type: 'paper', d: forest.fill }, { type: 'wash', d: forest.fill, color: 'var(--sk-wash-forest)', opacity: 0.17, at: TIMING.washes, dur: 2 }, { type: 'strokes', list: forest.strokes }],
    },
    meadow: {
      className: 'wd-plane-meadow',
      items: [
        { type: 'paper', d: area(meadowTop, VIEW_H + 60) },
        { type: 'gradient', d: area(meadowTop, VIEW_H + 60), stops: [[0, 'var(--wd-meadow)', 0.1], [1, 'var(--wd-meadow)', 0.24]], to: [0, 1], at: TIMING.washes, dur: 2.2 },
        { type: 'wash', d: `${line(aisle)}Z`, color: 'var(--wd-runner)', opacity: 0.85, at: TIMING.washes + 0.2, dur: 1.8 },
        { type: 'strokes', list: [...edges, stroke(strewn, { width: 0.5, opacity: 0.4, at: TIMING.meadow + 0.8, dur: 0.8, color: 'var(--wd-petal-line)' }), tufts, sideTufts] },
      ],
    },
    mist: [
      { x: 1500, y: edgeAt(1500) + 6, w: 2000, h: 50, opacity: 0.58, drift: 70, period: 42 },
      { x: 2000, y: 560, w: 900, h: 60, opacity: 0.4, drift: 90, period: 54 },
    ],
    clouds: {
      behind: [
        buildCloud(rest, {
          id: 'shoulder',
          top: towers(1960, 2430, 238, [[0.14, 40, 0.16], [0.38, 72, 0.22], [0.66, 54, 0.2], [0.9, 34, 0.14]]),
          base: 238, size: [12, 28], drift: 36, period: 76, start: TIMING.clouds,
        }),
        buildCloud(rest, {
          id: 'west',
          top: towers(520, 880, 330, [[0.25, 30, 0.22], [0.55, 46, 0.24], [0.82, 26, 0.16]]),
          base: 330, size: [10, 22], drift: 60, period: 90, start: TIMING.clouds + 0.4,
        }),
      ],
      front: [
        buildCloud(rest, {
          id: 'flank',
          top: towers(1270, 1600, 424, [[0.2, 34, 0.2], [0.46, 60, 0.24], [0.76, 42, 0.2]]),
          base: 424, size: [11, 24], drift: 44, period: 64, start: TIMING.clouds + 0.3,
        }),
        buildStreak(rest, { id: 'summit', x0: 1640, x1: 2080, y: 196, rows: 2, drift: 40, period: 70, start: TIMING.clouds + 0.6 }),
      ],
    },
    trees: buildSpruces(
      randomFrom(seed, 1 << 22),
      SPRUCES.map((tree, index) => ({ ...tree, at: TIMING.trees + [0, 0.15, 0.1][index] })),
    ),
    birds: buildBirds(rest, [
      { x: 1380, y: 360, size: 16, speed: 30, members: [[0, 0], [-26, 10], [-50, 20]] },
      { x: 2140, y: 130, size: 12, speed: 24, members: [[0, 0], [-20, 8]] },
    ], pace, life),
    stars: buildStars(rest, 40, (x) => Math.min(far.ridge(x), x > 1010 ? peak.ridge(x) : Infinity, hill.ridge(x))),
    arbour,
    rows,
    moments: {
      celebration: celebration(seed + 1000),
      golden: golden(seed + 2000),
      vows: vows(seed + 3000),
    },
    // What the 3D view needs of the land, as the pen drew it: the skylines (in the drawing's units), the snow in the
    // peak's gullies, the forest's spires along the meadow (where each tip is, and how steep its flanks), and where
    // each petal lies on the runner (in metres).
    land: {
      peak: peak.outline.map(([x, y]) => [r2(x), r2(y)]),
      summit: peak.peak.map(r2),
      gullies: peak.chutes.map(({ x, y, length, width, lean }) => ({ x, y: r2(y), length, width, lean })),
      far: far.outline.map(([x, y]) => [r2(x), r2(y)]),
      hill: hill.outline.map(([x, y]) => [r2(x), r2(y)]),
      forest: forest.tips.map(({ x, y, k }) => [r2(x), r2(y), r2(k)]),
      strewn: petalsDown,
    },
  }
}

/** Every pencil stroke in the drawing's own planes and its setting: to time it, and to test it. */
export function strokesOf(scene) {
  const itemsOf = (items) => items.flatMap((item) => (item.type === 'strokes' ? item.list : item.type === 'stroke' ? [item] : []))
  return [
    ...scene.planes.flatMap((plane) => itemsOf(plane.items)),
    ...itemsOf(scene.forest.items),
    ...itemsOf(scene.meadow.items),
    ...[...scene.clouds.behind, ...scene.clouds.front].flatMap((cloud) => cloud.strokes),
    ...scene.trees.flatMap((tree) => tree.strokes),
    ...itemsOf(scene.arbour.body),
    ...scene.arbour.parts.flatMap((part) => itemsOf(part.items)),
    ...scene.rows.flatMap((row) => [...itemsOf(row.items), ...row.decor.flatMap((decor) => itemsOf(decor.body))]),
  ]
}

/** Every stroke of one moment's people (and what they carry), timed from when the moment comes in. */
export function momentStrokes(moment) {
  const itemsOf = (items) => items.filter((item) => item.type === 'stroke')
  return moment.figures.flatMap((figure) => [...itemsOf(figure.body), ...figure.parts.flatMap((part) => itemsOf(part.items))])
}
