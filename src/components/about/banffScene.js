/**
 * The Banff sketch, as data: a pencil panorama of the Rockies built around
 * the range in the studio's own Banff engagement photo. The photo's peaks are
 * drawn from its light and shade, every hatching stroke following the way its
 * rock and snow run (banffPhoto.js); a paler range behind, forested foothills,
 * the footbridge and the river carry the scene across the whole page. Seeded
 * randomness makes the strokes look hand-drawn but come out the same on every
 * visit.
 *
 * Coordinates are in a 2400 × 1100 drawing. Each stroke carries its timing:
 * `at` (seconds after the drawing starts), `dur` (how long the pen takes) and
 * `len` (its longest line, so the pen draws every line at a steady pace).
 */
import { aspen, between, buildCloud, chain, clamp, compact, curve, DARK, fallSides, forestShade, hatchField, heightAt, heightTable, INK, lengthOf, lerp, line, marchingSquares, PACE, PALE, PAPER, patches, penLine, pieces, random, randomFrom, relative, riverStone, round, rugged, sampleField, shrub, skyline, smooth, smoothstep, spruce, stroke, substantial, thin, towers, treeTips, tremor, tuft, valueNoise, VIEW_H, VIEW_W, waterStone } from '../sketch/pencil'
import { CLOUD_TOP, RANGE, RIDGE_TRACE } from './banffPhoto'

export { VIEW_W, VIEW_H, INK, PAPER, DARK, PALE, PACE, curve }

/* The landscape's own colours, beside the pencil's (sketch/pencil.js): custom properties, set for each theme in banffSketch.css. */
const FAR = 'var(--sk-distant)'
const OCHRE = 'var(--sk-ochre)'
const WOOD = 'var(--sk-wood)'

/**
 * When each part of the drawing begins: the skylines first, then the shading
 * of the peaks, then the valley and the river, colour last. Like every stroke's
 * `at` and `dur`, these are in beats of the drawing's schedule; PACE turns
 * them into seconds on the page. The mountains' beats, from `far` to
 * `contours`, are gathered in further (MOUNTAINS, below). The meadow's grass
 * comes in from the left as soon as the skylines are done, while the peaks
 * are still being shaded, and the foothills are begun as their last shading
 * is drawn: so the two run together and the pen never stops.
 */
export const TIMING = {
  far: 0.3,
  ridge: 0.6,
  contours: 2.7,
  farShade: 2,
  shade: 2.4,
  grass: 1.45,
  foothills: 2.6,
  clouds: 3.4,
  bridge: 4.2,
  shore: 4.6,
  trees: 4.8,
  water: 5.6,
  couple: 6.3,
  washes: 6.8,
  ducks: 6.2,
  deer: 6.4,
  birds: 7.2,
}

/**
 * The mountains are drawn in about two seconds, at the same steady pace as the
 * rest of the landscape: their part of the schedule, from TIMING.far on, is
 * gathered in by MOUNTAINS. Their skylines come first, then their rock and
 * snow are shaded in, every line in its order; each stroke of shading, and
 * each contour, takes MOUNTAIN_STROKES of its own time, so that it is drawn
 * on, never simply there. The skylines are done a second after the drawing
 * starts and the shading about a second later. The meadow's grass comes in
 * as the shading begins (TIMING.grass), the foothills as the last of it is
 * drawn (TIMING.foothills): so the pen goes on from the peaks to the valley
 * without a pause.
 */
const MOUNTAINS = 0.32
const MOUNTAIN_STROKES = 0.9
const mountainBeat = (beats) => TIMING.far + (beats - TIMING.far) * MOUNTAINS

/* ── the photo's range ───────────────────────────────────────────────────── */

/** Where the photo's range sits: its left summit just clear of the page's text, the rest across to the right. */
const PHOTO_SCALE = 0.62
const PHOTO_X = 1185
const PHOTO_Y = 402
/** A point traced on the photo, in the drawing's units. */
export const fromPhoto = ([x, y]) => [PHOTO_X + (x - 640) * PHOTO_SCALE, PHOTO_Y + (y - 729) * PHOTO_SCALE]
const photoX = (x) => 640 + (x - PHOTO_X) / PHOTO_SCALE
const photoY = (y) => 729 + (y - PHOTO_Y) / PHOTO_SCALE

/** The valley floor at the foot of the ranges. */
export const RANGE_BASE = 718
/**
 * The mountains stand taller than the photo has them: every height above the
 * valley floor is RAISE times the photo's, the summit high over the valley,
 * while each peak keeps its place across the page and the foot of the range
 * stays in the valley's mist. Their pencil work is laid on the raised forms
 * at its own spacing and length, never stretched; and each line is timed from
 * its place in the photo's proportions, so the mountains are drawn as fast as
 * before, and in the same order.
 */
const RAISE = 1.36
const raise = (y) => RANGE_BASE - (RANGE_BASE - y) * RAISE
/** A height on the raised mountains, back in the photo's proportions. */
const lower = (y) => RANGE_BASE - (RANGE_BASE - y) / RAISE
const raised = ([x, y]) => [x, raise(y)]
/** A direction in the photo's proportions, as it runs on the raised mountains. */
const steeper = (angle) => Math.atan2(Math.sin(angle) * RAISE, Math.cos(angle))

const TONE_COLS = RANGE.tone[0].length
const TONE_ROWS = RANGE.tone.length
const TONE = Float32Array.from(RANGE.tone.join(''), (cell) => (cell === '.' ? -1 : parseInt(cell, 36) / 35))
const FLOW_COLS = RANGE.flow[0].length
const FLOW_ROWS = RANGE.flow.length
const FLOW_X = new Float32Array(FLOW_COLS * FLOW_ROWS)
const FLOW_Y = new Float32Array(FLOW_COLS * FLOW_ROWS)
RANGE.flow.join('').split('').forEach((cell, index) => {
  // Kept as doubled angles, so directions blend smoothly between cells.
  const doubled = (parseInt(cell, 32) / 32) * Math.PI * 2
  FLOW_X[index] = Math.cos(doubled)
  FLOW_Y[index] = Math.sin(doubled)
})

/** The photo's darkness at a point (photo pixels), smoothly interpolated: −1 off the range. */
function photoTone(px, py) {
  const fx = (px - RANGE.x) / RANGE.toneCell - 0.5
  const fy = (py - RANGE.y) / RANGE.toneCell - 0.5
  const col = Math.floor(fx)
  const row = Math.floor(fy)
  const tx = fx - col
  const ty = fy - row
  let sum = 0
  let weight = 0
  for (let corner = 0; corner < 4; corner += 1) {
    const c = col + (corner & 1)
    const r = row + (corner >> 1)
    if (c < 0 || c >= TONE_COLS || r < 0 || r >= TONE_ROWS) continue
    const value = TONE[r * TONE_COLS + c]
    if (value < 0) continue
    const w = (corner & 1 ? tx : 1 - tx) * (corner >> 1 ? ty : 1 - ty)
    sum += value * w
    weight += w
  }
  return weight > 0.2 ? sum / weight : -1
}

/**
 * How much pencil a tone of the photo takes: snow, even in shade, stays white
 * paper; sunlit rock takes a light hatch; only the rock faces in deep shadow
 * take the dark, crossed strokes. That contrast is what makes the peaks read
 * as these peaks.
 */
const photoInk = (tone) => (tone < 0 ? tone : clamp((tone - 0.3) / 0.6, 0, 1) ** 1.6)

/** The photo's darkness at a point of the drawing's raised range (0 sunlit snow … 1 rock in shadow), or −1 off it. */
export const rangeTone = (x, y) => photoTone(photoX(x), photoY(lower(y)))

/** The direction the photo's rock and snow run at a point (photo pixels), in radians. */
function photoAngle(px, py) {
  const fx = clamp((px - RANGE.x) / RANGE.flowCell - 0.5, 0, FLOW_COLS - 1.001)
  const fy = clamp((py - RANGE.y) / RANGE.flowCell - 0.5, 0, FLOW_ROWS - 1.001)
  const col = Math.floor(fx)
  const row = Math.floor(fy)
  const tx = fx - col
  const ty = fy - row
  const i = row * FLOW_COLS + col
  const j = i + FLOW_COLS
  const vx = lerp(lerp(FLOW_X[i], FLOW_X[i + 1], tx), lerp(FLOW_X[j], FLOW_X[j + 1], tx), ty)
  const vy = lerp(lerp(FLOW_Y[i], FLOW_Y[i + 1], tx), lerp(FLOW_Y[j], FLOW_Y[j + 1], tx), ty)
  return 0.5 * Math.atan2(vy, vx)
}

