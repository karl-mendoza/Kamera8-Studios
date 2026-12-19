/**
 * The Contact sketch, as data: a pencil drawing of an alpine lake in the
 * Canadian Rockies late in the day. On the left the lake lies open and calm
 * under a low, pale range, so the page's form can sit over it; on the right a
 * row of jagged peaks climbs to a horn, its layered rock banded with snow, a
 * glacier in the saddle beyond it. On the near shore a photographer works
 * while a bride and groom stand on a rock at the water's
 * edge, the horn above them (contactCrew.js draws the people).
 *
 * The same pencil as the About page's Banff sketch (sketch/pencil.js), and
 * the same drawing (2400 × 1100 units, seen from an eye 1.7 m above the
 * water, its horizon at 820): so its 3D view is built from these very lines
 * (contactWorld.js). Seeded, so it is drawn the same on every visit.
 */
import {
  between,
  buildCloud,
  chain,
  clamp,
  curve,
  fallSides,
  forestShade,
  hatchField,
  heightAt,
  heightTable,
  lengthOf,
  lerp,
  line,
  marchingSquares,
  patches,
  penLine,
  pieces,
  random,
  randomFrom,
  relative,
  riverStone,
  round,
  rugged,
  sampleField,
  skyline,
  smooth,
  smoothstep,
  spruce,
  stroke,
  substantial,
  thin,
  towers,
  treeTips,
  tremor,
  tuft,
  valueNoise,
  VIEW_H,
  waterStone,
} from '@/components/sketch/pencil'

/* The landscape's own colours, beside the pencil's: custom properties, set for each theme (banffSketch.css, contactSketch.css). */
const FAR = 'var(--sk-distant)'
const OCHRE = 'var(--sk-ochre)'
const GLINT = 'var(--ct-glint)'

/**
 * When each part of the drawing begins, in beats (PACE turns them into
 * seconds): the skylines, the shading of the peaks, the forest and the lake,
 * the near shore, then the people, colour last. The mountains' beats are
 * gathered in further (MOUNTAINS), so the pen goes from the peaks to the
 * water without a pause.
 */
export const TIMING = {
  far: 0.3,
  ridge: 0.6,
  shade: 2.1,
  contours: 2.6,
  foothills: 1.3,
  forest: 1.6,
  clouds: 3,
  lake: 3.4,
  shore: 3.9,
  trees: 4.4,
  crew: 5,
  couple: 5.4,
  washes: 5.9,
  birds: 6.6,
}

const MOUNTAINS = 0.34
const MOUNTAIN_STROKES = 0.9
const mountainBeat = (beats) => TIMING.far + (beats - TIMING.far) * MOUNTAINS

/* ── the lake ────────────────────────────────────────────────────────────── */

/** The lake's far shore, where the forest stands at the water. */
export const farShoreAt = (x) => 826 + 2 * Math.sin(x / 210) + 1.2 * Math.sin(x / 67 + 2)

/**
 * The near shore: the water's edge, sweeping up from the foot of the drawing
 * on the left to a low meadow along the right, with a granite point where the
 * bride and groom stand.
 */
export const NEAR_SHORE = [
  [1150, 1160], [1196, 1090], [1240, 1036], [1290, 994], [1344, 964], [1404, 945], [1476, 933], [1556, 924], [1636, 918],
  [1716, 913], [1786, 909], [1832, 905], [1866, 899], [1908, 896], [1950, 898], [1986, 903], [2036, 907], [2120, 910],
  [2220, 912], [2340, 914], [2470, 915],
]
export const nearShoreAt = (x) => (x < NEAR_SHORE[0][0] ? VIEW_H + 60 : heightAt(NEAR_SHORE, x))

/** The rock at the water's edge the bride and groom stand on: its middle, half-width and height. */
export const COUPLE_ROCK = { cx: 1906, cy: 902, rx: 76, ry: 15 }

/* ── the range ───────────────────────────────────────────────────────────── */

/**
 * The near range's skyline, left to right: a long shoulder out of the forest
 * to a broad summit with a lesser one on its east ridge, a col, the horn
 * above the couple, the saddle beyond it where the glacier lies, and a massif
 * running off the right edge.
 */
export const RIDGE = [
  [968, 760], [1010, 728], [1052, 690], [1094, 648], [1132, 606], [1168, 562], [1200, 520], [1230, 480], [1256, 446], [1276, 422],
  [1290, 410], [1306, 420], [1330, 438], [1352, 444], [1378, 436], [1402, 428], [1426, 444], [1460, 468], [1500, 488], [1540, 500],
  [1580, 500], [1610, 482], [1640, 450], [1672, 410], [1704, 366], [1734, 318], [1766, 278], [1796, 246], [1822, 224], [1846, 209],
  [1862, 202], [1878, 214], [1900, 240], [1928, 282], [1958, 328], [1990, 372], [2022, 410], [2058, 442], [2100, 462], [2140, 448],
  [2182, 418], [2222, 388], [2258, 362], [2290, 344], [2328, 356], [2370, 372], [2420, 392], [2470, 410],
]
/** Its summits, left to right: the broad one and the lesser on its ridge, the horn, the massif. */
export const SUMMITS = [1290, 1402, 1862, 2290]
export const HORN = [1862, 202]
/**
 * The glacier in the cirque under the saddle between the horn and the massif:
 * its outline, wide under the col (it reaches above the skyline, which bounds
 * it there) and narrowing down its tongue.
 */
export const GLACIER = [
  [1978, 300], [2242, 300], [2236, 420], [2222, 500], [2200, 572], [2174, 630], [2140, 668], [2100, 682],
  [2068, 672], [2050, 640], [2034, 588], [2018, 526], [2000, 450], [1986, 380],
]

/** Whether a point lies within an outline. */
function inside(points, x, y) {
  let within = false
  for (let index = 0, last = points.length - 1; index < points.length; last = index, index += 1) {
    const [xi, yi] = points[index]
    const [xj, yj] = points[last]
    if (yi > y !== yj > y && x < xi + ((xj - xi) * (y - yi)) / (yj - yi)) within = !within
  }
  return within
}

/** Where an outline begins and ends along the level y. */
export function spanAt(points, y) {
  let left = Infinity
  let right = -Infinity
  for (let index = 0, last = points.length - 1; index < points.length; last = index, index += 1) {
    const [xi, yi] = points[index]
    const [xj, yj] = points[last]
    if (yi > y === yj > y) continue
    const x = xi + ((xj - xi) * (y - yi)) / (yj - yi)
    left = Math.min(left, x)
    right = Math.max(right, x)
  }
  return [left, right]
}

