/**
 * The Work page's pencil sketches, as data: four views of the Canadian
 * Rockies, drawn with the same pencil as the About page's Banff panorama and
 * the Contact page's lake (sketch/pencil.js), its ranges, forests and birds
 * drawn as every landscape sketch draws them (sketch/scenery.js), one for each
 * of the portfolio's filters, so the drawing in the page's header changes with
 * what the gallery below it shows:
 *
 *   range   All Work     ridge after ridge to the horizon, mist lying in the valleys between them
 *   lake    Photography  a still lake at sunrise, the sun in the col between two peaks, its light on the water
 *   river   Videography  a river running out of a valley, the shadows of passing clouds crossing its slopes
 *   meadow  Events       a bell tent lit up at dusk, lights strung from it to the trees, fireflies over the grass
 *
 * Each is 2400 × 1100 units with its subject on the right, where the page
 * leaves room beside its title (WorkSketch.jsx); seeded, so it is drawn the
 * same on every visit. Every stroke carries its timing (pencil.js): the pen
 * draws a whole scene on in about four seconds.
 */
import {
  between,
  buildCloud,
  curve,
  hatchField,
  heightTable,
  lerp,
  line,
  patches,
  penLine,
  random,
  randomFrom,
  riverStone,
  round,
  sampleField,
  smooth,
  smoothstep,
  stroke,
  towers,
  tremor,
  VIEW_H,
} from '../../sketch/pencil'
import { area, buildBirds, buildForest, buildRange, buildSpruces, buildStars, buildStreak, grass, r2, ring, sample } from '../../sketch/scenery'

/* The far ranges' own colour, beside the pencil's: a custom property set for each theme (banffSketch.css). */
const FAR = 'var(--sk-distant)'

/**
 * When each part of a drawing begins, in beats (PACE turns them into
 * seconds): the distant skylines, the main peaks and their shading, the
 * forests, the water or the meadow, what stands in it, the trees, then the
 * colour, and last what lives in the scene (mist, birds, the lights coming on).
 */
export const TIMING = {
  far: 0.2,
  range: 0.5,
  forest: 1.8,
  water: 2.3,
  near: 2.7,
  props: 3,
  trees: 3.3,
  washes: 3.8,
  life: 4.6,
}

/** The four drawings, and which of the portfolio's filters each goes with. */
export const VARIANTS = ['range', 'lake', 'river', 'meadow']
export const VARIANT_FOR = { all: 'range', photography: 'lake', videography: 'river', events: 'meadow' }

/* ── the parts a plane of a drawing is made of, painted in order ─────────── */

/** Paper that hides what lies behind the plane. */
const paper = (d) => ({ type: 'paper', d })
/** A flat wash of colour, fading in once the lines are down. */
const wash = (d, color, opacity, at = TIMING.washes, dur = 2) => ({ type: 'wash', d, color, opacity, at, dur })
/** A wash that deepens across the shape: `stops` are [offset, colour, opacity], `to` the direction ([0, 1]: downwards). */
const gradient = (d, stops, { at = TIMING.washes, dur = 2.2, to = [0, 1] } = {}) => ({ type: 'gradient', d, stops, to, at, dur })
const strokes = (list) => ({ type: 'strokes', list })

/** The sun low over the col: a disc washed with light, its edge drawn round twice by a quick pen that never quite closes. */
function buildSun({ x, y, r }) {
  return {
    x,
    y,
    r,
    disc: curve(ring(x, y, r, 0, Math.PI * 2, 24).slice(0, -1), true),
    strokes: [
      stroke(curve(ring(x, y, r * 1.01, -2.3, 3.7, 30)), { width: 0.9, opacity: 0.55, at: TIMING.range + 0.2, dur: 0.9, color: 'var(--wk-sun-edge)' }),
      stroke(curve(ring(x + 1.5, y - 1, r * 0.96, 2.1, 5.2, 18)), { width: 0.6, opacity: 0.34, at: TIMING.range + 0.8, dur: 0.6, color: 'var(--wk-sun-edge)' }),
    ],
  }
}

/**
 * A young moon: its lit limb on the side of the sun just set, washed with
 * light; the rest of its disc only just there in the dusk, its edge touched in
 * with a few faint arcs, so it reads as a moon and not a mark.
 */
function buildMoon({ x, y, r }) {
  const deg = Math.PI / 180
  const outer = ring(x, y, r, 250 * deg, 110 * deg, 20)
  const inner = Array.from({ length: 21 }, (_, k) => {
    const a = lerp(110 * deg, 250 * deg, k / 20)
    const u = (a - Math.PI) / (70 * deg)
    return [x + r * Math.cos(a) + r * 0.62 * (1 - u * u), y + r * Math.sin(a)]
  })
  const unlit = [[-102, -34], [-20, 46], [60, 100]].map(([from, to]) => curve(ring(x, y, r * 0.995, from * deg, to * deg, 10))).join('')
  return {
    x,
    y,
    r,
    disc: `${curve(outer)}${curve(inner).replace(/^M[^C]+/, '')}Z`,
    strokes: [
      stroke(curve(outer), { width: 0.85, opacity: 0.6, at: TIMING.far + 0.6, dur: 0.6 }),
      stroke(curve(inner), { width: 0.55, opacity: 0.36, at: TIMING.far + 1.1, dur: 0.5 }),
      stroke(unlit, { width: 0.5, opacity: 0.2, at: TIMING.far + 1.4, dur: 0.6 }),
    ],
  }
}