/** The skyline as traced: the photo's (by hand), with the left peak's long west flank running down into the valley. */
const TRACED_RIDGE = [
  [560, 702], [640, 686], [720, 668], [784, 646], [832, 628], [872, 610], [906, 598], [936, 602], [962, 590],
  [988, 568], [1012, 544], [1040, 520], [1062, 506], [1080, 508], [1100, 490], [1128, 466], [1158, 444],
  ...RIDGE_TRACE.map(fromPhoto),
  [2410, 726], [2470, 740],
]
/** The range's skyline in the drawing: the traced one, raised. */
export const RIDGE = TRACED_RIDGE.map(raised)
const LEFT_SUMMIT = fromPhoto([751, 729])
const MAIN_SUMMIT = fromPhoto([1880, 903])

/** The pen reaches each part of the range from its two great summits outward (in the photo's proportions). */
const rangeOrder = (x, y) =>
  Math.min(Math.hypot(x - LEFT_SUMMIT[0], (y - LEFT_SUMMIT[1]) * 1.4), 120 + Math.hypot(x - MAIN_SUMMIT[0], (y - MAIN_SUMMIT[1]) * 1.4)) / 720

function buildRange(rand, coverAt) {
  // The skyline as the pencil has it, in the photo's proportions; raised, as it is drawn.
  const tracedOutline = tremor(rugged(TRACED_RIDGE, rand, { depth: 2, factor: 0.07 }), rand, { step: 7, amount: 0.45 })
  const tracedRidge = heightTable(tracedOutline)
  const outline = tracedOutline.map(raised)
  const ridge = heightTable(outline)
  const noise = valueNoise(7)

  // The west flank beyond the photo's edge (in its proportions): rock ribs between snow gullies running down to the
  // left, then forest.
  const treeline = (x) => 600 + 22 * Math.sin(x / 70)
  const flank = (x, y) => {
    const across = x * 0.925 + y * 0.38
    const down = -x * 0.38 + y * 0.925
    const ribs = smoothstep(0.42, 0.8, noise(across / 12, down / 58))
    const rock = 0.06 + 0.62 * ribs + 0.14 * noise(across / 36 + 50, down / 36)
    return clamp(lerp(rock, 0.58 + 0.16 * noise(x / 8, y / 26), smoothstep(-12, 14, y - treeline(x))), 0, 1)
  }
  const flankAngle = (x, y) => (y > treeline(x) ? Math.PI / 2 : 1.96) + 0.3 * (noise(x / 50 + 20, y / 50) - 0.5)
  // Where the pencil leaves off at the foot of the range: an uneven line, with the valley mist below it.
  const fadeAt = (x) => Math.min(coverAt(x) + 30, RANGE_BASE - 30 + 18 * noise(x / 110 + 30, 3) + 9 * noise(x / 27 + 60, 7))

  // Each point of the raised range takes its tone from the same place in the photo's proportions (`level`), the
  // fade at its foot included, and the way its rock runs there, steeper.
  const field = sampleField({ x0: 560, x1: 2470, y0: Math.floor(raise(396)), y1: RANGE_BASE }, 2.5, (x, y, out) => {
    const level = lower(y)
    const fade = fadeAt(x)
    if (y < ridge(x) + 1.2 || level > fade) return false
    const px = photoX(x)
    const py = photoY(level)
    const photo = px >= 640 ? photoInk(photoTone(px, py)) : -1
    const blend = clamp((704 - px) / 64, 0, 1)
    if (photo < 0 || blend >= 1) {
      out.tone = flank(x, level)
      out.angle = steeper(flankAngle(x, level))
    } else {
      out.tone = blend > 0 ? lerp(photo, flank(x, level), blend) : photo
      out.angle = steeper(photoAngle(px, py))
    }
    out.tone *= 1 - smoothstep(-44, 0, level - fade) * 0.85
    return true
  })

  // Four passes of hatching, each laid only where the rock is dark enough for it: sunlit snow stays white paper,
  // the darkest rock gets all four, crossing. Each patch is timed from its place in the photo's proportions.
  const order = (x, y) => rangeOrder(x, lower(y))
  // The foot of the range pales into the valley's mist: air between it and the eye.
  const dim = (x, y) => 1 - 0.6 * smoothstep(fadeAt(x) - 110, fadeAt(x), lower(y))
  const pass = (options, look) =>
    patches(rand, hatchField(rand, field, options), { order, dim, dur: 0.6 * MOUNTAIN_STROKES, jitter: 0.15 * MOUNTAINS, ...look })
  const shading = [
    ...pass({ spacing: 4.6, length: [9, 20], light: 0.2, dark: 0.5 }, { at: mountainBeat(TIMING.shade), span: 4.4 * MOUNTAINS, width: 0.7, opacity: 0.6 }),
    ...pass(
      { spacing: 4.6, length: [8, 18], light: 0.42, dark: 0.7, turn: 0.1 },
      { at: mountainBeat(TIMING.shade + 1), span: 4.2 * MOUNTAINS, width: 0.75, opacity: 0.7 },
    ),
    ...pass(
      { spacing: 5, length: [7, 14], light: 0.6, dark: 0.86, turn: 0.95, wobble: 0.1 },
      { at: mountainBeat(TIMING.shade + 2), span: 4 * MOUNTAINS, width: 0.7, opacity: 0.66 },
    ),
    ...pass(
      { spacing: 5.4, length: [6, 12], light: 0.76, dark: 0.98, turn: -0.6, wobble: 0.1 },
      { at: mountainBeat(TIMING.shade + 2.8), span: 3.6 * MOUNTAINS, width: 0.7, opacity: 0.66 },
    ),
  ]

  // The snowfields' edges and the darker rock bands, traced where the photo's tone crosses a level.
  const contourField = Array.from({ length: TONE_ROWS }, (_, row) =>
    Array.from({ length: TONE_COLS }, (_, col) => {
      const value = TONE[row * TONE_COLS + col]
      return value < 0 ? null : value
    }),
  )
  // Only where snow meets rock sharply does the pencil draw the edge: softer changes are left to the hatching.
  // The edges are found, measured and timed in the photo's proportions, and drawn raised.
  const sharpness = (x, y) => {
    let low = 1
    let high = 0
    for (let turn = 0; turn < 8; turn += 1) {
      const tone = field.tone(x + 6 * Math.cos((turn * Math.PI) / 4), raise(y + 6 * Math.sin((turn * Math.PI) / 4)))
      if (tone < 0) continue
      low = Math.min(low, tone)
      high = Math.max(high, tone)
    }
    return high - low
  }
  const traced = (level, minLength, minExtent) =>
    chain(marchingSquares(contourField, RANGE.toneCell, RANGE.x + RANGE.toneCell / 2, RANGE.y + RANGE.toneCell / 2, level))
      .map((points) => thin(smooth(points.map(fromPhoto), 1), 2.2))
      .filter(substantial(minLength, minExtent))
      .flatMap((points) => pieces(points, rand, [14, 44], [2, 6]))
      .filter((points) => {
        const [x, y] = points[points.length >> 1]
        return y > tracedRidge(x) + 3 && y < fadeAt(x) - 30 && sharpness(x, y) > 0.35
      })
  const contourStrokes = (lines, options) =>
    lines.map((points) => {
      const [x, y] = points[points.length >> 1]
      return stroke(line(points.map(raised)), {
        ...options,
        opacity: options.opacity * between(rand, 0.8, 1.1),
        at: mountainBeat(TIMING.contours + 3.4 * clamp(rangeOrder(x, y), 0, 1) + between(rand, 0, 0.2)),
        // Never quicker than a piece of the skyline (skyline, above): the shortest are still drawn on.
        dur: Math.max(0.12, (lengthOf(points) / 120) * MOUNTAIN_STROKES),
      })
    })

  const strokes = [
    ...shading,
    // The snowfields' edges: where the photo turns from snow to rock.
    ...contourStrokes(traced(0.4, 30, 16), { width: 0.75, opacity: 0.62 }),
    ...skyline(rand, tracedOutline, {
      start: LEFT_SUMMIT[0],
      at: mountainBeat(TIMING.ridge),
      speed: 430 / MOUNTAINS,
      weight: (x, y) => (field.tone(x, y + 9) + 0.05) / 0.75,
      width: [1.05, 1.8],
      opacity: [0.62, 0.96],
      place: raised,
    }),
    // A lighter second pass, slightly offset — the way a pencil goes over a line twice.
    ...skyline(rand, tremor(tracedOutline.filter((_, index) => index % 3 === 0).map(([x, y]) => [x + 0.8, y + 1.4]), rand, { step: 16, amount: 1 }), {
      start: LEFT_SUMMIT[0],
      at: mountainBeat(TIMING.ridge + 0.5),
      speed: 400 / MOUNTAINS,
      weight: () => 0,
      width: [0.6, 0.6],
      opacity: [0.28, 0.28],
      place: raised,
    }),
  ]
  const fill = `${line(outline)}L2470 ${RANGE_BASE + 60}L560 ${RANGE_BASE + 60}Z`
  return { strokes, fill, ridge, tracedRidge }
}