/**
 * Where the forest on the range's lower slopes gives way to scree: higher up
 * the spurs (TONGUES), lower in the gullies, where avalanches keep it clear,
 * and lowest under the glacier, which has only lately drawn back from there
 * (CLEARINGS). Each: where it is, how far it reaches, and how wide it is.
 */
const CLEARINGS = [[1384, 18, 10], [1520, 14, 9], [1598, 30, 20], [1690, 16, 10], [1846, 14, 9], [2104, 40, 50], [2214, 16, 10], [2404, 18, 12]]
const TONGUES = [[1340, 24, 15], [1448, 18, 12], [1756, 26, 16], [1936, 20, 12], [2342, 22, 14]]
const reach = (list, x) => list.reduce((most, [at, size, width]) => Math.max(most, size * Math.exp(-(((x - at) / width) ** 2))), 0)
export const treelineAt = (x) => 722 + 11 * Math.sin(x / 97 + 1) + 6 * Math.sin(x / 37) + reach(CLEARINGS, x) - reach(TONGUES, x)

/**
 * The range beyond, paler with distance: low and rounded along the left, over
 * the open water, rising behind the near peaks on the right, where it shows in
 * their cols.
 */
export const FAR_RIDGE = [
  [-60, 700], [40, 684], [130, 664], [210, 650], [290, 654], [370, 640], [440, 622], [500, 610], [556, 604], [610, 616],
  [672, 636], [740, 642], [806, 626], [868, 608], [930, 596], [990, 604], [1050, 588], [1120, 566], [1190, 540], [1260, 516],
  [1330, 494], [1400, 474], [1470, 456], [1540, 444], [1600, 452], [1660, 440], [1760, 410], [1860, 398], [1960, 404],
  [2040, 418], [2110, 424], [2180, 404], [2250, 386], [2330, 380], [2410, 390], [2470, 398],
]
export const FAR_SUMMITS = [210, 556, 930, 1540, 1860, 2330]

/** Forested hills along the left of the lake, in front of the range beyond. */
export const FOOTHILLS = [
  [-60, 768], [60, 756], [170, 744], [280, 750], [390, 760], [500, 748], [610, 736], [720, 744], [830, 756], [930, 762], [1000, 770],
]
const foothillsAt = heightTable(FOOTHILLS)

/** Where the near range meets the forest along the lake: its foot. */
export const RANGE_FOOT = 800

/**
 * How the near range's faces lie, left to right: the spurs running down from
 * each summit and the gullies from each col, which part one face from the next
 * (each a line from the skyline to the forest, as y goes down); and each face
 * between two of them, lit by the low sun in the west or turned from it into
 * shade (`light`: its tone, 0 white … 1 dark), and the way its fall line runs
 * (`fall`, radians, y down). The horn's west face is parted again by a lesser
 * spur, so it turns to the light in two facets.
 */
export const PARTINGS = [
  [[1290, 410], [1296, 470], [1306, 540], [1318, 620], [1330, 700], [1340, 800]],
  [[1402, 428], [1408, 490], [1418, 560], [1430, 640], [1440, 720], [1446, 800]],
  [[1580, 500], [1584, 560], [1590, 640], [1598, 800]],
  [[1734, 318], [1737, 400], [1742, 500], [1748, 620], [1754, 800]],
  [[1862, 202], [1872, 280], [1886, 370], [1898, 460], [1912, 560], [1926, 660], [1938, 800]],
  [[2100, 462], [2104, 540], [2110, 640], [2118, 800]],
  [[2290, 344], [2300, 420], [2312, 520], [2326, 640], [2340, 800]],
]
export const FACES = [
  { light: 0.2, fall: 2.0, lit: true },
  { light: 0.6, fall: 1.02 },
  { light: 0.5, fall: 1.1 },
  { light: 0.24, fall: 2.08, lit: true },
  { light: 0.12, fall: 1.88, lit: true },
  { light: 0.66, fall: 0.98 },
  { light: 0.18, fall: 1.98, lit: true },
  { light: 0.56, fall: 1.06 },
]
/** x of a parting (a line running down, sorted by y) at y. */
function partingAt(points, y) {
  if (y <= points[0][1]) return points[0][0]
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1]
    const [x1, y1] = points[index]
    if (y <= y1) return lerp(x0, x1, (y - y0) / (y1 - y0 || 1))
  }
  return points[points.length - 1][0]
}

/**
 * The near range's own noise, which places everything in its rock: where the
 * partings waver, its beds and ledges, its gullies and scree. The 3D view
 * (contactWorld.js) places its rock with the same.
 */
export const rangeNoise = valueNoise(23)

/** How a parting wavers from its line, as a ridge does: in long sweeps and small kinks. */
const waver = (index, y) => 16 * (rangeNoise(y / 48, index * 7.3) - 0.5) + 5 * (rangeNoise(y / 13 + 40, index * 3.1) - 0.5)

/** Where parting `index` (PARTINGS) crosses the level y, wavering. */
export const partingX = (index, y) => partingAt(PARTINGS[index], y) + waver(index, y)

/** How far x lies to the right of the couloir's line at y (the parting from the col between the summits). */
export const couloirOffset = (x, y) => x - partingAt(PARTINGS[2], y) - waver(2, y)

/** The level through the range's layered limestone at a point: its beds dip gently to the east. */
export const beddingAt = (x, y) => y - 0.12 * (x - HORN[0]) + 10 * rangeNoise(x / 160, 3)

/** Its darker bands along the bedding, broken here and there: 0 … 1. */
export const bandAt = (x, bedding) => smoothstep(0.56, 0.7, rangeNoise(bedding / 10, x / 260)) * smoothstep(0.25, 0.5, rangeNoise(x / 120 + 11, bedding / 50))

/** The ledges along the bedding, where the snow lies: 0 … 1. */
export const ledgeAt = (x, bedding) =>
  smoothstep(0.74, 0.82, rangeNoise(bedding / 5 + 50, x / 180)) * smoothstep(0.35, 0.6, rangeNoise(x / 90 + 31, bedding / 30))

/**
 * Where the scree begins above the forest (`forest`, where it starts at x):
 * in cones reaching up into the gullies, each its own height, its sides
 * straight, at the angle loose stone comes to rest.
 */