/* ── the scenes ──────────────────────────────────────────────────────────── */

/**
 * All Work — the range: ridge after ridge to the horizon under a clear sky,
 * each paler than the one before it, the nearest dark with forest; mist
 * lying in the valleys between them, drifting; a cloud by the summit, and
 * birds crossing far off.
 */
function rangeScene(seed, pace) {
  const rand = random(seed)
  const nearAt = (x) => 960 - 40 * smoothstep(400, 2440, x) + 14 * Math.sin(x / 190) + 8 * Math.sin(x / 61 + 1)
  const near = buildForest(rand, {
    x0: 380, x1: 2440, baseAt: nearAt, heights: [16, 36], spacing: [5.5, 10], depth: 160,
    at: TIMING.forest, speed: 1200, width: 0.82, opacity: 0.66, shade: 0.46, weight: (x) => lerp(0.5, 1, smoothstep(600, 1500, x)),
  })
  const main = buildRange(rand, {
    points: [
      [640, 880], [820, 846], [980, 806], [1110, 764], [1230, 716], [1330, 668], [1420, 622], [1490, 594], [1550, 582], [1600, 590],
      [1650, 568], [1710, 520], [1770, 462], [1830, 398], [1880, 344], [1920, 300], [1950, 272], [1972, 262], [1996, 270], [2040, 306],
      [2090, 352], [2150, 400], [2210, 436], [2260, 446], [2310, 430], [2360, 440], [2440, 462],
    ],
    foot: 960, at: TIMING.range, strength: 1, snow: 0.6, seed: 11, hiddenAt: nearAt,
  })
  const middle = buildRange(randomFrom(seed, 1 << 18), {
    points: [
      [-40, 724], [260, 704], [560, 690], [820, 668], [1020, 628], [1180, 580], [1320, 530], [1430, 486], [1520, 456], [1590, 432],
      [1640, 420], [1700, 436], [1780, 476], [1850, 452], [1940, 400], [2020, 362], [2080, 350], [2140, 366], [2220, 404], [2320, 428], [2440, 440],
    ],
    foot: 840, at: TIMING.far + 0.3, span: 1, strength: 0.5, snow: 0.4, color: FAR, seed: 13,
    hiddenAt: (x) => Math.min(x > 640 ? main.ridge(x) : Infinity, nearAt(x)),
  })
  const far = buildRange(randomFrom(seed, 1 << 19), {
    points: [
      [-40, 640], [180, 612], [400, 628], [620, 596], [840, 610], [1060, 572], [1240, 548], [1400, 520], [1540, 498], [1680, 474],
      [1800, 488], [1930, 458], [2060, 472], [2200, 446], [2320, 462], [2440, 450],
    ],
    foot: 760, at: TIMING.far, span: 0.8, strength: 0.18, color: FAR, seed: 17,
    hiddenAt: (x) => Math.min(middle.ridge(x), x > 640 ? main.ridge(x) : Infinity),
  })
  const rest = randomFrom(seed, 1 << 20)
  return {
    id: 'range',
    focus: { x: 1960, y: 380 },
    glow: { x: 520, y: -120, w: 1500, h: 1000 },
    planes: [
      {
        layer: 'far',
        className: 'wk-plane-far',
        items: [paper(far.fill), gradient(far.fill, [[0.25, 'var(--sk-wash-far)', 0], [0.75, 'var(--sk-wash-far)', 0.2]], { at: TIMING.washes - 0.4 }), strokes(far.strokes)],
      },
      { layer: 'mist', mist: [{ x: 1300, y: 700, w: 1700, h: 80, opacity: 0.62, drift: 90, period: 44 }] },
      {
        layer: 'middle',
        className: 'wk-plane-middle',
        items: [paper(middle.fill), gradient(middle.fill, [[0.2, 'var(--sk-wash-far)', 0], [0.8, 'var(--sk-wash-far)', 0.22]], { at: TIMING.washes - 0.2 }), strokes(middle.strokes)],
      },
      {
        layer: 'mist',
        mist: [
          { x: 1800, y: 812, w: 1300, h: 84, opacity: 0.7, drift: 70, period: 38 },
          { x: 1000, y: 806, w: 1300, h: 70, opacity: 0.5, drift: 80, period: 50 },
        ],
      },
      {
        layer: 'range',
        className: 'wk-plane-range',
        items: [
          paper(main.fill),
          gradient(main.fill, [[0.25, 'var(--sk-wash-rock)', 0], [0.85, 'var(--sk-wash-rock)', 0.2]]),
          gradient(main.fill, [[0, 'var(--wk-alpenglow)', 0.34], [0.4, 'var(--wk-alpenglow)', 0]], { at: TIMING.washes + 0.6, dur: 3 }),
          strokes(main.strokes),
        ],
      },
      { layer: 'mist', mist: [{ x: 1700, y: 930, w: 1700, h: 96, opacity: 0.78, drift: 60, period: 34 }] },
      {
        layer: 'near',
        className: 'wk-plane-forest',
        items: [paper(near.fill), wash(near.fill, 'var(--sk-wash-forest)', 0.16), strokes(near.strokes)],
      },
    ],
    clouds: [
      buildCloud(rest, {
        id: 'summit',
        top: towers(1480, 1820, 250, [[0.2, 40, 0.2], [0.45, 70, 0.22], [0.7, 52, 0.2], [0.9, 30, 0.12]]),
        base: 250, size: [12, 28], drift: 40, period: 70, start: TIMING.range + 1.4,
      }),
      buildCloud(rest, {
        id: 'high',
        top: towers(2130, 2380, 168, [[0.3, 34, 0.26], [0.62, 50, 0.26], [0.86, 26, 0.16]]),
        base: 168, size: [10, 22], drift: 50, period: 84, start: TIMING.range + 1.9,
      }),
    ],
    birds: buildBirds(rest, [
      { x: 1560, y: 380, size: 18, speed: 34, members: [[0, 0], [-28, 10], [-54, 22], [-22, 30]] },
      { x: 2250, y: 310, size: 13, speed: 26, members: [[0, 0], [-22, 8]] },
    ], pace, TIMING.life),
    stars: buildStars(rest, 40, (x) => Math.min(far.ridge(x), middle.ridge(x), x > 640 ? main.ridge(x) : Infinity)),
  }
}