/* ── the distant range ───────────────────────────────────────────────────── */

/**
 * The range beyond: tilted slabs like Mount Rundle's along the left — a long
 * dip slope rising to each summit, then a cliff — and peaks showing between
 * the near summits on the right. Paler and finer, as distance makes it.
 * Raised with the near range (RAISE), so they stand as they did together.
 */
const TRACED_FAR_RIDGE = [
  [-60, 622], [-10, 604], [40, 584], [92, 566], [140, 548], [170, 538], [186, 548], [204, 576], [228, 598], [262, 610],
  [320, 598], [380, 576], [432, 554], [474, 530], [500, 520], [516, 536], [536, 568], [560, 594], [596, 608],
  [660, 598], [716, 578], [768, 556], [800, 548], [816, 562], [840, 590], [872, 608],
  [930, 600], [985, 586], [1030, 572], [1052, 568], [1070, 588], [1100, 610], [1160, 620],
  [1280, 606], [1420, 586], [1540, 566], [1640, 550], [1700, 534], [1760, 518], [1790, 512], [1820, 532], [1880, 560],
  [1990, 580], [2050, 572], [2080, 566], [2110, 578], [2150, 590], [2250, 606], [2340, 626], [2470, 652],
]
export const FAR_RIDGE = TRACED_FAR_RIDGE.map(raised)
const FAR_SUMMITS = [170, 500, 800, 1052, 1790, 2080]
export const FAR_BASE = 726

function buildFar(rand, hiddenAt) {
  // As the near range: the skyline as the pencil has it, measured in the traced proportions, raised as it is drawn.
  const tracedOutline = tremor(rugged(TRACED_FAR_RIDGE, rand, { depth: 2, factor: 0.06 }), rand, { step: 9, amount: 0.45 })
  const outline = tracedOutline.map(raised)
  const ridge = heightTable(outline)
  const side = fallSides(FAR_SUMMITS, ridge)
  const noise = valueNoise(11)
  const field = sampleField({ x0: -60, x1: 2470, y0: Math.floor(raise(500)), y1: FAR_BASE }, 3, (x, y, out) => {
    const top = ridge(x)
    if (y < top + 1.5 || y > hiddenAt(x) + 34) return false
    // How far down from the crest, in the traced proportions.
    const depth = (y - top) / RAISE
    if (side(x) < 0) {
      // The dip slope, facing the light: snow lying along the bedding planes.
      out.tone = 0.08 + 0.36 * smoothstep(0.45, 0.9, noise(x / 40, depth / 8))
      out.angle = Math.atan2(ridge(x + 8) - ridge(x - 8), 16)
    } else {
      // The cliff, in shade, its gullies running straight down.
      out.tone = 0.42 + 0.3 * smoothstep(0.3, 0.8, noise(x / 7, depth / 40))
      out.angle = steeper(1.32 + 0.3 * (noise(x / 25 + 9, depth / 25) - 0.5))
    }
    out.tone *= 1 - smoothstep(36, 140, depth)
    return true
  })
  const order = (x) => (x + 60) / 2530
  const strokes = [
    ...skyline(rand, tracedOutline, {
      start: -60,
      at: mountainBeat(TIMING.far),
      speed: 800 / MOUNTAINS,
      weight: (x, y) => field.tone(x, y + 8) / 0.6,
      width: [0.8, 1.2],
      opacity: [0.42, 0.62],
      color: FAR,
      place: raised,
    }),
    ...patches(rand, hatchField(rand, field, { spacing: 5.2, length: [10, 22], light: 0.08, dark: 0.46 }), {
      at: mountainBeat(TIMING.farShade),
      span: 3.6 * MOUNTAINS,
      dur: 0.6 * MOUNTAIN_STROKES,
      jitter: 0.15 * MOUNTAINS,
      width: 0.45,
      opacity: 0.34,
      color: FAR,
      order,
    }),
    ...patches(rand, hatchField(rand, field, { spacing: 5.6, length: [7, 14], light: 0.46, dark: 0.7, turn: 0.95 }), {
      at: mountainBeat(TIMING.farShade + 1),
      span: 3.4 * MOUNTAINS,
      dur: 0.6 * MOUNTAIN_STROKES,
      jitter: 0.15 * MOUNTAINS,
      width: 0.42,
      opacity: 0.28,
      color: FAR,
      order,
    }),
  ]
  const fill = `${line(outline)}L2470 ${FAR_BASE + 60}L-60 ${FAR_BASE + 60}Z`
  return { strokes, fill }
}

/* ── foothills and forest ────────────────────────────────────────────────── */

/** The forested hills along the left of the valley. */
export const FOOTHILLS = [
  [-60, 670], [40, 652], [130, 638], [230, 644], [330, 662], [430, 674], [520, 666], [610, 678], [700, 696], [790, 710],
  [880, 722], [980, 736], [1080, 748], [1180, 760], [1300, 772], [1420, 784],
]
const foothillsAt = heightTable(FOOTHILLS)
/** The valley-floor forest: where its spruce tips stand, and the far shore at its foot. */
export const forestTopAt = (x) => 812 + 8 * Math.sin(x / 150) + 5 * Math.sin(x / 53 + 1)
export const FAR_SHORE = 896

function buildFoothills(rand) {
  // Spruce along the crest of the hills and a nearer stand lower down, each tree's shade fading down the slope.
  const crest = treeTips(rand, -60, 1430, (x) => foothillsAt(x) + 14, [9, 18], [4.5, 8])
  const slope = treeTips(rand, -60, 1430, (x) => foothillsAt(x) + 60, [11, 22], [6, 12])
  const weight = (x) => lerp(0.4, 0.85, smoothstep(300, 1300, x))
  const shade = [
    ...forestShade(rand, crest.tips, () => 840, { fade: 50, weight }),
    ...forestShade(rand, slope.tips, () => 840, { fade: 40, weight: (x) => weight(x) * 0.8 }),
  ]
  return {
    fill: `${relative(crest)} ${1430 - Math.round(crest[crest.length - 1][0])} 0V940H-60Z`,
    strokes: [
      ...penLine(rand, crest, { at: TIMING.foothills, speed: 520, width: 0.6, opacity: 0.46 }),
      ...penLine(rand, slope, { at: TIMING.foothills + 0.4, speed: 520, width: 0.6, opacity: 0.36 }),
      ...patches(rand, shade, {
        cell: 70,
        at: TIMING.foothills + 0.6,
        span: 2.6,
        width: 0.5,
        opacity: 0.32,
        order: (x) => (x + 60) / 1490,
      }),
    ],
  }
}