export function screeTopAt(x, forest) {
  const phase = x / 104 + 1.7 * rangeNoise(x / 300, 9)
  const cone = (18 + 24 * rangeNoise(Math.floor(phase) * 3.7, 13)) * (1 - Math.abs(2 * (phase % 1) - 1))
  return forest - 56 - cone + 12 * (rangeNoise(x / 40, 5) - 0.5)
}

/**
 * Light and shade on the near range, as a pencil sees it at the end of the
 * day: each face as it is turned to the low sun (FACES), the sunlit ones pale,
 * crossed by the darker bands of the Rockies' layered limestone, the shaded
 * ones dark, with snow lying thin along the ledges and in the gullies; a snow
 * couloir down from the col between the summits; the glacier white; then the
 * scree, a pale stipple of stones, down to the forest (`forestAt`), all of it
 * paler towards the lake, through the haze over it. `out` gets the tone
 * (0 white paper … 1 the darkest pencil) and the direction strokes run there.
 */
function rangeLight(ridge, noise, forestAt, glacierAt) {
  return (x, y, out) => {
    const top = ridge(x)
    const forest = forestAt(x)
    if (y < top + 1.2 || y > forest + 12) return false
    const depth = y - top
    const grain = noise(x / 14 + 7, y / 14)
    if (depth > 5 && glacierAt(x, y)) {
      // The glacier: white paper (its crevasses are drawn below), its flow running down from the col.
      out.tone = 0.03 + 0.08 * grain
      out.angle = 1.5 + 0.35 * Math.tanh((x - 2110) / 90)
      return true
    }
    // Which face the point is on: how many partings lie to its left.
    let index = 0
    while (index < PARTINGS.length && partingX(index, y) <= x) index += 1
    const face = FACES[index]
    // The bedding, dipping gently to the east: long bands of darker rock, broken here and there, and snow on the ledges.
    const bedding = beddingAt(x, y)
    const band = bandAt(x, bedding)
    const ledge = ledgeAt(x, bedding)
    // Lower down, the faces' light and shade give way to the even slopes at the range's foot.
    const form = 1 - 0.6 * Math.max(smoothstep(200, 420, depth), smoothstep(540, 700, y))
    if (face.lit) {
      // In the sun the rock is pale: only its darker bands are drawn, along the bedding.
      out.tone = lerp(0.1, face.light * 0.5 + 0.46 * band + 0.06 * grain, form)
      out.angle = band > 0.2 ? -0.12 + 0.12 * (noise(x / 40 + 3, y / 40) - 0.5) : face.fall + 0.2 * (noise(x / 30 + 9, y / 30) - 0.5)
    } else {
      // Gullies run down the shaded faces along the fall line; the deepest hold snow.
      const along = x - ((y - top) * Math.cos(face.fall)) / Math.sin(face.fall)
      const gully = noise(along / 7 + 20, y / 60)
      const snow = smoothstep(0.7, 0.82, gully) * smoothstep(30, 110, depth)
      const shade = face.light + 0.16 * band + 0.12 * grain + 0.1 * (1 - smoothstep(0, 70, depth))
      out.tone = lerp(0.28, lerp(shade, 0.2, snow), form)
      out.angle = face.fall + 0.25 * (noise(x / 30 + 9, y / 30) - 0.5)
    }
    out.tone = lerp(out.tone, 0.03, ledge * 0.9)
    // The couloir from the col: its rock walls darker, snow down its middle, widening as it runs down.
    const couloir = Math.abs(couloirOffset(x, y))
    const wall = (1 - smoothstep(8 + 0.06 * depth, 44 + 0.08 * depth, couloir)) * smoothstep(0, 30, depth)
    if ((0.36 + 0.1 * grain) * wall > out.tone) {
      out.tone = (0.36 + 0.1 * grain) * wall
      out.angle = 1.51 + 0.2 * (grain - 0.5)
    }
    out.tone = lerp(out.tone, 0.04, 1 - smoothstep(3 + 0.04 * depth, 6 + 0.06 * depth, couloir))
    // Scree below the cliffs, down to the trees, in cones reaching up into the gullies: pale, a stipple of stones,
    // the strokes short and down the fall line.
    const screeTop = screeTopAt(x, forest)
    const scree = smoothstep(screeTop - 6, screeTop + 18, y)
    const stones = smoothstep(0.6, 0.82, noise(x / 6 + 70, y / 4.5))
    out.tone = lerp(out.tone, 0.06 + 0.4 * stones, scree)
    if (scree > 0.5) out.angle = face.fall + 0.3 * (grain - 0.5)
    // Paler towards the lake, through the haze over it.
    out.tone *= 1 - 0.35 * smoothstep(560, 740, y)
    return true
  }
}

export const glacierAt = (x, y) => inside(GLACIER, x + 18 * (rangeNoise(y / 40, 61) - 0.5), y + 10 * (rangeNoise(x / 34, 67) - 0.5))

/** How far a point lies inside the glacier's edge (units; outside it, less than 0), the edge wavering as glacierAt's does. */
export function glacierInside(x, y) {
  const qx = x + 18 * (rangeNoise(y / 40, 61) - 0.5)
  const qy = y + 10 * (rangeNoise(x / 34, 67) - 0.5)
  let distance = Infinity
  for (let index = 0, last = GLACIER.length - 1; index < GLACIER.length; last = index, index += 1) {
    const [ax, ay] = GLACIER[index]
    const ex = GLACIER[last][0] - ax
    const ey = GLACIER[last][1] - ay
    const t = clamp(((qx - ax) * ex + (qy - ay) * ey) / (ex * ex + ey * ey), 0, 1)
    distance = Math.min(distance, Math.hypot(qx - ax - ex * t, qy - ay - ey * t))
  }
  return inside(GLACIER, qx, qy) ? distance : -distance
}

/** The near range's skyline as the pencil draws it: rugged and trembling a little, from the scene's own random numbers. */
const rangeOutline = (rand) => tremor(rugged(RIDGE, rand, { depth: 2, factor: 0.07 }), rand, { step: 7, amount: 0.45 })
/** The range beyond's, the same way. */
const farOutline = (rand) => tremor(rugged(FAR_RIDGE, rand, { depth: 2, factor: 0.06 }), rand, { step: 9, amount: 0.45 })