/**
 * Photography — the lake: still water at sunrise, the sun clearing the col
 * between two peaks and its light laid across the lake in a path of glints;
 * the peaks and the forest of the far shore mirrored, and now and then rings
 * spreading on the water where a trout has risen.
 */
function lakeScene(seed) {
  const rand = random(seed)
  const SUN = { x: 1745, y: 516, r: 46 }
  const shoreAt = (x) => 772 + 2 * Math.sin(x / 190) + 1.2 * Math.sin(x / 61 + 2)
  const forest = buildForest(rand, {
    x0: 200, x1: 2440, baseAt: (x) => shoreAt(x) - 2, heights: [9, 21], spacing: [4.5, 8], depth: 4,
    at: TIMING.forest, speed: 1100, width: 0.66, opacity: 0.56, shade: 0.42, weight: (x) => lerp(0.4, 1, smoothstep(500, 1400, x)),
  })
  // The sun's side of each face is in the light: the faces looking into the col.
  const peaks = buildRange(rand, {
    points: [
      [520, 776], [720, 748], [900, 704], [1040, 650], [1160, 584], [1260, 512], [1340, 442], [1396, 394], [1430, 372], [1462, 386],
      [1520, 428], [1590, 480], [1660, 528], [1720, 552], [1760, 556], [1810, 534], [1880, 480], [1950, 412], [2010, 352], [2056, 316],
      [2090, 302], [2124, 314], [2180, 352], [2250, 396], [2330, 426], [2440, 444],
    ],
    foot: 780, at: TIMING.range, strength: 0.95, snow: 0.55, seed: 21, lit: (x) => (x < SUN.x ? 1 : -1), hiddenAt: shoreAt,
  })
  const far = buildRange(randomFrom(seed, 1 << 18), {
    points: [[-40, 696], [300, 676], [620, 684], [900, 656], [1160, 642], [1420, 624], [1640, 604], [1880, 616], [2140, 594], [2440, 612]],
    foot: 780, at: TIMING.far, span: 0.8, strength: 0.2, color: FAR, seed: 23, hiddenAt: (x) => Math.min(x > 520 ? peaks.ridge(x) : Infinity, shoreAt(x)),
  })

  // The lake: long level ripples, closer and longer towards us; the forest upside down in it, broken by them;
  // and the peaks mirrored, hatched level where their shaded faces lie in the still water.
  const lakeTop = sample(-40, 2440, 40, (x) => shoreAt(x) + 1)
  const inLake = (x, y) => y > shoreAt(x) + 3
  const water = randomFrom(seed, 1 << 19)
  const ripples = []
  for (let y = 784; y < VIEW_H + 20; y += between(water, 7, 12) * (1 + (y - 772) / 150)) {
    for (let x = -40 + between(water, 0, 90); x < 2440; x += between(water, 100, 260)) {
      const length = between(water, 14, 64) * (1 + (y - 772) / 170)
      if (inLake(x, y) && Math.abs(x + length / 2 - SUN.x) > 40 + (y - 772) * 0.5) {
        ripples.push([[x, y], [x + length * 0.5, y + between(water, -0.6, 0.6)], [x + length, y]])
      }
    }
  }
  const trees = []
  for (const tip of forest.tips) {
    if (water() < 0.4) continue
    const shore = shoreAt(tip.x) + 2
    const end = shore + (shore - tip.y) * between(water, 0.7, 0.95)
    for (let y = shore + between(water, 1, 4); y < end - 2; ) {
      const length = between(water, 3, 9)
      trees.push([[tip.x + between(water, -0.5, 0.5), y], [tip.x + between(water, -0.7, 0.7), Math.min(end, y + length)]])
      y += length + between(water, 2, 6)
    }
  }
  const mirror = sampleField({ x0: 900, x1: 2440, y0: 780, y1: 1080 }, 3, (x, y, out) => {
    const shore = shoreAt(x)
    const tone = peaks.field.tone(x, shore - (y - shore) / 0.94)
    if (tone < 0 || Math.abs(x - SUN.x) < 26 + (y - shore) * 0.45) return false
    out.tone = tone * 0.7 * (1 - smoothstep(820, 1060, y))
    out.angle = 0
    return true
  })
  const reflection = hatchField(water, mirror, { spacing: 5, length: [10, 26], light: 0.1, dark: 0.5, wobble: 0.02 })
  const order = (x, y) => (x + 40) / 2480 + (y - 772) / 600

  // The path of light from the sun across the water, glint by glint, widening towards us.
  const glints = []
  for (let k = 0; k < 34; k += 1) {
    const t = (k + water()) / 34
    const y = 780 + t ** 1.25 * 290
    const spread = 12 + (y - 772) * 0.42
    glints.push({
      x: r2(SUN.x + between(water, -1, 1) * spread),
      y: r2(y),
      w: r2(between(water, 8, 22) * (1 + (y - 772) / 200)),
      period: r2(between(water, 2.2, 4.8)),
      delay: r2(between(water, 0, 4.8)),
      opacity: r2(between(water, 0.55, 1)),
    })
  }

  const rest = randomFrom(seed, 1 << 20)
  return {
    id: 'lake',
    focus: { x: SUN.x, y: 470 },
    glow: { x: SUN.x - 700, y: SUN.y - 560, w: 1400, h: 1120 },
    sun: buildSun(SUN),
    planes: [
      {
        layer: 'far',
        className: 'wk-plane-far',
        items: [paper(far.fill), gradient(far.fill, [[0.3, 'var(--sk-wash-far)', 0], [0.8, 'var(--sk-wash-far)', 0.2]], { at: TIMING.washes - 0.4 }), strokes(far.strokes)],
      },
      {
        layer: 'range',
        className: 'wk-plane-range',
        items: [
          paper(peaks.fill),
          gradient(peaks.fill, [[0.25, 'var(--sk-wash-rock)', 0], [0.85, 'var(--sk-wash-rock)', 0.18]]),
          gradient(peaks.fill, [[0, 'var(--wk-alpenglow)', 0.4], [0.45, 'var(--wk-alpenglow)', 0]], { at: TIMING.washes + 0.5, dur: 3 }),
          strokes(peaks.strokes),
        ],
      },
      { layer: 'mist', mist: [{ x: 1500, y: 770, w: 1900, h: 50, opacity: 0.6, drift: 60, period: 40 }] },
      {
        layer: 'near',
        className: 'wk-plane-forest',
        items: [paper(forest.fill), wash(forest.fill, 'var(--sk-wash-forest)', 0.16), strokes(forest.strokes)],
      },
      {
        layer: 'near',
        className: 'wk-plane-water',
        items: [
          paper(area(lakeTop, VIEW_H + 60)),
          gradient(area(lakeTop, VIEW_H + 60), [[0, 'var(--wk-water)', 0.3], [1, 'var(--wk-water)', 0.05]]),
          strokes([
            ...patches(water, ripples, { cell: 160, at: TIMING.water, span: 1.6, dur: 0.8, width: 0.55, opacity: 0.26, order }),
            ...patches(water, trees, { cell: 90, at: TIMING.water + 0.4, span: 1.4, width: 0.55, opacity: 0.26, order: (x) => (x + 40) / 2480 }),
            ...patches(water, reflection, { cell: 80, at: TIMING.water + 0.7, span: 1.4, width: 0.5, opacity: 0.3, order: (x, y) => order(x, y) * 1.4 }),
          ]),
        ],
      },
    ],
    // The sun's path across the water: its light, warmest straight below the sun, widening towards us and fading as it comes.
    sunPath: { x: SUN.x, y: round(shoreAt(SUN.x) + 2), h: 300, spread: 0.46 },
    glints,
    ripples: [
      { x: 2010, y: 930, rx: 150, ry: 17, rings: 3, period: 8.4, delay: 0 },
      { x: 1430, y: 1010, rx: 96, ry: 12, rings: 2, period: 6.6, delay: 3.1 },
    ],
    clouds: [
      buildStreak(rest, { id: 'west', x0: 1080, x1: 1580, y: 420, drift: 40, period: 64, start: TIMING.range + 1.4 }),
      buildStreak(rest, { id: 'east', x0: 1900, x1: 2380, y: 236, rows: 2, drift: 46, period: 72, start: TIMING.range + 1.8 }),
    ],
    stars: buildStars(rest, 34, (x) => Math.min(far.ridge(x), x > 520 ? peaks.ridge(x) : Infinity)),
  }
}