function buildForest(rand) {
  // Light under the page's text on the left; darkest to the right, beneath the bridge, as in the photo.
  const weight = (x) => lerp(0.5, 1, smoothstep(700, 1500, x))
  const back = treeTips(rand, -60, 2470, (x) => forestTopAt(x) + 12, [12, 24], [4.5, 8])
  const front = treeTips(rand, -60, 2470, (x) => forestTopAt(x) + 30, [16, 34], [5, 9.5])
  const shade = [
    ...forestShade(rand, back.tips, () => FAR_SHORE, { fade: 60, weight }),
    ...forestShade(rand, front.tips, () => FAR_SHORE, { fade: 70, weight }),
  ]
  const order = (x) => (x + 60) / 2530
  return {
    tips: front.tips,
    fill: `${relative(back)} ${2470 - Math.round(back[back.length - 1][0])} 0V${FAR_SHORE + 44}H-60Z`,
    strokes: [
      ...penLine(rand, back, { at: TIMING.grass, speed: 820, width: 0.65, opacity: 0.5 }),
      ...penLine(rand, front, { at: TIMING.grass + 0.3, speed: 820, width: 0.85, opacity: 0.66 }),
      ...patches(rand, shade, { cell: 64, at: TIMING.grass + 0.8, span: 3, width: 0.55, opacity: 0.46, order }),
    ],
  }
}

/* ── the footbridge ──────────────────────────────────────────────────────── */

/**
 * The trestle the footbridge's near end stands on: two squared timber posts
 * from the beam down to the bank, the outer one raked, braced with crossed
 * planks and set on stone footings. The wood is filled like the deck, grained,
 * and shaded on its far side and under the beam. It is seeded on its own, so
 * adding it leaves the rest of the drawing as it was.
 */
/**
 * The trestle's two posts, from the bridge's near end (x0): across, where
 * each meets the beam (`top`) and the bank (`foot`); how far below the far
 * shore it stands (`ground`); and how wide it is drawn at the top and foot.
 */
export const TRESTLE = [
  { top: 4, foot: -2, ground: 6, width: [9.2, 10.6] },
  { top: 32, foot: 33.5, ground: 4, width: [8.4, 9.8] },
]

function buildTrestle(topA, topB, x0) {
  const rand = random(1368)
  const posts = TRESTLE.map((post, index) => ({
    top: [x0 + post.top, index ? topB : topA],
    foot: [x0 + post.foot, FAR_SHORE + post.ground],
    width: post.width,
  })).map(({ top, foot, width }) => ({
    top,
    foot,
    left: [[top[0] - width[0] / 2, top[1]], [foot[0] - width[1] / 2, foot[1]]],
    right: [[top[0] + width[0] / 2, top[1]], [foot[0] + width[1] / 2, foot[1]]],
  }))
  const along = ([[ax, ay], [bx, by]], t) => [lerp(ax, bx, t), lerp(ay, by, t)]
  // A point on a post: `s` across it (0 its near side … 1 its far side), `t` down it (0 the beam … 1 the bank).
  const on = (post, s, t) => {
    const [lx, ly] = along(post.left, t)
    const [rx, ry] = along(post.right, t)
    return [lerp(lx, rx, s), lerp(ly, ry, s)]
  }
  const shape = (points) => `${line(points)}Z`
  const [near, far] = posts

  // Crossed planks between the posts, bolted to their faces; the one behind is broken where the other crosses it.
  const plank = (from, to) => [[from[0], from[1] - 1.6], [to[0], to[1] - 1.6], [to[0], to[1] + 1.6], [from[0], from[1] + 1.6]]
  const front = plank(along(near.right, 0.16), along(far.left, 0.84))
  const behind = plank(along(near.right, 0.84), along(far.left, 0.16))
  const part = (points, t0, t1) => [along([points[0], points[1]], t0), along([points[0], points[1]], t1)]
  const braces =
    shape(front) +
    line(part(behind, 0, 0.42)) +
    line(part(behind, 0.58, 1)) +
    line(part([behind[3], behind[2]], 0, 0.42)) +
    line(part([behind[3], behind[2]], 0.58, 1))

  // Grain: a few long, broken strokes down each post.
  const grain = []
  for (const post of posts) {
    for (const s of [0.3, 0.62]) {
      for (let t = between(rand, 0.06, 0.14); t < 0.94; ) {
        const length = between(rand, 0.18, 0.4)
        const end = Math.min(0.95, t + length)
        grain.push(line(tremor([on(post, s + between(rand, -0.06, 0.06), t), on(post, s + between(rand, -0.06, 0.06), end)], rand, { step: 9, amount: 0.25 })))
        t = end + between(rand, 0.05, 0.12)
      }
    }
  }

  // Shade: the far side of each post hatched down its length, and the beam's shadow across its top.
  const shade = []
  for (const post of posts) {
    const height = post.foot[1] - post.top[1]
    for (let t = 0.02; t < 0.97; t += between(rand, 1.8, 2.6) / height) {
      shade.push([on(post, 0.56, t), on(post, 0.97, t + 3 / height)])
    }
    for (let t = 0.01; t < 9 / height; t += between(rand, 1.3, 1.8) / height) {
      shade.push([on(post, 0.04, t), on(post, 0.6, t + 2.4 / height)])
    }
  }

  // The footings: squared stones under each post, half sunk in the bank.
  const footings = posts
    .map(({ foot: [x, y] }) => shape([[x - 7.4, y - 2.6], [x + 7.2, y - 3], [x + 7.8, y + 2.4], [x - 7.9, y + 2.8]]))
    .join('')
  const footingMarks = posts.map(({ foot: [x, y] }) => line([[x - 5, y + 0.4], [x - 1.5, y + 0.6]]) + line([[x + 2, y - 0.6], [x + 5.5, y - 0.2]])).join('')

  return {
    wood: posts.map((post) => shape([post.left[0], post.right[0], post.right[1], post.left[1]])).join('') + shape(front) + shape(behind),
    footings,
    strokes: [
      stroke(posts.map((post) => shape([post.left[0], post.left[1], post.right[1], post.right[0]])).join(''), {
        width: 0.95,
        opacity: 0.82,
        at: TIMING.bridge + 0.15,
        dur: 1,
        color: WOOD,
      }),
      stroke(footings, { width: 0.7, opacity: 0.6, at: TIMING.bridge + 0.5, dur: 0.6 }),
      stroke(footingMarks, { width: 0.5, opacity: 0.45, at: TIMING.bridge + 0.9, dur: 0.4 }),
      stroke(braces, { width: 0.75, opacity: 0.78, at: TIMING.bridge + 0.6, dur: 0.7, color: WOOD }),
      stroke(grain.join(''), { width: 0.4, opacity: 0.5, at: TIMING.bridge + 1, dur: 0.8, color: WOOD }),
      stroke(compact(shade), { width: 0.55, opacity: 0.62, at: TIMING.bridge + 1.2, dur: 0.8, color: WOOD }),
    ],
    // Upside down in the river: each post as broken uprights down its two sides and its middle.
    reflection: (mirror) => {
      const marks = []
      for (const post of posts) {
        const reach = mirror(post.top[1]) - post.foot[1]
        for (const s of [0.08, 0.5, 0.92]) {
          for (let d = between(rand, 2, 5); d < reach * 0.85; ) {
            const length = between(rand, 5, 13)
            const [x] = on(post, s, 1)
            marks.push([[x + between(rand, -0.6, 0.6), post.foot[1] + d], [x + between(rand, -0.9, 0.9), post.foot[1] + d + length]])
            d += length + between(rand, 3, 7) * (1 + d / reach)
          }
        }
      }
      return marks
    },
  }
}

/**
 * The wooden footbridge from the photo, nearer at its left end: a heavy
 * handrail on a gentle arch, a post at every bay with a V of braces rising
 * from the deck to the rail, and the deep fascia beam in shadow below. The
 * mesh between the posts is left open, as it looks from afar.
 */
const bridgeSize = (u) => lerp(1, 0.64, u)
const bridgeRail = (u) => lerp(710, 728, u) - Math.sin(Math.PI * u) * 8
const bridgeDeck = (u) => bridgeRail(u) + 60 * bridgeSize(u)

/**
 * The footbridge's line across the drawing: from its near end, over the
 * trestle (`x0`), to its far end (`x1`). Along it (`u`, 0 … 1) how large it
 * is drawn, and how high its parts are: the top of the handrail, the rail's
 * underside, the deck, and the foot of the fascia beam below it.
 */
export const BRIDGE = {
  x0: 1368,
  x1: 2366,
  size: bridgeSize,
  rail: bridgeRail,
  railLow: (u) => bridgeRail(u) + 6 * bridgeSize(u),
  deck: bridgeDeck,
  beam: (u) => bridgeDeck(u) + 24 * bridgeSize(u),
}