function buildRange(rand) {
  const outline = rangeOutline(rand)
  const ridge = heightTable(outline)
  // Where the forest begins on the lower slopes; on the low shoulder at the left, it covers the skyline itself.
  const forestAt = (x) => Math.max(treelineAt(x), ridge(x) + 4)
  const noise = rangeNoise
  const light = rangeLight(ridge, noise, forestAt, glacierAt)
  const field = sampleField({ x0: 960, x1: 2470, y0: 196, y1: RANGE_FOOT }, 2.5, light)

  // The pen works out from the horn, then along the peaks to either side.
  const order = (x, y) => clamp(Math.hypot((x - HORN[0]) / 900, (y - HORN[1]) / 700), 0, 1)
  const dim = (x, y) => 1 - 0.45 * smoothstep(600, 760, y)
  const pass = (options, look) =>
    patches(rand, hatchField(rand, field, options), { order, dim, dur: 0.6 * MOUNTAIN_STROKES, jitter: 0.15 * MOUNTAINS, ...look })
  const shading = [
    ...pass({ spacing: 4.6, length: [9, 20], light: 0.2, dark: 0.5 }, { at: mountainBeat(TIMING.shade), span: 4.2 * MOUNTAINS, width: 0.7, opacity: 0.58 }),
    ...pass({ spacing: 4.6, length: [8, 18], light: 0.42, dark: 0.7, turn: 0.12 }, { at: mountainBeat(TIMING.shade + 1), span: 4 * MOUNTAINS, width: 0.72, opacity: 0.66 }),
    ...pass(
      { spacing: 5, length: [7, 14], light: 0.6, dark: 0.86, turn: 0.95, wobble: 0.1 },
      { at: mountainBeat(TIMING.shade + 2), span: 3.8 * MOUNTAINS, width: 0.7, opacity: 0.62 },
    ),
  ]

  // Where rock meets snow sharply, the pencil draws the edge: the ledges' and the gullies'.
  const step = 4
  const grid = []
  const probe = { tone: 0, angle: 0 }
  for (let y = 196; y <= RANGE_FOOT; y += step) {
    const row = []
    for (let x = 960; x <= 2470; x += step) row.push(light(x, y, probe) ? probe.tone : null)
    grid.push(row)
  }
  const edges = chain(marchingSquares(grid, step, 960, 196, 0.32))
    .map((points) => thin(smooth(points, 1), 2.2))
    .filter(substantial(26, 14))
    .flatMap((points) => pieces(points, rand, [14, 42], [2, 6]))
    .filter((points) => {
      const [x, y] = points[points.length >> 1]
      return y > ridge(x) + 4 && y < forestAt(x) - 24
    })
    .map((points) => {
      const [x, y] = points[points.length >> 1]
      return stroke(line(points), {
        width: 0.7,
        opacity: 0.56 * between(rand, 0.8, 1.1) * dim(x, y),
        at: mountainBeat(TIMING.contours + 3.2 * order(x, y) + between(rand, 0, 0.2)),
        dur: Math.max(0.12, (lengthOf(points) / 120) * MOUNTAIN_STROKES),
      })
    })

  // The glacier's crevasses, in the icefall where it steepens below the col: rows of short cracks across its flow, each
  // row bowed down the slope in the middle, where the ice moves fastest, and uneven, as the ice breaks.
  let crevasses = ''
  for (const [row, level] of [528, 548, 570, 594, 620, 648].entries()) {
    const [left, right] = spanAt(GLACIER, level)
    const middle = (left + right) / 2
    const half = (right - left) / 2
    const bow = (x) => level + 9 * (1 - ((x - middle) / half) ** 2) + 5 * (noise(x / 26, row * 5.1 + 80) - 0.5)
    for (let x = left + between(rand, 12, 26); x < right - 16; ) {
      const length = between(rand, 5, 20)
      if (rand() > 0.3 && glacierAt(x, bow(x)) && glacierAt(x + length, bow(x + length))) {
        const sag = between(rand, 0.2, 1.4)
        crevasses += curve([[x, bow(x)], [x + length / 2, bow(x + length / 2) + sag], [x + length, bow(x + length) + between(rand, -0.8, 0.8)]])
      }
      x += length + between(rand, 6, 22)
    }
  }
  // Its rim, where it meets pale rock (against the shaded face, the shading draws it).
  const mask = []
  for (let y = 360; y <= 700; y += 3) {
    const row = []
    for (let x = 1960; x <= 2260; x += 3) row.push(y > ridge(x) + 5 && glacierAt(x, y) ? 1 : 0)
    mask.push(row)
  }
  const rim = chain(marchingSquares(mask, 3, 1960, 360, 0.5))
    .map((points) => smooth(points, 2))
    .flatMap((points) => pieces(points, rand, [16, 40], [3, 9]))
    .filter((points) => {
      const [x, y] = points[points.length >> 1]
      return x > 2075 && y > ridge(x) + 12
    })
  // The moraine heaped round its tongue, and the meltwater running from it down through the scree to the trees.
  const moraine = tremor(
    GLACIER.slice(4, 11).map(([x, y]) => {
      const away = Math.hypot(x - 2110, y - 560)
      return [x + (7 * (x - 2110)) / away, y + (7 * (y - 560)) / away]
    }),
    rand,
    { step: 6, amount: 1.4 },
  )
  const stream = []
  for (let y = 690; y < forestAt(2100) + 8; y += 5) stream.push([2100 + 3 * Math.sin(y / 9) + between(rand, -0.8, 0.8), y])

  const strokes = [
    ...shading,
    ...edges,
    stroke(crevasses, { width: 0.6, opacity: 0.46, at: mountainBeat(TIMING.contours + 2.4), dur: 0.9 }),
    stroke(rim.map((points) => line(points)).join(''), { width: 0.6, opacity: 0.4, at: mountainBeat(TIMING.contours + 2.2), dur: 0.8 }),
    stroke(pieces(moraine, rand, [10, 26], [3, 8]).map((piece) => line(piece)).join(''), {
      width: 0.6,
      opacity: 0.4,
      at: mountainBeat(TIMING.contours + 2.8),
      dur: 0.6,
    }),
    stroke(line(stream), { width: 0.55, opacity: 0.42, at: mountainBeat(TIMING.contours + 3), dur: 0.5 }),
    ...skyline(rand, outline, {
      start: HORN[0],
      at: mountainBeat(TIMING.ridge),
      speed: 430 / MOUNTAINS,
      weight: (x, y) => (field.tone(x, y + 9) + 0.05) / 0.75,
      width: [1.05, 1.8],
      opacity: [0.62, 0.96],
    }),
    // A lighter second pass, slightly offset, the way a pencil goes over a line twice.
    ...skyline(rand, tremor(outline.filter((_, index) => index % 3 === 0).map(([x, y]) => [x + 0.8, y + 1.4]), rand, { step: 16, amount: 1 }), {
      start: HORN[0],
      at: mountainBeat(TIMING.ridge + 0.5),
      speed: 400 / MOUNTAINS,
      weight: () => 0,
      width: [0.6, 0.6],
      opacity: [0.28, 0.28],
    }),
  ]
  const fill = `${line(outline)}L2470 ${RANGE_FOOT + 60}L960 ${RANGE_FOOT + 60}Z`
  // The glacier's area, for its wash: along the skyline over the col, then round its tongue.
  const col = Array.from({ length: 43 }, (_, k) => 1986 + k * 6)
  const glacier = `M${col.map((x) => `${x} ${round(ridge(x))}`).join('L')}${GLACIER.slice(2).map(([x, y]) => `L${x} ${y}`).join('')}Z`
  return { strokes, fill, ridge, glacier, forest: buildSlopeForest(rand, forestAt) }
}

