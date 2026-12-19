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
import { C, celebratingCouple, coupleFromBehind, figurePen, heldBook, heldPhone, heldPosy, oval, posy, seated, standing, toddler } from './weddingFigures'

const FAR = 'var(--sk-distant)'
const WOOD = 'var(--wd-wood)'
const CHAIR = 'var(--wd-chair)'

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

/** The aisle: its middle, how wide it is, and where the arbour stands at its end. */
const AISLE = { x: 0.1, half: 0.72 }
const ARBOUR_Z = 15.2
/** The rows of chairs, nearest first, and each one's chairs across from the aisle (their middles, in metres). */
const ROWS = [6.2, 7.4, 8.6, 9.8, 11, 12.2, 13.4]
const SEATS = { left: [-1.1, -1.64, -2.18, -2.72, -3.26], right: [1.3, 1.84, 2.38, 2.92, 3.46] }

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
  const DIP = -0.2
  const BED = 50
  const warp = (x, y) => 0.55 * noise(x / 260, y / 260) + 0.2 * noise(x / 90 + 7, y / 90)
  const bedding = (x, y) => (y - DIP * x) / BED + warp(x, y)
  // How much of each bed is snow lying on its ledge: more the higher it lies.
  const ledge = (y) => lerp(0.16, 0.42, smoothstep(640, 200, y))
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
 * The arbour at the end of the aisle: two posts and a beam of rough timber,
 * braced at the corners, a garland of greenery along the beam with white and
 * blush flowers gathered at its corners, and a long trail of it hanging down
 * the left post, stirring in the breeze.
 */
function buildArbour(seed) {
  const rand = random(seed)
  const [x, y] = project(AISLE.x, ARBOUR_Z)
  const pen = figurePen({ x, y, k: unitsAt(ARBOUR_Z), at: TIMING.arbour, rand, speed: 800 })
  for (const side of [-1, 1]) {
    const post = [[side * 0.95, 0], [side * 1.08, 0], [side * 1.08, 2.36], [side * 0.95, 2.36]]
    pen.shape(post, { color: WOOD, width: 0.75, smooth: false })
    pen.hatch(post, { angle: Math.PI / 2, gap: 2.4, opacity: 0.32, smooth: false, inset: 0.04 })
    pen.shape([[side * 0.95, 2.0], [side * 0.95, 2.1], [side * 0.68, 2.31], [side * 0.56, 2.31]], { color: WOOD, width: 0.6, smooth: false })
  }
  const beam = [[-1.34, 2.3], [1.34, 2.3], [1.36, 2.45], [-1.36, 2.45]]
  pen.shape(beam, { color: WOOD, width: 0.8, smooth: false })
  pen.hatch(beam, { angle: 0.03, gap: 2.4, opacity: 0.28, smooth: false, inset: 0.03 })
  for (const rx of [-1.14, -0.57, 0, 0.57, 1.14]) pen.shape([[rx - 0.05, 2.45], [rx + 0.05, 2.45], [rx + 0.05, 2.54], [rx - 0.05, 2.54]], { color: WOOD, width: 0.55, smooth: false })

  // The garland along the beam, heaviest at the left corner, and the flowers gathered at its corners.
  garland(pen, sample(-1.3, 1.05, 0.05, (gx) => 2.38 + 0.04 * Math.sin(gx * 3.1)), { count: 52, size: 0.12 })
  posy(pen, [-1.0, 2.36], 0.2, { blooms: 9, leaves: 12, tint: 0.4 })
  posy(pen, [-0.62, 2.42], 0.11, { blooms: 5, leaves: 6, tint: 0.3 })
  posy(pen, [0.86, 2.4], 0.13, { blooms: 6, leaves: 8, tint: 0.45 })

  // The trail hanging down the left post, swaying a little from where it hangs.
  pen.part({ id: 'trail', pivot: [-1.0, 2.3], anim: 'sway', a: 1.4, p: 5.6 })
  const trail = Array.from({ length: 26 }, (_, index) => [-1.0 - 0.06 * Math.sin((index / 25) * 2.9) - 0.02 * (index / 25), lerp(2.28, 1.05, index / 25)])
  garland(pen, trail, { count: 30, size: 0.1 })
  pen.rest()
  return pen.finish({ pad: 8, id: 'arbour', within: 1.5 })
}