function buildBridge(rand) {
  const { x0, x1, size, rail, railLow, deck, beam } = BRIDGE
  const at = (x) => clamp((x - x0) / (x1 - x0), 0, 1)
  const run = (fn) =>
    tremor(
      Array.from({ length: 33 }, (_, index) => {
        const x = lerp(x0, x1, index / 32)
        return [x, fn(at(x))]
      }),
      rand,
      { step: 30, amount: 0.35 },
    )

  const frame =
    line(run(rail)) +
    line(run(railLow)) +
    line(run(deck)) +
    line(run(beam)) +
    line([[x0, rail(0)], [x0 - 1, beam(0)]])
  const trestle = buildTrestle(beam(0), beam(at(x0 + 31)), x0)

  // A post at every bay, closer together as the bridge recedes; each with its V of braces.
  const bays = []
  for (let x = x0 + 24; x < x1 - 14; x += 104 * size(at(x))) {
    const u = at(x)
    const reach = 27 * size(u)
    bays.push({
      x,
      width: 2.3 * size(u),
      d:
        line([[x, railLow(u)], [x + between(rand, -0.3, 0.3), deck(u)]]) +
        line([[x - 1, deck(u) - 1.5], [x - reach, railLow(at(x - reach)) + 0.5]]) +
        line([[x + 1, deck(u) - 1.5], [x + reach, railLow(at(x + reach)) + 0.5]]),
    })
  }

  // The handrail's underside and the fascia beam, hatched dark: the wood in shadow.
  const shadow = []
  for (let x = x0 + 1.5; x < x1 - 1; x += between(rand, 2, 2.8) * size(at(x))) {
    const u = at(x)
    const lean = 5 * size(u)
    shadow.push([[x, deck(u) + 1.2], [x + lean, beam(u) - 0.8]])
    if (rand() < 0.55) shadow.push([[x, rail(u) + 2], [x + lean * 0.3, railLow(u) - 0.3]])
  }

  // Upside down in the river below: the dark beam as broken level strokes, the posts as short broken uprights.
  const mirror = (y) => 2 * 902 - y
  const reflection = []
  for (let k = 0; k < 4; k += 1) {
    for (let x = x0 + between(rand, 0, 30); x < x1 - 20; ) {
      const u = at(x)
      const length = between(rand, 14, 60) * size(u)
      const y = lerp(mirror(beam(u)), mirror(deck(u)), (k + 0.5) / 4) + between(rand, -0.8, 0.8)
      reflection.push([[x, y], [Math.min(x1, x + length), y + between(rand, -0.6, 0.6)]])
      x += length + between(rand, 4, 16)
    }
  }
  reflection.push(...trestle.reflection(mirror))
  for (const { x } of bays) {
    const u = at(x)
    for (let y = mirror(deck(u)) + 2; y < mirror(railLow(u)) - 3; ) {
      const length = between(rand, 6, 16) * size(u)
      reflection.push([[x + between(rand, -0.8, 0.8), y], [x + between(rand, -1.2, 1.2), y + length]])
      y += length + between(rand, 3, 8)
    }
  }

  const band = (upper, lower) => {
    const top = Array.from({ length: 33 }, (_, index) => [lerp(x0, x1, index / 32), upper(index / 32)])
    const bottom = Array.from({ length: 33 }, (_, index) => `L${round(lerp(x1, x0, index / 32))} ${round(lower(1 - index / 32))}`)
    return `${line(top)}${bottom.join('')}Z`
  }
  return {
    reflection,
    wood: band(deck, beam) + band(rail, railLow) + trestle.wood,
    footings: trestle.footings,
    strokes: [
      stroke(frame, { width: 0.9, opacity: 0.72, at: TIMING.bridge, dur: 2.2, color: WOOD }),
      ...trestle.strokes,
      ...bays.map(({ x, width, d }) =>
        stroke(d, { width, opacity: 0.8, at: TIMING.bridge + 0.6 + at(x) * 1.9, dur: 0.5, color: WOOD }),
      ),
      ...patches(rand, shadow, { cell: 80, at: TIMING.bridge + 1, span: 2.2, width: 0.6, opacity: 0.6, color: WOOD, order: (x) => at(x) }),
    ],
  }
}

/* ── the riverbank ───────────────────────────────────────────────────────── */

/** Where the land meets the water: the near bank sweeping in from the bottom left, then the far gravel bar. */
export const SHORE = [
  [-60, 1046], [60, 1032], [200, 1016], [340, 1000], [480, 984], [620, 968], [760, 953], [900, 939], [1040, 926],
  [1160, 915], [1260, 907], [1340, 902], [1460, 900], [1600, 901], [1800, 903], [2000, 901], [2200, 904], [2470, 907],
]

/**
 * Where the bride and groom stand on the bank, at the water's edge: her feet
 * at x, y, his to her right, drawn twice the size of their own units
 * (banffCouple.js draws them).
 */
export const COUPLE_AT = { x: 975, y: 930, scale: 2 }

/** Where no stones lie on the bank: a bare patch by the bridge's foot, and where the bride and groom stand. */
const bare = (x, y) => x > 1260 && x < 1350 && y < 918
const underCouple = (x, y) => x > COUPLE_AT.x - 30 && x < COUPLE_AT.x + 60 && y < COUPLE_AT.y + 14

/** Bare bushes on the bank: by the bridge's foot, and under its far end (`[x, y, width, height]`, y where they stand). */
export const BUSHES = [
  [1236, 902, 70, 66],
  [1200, 900, 40, 44],
  [2040, 898, 84, 70],
  [2110, 900, 60, 54],
  [1990, 898, 40, 36],
]

function buildShore(rand) {
  const strokes = penLine(rand, tremor(SHORE, rand, { step: 14, amount: 0.9 }), {
    at: TIMING.shore,
    speed: 700,
    width: 1,
    opacity: 0.6,
    size: [50, 150],
  })

  // River stones packed along the near bank, bigger as they come closer, at the bottom left.
  const stones = []
  for (let tries = 0; tries < 2400 && stones.length < 86; tries += 1) {
    const x = between(rand, -40, 1330)
    const front = heightAt(SHORE, x)
    const depth = front - FAR_SHORE
    if (depth < 8) continue
    const y = FAR_SHORE + 6 + between(rand, 0, 1) ** 0.7 * (depth - 8)
    const near = clamp((y - FAR_SHORE) / 150, 0, 1)
    // Mostly small stones, now and then a big one.
    const size = lerp(6, 20, near) * (rand() < 0.14 ? between(rand, 1.3, 1.7) : between(rand, 0.45, 1.05))
    // The bare patch is passed over here, the couple's spot only once the stones are drawn: so wherever they stand,
    // the bank takes the same share of the seeded stream, and everything drawn after it comes out the same.
    if (bare(x, y)) continue
    const crowded = stones.some((stone) => Math.hypot((stone.cx - x) / (stone.rx + size), (stone.cy - y) / (stone.ry + size * 0.5)) < 0.95)
    if (!crowded) stones.push({ cx: x, cy: y, rx: size, ry: size * between(rand, 0.4, 0.6) })
  }
  stones.sort((a, b) => a.cy - b.cy)
  const drawn = stones
    .map((stone) => ({ ...riverStone(rand, stone), x: stone.cx, y: stone.cy }))
    .filter((stone) => !underCouple(stone.x, stone.y))
  // Stone by stone, left to right, as the pen works along the bank.
  const byX = [...drawn].sort((a, b) => a.x - b.x)
  for (let index = 0; index < byX.length; index += 6) {
    const group = byX.slice(index, index + 6)
    const t = TIMING.shore + 0.4 + clamp((group[0].x + 40) / 1370, 0, 1) * 2.4
    strokes.push(stroke(group.map((stone) => stone.outline).join(''), { width: 0.75, opacity: 0.62, at: t, dur: 0.5 }))
    strokes.push(stroke(group.map((stone) => stone.shade + stone.ground).join(''), { width: 0.5, opacity: 0.4, at: t + 0.4, dur: 0.5 }))
  }

  let pebbles = ''
  for (let x = 1360; x < 2460; x += between(rand, 9, 22)) {
    const y = heightAt(SHORE, x) - between(rand, 1, 6)
    const w = between(rand, 2, 5)
    pebbles += curve([[x - w, y], [x, y - between(rand, 1, 2.2)], [x + w, y]])
  }
  strokes.push(stroke(pebbles, { width: 0.55, opacity: 0.36, at: TIMING.shore + 1, dur: 1.2 }))

  // Old snow lying on the bank, as in the photo.
  const snow = [
    [[20, 948], [90, 934], [170, 938], [214, 952]],
    [[250, 930], [320, 922], [372, 930]],
    [[560, 922], [650, 914], [720, 921]],
  ]
  strokes.push(stroke(snow.map((patch) => curve(patch)).join(''), { width: 0.55, opacity: 0.3, at: TIMING.shore + 1.2, dur: 1 }))

  const grass = [
    [40, 972, 26], [150, 948, 20], [300, 962, 18], [430, 942, 16], [600, 938, 15], [760, 930, 14], [930, 922, 13],
    [1100, 914, 12], [1220, 909, 11], [1480, 898, 12], [1700, 899, 10], [1940, 898, 11],
  ].map(([x, y, size]) => tuft(rand, x, y, size))
  strokes.push(stroke(grass.join(''), { width: 0.6, opacity: 0.7, at: TIMING.shore + 1.6, dur: 0.9, color: OCHRE }))

  const bushes = BUSHES.map(([x, y, width, height]) => shrub(rand, x, y, width, height))
  strokes.push(stroke(bushes.join(''), { width: 0.5, opacity: 0.45, at: TIMING.shore + 1.4, dur: 1.3 }))
  return { strokes, stoneFill: drawn.map((stone) => stone.fill).join('') }
}