/**
 * The forest on the range's lower slopes, smaller than the one along the
 * shore, being farther off: its ragged edge against the scree, a second rank
 * of spires below it, and their shade, fading into the haze over the lake.
 */
function buildSlopeForest(rand, forestAt) {
  const edge = treeTips(rand, 968, 2470, (x) => forestAt(x) + 8, [6, 12], [3.5, 6.5])
  const rank = treeTips(rand, 968, 2470, (x) => forestAt(x) + 34, [7, 14], [4, 7.5])
  const weight = (x) => lerp(0.55, 0.9, smoothstep(1000, 1500, x))
  const shade = [
    ...forestShade(rand, edge.tips, () => RANGE_FOOT, { fade: 36, weight }),
    ...forestShade(rand, rank.tips, () => RANGE_FOOT, { fade: 30, weight: (x) => weight(x) * 0.8 }),
  ]
  return {
    fill: `${relative(edge)} ${2470 - Math.round(edge[edge.length - 1][0])} 0V${RANGE_FOOT + 60}H968Z`,
    strokes: [
      ...penLine(rand, edge, { at: TIMING.forest - 0.2, speed: 900, width: 0.6, opacity: 0.5 }),
      ...penLine(rand, rank, { at: TIMING.forest + 0.1, speed: 900, width: 0.55, opacity: 0.34 }),
      ...patches(rand, shade, { cell: 60, at: TIMING.forest + 0.5, span: 2.2, width: 0.5, opacity: 0.36, order: (x) => (x - 968) / 1502 }),
    ],
  }
}

function buildFar(rand, hiddenAt) {
  const outline = farOutline(rand)
  const ridge = heightTable(outline)
  const side = fallSides(FAR_SUMMITS, ridge)
  const noise = valueNoise(31)
  const field = sampleField({ x0: -60, x1: 2470, y0: 376, y1: 790 }, 3, (x, y, out) => {
    const top = ridge(x)
    if (y < top + 1.5 || y > hiddenAt(x) + 30) return false
    const depth = y - top
    if (side(x) < 0) {
      out.tone = 0.08 + 0.34 * smoothstep(0.45, 0.9, noise(x / 40, depth / 8))
      out.angle = Math.atan2(ridge(x + 8) - ridge(x - 8), 16)
      out.tone *= 1 - smoothstep(30, 120, depth)
    } else {
      // The sides turned from the sun: shaded just under the skyline, in strokes slanting down its fall, soon lost in the haze.
      out.tone = 0.3 + 0.2 * smoothstep(0.3, 0.8, noise(x / 7, depth / 40))
      out.angle = 1.05 + 0.3 * (noise(x / 25 + 9, depth / 25) - 0.5)
      out.tone *= 1 - smoothstep(8, 46 + 30 * noise(x / 60, 17), depth)
    }
    return true
  })
  const order = (x) => (x + 60) / 2530
  const strokes = [
    ...skyline(rand, outline, {
      start: -60,
      at: mountainBeat(TIMING.far),
      speed: 800 / MOUNTAINS,
      weight: (x, y) => field.tone(x, y + 8) / 0.6,
      width: [0.8, 1.2],
      opacity: [0.4, 0.6],
      color: FAR,
    }),
    ...patches(rand, hatchField(rand, field, { spacing: 5.2, length: [10, 22], light: 0.08, dark: 0.46 }), {
      at: mountainBeat(TIMING.shade - 0.4),
      span: 3.6 * MOUNTAINS,
      dur: 0.6 * MOUNTAIN_STROKES,
      jitter: 0.15 * MOUNTAINS,
      width: 0.45,
      opacity: 0.32,
      color: FAR,
      order,
    }),
  ]
  const fill = `${line(outline)}L2470 ${RANGE_FOOT + 60}L-60 ${RANGE_FOOT + 60}Z`
  return { strokes, fill, ridge }
}

/* ── forest ──────────────────────────────────────────────────────────────── */

function buildFoothills(rand) {
  const crest = treeTips(rand, -60, 1010, (x) => foothillsAt(x) + 12, [8, 16], [4.5, 8])
  const shade = forestShade(rand, crest.tips, () => 812, { fade: 46, weight: () => 0.5 })
  return {
    fill: `${relative(crest)} ${1010 - Math.round(crest[crest.length - 1][0])} 0V860H-60Z`,
    strokes: [
      ...penLine(rand, crest, { at: TIMING.foothills, speed: 560, width: 0.6, opacity: 0.4 }),
      ...patches(rand, shade, { cell: 70, at: TIMING.foothills + 0.5, span: 2.2, width: 0.5, opacity: 0.28, order: (x) => (x + 60) / 1070 }),
    ],
  }
}