/**
 * One white folding chair, its back to us: its back a broad panel of slats
 * between two uprights that run down into its back legs, the seat behind it
 * and its front legs. `fill` paints it white and `outline` is its pencil
 * line; `box` is where it lies in the drawing.
 */
function chair(X, Z, rand) {
  const p = (dx, h, dz = 0) => project(X + dx, Z + dz, h)
  const quads = [
    [p(-0.21, 0.45, 0.03), p(0.21, 0.45, 0.03), p(0.2, 0.45, 0.4), p(-0.2, 0.45, 0.4)],
    [p(-0.19, 0, 0.38), p(-0.17, 0, 0.38), p(-0.17, 0.45, 0.38), p(-0.19, 0.45, 0.38)],
    [p(0.17, 0, 0.38), p(0.19, 0, 0.38), p(0.19, 0.45, 0.38), p(0.17, 0.45, 0.38)],
    [p(-0.215, 0), p(-0.183, 0), p(-0.183, 0.92), p(-0.215, 0.92)],
    [p(0.183, 0), p(0.215, 0), p(0.215, 0.92), p(0.183, 0.92)],
    [p(-0.2, 0.55), p(0.2, 0.55), p(0.218, 0.92), p(-0.218, 0.92)],
  ]
  const fill = quads.map((quad) => `${line(quad)}Z`).join('')
  const jitter = (point) => [point[0] + between(rand, -0.25, 0.25), point[1] + between(rand, -0.25, 0.25)]
  const slats = [-0.066, 0.066].map((dx) => line([p(dx, 0.6), p(dx, 0.86)])).join('')
  const outline = quads.map((quad) => `${line(quad.map(jitter))}Z`).join('') + line([p(-0.183, 0.16), p(0.183, 0.16)]) + slats
  const xs = quads.flat().map(([x]) => x)
  const ys = quads.flat().map(([, y]) => y)
  const box = { x: Math.min(...xs) - 2, y: Math.min(...ys) - 2, w: Math.max(...xs) - Math.min(...xs) + 4, h: Math.max(...ys) - Math.min(...ys) + 4 }
  return { X, Z, fill, outline, box }
}

/**
 * The tulle tied to the chair at the end of a row, on the aisle: a bow at the
 * top of its upright, two long tails hanging to the grass, and a posy of white
 * flowers at the knot.
 */
function tulle(X, Z, side, seed, at) {
  const [x, y] = project(X, Z)
  const pen = figurePen({ x, y, k: unitsAt(Z), at, rand: random(seed), speed: 900 })
  const tails = [[0.0, 0.86], [-0.05 * side, 0.6], [-0.03 * side, 0.3], [-0.08 * side, 0.12], [0.02 * side, 0.1], [0.04 * side, 0.32], [0.05 * side, 0.62], [0.02 * side, 0.86]]
  pen.fill(tails, C.veil, { opacity: 0.72 })
  pen.line(tails, { closed: true, width: 0.45, opacity: 0.42 })
  for (const dir of [-1, 1]) {
    const loop = oval([dir * 0.06, 0.885], 0.065, 0.035, dir * 0.3, 9)
    pen.fill(loop, C.veil, { opacity: 0.8 })
    pen.line(loop, { closed: true, width: 0.45, opacity: 0.45 })
  }
  // The flowers at the knot, where they are near enough to be made out.
  if (Z < 10) posy(pen, [0.0, 0.88], 0.06, { blooms: 4, leaves: 5, tint: 0.2 })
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
        items.push({ type: 'fill', d: outer.map((seat) => seat.fill).join(''), color: CHAIR, opacity: 0.6, at: at + 0.2, dur: 0.5 })
        items.push({ type: 'stroke', ...stroke(outer.map((seat) => seat.outline).join(''), { width: 0.5, opacity: lerp(0.22, 0.32, near), at: at + 0.2, dur: 0.55 }) })
      }
      if (inner.length) {
        items.push({ type: 'fill', d: inner.map((seat) => seat.fill).join(''), color: CHAIR, opacity: 1, at, dur: 0.5 })
        items.push({ type: 'stroke', ...stroke(inner.map((seat) => seat.outline).join(''), { width: 0.55, opacity: lerp(0.4, 0.7, near), at, dur: 0.55 }) })
      }
    }
    const decor = [
      tulle(SEATS.left[0] + 0.2, Z, -1, seed + index * 2 + 1, at + 0.35),
      tulle(SEATS.right[0] - 0.2, Z, 1, seed + index * 2 + 2, at + 0.4),
    ]
    return { Z, items, decor }
  })
  return rows
}