/* ── the water ───────────────────────────────────────────────────────────── */

export const WATER_STONES = [
  { cx: 2050, cy: 1004, rx: 96, ry: 30 },
  { cx: 2192, cy: 1016, rx: 28, ry: 10 },
  { cx: 1732, cy: 1084, rx: 76, ry: 24 },
  { cx: 1560, cy: 962, rx: 22, ry: 7 },
]

function buildWater(rand, forestTips, bridgeMirror) {
  const ripples = []
  for (let y = 912; y < VIEW_H; y += between(rand, 11, 17) * (1 + (y - 900) / 260)) {
    const left = Math.max(-40, shoreXAt(y) + 12)
    for (let x = left + between(rand, 0, 90); x < 2440; x += between(rand, 100, 260)) {
      const length = between(rand, 16, 80) * (1 + (y - 900) / 300)
      ripples.push([
        [x, y],
        [x + length * 0.5, y + between(rand, -0.6, 0.6)],
        [x + length, y],
      ])
    }
  }

  // The forest on the far bank, upside down in the still water: its spires reach down, broken by the ripples.
  const forest = []
  for (const tip of forestTips) {
    if (tip.x < 1390 || tip.x > 2440 || rand() < 0.3) continue
    const shore = heightAt(SHORE, tip.x) + 2
    const end = shore + (shore - tip.y) * between(rand, 0.75, 0.95)
    for (let y = shore + between(rand, 1, 5); y < end - 2; ) {
      const length = between(rand, 4, 12)
      forest.push([[tip.x + between(rand, -0.5, 0.5), y], [tip.x + between(rand, -0.7, 0.7), Math.min(end, y + length)]])
      y += length + between(rand, 2, 7)
    }
  }

  // The trees on the far bank, reflected as wavering vertical strokes.
  let trees = ''
  ;[
    { x: 2408, height: 700, width: 160 },
    { x: 2330, height: 600, width: 140 },
    { x: 2262, height: 470, width: 112 },
    { x: 2196, height: 300, width: 74 },
  ].forEach(({ x, height, width }) => {
    const depth = Math.min(height * 0.3, VIEW_H - FAR_SHORE)
    for (let k = 0; k < Math.max(2, width / 14); k += 1) {
      const offset = between(rand, -0.5, 0.5)
      const ox = x + offset * width * 0.6
      const reach = depth * (1 - Math.abs(offset) * 1.3) * between(rand, 0.6, 1)
      const points = []
      for (let y = FAR_SHORE + 8; y < FAR_SHORE + 8 + reach; y += 3) points.push([ox + Math.sin(y / 5 + k) * 0.9, y])
      if (points.length > 2) trees += pieces(points, rand, [14, 40], [4, 10]).map((piece) => line(piece)).join('')
    }
  })

  const stones = WATER_STONES.map((stone) => waterStone(rand, stone))
  // Past the foot of the drawing too, so no edge shows when the water layer shifts with the pointer.
  const area = `M${SHORE.map(([x, y]) => `${x} ${y}`).join('L')}L2470 ${VIEW_H + 60}L-60 ${VIEW_H + 60}Z`

  return {
    area,
    strokes: [
      ...patches(rand, ripples, {
        cell: 160,
        at: TIMING.water,
        span: 2.4,
        dur: 0.9,
        width: 0.55,
        opacity: 0.28,
        order: (x, y) => (x + 60) / 2530 + (y - 900) / 600,
      }),
      ...patches(rand, forest, { cell: 90, at: TIMING.water + 0.6, span: 2, width: 0.55, opacity: 0.26, order: (x) => (x - 1390) / 1050 }),
      ...patches(rand, bridgeMirror, {
        cell: 120,
        at: TIMING.water + 1,
        span: 1.8,
        width: 0.7,
        opacity: 0.3,
        color: WOOD,
        order: (x) => (x - 1368) / 1000,
      }),
      stroke(trees, { width: 0.6, opacity: 0.24, at: TIMING.water + 1.2, dur: 1.6 }),
    ],
    stones: {
      fill: stones.map((stone) => stone.fill).join(''),
      strokes: [
        stroke(stones.map((stone) => stone.outline).join(''), { width: 0.9, opacity: 0.62, at: TIMING.water + 0.4, dur: 1 }),
        stroke(stones.map((stone) => stone.shade).join(''), { width: 0.5, opacity: 0.42, at: TIMING.water + 0.9, dur: 1 }),
        stroke(stones.map((stone) => stone.water).join(''), { width: 0.55, opacity: 0.32, at: TIMING.water + 1.1, dur: 0.9 }),
      ],
    },
  }
}

function shoreXAt(y) {
  for (let index = 1; index < SHORE.length; index += 1) {
    const [x0, y0] = SHORE[index - 1]
    const [x1, y1] = SHORE[index]
    if (y <= y0 && y >= y1) return lerp(x0, x1, (y0 - y) / (y0 - y1 || 1))
  }
  return y > SHORE[0][1] ? -60 : SHORE[SHORE.length - 1][0]
}

/* ── the couple ──────────────────────────────────────────────────────────── */

/** The bride and groom's shadow on the bank and their reflection in the water (they are drawn in banffCouple.js). */
function buildCouple(rand) {
  const { x, y } = COUPLE_AT
  // Their reflection in the water at the foot of the bank: his dark, hers pale, broken by ripples.
  let his = ''
  let hers = ''
  for (let k = 0; k < 7; k += 1) {
    const ry = y + 10 + k * 6
    const fade = 1 - k / 8
    his += line([
      [x + 35 - 8.5 * fade + between(rand, -1, 1), ry],
      [x + 35 + 8.5 * fade + between(rand, -1, 1), ry + between(rand, -0.4, 0.4)],
    ])
    hers += line([
      [x - 16 * fade + between(rand, -1, 1), ry + 1],
      [x + 14 * fade + between(rand, -1, 1), ry + 1 + between(rand, -0.4, 0.4)],
    ])
  }
  return {
    shadow: stroke(`M${x - 40} ${y + 2}Q${x + 7} ${y + 6} ${x + 54} ${y + 1}`, { width: 1.6, opacity: 0.22, at: TIMING.couple - 0.3, dur: 0.6 }),
    reflection: [
      stroke(his, { width: 1.7, opacity: 0.26, at: TIMING.couple + 0.5, dur: 0.9 }),
      stroke(hers, { width: 1.5, opacity: 0.14, at: TIMING.couple + 0.6, dur: 0.9, color: FAR }),
    ],
  }
}

/* ── trees: each in its own layer, so it can sway without redrawing the scene ── */