/**
 * Videography — the river: a river running out of a valley towards us,
 * widening as it comes, its current drawn in long strokes that keep moving;
 * a forested hillside falling to it on the left, a steep ridge on the right
 * in the morning shade, and the shadows of two passing clouds crossing both.
 */
function riverScene(seed, pace) {
  const rand = random(seed)
  // The hillside on the left: forest from its crest down to the valley floor.
  const hillAt = heightTable([[-40, 560], [220, 548], [460, 556], [700, 572], [920, 596], [1120, 628], [1300, 664], [1440, 700], [1560, 738], [1650, 770], [1720, 790]])
  // Deep forest down the hillside, thinning to a fringe along the river's bank as the hill comes down to it.
  const hillDepth = (x) => lerp(260, 40, smoothstep(1380, 1700, x))
  const hill = buildForest(rand, {
    x0: -40, x1: 1720, baseAt: (x) => hillAt(x) + 14, heights: [12, 28], spacing: [5, 9], depth: hillDepth,
    at: TIMING.forest - 0.3, speed: 1300, width: 0.72, opacity: 0.6, shade: 0.42, fade: 70, weight: (x) => lerp(0.45, 1, smoothstep(500, 1500, x)),
  })
  const ridgeAt = (x) => main.ridge(x)
  const main = buildRange(rand, {
    points: [[1700, 796], [1790, 720], [1860, 640], [1920, 566], [1970, 500], [2020, 440], [2070, 390], [2110, 356], [2150, 334], [2184, 326], [2220, 340], [2280, 376], [2350, 400], [2440, 412]],
    foot: 900, at: TIMING.range, strength: 1, snow: 0.5, seed: 31, lit: () => 1,
  })
  const far = buildRange(randomFrom(seed, 1 << 18), {
    points: [[1180, 712], [1320, 650], [1440, 590], [1540, 536], [1610, 506], [1660, 490], [1720, 504], [1800, 534], [1900, 560], [2040, 596]],
    foot: 820, at: TIMING.far, span: 0.7, strength: 0.4, snow: 0.5, color: FAR, seed: 37, lit: () => 1,
    hiddenAt: (x) => Math.min(hillAt(x) + 14, x > 1700 ? ridgeAt(x) : Infinity),
  })
  const floorAt = (x) => (x < 1700 ? hillAt(x) + 4 + hillDepth(x) : 796 + (x - 1700) * 0.05)
  const trees = buildForest(rand, {
    x0: 1690, x1: 2440, baseAt: (x) => 806 + (x - 1690) * 0.05 + 3 * Math.sin(x / 47), heights: [12, 26], spacing: [5, 9], depth: 26,
    at: TIMING.forest + 0.3, speed: 1000, width: 0.72, opacity: 0.6, shade: 0.44,
  })

  // The river, from where it leaves the valley to the foot of the drawing: its banks, widening towards us.
  const course = smooth(
    [[1702, 800], [1684, 816], [1662, 836], [1656, 860], [1684, 884], [1742, 910], [1800, 940], [1818, 978], [1770, 1014], [1672, 1048], [1548, 1080], [1420, 1116], [1320, 1160]],
    3,
  )
  const stepped = []
  for (let index = 0; index < course.length; index += 1) {
    const [x, y] = course[index]
    const last = stepped[stepped.length - 1]
    if (!last || Math.hypot(x - last[0], y - last[1]) > 5) stepped.push([x, y])
  }
  const half = (t) => lerp(3, 116, t ** 1.7)
  const bank = (side) =>
    stepped.map(([x, y], index) => {
      const [ax, ay] = stepped[Math.max(0, index - 1)]
      const [bx, by] = stepped[Math.min(stepped.length - 1, index + 1)]
      const length = Math.hypot(bx - ax, by - ay) || 1
      const w = half(index / (stepped.length - 1)) * side
      return [x - ((by - ay) / length) * w, y + ((bx - ax) / length) * w]
    })
  const left = bank(-1)
  const right = bank(1)
  const flowRand = randomFrom(seed, 1 << 19)
  const flows = [-0.62, -0.3, 0.02, 0.34, 0.66].map((share, index) => {
    const points = stepped.map(([x, y], k) => {
      const [ax, ay] = stepped[Math.max(0, k - 1)]
      const [bx, by] = stepped[Math.min(stepped.length - 1, k + 1)]
      const length = Math.hypot(bx - ax, by - ay) || 1
      const w = half(k / (stepped.length - 1)) * share * between(flowRand, 0.92, 1.08)
      return [x - ((by - ay) / length) * w, y + ((bx - ax) / length) * w]
    })
    const dash = r2(between(flowRand, 16, 34))
    const gap = r2(between(flowRand, 40, 80))
    return {
      d: curve(points.filter((_, k) => k % 3 === 0 || k === points.length - 1)),
      dash,
      gap,
      width: r2(lerp(0.55, 0.75, 1 - Math.abs(share))),
      opacity: r2(between(flowRand, 0.38, 0.6)),
      period: r2((dash + gap) / between(flowRand, 14, 22)),
      delay: r2(-between(flowRand, 0, 6) - index),
    }
  })
  const riverArea = `${line(left)}${line([...right].reverse()).replace('M', 'L')}Z`
  const ground = randomFrom(seed, 1 << 20)
  const stones = [
    { cx: 1598, cy: 1032, rx: 20, ry: 7 }, { cx: 1880, cy: 990, rx: 16, ry: 6 }, { cx: 1302, cy: 1090, rx: 26, ry: 9 },
    { cx: 1934, cy: 1046, rx: 22, ry: 8 }, { cx: 1738, cy: 880, rx: 9, ry: 3.5 },
  ].map((stone) => riverStone(ground, stone))
  const onRiver = (x, y) => {
    const near = stepped.reduce((best, [px, py], index) => {
      const distance = Math.hypot(x - px, y - py)
      return distance < best.distance ? { distance, index } : best
    }, { distance: Infinity, index: 0 })
    return near.distance < half(near.index / (stepped.length - 1)) + 14
  }
  const banks = [
    ...penLine(ground, left, { at: TIMING.water, speed: 420, width: 0.8, opacity: 0.6, size: [40, 110] }),
    ...penLine(ground, right, { at: TIMING.water + 0.1, speed: 420, width: 0.8, opacity: 0.6, size: [40, 110] }),
  ]
  const valley = sample(-40, 2440, 20, (x) => Math.min(floorAt(x), VIEW_H + 40))

  // The two clouds, and where each one's shadow falls on the slopes below it, moving with it.
  const clouds = [
    buildCloud(ground, {
      id: 'west',
      top: towers(640, 1100, 330, [[0.2, 44, 0.2], [0.45, 74, 0.24], [0.72, 56, 0.2], [0.9, 30, 0.12]]),
      base: 330, size: [12, 28], drift: 150, period: 64, start: TIMING.range + 1.4,
    }),
    buildCloud(ground, {
      id: 'east',
      top: towers(1920, 2300, 216, [[0.25, 50, 0.22], [0.5, 80, 0.24], [0.78, 46, 0.2]]),
      base: 216, size: [12, 28], drift: 120, period: 56, start: TIMING.range + 1.8,
    }),
  ]
  const shadowOf = (cloud, { y, h, w }) => ({ box: { x: cloud.box.x + cloud.box.w / 2 - w / 2, y, w, h }, drift: cloud.drift, period: cloud.period })
  const land = `M-40 ${round(hillAt(-40) + 14)}${sample(-40, 2440, 16, (x) => (x < 1700 ? hillAt(x) + 14 : Math.min(ridgeAt(x), 800)))
    .map(([x, y]) => `L${round(x)} ${round(y)}`)
    .join('')}L2440 ${VIEW_H + 60}L-40 ${VIEW_H + 60}Z`

  return {
    id: 'river',
    focus: { x: 1960, y: 500 },
    glow: { x: 1500, y: -300, w: 1400, h: 1000 },
    planes: [
      {
        layer: 'far',
        className: 'wk-plane-far',
        items: [paper(far.fill), gradient(far.fill, [[0.2, 'var(--sk-wash-far)', 0], [0.8, 'var(--sk-wash-far)', 0.22]], { at: TIMING.washes - 0.3 }), strokes(far.strokes)],
      },
      { layer: 'mist', mist: [{ x: 1700, y: 792, w: 760, h: 64, opacity: 0.66, drift: 40, period: 30 }] },
      {
        layer: 'range',
        className: 'wk-plane-range',
        items: [
          paper(main.fill),
          gradient(main.fill, [[0.2, 'var(--sk-wash-rock)', 0], [0.85, 'var(--sk-wash-rock)', 0.22]]),
          gradient(main.fill, [[0, 'var(--wk-alpenglow)', 0.3], [0.35, 'var(--wk-alpenglow)', 0]], { at: TIMING.washes + 0.5, dur: 3 }),
          strokes(main.strokes),
          paper(trees.fill),
          wash(trees.fill, 'var(--sk-wash-forest)', 0.16),
          strokes(trees.strokes),
        ],
      },
      {
        layer: 'middle',
        className: 'wk-plane-forest',
        items: [paper(hill.fill), wash(hill.fill, 'var(--sk-wash-forest)', 0.15), strokes(hill.strokes)],
      },
      {
        layer: 'near',
        className: 'wk-plane-meadow',
        items: [
          paper(area(valley, VIEW_H + 60)),
          wash(area(valley, VIEW_H + 60), 'var(--wk-meadow)', 0.12),
          paper(riverArea),
          gradient(riverArea, [[0, 'var(--wk-water)', 0.22], [1, 'var(--wk-water)', 0.36]]),
          strokes([
            ...banks,
            stroke(stones.map((stone) => stone.outline).join(''), { width: 0.75, opacity: 0.6, at: TIMING.near, dur: 0.6 }),
            stroke(stones.map((stone) => stone.shade + stone.ground).join(''), { width: 0.5, opacity: 0.4, at: TIMING.near + 0.3, dur: 0.5 }),
            grass(ground, { count: 90, x0: 1000, x1: 2440, top: (x) => Math.max(floorAt(x), 870), at: TIMING.near + 0.2, clear: onRiver }),
          ]),
        ],
      },
    ],
    river: { flows },
    shadows: { mask: land, list: [shadowOf(clouds[0], { y: 590, h: 190, w: 780 }), shadowOf(clouds[1], { y: 450, h: 250, w: 700 })] },
    clouds,
    birds: buildBirds(ground, [{ x: 1500, y: 430, size: 15, speed: 30, members: [[0, 0], [-24, 9]] }], pace, TIMING.life),
    stars: buildStars(ground, 34, (x) => Math.min(x < 1700 ? hillAt(x) : ridgeAt(x), x > 1180 && x < 2040 ? far.ridge(x) : Infinity)),
  }
}