/* ── people ──────────────────────────────────────────────────────────────── */

/**
 * Someone at `X` across and `Z` along the meadow, `height` metres tall, drawn
 * by `draw` from beat `at`. Figures are drawn for someone 1.7 m tall and
 * scaled; the couple in true metres (`scale: false`). `sway` sets the whole
 * figure swaying a little from its feet.
 */
function person({ X, Z, height = 1.7, at, seed, draw, scale = true, sway, speed = 900, within = 0.9 }) {
  const [x, y] = project(X, Z)
  const k = unitsAt(Z) * (scale ? height / 1.7 : 1)
  const pen = figurePen({ x, y, k, at, rand: random(seed), speed })
  draw(pen)
  const figure = pen.finish({ pad: 6, within })
  return { ...figure, Z, slot: slotOf(Z), feet: [round(x), round(y)], ...(sway ? { sway } : {}) }
}


/** The wedding party at the arbour: bridesmaids in sage on the left with their posies, groomsmen in grey and fedoras on the right. */
function party(seed, { at, clapping }) {
  const bridesmaids = [
    { X: -1.5, hair: 'bun', hairColor: C.hair.brown },
    { X: -2.05, hair: 'long', hairColor: C.hair.blond },
    { X: -2.6, hair: 'bun', hairColor: C.hair.dark },
  ].map((spec, index) =>
    person({
      X: spec.X,
      Z: 15.5,
      height: 1.66 - index * 0.03,
      at: at + index * 0.12,
      seed: seed + index,
      sway: { a: 0.7, p: 6 + index * 0.8, pd: -index * 1.9 },
      draw: (pen) => {
        standing(pen, { dress: true, hem: 0.03, outfit: C.sage, hair: spec.hair, hairColor: spec.hairColor, pose: 'posy' })
        heldPosy(pen)
      },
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
      draw: (pen) => standing(pen, { outfit: C.grey, hair: 'short', hairColor: index === 2 ? C.hair.blond : C.hair.dark, hat: true, pose: clapping ? 'clap' : 'rest', clapPhase: -index * 0.21, tie: C.sage }),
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
    { X: -1.64, Z: 11.3, height: 1.62, at: 0.3, draw: (pen) => standing(pen, { dress: true, hem: 0.35, outfit: C.dusty, hair: 'bob', hairColor: C.hair.blond, pose: 'clap', clapPhase: -0.1 }) },
    { X: 1.3, Z: 12.5, height: 1.74, at: 0.25, draw: (pen) => standing(pen, { outfit: C.beige, hair: 'short', hairColor: C.hair.grey, pose: 'clap', clapPhase: -0.33, tie: C.burgundy }) },
    { X: 1.84, Z: 11.3, height: 1.64, at: 0.4, draw: (pen) => standing(pen, { dress: true, hem: 0.3, outfit: C.burgundy, hair: 'long', hairColor: C.hair.dark, pose: 'clap', clapPhase: -0.45 }) },
    { X: -1.1, Z: 9.1, height: 1.8, at: 0.55, draw: (pen) => standing(pen, { outfit: C.navy, hair: 'short', hairColor: C.hair.brown, pose: 'clap', clapPhase: -0.27, tie: C.blush }) },
    { X: 1.3, Z: 9.1, height: 1.77, at: 0.6, draw: (pen) => standing(pen, { outfit: C.olive, hair: 'short', hairColor: C.hair.dark, pose: 'clap', clapPhase: -0.05, tie: C.cream }) },
    {
      X: -1.64,
      Z: 7.75,
      height: 1.64,
      at: 0.75,
      draw: (pen) => {
        standing(pen, { dress: true, hem: 0.3, outfit: C.mustard, hair: 'long', hairColor: C.hair.dark, pose: 'hold' })
        toddler(pen)
      },
    },
    {
      X: 1.84,
      Z: 7.75,
      height: 1.68,
      at: 0.8,
      draw: (pen) => {
        standing(pen, { dress: true, hem: 0.32, outfit: C.olive, hair: 'curls', hairColor: C.hair.red, pose: 'phone' })
        heldPhone(pen)
      },
    },
  ].map((spec, index) => person({ ...spec, seed: seed + 100 + index }))
  const couple = person({ X: -0.26, Z: 7.4, at: 0.9, seed: seed + 200, scale: false, speed: 1000, within: 2.1, draw: (pen) => celebratingCouple(pen) })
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
    draw: (pen) => coupleFromBehind(pen, { embrace: true }),
  })
  const lanterns = []
  const places = [...ROWS.flatMap((Z) => [[AISLE.x - AISLE.half + 0.12, Z + 0.55], [AISLE.x + AISLE.half - 0.12, Z + 0.55]]), [-1.25, ARBOUR_Z - 0.3], [1.45, ARBOUR_Z - 0.3]]
  places.forEach(([X, Z], index) => {
    const big = index >= ROWS.length * 2
    const [x, y] = project(X, Z)
    const pen = figurePen({ x, y, k: unitsAt(Z) * (big ? 1.5 : 1), at: 0.1 + (1 - (Z - 6) / 10) * 0.6 + (index % 2) * 0.05, rand: random(seed + 10 + index), speed: 700 })
    pen.shape([[-0.075, 0.02], [0.075, 0.02], [0.075, 0.25], [-0.075, 0.25]], { color: 'var(--wd-glass)', width: 0.6, smooth: false })
    pen.line([[-0.075, 0.13], [0.075, 0.13]], { width: 0.35, opacity: 0.4 })
    pen.line([[0, 0.02], [0, 0.25]], { width: 0.35, opacity: 0.35 })
    pen.shape([[-0.095, 0.25], [0.095, 0.25], [0.05, 0.31], [-0.05, 0.31]], { color: C.suit, width: 0.55, smooth: false })
    pen.line(oval([0, 0.345], 0.03, 0.03, 0, 9), { closed: true, width: 0.45, opacity: 0.7 })
    pen.shape([[-0.018, 0.03], [0.018, 0.03], [0.018, 0.09], [-0.018, 0.09]], { color: C.cream, width: 0.35, smooth: false })
    const [fx, fy] = project(X, Z, 0.12 * (big ? 1.5 : 1))
    lanterns.push({ ...pen.finish({ pad: 4, within: 0.45 }), Z, slot: slotOf(Z), flame: { x: r2(fx), y: r2(fy), size: r2(unitsAt(Z) * (big ? 1.5 : 1) * 0.9), period: r2(1.6 + (index % 5) * 0.37), delay: r2(-index * 0.53) } })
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
  const outfits = [C.navy, C.dusty, C.beige, C.burgundy, C.olive, C.cream, C.rose, C.mustard, C.grey, C.suit]
  const hairs = [C.hair.dark, C.hair.brown, C.hair.blond, C.hair.grey, C.hair.red]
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
            draw: (pen) =>
              seated(pen, {
                outfit: outfits[Math.floor(rand() * outfits.length)],
                hair: woman ? ['long', 'bun', 'bob'][Math.floor(rand() * 3)] : 'short',
                hairColor: hairs[Math.floor(rand() * hairs.length)],
                narrow: woman,
                sunhat: woman && rand() < 0.12,
                tilt: rand() < 0.3 ? r2(between(rand, 4, 8) * (rand() < 0.5 ? -1 : 1)) : 0,
                phase: r2(-between(rand, 0, 7)),
              }),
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
    draw: (pen) => {
      standing(pen, { outfit: C.navy, hair: 'short', hairColor: C.hair.grey, pose: 'book', tie: C.sage })
      heldBook(pen)
    },
  })
  const couple = person({ X: -0.22, Z: 14.4, at: 0.7, seed: seed + 3, scale: false, within: 1.4, draw: (pen) => coupleFromBehind(pen, { embrace: false }) })
  const figures = sorted([...party(seed + 50, { at: 0.05, clapping: false }), officiant, couple, ...guests])
  return { id: 'vows', figures, life: drawnBy(figures) }
}