export const SPRUCES = [
  { x: -22, base: 1052, height: 560, width: 150, at: TIMING.trees + 0.3 },
  { x: 54, base: 1040, height: 390, width: 108, at: TIMING.trees + 0.5 },
  { x: 2196, base: 902, height: 300, width: 74, at: TIMING.trees + 0.6 },
  { x: 2262, base: 906, height: 470, width: 112, at: TIMING.trees + 0.4 },
  { x: 2330, base: 910, height: 600, width: 140, at: TIMING.trees + 0.2 },
  { x: 2408, base: 914, height: 700, width: 160, at: TIMING.trees },
]

export const ASPENS = [
  { x: 2150, base: 900, height: 330, at: TIMING.trees + 1 },
  { x: 2228, base: 904, height: 420, at: TIMING.trees + 0.9 },
  { x: 2296, base: 908, height: 520, at: TIMING.trees + 0.8 },
]

/** The trees, each with the box it is drawn in: it sways in its own layer, pivoting at the foot. */
function buildTrees(rand) {
  const pen = (d, width, opacity, at, dur) => stroke(d, { width, opacity, at, dur })
  return [
    ...ASPENS.map((tree, index) => {
      const drawn = aspen(rand, tree.x, tree.base, tree.height)
      return {
        kind: 'aspen',
        box: drawn.box,
        sway: 6.5 + index,
        strokes: [pen(drawn.trunk, 1.1, 0.62, tree.at, 0.9), pen(drawn.branches, 0.55, 0.5, tree.at + 0.6, 1.2), pen(drawn.bark, 0.8, 0.55, tree.at + 1.2, 0.5)],
      }
    }),
    ...SPRUCES.map((tree, index) => {
      const drawn = spruce(rand, tree.x, tree.base, tree.height, tree.width)
      return {
        kind: 'spruce',
        box: drawn.box,
        sway: 5 + index * 0.7,
        at: tree.at,
        silhouette: drawn.silhouette,
        strokes: [
          pen(drawn.leader, 0.9, 0.7, tree.at, 0.8),
          pen(drawn.branches, 0.75, 0.85, tree.at + 0.25, 1.8),
          pen(drawn.needles, 0.68, 0.74, tree.at + 0.9, 1.6),
          pen(drawn.trunk, 1.2, 0.75, tree.at + 1.3, 0.5),
        ],
      }
    }),
  ]
}

/* ── sky ─────────────────────────────────────────────────────────────────── */

/**
 * The clouds: the great bank from the photo resting on the range, a cumulus
 * over the valley to the west and a small one high in the east. Each has the
 * line its top follows and the level of its flat base.
 */
export const CLOUD_PLACES = [
  {
    id: 'bank',
    top: CLOUD_TOP.y.slice(0, 92).map((y, index) => fromPhoto([CLOUD_TOP.x + index * CLOUD_TOP.step, y])),
    base: 520,
    size: [18, 40],
    drift: 26,
    period: 70,
    start: TIMING.clouds,
  },
  {
    id: 'west',
    top: towers(160, 660, 250, [[0.2, 58, 0.19], [0.43, 112, 0.24], [0.67, 84, 0.2], [0.88, 42, 0.13]]),
    base: 250,
    size: [12, 30],
    drift: 44,
    period: 62,
    start: TIMING.clouds + 0.5,
  },
  {
    id: 'high',
    top: towers(1830, 2150, 150, [[0.28, 46, 0.26], [0.56, 72, 0.28], [0.84, 38, 0.17]]),
    base: 150,
    size: [10, 22],
    drift: 52,
    period: 84,
    start: TIMING.clouds + 1,
  },
]

/* ── wildlife ────────────────────────────────────────────────────────────── */

/** A bird on the wing, as a pencil flicks one: two curved wings and the dip of its body, 2 units across. */
const BIRD = 'M-1 0.15C-0.7 -0.35 -0.32 -0.42 -0.05 0.02C-0.02 0.1 0.02 0.1 0.05 0.02C0.32 -0.42 0.7 -0.35 1 0.15'

/**
 * Birds crossing the sky, left to right: a small skein over the range and a
 * few far off, higher and smaller. `x`, `y` is where each flock is seen
 * when the drawing is still; `members` are offsets from its leader.
 */
export const FLOCKS = [
  { x: 1560, y: 250, size: 22, speed: 44, members: [[0, 0], [-34, 14], [-64, 30], [-28, 36], [-96, 22]] },
  { x: 2010, y: 168, size: 15, speed: 32, members: [[0, 0], [-26, 10]] },
  { x: 880, y: 150, size: 13, speed: 28, members: [[0, 0], [-30, -8]] },
]
/** How large the birds are drawn, against their flock's `size`: small, so they never vie with the eagle. */
const BIRD_SIZE = 0.5

/**
 * Each flock's flight: from just past the left edge of the drawing to just
 * past the right (as fractions of its width, from where it is drawn), how long
 * that takes, and where along it the flock is when the drawing is finished.
 * Each bird beats its wings a few times, then glides.
 */
function buildBirds(rand) {
  const flocks = FLOCKS.map(({ x, y, size, speed, members }) => {
    const from = -(x + 160)
    const to = VIEW_W - x + 260
    const period = (to - from) / speed
    return {
      from: from / VIEW_W,
      to: to / VIEW_W,
      period: Math.round(period * 10) / 10,
      delay: Math.round((TIMING.birds * PACE - between(rand, 0.2, 0.7) * period) * 10) / 10,
      birds: members.map(([dx, dy]) => {
        // Drawn at half their flock's size: small and far off, beside the eagle.
        const span = size * between(rand, 0.82, 1.1) * BIRD_SIZE
        const height = span / 1.5
        return {
          box: { x: x + dx - span / 2, y: y + dy - height * 0.625, w: span, h: height },
          // Line weight in the bird's own units (2.4 across the box): about 0.8 in the drawing's.
          width: Math.round(((0.8 * 2.4) / span) * 1000) / 1000,
          opacity: Math.round(clamp(0.3 + span / BIRD_SIZE / 40, 0.4, 0.8) * 100) / 100,
          flap: Math.round(between(rand, 2.8, 3.9) * 100) / 100,
          phase: Math.round(between(rand, 0, 4) * 100) / 100,
          bob: Math.round(between(rand, 5.5, 8.5) * 10) / 10,
          bobPhase: Math.round(between(rand, 0, 8) * 10) / 10,
        }
      }),
    }
  })
  return { d: BIRD, view: '-1.2 -1 2.4 1.6', flocks }
}

/**
 * A pair of mallards on the river, side-on facing left with the waterline at
 * 0, about 48 units bill to tail: the drake with his bottle-green head, white
 * collar and chestnut breast, the hen in mottled brown. The water each one
 * disturbs (its wake and reflection) is drawn apart from the bird, which rocks
 * gently on it.
 */
const DUCK_BODY =
  'M-20.2 -18.4Q-19.4 -21.8 -15.6 -22.2Q-11.6 -22.2 -11.2 -18.4Q-11 -15.2 -9.8 -12.6Q-4 -11.6 4 -11Q12 -10.6 16.6 -10Q19.4 -9.6 22.4 -8.6Q19.8 -6 15.6 -3.6Q12.4 -1.2 7.6 -0.2L-7.4 -0.2Q-15.6 -0.6 -17.6 -5.2Q-18.6 -9.4 -17.2 -12.4Q-17.6 -14.6 -20.2 -15.4Z'