/**
 * Events — the meadow: a bell tent lit up from inside at dusk, in a meadow
 * below the forest's edge; lights strung from its peak to the spruces either
 * side, glowing one after another along the strands; a young moon over the
 * trees and fireflies over the grass.
 */
function meadowScene(seed) {
  const rand = random(seed)
  const TENT = { x: 1830, base: 930, rx: 165, ry: 16, eave: 858, peak: 742 }
  const edgeAt = (x) => 788 + 6 * Math.sin(x / 170) + 3 * Math.sin(x / 53)
  const forest = buildForest(rand, {
    x0: 80, x1: 2440, baseAt: edgeAt, heights: [18, 40], spacing: [5, 9.5], depth: 12,
    at: TIMING.forest - 0.4, speed: 1150, width: 0.78, opacity: 0.64, shade: 0.48, fade: 50, weight: (x) => lerp(0.45, 1, smoothstep(500, 1400, x)),
  })
  const far = buildRange(randomFrom(seed, 1 << 18), {
    points: [[-40, 704], [320, 688], [640, 694], [960, 672], [1240, 660], [1500, 644], [1720, 622], [1900, 610], [2080, 624], [2260, 606], [2440, 616]],
    foot: 800, at: TIMING.far, span: 0.8, strength: 0.22, color: FAR, seed: 41, hiddenAt: (x) => edgeAt(x) - 20,
  })

  // The tent: its wall, its roof rising to the pole, its seams and the open door, the guy lines out to their pegs.
  const { x: cx, base, rx, ry, eave, peak } = TENT
  const t = randomFrom(seed, 1 << 19)
  const rim = (y, from, to, steps = 24) => Array.from({ length: steps + 1 }, (_, k) => {
    const a = lerp(from, to, k / steps)
    return [cx + rx * Math.cos(a), y + ry * Math.sin(a)]
  })
  const apex = [cx + 4, peak]
  const pen = (points) => line(tremor(points, t, { step: 10, amount: 0.5 }))
  const roofLeft = [[cx - rx, eave], [cx - rx * 0.55, eave - (eave - peak) * 0.56], apex]
  const roofRight = [apex, [cx + rx * 0.55, eave - (eave - peak) * 0.56], [cx + rx, eave]]
  const door = { x: cx + rx * Math.cos(0.56 * Math.PI), top: eave + 4 }
  const doorBase = base + ry * Math.sin(0.56 * Math.PI)
  const outline = [
    pen([[cx - rx, base], [cx - rx - 2, (base + eave) / 2], [cx - rx, eave]]),
    pen([[cx + rx, base], [cx + rx + 2, (base + eave) / 2], [cx + rx, eave]]),
    curve(roofLeft),
    curve(roofRight),
    line(rim(eave, 0, Math.PI)),
    line(rim(base, 0.04 * Math.PI, 0.5 * Math.PI)),
    line(rim(base, 0.62 * Math.PI, 0.96 * Math.PI)),
  ].join('')
  const seams = [0.24, 0.4, 0.72, 0.86].map((share) => {
    const a = share * Math.PI
    const end = [cx + rx * Math.cos(a), eave + ry * Math.sin(a)]
    return line([[lerp(apex[0], end[0], 0.08), lerp(apex[1], end[1], 0.08)], end])
  })
  const doorway = [[door.x - 40, doorBase], [door.x - 3, door.top], [door.x + 36, doorBase + 1]]
  const flaps = [
    curve([[door.x - 3, door.top], [door.x - 30, door.top + 34], [door.x - 52, doorBase - 6]]),
    curve([[door.x - 3, door.top], [door.x + 24, door.top + 36], [door.x + 48, doorBase - 4]]),
  ]
  // The shade on the tent's far side, along the roof's lines and down its wall.
  let shading = ''
  for (let a = 0.02 * Math.PI; a < 0.32 * Math.PI; a += between(t, 0.018, 0.03) * Math.PI) {
    const end = [cx + rx * Math.cos(a), eave + ry * Math.sin(a)]
    shading += line([[lerp(apex[0], end[0], between(t, 0.25, 0.45)), lerp(apex[1], end[1], between(t, 0.25, 0.45))], [lerp(apex[0], end[0], 0.96), lerp(apex[1], end[1], 0.96)]])
    if (a < 0.24 * Math.PI) shading += line([[end[0], end[1] + between(t, 4, 10)], [end[0] + between(t, -0.6, 0.6), base + ry * Math.sin(a) - between(t, 2, 8)]])
  }
  const pegs = [[[cx - rx * 0.92, eave + 3], [cx - rx - 130, base + 20]], [[cx + rx * 0.92, eave + 3], [cx + rx + 136, base + 18]], [[cx - rx * 0.55, eave + 12], [cx - rx * 0.55 - 90, base + 62]], [[cx + rx * 0.6, eave + 12], [cx + rx * 0.6 + 96, base + 60]]]
  const guys = pegs.map(([from, to]) => line([from, to]) + line([[to[0] - 3, to[1] - 5], [to[0] + 1, to[1] + 2]])).join('')
  const pole = line([[apex[0], apex[1] + 2], [apex[0], apex[1] - 26]])
  const flag = curve([[apex[0], apex[1] - 25], [apex[0] + 14, apex[1] - 22], [apex[0] + 26, apex[1] - 19], [apex[0] + 12, apex[1] - 16], [apex[0], apex[1] - 13]])
  const tentFill = `${curve(roofLeft)}${curve(roofRight).replace(/^M[^C]+/, '')}L${cx + rx} ${base}${line(rim(base, 0, Math.PI)).replace('M', 'L')}L${cx - rx} ${eave}Z`
  const doorFill = `${line(doorway)}Z`

  // The strands of lights: from the tent's pole to the spruce on the left and to the tall one on the right, each sagging between.
  const strand = (from, to, sag) => Array.from({ length: 41 }, (_, k) => {
    const u = k / 40
    return [lerp(from[0], to[0], u), lerp(from[1], to[1], u) + sag * 4 * u * (1 - u)]
  })
  const strands = [strand([1384, 642], [apex[0], apex[1] + 4], 52), strand([apex[0], apex[1] + 4], [2292, 612], 44)]
  const bulbs = []
  strands.forEach((points, s) => {
    const count = s === 0 ? 13 : 12
    for (let k = 1; k < count; k += 1) {
      const [x, y] = points[Math.round((k / count) * 40)]
      bulbs.push({ x: r2(x), y: r2(y + 5), size: r2(between(t, 0.85, 1.15)), delay: r2((s === 0 ? k : count + k) * 0.32) })
    }
  })
  const drops = bulbs.map(({ x, y }) => line([[x, y - 5], [x + 0.3, y - 1]])).join('')

  // The meadow: its grass, thicker and taller towards us, never on the tent's floor.
  const meadowTop = sample(-40, 2440, 40, (x) => edgeAt(x) + 2)
  const g = randomFrom(seed, 1 << 20)
  const clear = (x, y) => (Math.abs(x - cx) < rx + 20 && y > eave && y < base + ry + 12) || (Math.abs(x - door.x) < 70 && y > base && y < base + 70)
  const fireflies = Array.from({ length: 16 }, () => {
    let x
    let y
    do {
      x = between(g, 1180, 2360)
      y = between(g, 820, 1040)
    } while (Math.abs(x - cx) < rx && y < base + 10 && y > peak)
    return {
      x: r2(x),
      y: r2(y),
      size: r2(between(g, 2, 3.4)),
      wander: r2(between(g, 10, 26)),
      period: r2(between(g, 7, 12)),
      blink: r2(between(g, 2.4, 4.6)),
      delay: r2(between(g, 0, 8)),
    }
  })
  const moon = buildMoon({ x: 2138, y: 226, r: 34 })

  return {
    id: 'meadow',
    focus: { x: cx + 10, y: 760 },
    glow: { x: 520, y: 180, w: 1700, h: 1000 },
    moon,
    planes: [
      {
        layer: 'far',
        className: 'wk-plane-far',
        items: [paper(far.fill), gradient(far.fill, [[0.2, 'var(--sk-wash-far)', 0], [0.8, 'var(--sk-wash-far)', 0.2]], { at: TIMING.washes - 0.4 }), strokes(far.strokes)],
      },
      {
        layer: 'middle',
        className: 'wk-plane-forest',
        items: [paper(forest.fill), wash(forest.fill, 'var(--sk-wash-forest)', 0.18), strokes(forest.strokes)],
      },
      { layer: 'mist', mist: [{ x: 1500, y: 796, w: 1900, h: 54, opacity: 0.58, drift: 60, period: 40 }] },
      {
        layer: 'near',
        className: 'wk-plane-meadow',
        items: [
          paper(area(meadowTop, VIEW_H + 60)),
          wash(area(meadowTop, VIEW_H + 60), 'var(--wk-meadow)', 0.14),
          strokes([
            stroke(guys, { width: 0.5, opacity: 0.42, at: TIMING.props + 0.9, dur: 0.6 }),
            grass(g, { count: 120, x0: 900, x1: 2440, top: (x) => edgeAt(x), at: TIMING.near, clear }),
          ]),
          paper(tentFill),
          wash(tentFill, 'var(--wk-canvas)', 0.5, TIMING.washes, 1.6),
          gradient(doorFill, [[0, 'var(--wk-warm)', 0.55], [1, 'var(--wk-warm)', 0.95]], { at: TIMING.life - 0.4, dur: 1.4 }),
          strokes([
            stroke(outline, { width: 0.9, opacity: 0.8, at: TIMING.props, dur: 1 }),
            stroke(seams.join(''), { width: 0.55, opacity: 0.5, at: TIMING.props + 0.5, dur: 0.6 }),
            stroke(shading, { width: 0.5, opacity: 0.4, at: TIMING.props + 0.7, dur: 0.8 }),
            stroke(line(doorway) + flaps.join(''), { width: 0.8, opacity: 0.75, at: TIMING.props + 0.6, dur: 0.6 }),
            stroke(pole + flag, { width: 0.7, opacity: 0.7, at: TIMING.props + 0.9, dur: 0.4 }),
          ]),
        ],
      },
      {
        layer: 'near',
        items: [
          strokes([
            stroke(strands.map((points) => curve(points.filter((_, k) => k % 4 === 0))).join(''), { width: 0.6, opacity: 0.6, at: TIMING.trees + 0.6, dur: 0.9 }),
            stroke(drops, { width: 1.3, opacity: 0.66, at: TIMING.trees + 1.1, dur: 0.5 }),
          ]),
        ],
      },
    ],
    trees: buildSpruces(randomFrom(seed, 1 << 21), [
      { x: 1384, base: 870, height: 330, width: 92, at: TIMING.trees },
      { x: 2296, base: 902, height: 470, width: 120, at: TIMING.trees + 0.2 },
      { x: 2404, base: 914, height: 610, width: 150, at: TIMING.trees + 0.1 },
    ]),
    tent: { door: { x: r2(door.x), y: r2(doorBase - 30) } },
    lights: { bulbs, period: 3.2 },
    fireflies,
    stars: buildStars(randomFrom(seed, 1 << 22), 46, (x) => Math.min(far.ridge(x), edgeAt(x) - 40)).filter((star) => Math.hypot(star.x - moon.x, star.y - moon.y) > 70),
  }
}

const BUILDERS = { range: rangeScene, lake: lakeScene, river: riverScene, meadow: meadowScene }
const SEEDS = { range: 1201, lake: 2207, river: 3301, meadow: 4409 }

/** Every stroke of a scene, in all its planes and parts: to time it, and to test it. */
export function strokesOf(scene) {
  return [
    ...scene.planes.flatMap((plane) => (plane.items ?? []).filter((item) => item.type === 'strokes').flatMap((item) => item.list)),
    ...(scene.clouds ?? []).flatMap((cloud) => cloud.strokes),
    ...(scene.trees ?? []).flatMap((tree) => tree.strokes),
    ...(scene.sun?.strokes ?? []),
    ...(scene.moon?.strokes ?? []),
  ]
}

/** One of the four drawings, built from its seed; `duration` is how many beats the pen takes over it. */
export function buildScene(variant, pace = 0.69) {
  const scene = BUILDERS[variant](SEEDS[variant], pace)
  scene.duration = Math.max(TIMING.washes + 2.6, ...strokesOf(scene).map((s) => s.at + s.dur))
  return scene
}