/* ── the scene ───────────────────────────────────────────────────────────── */

/**
 * The whole drawing: the landscape and the ceremony's setting, drawn once,
 * and the three moments that take turns in it.
 */
export function buildWedding(seed = 5309, pace = 0.69) {
  const rand = random(seed)
  const edgeAt = (x) => 734 + 5 * Math.sin(x / 160) + 3 * Math.sin(x / 47 + 1)
  const forest = buildForest(rand, {
    x0: -40, x1: 2440, baseAt: edgeAt, heights: [24, 54], spacing: [5, 9.5], depth: 22,
    at: TIMING.forest, speed: 1600, width: 0.78, opacity: 0.64, shade: 0.48, fade: 46, weight: (x) => lerp(0.45, 1, smoothstep(500, 1400, x)),
  })
  const treeline = heightTable(forest.tips.map(({ x, y }) => [x, y]))
  const peak = buildPeak(randomFrom(seed, 1 << 17), {
    // Stepped as layered rock weathers: a run along a bed, then a step of cliff, up to the summit block; its east face steep.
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
    at: TIMING.peak,
    seed: 61,
    hiddenAt: (x) => treeline(x) - 4,
  })
  const far = buildRange(randomFrom(seed, 1 << 18), {
    points: [[-40, 598], [180, 568], [380, 592], [580, 548], [780, 568], [960, 534], [1110, 566], [1260, 612]],
    foot: 760, at: TIMING.far, span: 0.8, strength: 0.24, color: FAR, seed: 63, hiddenAt: (x) => Math.min(x > 1010 ? peak.ridge(x) : Infinity, edgeAt(x) - 24),
  })
  const hill = buildRange(randomFrom(seed, 1 << 19), {
    points: [[-40, 668], [220, 646], [440, 656], [660, 624], [880, 636], [1060, 616], [1210, 652], [1320, 700]],
    foot: 760, at: TIMING.far + 0.5, span: 0.9, strength: 0.42, snow: 0.3, color: FAR, seed: 65, hiddenAt: (x) => edgeAt(x) - 24,
  })

  // The meadow, the aisle up it to the arbour, and grass in the foreground either side.
  const meadowTop = sample(-40, 2440, 40, (x) => edgeAt(x) + 14)
  const ground = randomFrom(seed, 1 << 20)
  const aisle = [project(AISLE.x - AISLE.half, ARBOUR_Z - 0.4), project(AISLE.x + AISLE.half, ARBOUR_Z - 0.4), project(AISLE.x + AISLE.half, 3.9), project(AISLE.x - AISLE.half, 3.9)]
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
    for (let Z = ARBOUR_Z - 0.4; Z > 3.9; Z -= 0.3) points.push(project(X, Z))
    return pieces(tremor(points, ground, { step: 12, amount: 0.6 }), ground, [30, 90], [6, 16]).map((piece) =>
      stroke(line(piece), { width: 0.5, opacity: 0.34, at: TIMING.meadow + 0.2 + (piece[0][1] - 840) / 500, dur: 0.4 }),
    )
  })
  // Petals strewn on the runner.
  let strewn = ''
  for (let k = 0; k < 70; k += 1) {
    const Z = between(ground, 4.2, ARBOUR_Z - 0.6)
    const [x, y] = project(AISLE.x + between(ground, -AISLE.half, AISLE.half) * 0.92, Z)
    const s = unitsAt(Z) * 0.03
    strewn += `M${Math.round(x)} ${Math.round(y)}q${round(s)} ${round(-s * 0.6)} ${round(s * 2)} 0q${round(-s)} ${round(s * 0.6)} ${round(-s * 2)} 0`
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
    trees: buildSpruces(randomFrom(seed, 1 << 22), [
      { x: 1196, base: 772, height: 300, width: 92, at: TIMING.trees },
      { x: 2252, base: 778, height: 400, width: 118, at: TIMING.trees + 0.15 },
      { x: 2376, base: 790, height: 530, width: 148, at: TIMING.trees + 0.1 },
    ]),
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