const DUCK_BILL = 'M-20 -18.2Q-23.2 -17.6 -26.2 -16.2Q-27 -15.2 -25.8 -14.9Q-22.8 -14.8 -20 -15.4Z'
const DUCK_WING = 'M-7.6 -9.6Q4 -11.4 19.6 -8.4Q11 -4.2 -2.6 -4.8Q-7.6 -6 -7.6 -9.6Z'
const DUCK_SPECULUM = { d: 'M7.6 -6.4Q10.4 -6.9 13 -7.4', stroke: '#45607e', line: 0.85, width: 1, wing: true }
const DUCK_WAKE = {
  d: 'M-22 0.6Q-6 1.3 12 0.7M15 -0.5q5 -0.7 10 -1.5M27.6 -2.5q4 -0.5 7.6 -1.1M38.4 -3.7q2.6 -0.3 4.8 -0.6M15.6 1.2q5 1.1 10 2.3M28.2 3.9q4 0.9 7.6 1.8M38.8 6.2q2.6 0.6 4.8 1.1M23.4 0.6h4M33.4 1.2h3M-27 1Q-24 -0.4 -20.6 0.2',
  stroke: INK,
  line: 0.4,
  width: 0.55,
}
const DUCK_REFLECTION = { d: 'M-16 2.8h25M-14 4.7h20M-11 6.6h14M-8 8.5h8', stroke: INK, line: 0.16, width: 1.3 }
/** The head's reflection, further down than the body's. */
const duckHeadReflection = (color, line) => ({ d: 'M-20 6.4h6.8M-19 8.3h4.8M-18 10.2h3', stroke: color, line, width: 1.2 })
const DRAKE = {
  wake: [DUCK_WAKE],
  mirror: [DUCK_REFLECTION, duckHeadReflection('#2c3a30', 0.32)],
  body: [
    { d: DUCK_BODY, fill: PALE },
    { d: DUCK_BODY, fill: '#9aa0a5', opacity: 0.26 },
    {
      d: 'M-20.2 -18.4Q-19.4 -21.8 -15.6 -22.2Q-11.6 -22.2 -11.2 -18.4Q-11 -15.6 -10.3 -13.6Q-13.8 -13.6 -17.3 -12.6Q-17.6 -14.6 -20.2 -15.4Z',
      fill: '#2c3a30',
      opacity: 0.9,
    },
    { d: 'M-17.4 -11.4Q-18.6 -8.6 -17.6 -5.2Q-15.6 -0.8 -9.6 -0.4Q-11.8 -5 -10.4 -11Q-13.8 -12 -17.4 -11.4Z', fill: '#7a4a32', opacity: 0.72 },
    { d: DUCK_WING, fill: '#6b6760', opacity: 0.3, line: 0.4, width: 0.4, wing: true },
    DUCK_SPECULUM,
    { d: 'M16.2 -9.8Q19.4 -9.6 22.4 -8.6Q19.8 -6 15.6 -3.6Q15 -7 16.2 -9.8Z', fill: DARK, opacity: 0.85 },
    { d: 'M17.4 -9.8Q17.2 -12.6 19.6 -12.4', line: 0.75, width: 0.55 },
    { d: DUCK_BODY, line: 0.75, width: 0.7 },
    { d: DUCK_BILL, fill: '#c2a24f', opacity: 0.9, line: 0.6, width: 0.45 },
  ],
}
const HEN = {
  wake: [DUCK_WAKE],
  mirror: [DUCK_REFLECTION, duckHeadReflection('#5a4433', 0.22)],
  body: [
    { d: DUCK_BODY, fill: PALE },
    { d: DUCK_BODY, fill: '#8f6c4b', opacity: 0.46 },
    { d: 'M-20 -18.6Q-19 -21.8 -15.6 -22.2Q-11.8 -22.2 -11.3 -18.8Q-15.4 -19.4 -20 -18.6Z', fill: '#5a4433', opacity: 0.5 },
    {
      d: 'M-6.4 -8.6q1.3 1.4 2.6 0M-1.4 -6.8q1.3 1.4 2.6 0M3.8 -8.9q1.3 1.4 2.6 0M8.6 -6.4q1.3 1.4 2.6 0M-3.6 -3.2q1.3 1.4 2.6 0M2.8 -3q1.3 1.4 2.6 0M13 -8.4q1.2 1.3 2.4 0M-12.6 -6.6q1.2 1.3 2.4 0M-14.2 -3q1.2 1.3 2.4 0',
      line: 0.45,
      width: 0.45,
    },
    { d: DUCK_WING, fill: '#5f4a37', opacity: 0.3, line: 0.4, width: 0.4, wing: true },
    DUCK_SPECULUM,
    { d: 'M-19.6 -17.8Q-15.6 -17.5 -11.6 -17.2', line: 0.55, width: 0.5 },
    { d: 'M-16.4 -18.8a0.7 0.7 0 1 0 0.01 0Z', fill: DARK },
    { d: DUCK_BODY, line: 0.75, width: 0.7 },
    { d: DUCK_BILL, fill: '#b07a45', opacity: 0.85, line: 0.6, width: 0.45 },
  ],
}

/**
 * The pair paddle slowly upstream past the bridge's reflection, turn, and
 * come back: `swim` units each way at `speed`. The drake leads one way and
 * the hen the other.
 */
export const DUCKS = {
  swim: 480,
  speed: 12,
  pair: [
    { x: 1990, y: 962, scale: 1, duck: DRAKE, rock: 2.8 },
    { x: 2040, y: 955, scale: 0.92, duck: HEN, rock: 3.3 },
  ],
}

function buildDucks(rand) {
  return {
    view: '-28 -24 76 36',
    pair: DUCKS.pair.map(({ x, y, scale, duck, rock }) => ({
      box: { x: x - 28 * scale, y: y - 24 * scale, w: 76 * scale, h: 36 * scale },
      rock,
      phase: Math.round(between(rand, 0, rock) * 10) / 10,
      wake: duck.wake,
      mirror: duck.mirror,
      body: duck.body,
    })),
  }
}

/* ── atmosphere ──────────────────────────────────────────────────────────── */

export const MIST = [
  // Low cloud lying along the valley, between the foot of the range and the forest.
  { x: 380, y: 752, w: 980, h: 78, opacity: 0.5, drift: 60, period: 38 },
  { x: 1180, y: 764, w: 760, h: 70, opacity: 0.55, drift: 44, period: 30 },
  { x: 1860, y: 770, w: 920, h: 74, opacity: 0.5, drift: 52, period: 34 },
  // Thin veils passing across the distant range and the peaks.
  { x: 620, y: 640, w: 1160, h: 50, opacity: 0.26, drift: 90, period: 44 },
  { x: 1720, y: 470, w: 860, h: 44, opacity: 0.2, drift: 80, period: 40 },
]

function buildParticles(rand) {
  return Array.from({ length: 26 }, () => ({
    x: between(rand, 40, 2360),
    y: between(rand, 40, 760),
    size: between(rand, 1.6, 2.8),
    fall: between(rand, 60, 130),
    sway: between(rand, -18, 18),
    period: between(rand, 12, 20),
    delay: between(rand, 0, 14),
    opacity: between(rand, 0.3, 0.6),
  }))
}

/* ── the scene ───────────────────────────────────────────────────────────── */

/**
 * How far into the seeded stream the range beyond, and then the rest of the
 * drawing, begin: where they began before the mountains were raised (RAISE)
 * and their shading laid afresh over the taller forms, which takes more of
 * the stream. So every other line of the drawing comes out as it always has.
 */
const STREAM = { far: 254634, rest: 345766 }

export function buildScene(seed = 2016) {
  // Nearer planes first: each one hides what lies behind it, so nothing hidden is drawn.
  const { ridge, tracedRidge, ...range } = buildRange(random(seed), (x) => Math.min(RANGE_BASE, foothillsAt(x) + 10))
  const far = buildFar(randomFrom(seed, STREAM.far), (x) => Math.min(ridge(x), foothillsAt(x) + 10))
  const rand = randomFrom(seed, STREAM.rest)
  const forest = buildForest(rand)
  const bridge = buildBridge(rand)
  const scene = {
    far,
    range,
    foothills: buildFoothills(rand),
    forest,
    bridge,
    shore: buildShore(rand),
    water: buildWater(rand, forest.tips, bridge.reflection),
    couple: buildCouple(rand),
    trees: buildTrees(rand),
    // The bank lies along the photo's peaks: where the raised ones stand in front of it, their paper hides it.
    clouds: CLOUD_PLACES.map((place) => buildCloud(rand, place, place.id === 'bank' ? (x) => tracedRidge(x) + 6 : undefined)),
    mist: MIST,
    particles: buildParticles(rand),
    birds: buildBirds(rand),
    ducks: buildDucks(rand),
  }
  // When the last line is down: the drawing then settles into its finished, still state.
  const all = [
    ...far.strokes,
    ...range.strokes,
    ...scene.foothills.strokes,
    ...scene.forest.strokes,
    ...scene.bridge.strokes,
    ...scene.shore.strokes,
    ...scene.water.strokes,
    ...scene.water.stones.strokes,
    ...scene.couple.reflection,
    ...scene.trees.flatMap((tree) => tree.strokes),
    ...scene.clouds.flatMap((cloud) => cloud.strokes),
  ]
  scene.duration = Math.max(TIMING.washes + 3.2, ...all.map((s) => s.at + s.dur))
  return scene
}