/** The forest along the far shore: where its tips stand, two rows deep, and its shade down to the water. */
function buildForest(rand) {
  const back = treeTips(rand, -60, 2470, (x) => farShoreAt(x) - 6, [10, 20], [4.5, 8])
  const front = treeTips(rand, -60, 2470, (x) => farShoreAt(x) + 1, [13, 28], [5, 9.5])
  // Darker to the right, beneath the peaks; light on the left, under the page's words.
  const weight = (x) => lerp(0.45, 1, smoothstep(700, 1500, x))
  const shade = [
    ...forestShade(rand, back.tips, (x) => farShoreAt(x), { fade: 40, weight }),
    ...forestShade(rand, front.tips, (x) => farShoreAt(x) + 1, { fade: 44, weight }),
  ]
  const order = (x) => (x + 60) / 2530
  return {
    tips: front.tips,
    fill: `${relative(back)} ${2470 - Math.round(back[back.length - 1][0])} 0V${Math.round(farShoreAt(2470)) + 2}H-60Z`,
    strokes: [
      ...penLine(rand, back, { at: TIMING.forest, speed: 820, width: 0.62, opacity: 0.48 }),
      ...penLine(rand, front, { at: TIMING.forest + 0.3, speed: 820, width: 0.82, opacity: 0.64 }),
      ...patches(rand, shade, { cell: 64, at: TIMING.forest + 0.8, span: 2.6, width: 0.55, opacity: 0.44, order }),
    ],
  }
}

/* ── the water ───────────────────────────────────────────────────────────── */

/**
 * The lake, still in the evening: long level ripples, closer and longer
 * towards us; the forest on the far shore upside down in it, broken by the
 * ripples; the pale range beyond mirrored as a ghost of its skyline; and the
 * light on the water, a few bright strokes that come and go (`glints`).
 */
function buildLake(rand, forestTips, farRidge, nearRidge) {
  const inLake = (x, y) => y > farShoreAt(x) + 3 && y < nearShoreAt(x) - 4
  const ripples = []
  for (let y = 832; y < VIEW_H + 20; y += between(rand, 7, 12) * (1 + (y - 826) / 140)) {
    for (let x = -40 + between(rand, 0, 90); x < 2440; x += between(rand, 90, 240)) {
      const length = between(rand, 14, 70) * (1 + (y - 826) / 160)
      if (!inLake(x, y) || !inLake(x + length, y)) continue
      ripples.push([[x, y], [x + length * 0.5, y + between(rand, -0.6, 0.6)], [x + length, y]])
    }
  }

  // The forest, upside down: its spires reach down from the shore, broken by the ripples.
  const forest = []
  for (const tip of forestTips) {
    if (rand() < 0.35) continue
    const shore = farShoreAt(tip.x) + 2
    const end = shore + (shore - tip.y) * between(rand, 0.7, 0.95)
    for (let y = shore + between(rand, 1, 4); y < end - 2; ) {
      const length = between(rand, 3, 9)
      if (inLake(tip.x, y)) forest.push([[tip.x + between(rand, -0.5, 0.5), y], [tip.x + between(rand, -0.7, 0.7), Math.min(end, y + length)]])
      y += length + between(rand, 2, 6)
    }
  }

  // The skylines mirrored: short level strokes along where each would lie in still water.
  const mirror = (ridge, x0, x1, gap) => {
    const marks = []
    for (let x = x0; x < x1; x += between(rand, gap * 0.6, gap * 1.4)) {
      const shore = farShoreAt(x)
      const y = shore + (shore - ridge(x)) * 0.92
      const length = between(rand, 8, 26)
      if (inLake(x, y) && inLake(x + length, y)) marks.push([[x, y], [x + length, y + between(rand, -0.4, 0.4)]])
    }
    return marks
  }
  const ghosts = [...mirror(farRidge, -40, 1100, 22), ...mirror(nearRidge, 980, 1300, 18)]

  // The light on the water: a few bright strokes in the open lake, and along the far shore's reflection.
  const glints = Array.from({ length: 3 }, () => [])
  for (let k = 0; k < 54; k += 1) {
    const y = between(rand, 836, 1060)
    const x = between(rand, 120, 2300)
    const length = between(rand, 10, 34) * (1 + (y - 826) / 200)
    if (inLake(x, y) && inLake(x + length, y)) glints[k % 3].push([[x, y], [x + length, y]])
  }

  const area = `M-60 ${round(farShoreAt(-60))}${Array.from({ length: 64 }, (_, k) => {
    const x = -60 + (k + 1) * (2530 / 64)
    return `L${round(x)} ${round(farShoreAt(x))}`
  }).join('')}L2470 ${NEAR_SHORE[NEAR_SHORE.length - 1][1]}${[...NEAR_SHORE].reverse().map(([x, y]) => `L${x} ${y}`).join('')}L-60 ${VIEW_H + 60}Z`

  const order = (x, y) => (x + 60) / 2530 + (y - 826) / 500
  return {
    area,
    strokes: [
      ...patches(rand, ripples, { cell: 160, at: TIMING.lake, span: 2.2, dur: 0.9, width: 0.55, opacity: 0.26, order }),
      ...patches(rand, forest, { cell: 90, at: TIMING.lake + 0.5, span: 2, width: 0.55, opacity: 0.24, order: (x) => (x + 60) / 2530 }),
      ...patches(rand, ghosts, { cell: 120, at: TIMING.lake + 0.9, span: 1.6, width: 0.5, opacity: 0.18, color: FAR, order: (x) => (x + 40) / 1340 }),
    ],
    glints: glints.map((lines) => lines.map(([[x0, y0], [x1, y1]]) => `M${round(x0)} ${round(y0)}L${round(x1)} ${round(y1)}`).join('')),
    glint: GLINT,
  }
}

/* ── the near shore ──────────────────────────────────────────────────────── */

/**
 * The people, where they stand on the shore (in the drawing; contactCrew.js
 * draws them there): the photographer on the meadow to the left of the point,
 * and the bride and groom on the rock at its tip. `height` is how tall each is drawn.
 */
export const PEOPLE = {
  photographer: { x: 1478, y: 958, height: 149 },
  bride: { x: 1898, y: 901, height: 100 },
  groom: { x: 1916, y: 901, height: 110 },
}

/** Where nothing grows or lies on the meadow: where the people stand. */
const clear = (x, y) =>
  Object.values(PEOPLE).some((person) => Math.abs(x - person.x) < person.height * 0.24 && Math.abs(y - person.y) < 12) ||
  (Math.abs(x - COUPLE_ROCK.cx) < COUPLE_ROCK.rx * 1.1 && y < COUPLE_ROCK.cy + COUPLE_ROCK.ry)

/** Wildflowers in the meadow grass: fireweed, paintbrush and lupine, a dab of colour each. */
const FLOWER_COLOURS = ['var(--ct-fireweed)', 'var(--ct-paintbrush)', 'var(--ct-lupine)']

function buildShore(rand) {
  const strokes = penLine(rand, tremor(NEAR_SHORE, rand, { step: 14, amount: 0.9 }), {
    at: TIMING.shore,
    speed: 640,
    width: 1,
    opacity: 0.6,
    size: [50, 150],
  })

  // The granite point the couple stand on, and a few boulders along the water.
  const rock = waterStone(rand, COUPLE_ROCK)
  const boulders = [
    { cx: 2012, cy: 910, rx: 24, ry: 8 },
    { cx: 1804, cy: 912, rx: 18, ry: 6 },
    { cx: 1386, cy: 958, rx: 26, ry: 9 },
    { cx: 2320, cy: 920, rx: 30, ry: 10 },
  ].map((stone) => riverStone(rand, stone))
  strokes.push(
    stroke(rock.outline, { width: 1, opacity: 0.68, at: TIMING.shore + 0.6, dur: 0.8 }),
    stroke(rock.shade, { width: 0.5, opacity: 0.42, at: TIMING.shore + 1, dur: 0.8 }),
    stroke(rock.water, { width: 0.55, opacity: 0.3, at: TIMING.shore + 1.2, dur: 0.7 }),
    stroke(boulders.map((stone) => stone.outline).join(''), { width: 0.75, opacity: 0.6, at: TIMING.shore + 0.8, dur: 0.7 }),
    stroke(boulders.map((stone) => stone.shade + stone.ground).join(''), { width: 0.5, opacity: 0.4, at: TIMING.shore + 1.1, dur: 0.6 }),
  )

  // Pebbles along the water's edge.
  let pebbles = ''
  for (let x = 1240; x < 2460; x += between(rand, 10, 24)) {
    const y = nearShoreAt(x) + between(rand, 2, 7)
    const w = between(rand, 2, 5)
    if (!clear(x, y)) pebbles += curve([[x - w, y], [x, y - between(rand, 1, 2.2)], [x + w, y]])
  }
  strokes.push(stroke(pebbles, { width: 0.55, opacity: 0.34, at: TIMING.shore + 0.9, dur: 1.1 }))

  // The meadow's grass, in clumps, bigger as they come closer; and the wildflowers in it.
  const grass = []
  const flowers = FLOWER_COLOURS.map(() => [])
  for (let k = 0; k < 140; k += 1) {
    const x = between(rand, 1230, 2460)
    const top = nearShoreAt(x) + 6
    const y = top + between(rand, 0, 1) ** 0.8 * (VIEW_H + 20 - top)
    if (clear(x, y)) continue
    const near = clamp((y - 900) / 200, 0, 1)
    grass.push(tuft(rand, x, y, lerp(7, 22, near) * between(rand, 0.7, 1.2)))
    if (rand() < 0.4) {
      const size = lerp(1.2, 3.2, near)
      flowers[Math.floor(rand() * 3)].push(`M${round(x + between(rand, -4, 4))} ${round(y - lerp(6, 18, near) * between(rand, 0.6, 1))}h${round(size * 0.6)}`)
    }
  }
  strokes.push(stroke(grass.join(''), { width: 0.6, opacity: 0.66, at: TIMING.shore + 1.4, dur: 1.1, color: OCHRE }))

  const meadow = `M${NEAR_SHORE.map(([x, y]) => `${x} ${y}`).join('L')}L2470 ${VIEW_H + 60}L1150 ${VIEW_H + 60}Z`
  return {
    strokes,
    meadow,
    rockFill: rock.fill,
    boulderFill: boulders.map((stone) => stone.fill).join(''),
    flowers: flowers.map((list, index) => ({ d: list.join(''), color: FLOWER_COLOURS[index] })),
  }
}

/**
 * Each person's shadow on the ground, falling away to the right from the low
 * sun in the west; and the bride and groom's reflection in the water below
 * their rock, his dark, hers pale, broken by the ripples.
 */
function buildShadows(rand) {
  const shadows = Object.entries(PEOPLE).map(([name, { x, y, height }]) => {
    const reach = height * (0.62)
    return stroke(`M${round(x - height * 0.1)} ${round(y + 1)}Q${round(x + reach * 0.5)} ${round(y + 4)} ${round(x + reach)} ${round(y + 2)}`, {
      width: lerp(1.4, 2.4, height / 186),
      opacity: 0.2,
      at: name === 'bride' || name === 'groom' ? TIMING.couple - 0.3 : TIMING.crew - 0.3,
      dur: 0.6,
    })
  })
  let his = ''
  let hers = ''
  const { bride, groom } = PEOPLE
  for (let k = 0; k < 6; k += 1) {
    const ry = COUPLE_ROCK.cy + COUPLE_ROCK.ry + 4 + k * 5
    const fade = 1 - k / 7
    his += line([[groom.x - 6 * fade + between(rand, -1, 1), ry], [groom.x + 6 * fade + between(rand, -1, 1), ry + between(rand, -0.4, 0.4)]])
    hers += line([[bride.x - 11 * fade + between(rand, -1, 1), ry + 1], [bride.x + 9 * fade + between(rand, -1, 1), ry + 1 + between(rand, -0.4, 0.4)]])
  }
  return {
    shadows,
    reflection: [
      stroke(his, { width: 1.6, opacity: 0.24, at: TIMING.couple + 0.5, dur: 0.9 }),
      stroke(hers, { width: 1.4, opacity: 0.14, at: TIMING.couple + 0.6, dur: 0.9, color: FAR }),
    ],
  }
}

/* ── trees: each in its own layer, so it can sway without redrawing the scene ── */

/** Tall spruces framing the right of the meadow. */
export const SPRUCES = [
  { x: 2372, base: 918, height: 420, width: 104, at: TIMING.trees + 0.5 },
  { x: 2428, base: 924, height: 590, width: 138, at: TIMING.trees + 0.2 },
  { x: 2474, base: 930, height: 680, width: 156, at: TIMING.trees },
]

function buildTrees(rand) {
  const pen = (d, width, opacity, at, dur) => stroke(d, { width, opacity, at, dur })
  return SPRUCES.map((tree, index) => {
    const drawn = spruce(rand, tree.x, tree.base, tree.height, tree.width)
    return {
      kind: 'spruce',
      box: drawn.box,
      sway: 5.5 + index * 0.8,
      at: tree.at,
      silhouette: drawn.silhouette,
      strokes: [
        pen(drawn.leader, 0.9, 0.7, tree.at, 0.8),
        pen(drawn.branches, 0.75, 0.85, tree.at + 0.25, 1.8),
        pen(drawn.needles, 0.68, 0.74, tree.at + 0.9, 1.6),
        pen(drawn.trunk, 1.2, 0.75, tree.at + 1.3, 0.5),
      ],
    }
  })
}

/* ── sky ─────────────────────────────────────────────────────────────────── */

/** The clouds: a bank resting along the saddle beyond the horn, a cumulus over the peaks to the west of it, and a small one high on the right. */
export const CLOUD_PLACES = [
  {
    id: 'saddle',
    top: towers(1960, 2430, 452, [[0.12, 38, 0.12], [0.3, 64, 0.16], [0.5, 46, 0.14], [0.7, 82, 0.2], [0.9, 52, 0.12]]),
    base: 452,
    size: [14, 32],
    drift: 22,
    period: 66,
    start: TIMING.clouds,
  },
  {
    id: 'peaks',
    top: towers(1060, 1560, 300, [[0.18, 46, 0.18], [0.42, 92, 0.24], [0.66, 70, 0.22], [0.88, 36, 0.12]]),
    base: 300,
    size: [12, 30],
    drift: 40,
    period: 58,
    start: TIMING.clouds + 0.4,
  },
  {
    id: 'high',
    top: towers(2060, 2340, 140, [[0.3, 40, 0.26], [0.6, 62, 0.28], [0.86, 30, 0.16]]),
    base: 140,
    size: [10, 22],
    drift: 52,
    period: 80,
    start: TIMING.clouds + 0.9,
  },
]

/** Birds crossing the sky, as on the About page's drawing: a skein over the peaks and a pair far off. */
export const FLOCKS = [
  { x: 1660, y: 300, size: 20, speed: 40, members: [[0, 0], [-30, 12], [-58, 26], [-24, 32]] },
  { x: 2120, y: 214, size: 14, speed: 30, members: [[0, 0], [-24, 9]] },
]
const BIRD = 'M-1 0.15C-0.7 -0.35 -0.32 -0.42 -0.05 0.02C-0.02 0.1 0.02 0.1 0.05 0.02C0.32 -0.42 0.7 -0.35 1 0.15'

function buildBirds(rand, pace) {
  const flocks = FLOCKS.map(({ x, y, size, speed, members }) => {
    const from = -(x + 160)
    const to = 2400 - x + 260
    const period = (to - from) / speed
    return {
      from: from / 2400,
      to: to / 2400,
      period: Math.round(period * 10) / 10,
      delay: Math.round((TIMING.birds * pace - between(rand, 0.2, 0.7) * period) * 10) / 10,
      birds: members.map(([dx, dy]) => {
        const span = size * between(rand, 0.82, 1.1) * 0.5
        const height = span / 1.5
        return {
          box: { x: x + dx - span / 2, y: y + dy - height * 0.625, w: span, h: height },
          width: Math.round(((0.8 * 2.4) / span) * 1000) / 1000,
          opacity: Math.round(clamp(0.3 + span / 0.5 / 40, 0.4, 0.8) * 100) / 100,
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

/* ── atmosphere ──────────────────────────────────────────────────────────── */

/** Mist lying along the far shore, and a veil passing across the peaks. */
export const MIST = [
  { x: 420, y: 800, w: 1000, h: 60, opacity: 0.34, drift: 56, period: 36 },
  { x: 1500, y: 790, w: 900, h: 56, opacity: 0.3, drift: 46, period: 31 },
  { x: 2200, y: 794, w: 760, h: 54, opacity: 0.28, drift: 50, period: 34 },
  { x: 1640, y: 560, w: 760, h: 40, opacity: 0.14, drift: 70, period: 42 },
]

/** Stars, by night: where each is in the sky, how large, and how quickly it glimmers. */
function buildStars(rand) {
  return Array.from({ length: 46 }, () => ({
    x: between(rand, 30, 2370),
    y: between(rand, -260, 330),
    size: between(rand, 1, 2.4),
    period: between(rand, 2.6, 6),
    delay: between(rand, 0, 6),
    opacity: between(rand, 0.35, 0.9),
  })).filter((star) => star.x < 1000 || star.y < 300)
}

function buildParticles(rand) {
  return Array.from({ length: 22 }, () => ({
    x: between(rand, 1100, 2380),
    y: between(rand, 60, 900),
    size: between(rand, 1.6, 2.8),
    fall: between(rand, 60, 130),
    sway: between(rand, -18, 18),
    period: between(rand, 12, 20),
    delay: between(rand, 0, 14),
    opacity: between(rand, 0.3, 0.6),
  }))
}

/* ── the scene ───────────────────────────────────────────────────────────── */

/** The seed the drawing is made from, so it is drawn the same on every visit. */
export const SCENE_SEED = 2024

/** The two ranges' skylines, exactly as the drawing has them, for the 3D view to stand its mountains on. */
export function sceneOutlines(seed = SCENE_SEED) {
  return { range: rangeOutline(random(seed)), far: farOutline(randomFrom(seed, 1 << 20)) }
}

export function buildScene(seed = SCENE_SEED, pace = 0.69) {
  // Nearer planes first: each one hides what lies behind it, so nothing hidden is drawn.
  const range = buildRange(random(seed))
  const far = buildFar(randomFrom(seed, 1 << 20), (x) => Math.min(x >= 968 ? range.ridge(x) : Infinity, x < 1010 ? foothillsAt(x) + 8 : Infinity, 800))
  const rand = randomFrom(seed, 1 << 21)
  const forest = buildForest(rand)
  const scene = {
    far,
    range,
    foothills: buildFoothills(rand),
    forest,
    lake: buildLake(rand, forest.tips, far.ridge, range.ridge),
    shore: buildShore(rand),
    people: buildShadows(rand),
    trees: buildTrees(rand),
    clouds: CLOUD_PLACES.map((place) => buildCloud(rand, place, place.id === 'saddle' ? (x) => range.ridge(x) + 6 : undefined)),
    mist: MIST,
    birds: buildBirds(rand, pace),
    stars: buildStars(rand),
    particles: buildParticles(rand),
  }
  const all = [
    ...far.strokes,
    ...range.strokes,
    ...scene.foothills.strokes,
    ...forest.strokes,
    ...scene.lake.strokes,
    ...scene.shore.strokes,
    ...scene.people.shadows,
    ...scene.people.reflection,
    ...scene.trees.flatMap((tree) => tree.strokes),
    ...scene.clouds.flatMap((cloud) => cloud.strokes),
  ]
  scene.duration = Math.max(TIMING.washes + 3, ...all.map((s) => s.at + s.dur))
  return scene
}
