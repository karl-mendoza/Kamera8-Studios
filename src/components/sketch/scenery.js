/**
 * Scenery every landscape sketch can draw with the pencil (pencil.js): ranges
 * of peaks with their shading, bands of forest and single spruces, grass,
 * birds, stars and thin banks of cloud. The Work page's four drawings
 * (work/sketch/workScenes.js) and the Weddings page's (weddings/weddingScene.js)
 * are built from them. Each builder takes the seeded random stream it draws
 * with and the beats its strokes start at, so every drawing comes out the same
 * on every visit and is drawn on in its own order.
 */
import {
  between,
  clamp,
  fallSides,
  forestShade,
  hatchField,
  heightTable,
  INK,
  lerp,
  line,
  patches,
  penLine,
  relative,
  round,
  rugged,
  sampleField,
  skyline,
  smoothstep,
  spruce,
  stroke,
  treeTips,
  tremor,
  tuft,
  valueNoise,
  VIEW_H,
} from './pencil'

const OCHRE = 'var(--sk-ochre)'

/* ── helpers ─────────────────────────────────────────────────────────────── */

/** Rock is never smooth, and a pen's line wavers. */
export const rough = (rand, points, factor = 0.07) => tremor(rugged(points, rand, { depth: 2, factor }), rand, { step: 8, amount: 0.45 })

/** The summits of a skyline given as a few points: those higher than both their neighbours. */
export const summitsOf = (points) => points.filter(([, y], index) => index > 0 && index < points.length - 1 && y < points[index - 1][1] && y < points[index + 1][1]).map(([x]) => x)

/** A closed outline along `top` (left to right), down to `bottom` and back. */
export const area = (top, bottom) => `${line(top)}L${round(top[top.length - 1][0])} ${bottom}L${round(top[0][0])} ${bottom}Z`

/** Points along a function of x, every `step` units. */
export const sample = (x0, x1, step, at) => {
  const points = []
  for (let x = x0; x < x1; x += step) points.push([x, at(x)])
  points.push([x1, at(x1)])
  return points
}

export const r2 = (value) => Math.round(value * 100) / 100

/** Points round a circle, from one angle to another (radians, clockwise from the right, as y runs down). */
export const ring = (cx, cy, r, from, to, steps = 28) =>
  Array.from({ length: steps + 1 }, (_, k) => {
    const a = lerp(from, to, k / steps)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })

/* ── mountains ───────────────────────────────────────────────────────────── */

/**
 * A range of peaks under a low sun: its skyline, drawn outward from its
 * highest summit, heavier where shaded rock falls away beneath it; the faces
 * turned from the sun hatched down their fall line, deepest just under the
 * skyline and fading into the haze at the range's foot, the deepest gullies
 * left white with snow; the sunlit faces pale but for a few darker bands
 * along the bedding. `lit(x)` is the side the sun is on (−1 west, 1 east);
 * `strength` (0 … 1) how much the pen shades, the farthest ranges least;
 * `hiddenAt(x)` where nearer planes hide it, so nothing hidden is drawn.
 */
export function buildRange(rand, { points, foot, at, span = 1.3, strength = 1, snow = 0, lit = () => -1, color = INK, seed = 7, hiddenAt = () => Infinity }) {
  const outline = rough(rand, points)
  const ridge = heightTable(outline)
  const fall = fallSides(summitsOf(points), ridge)
  const noise = valueNoise(seed)
  const x0 = outline[0][0]
  const x1 = outline[outline.length - 1][0]
  const peak = outline.reduce((best, point) => (point[1] < best[1] ? point : best))
  const lowest = Math.max(...outline.map(([, y]) => y))
  const reach = lerp(60, 320, strength)
  const field = sampleField({ x0, x1, y0: peak[1], y1: Math.min(foot, lowest + reach) }, 3, (x, y, out) => {
    const sky = ridge(x)
    if (y < sky + 1.5 || y > Math.min(foot, hiddenAt(x) + 10)) return false
    const depth = y - sky
    const grain = noise(x / 11 + 3, y / 11)
    const side = fall(x)
    if (side === lit(x)) {
      // In the sun: pale paper, but for the darker bands of the layered rock, dipping gently.
      const band = smoothstep(0.6, 0.74, noise(x / 170, (y - 0.12 * x) / 12))
      out.tone = (0.05 + 0.44 * band * strength + 0.05 * grain) * (1 - smoothstep(reach * 0.3, reach * 0.85, depth))
      out.angle = -0.08 + 0.12 * (grain - 0.5)
    } else {
      // In shade: strokes down the fall line, white where snow lies in the gullies. Only steep rock is shaded
      // deep below the skyline; where the ground falls gently the shade is a shallow band under it, its strokes
      // turning to follow the skyline, as the Contact page's far ridges are drawn.
      const steep = smoothstep(0.16, 0.62, Math.abs(ridge(x + 12) - ridge(x - 12)) / 24)
      const fallAngle = side > 0 ? 1.08 : -1.08
      const gully = noise((x - y / Math.tan(fallAngle)) / 9 + 20, y / 70)
      const white = snow * smoothstep(0.64, 0.78, gully) * smoothstep(16, 80, depth)
      const dark = (0.36 + 0.24 * smoothstep(0.3, 0.8, noise(x / 9, depth / 30)) + 0.1 * grain) * lerp(0.62, 1, steep)
      const deep = lerp(42, reach, steep)
      out.tone = lerp(dark, 0.04, white) * (1 - smoothstep(deep * 0.3, deep + (12 + 38 * steep) * noise(x / 70, 17), depth))
      out.angle = lerp(Math.atan2(ridge(x + 8) - ridge(x - 8), 16), fallAngle, 0.3 + 0.7 * steep) + 0.28 * (noise(x / 26 + 9, y / 26) - 0.5)
    }
    // Paler towards its foot, through the haze.
    out.tone *= 1 - 0.55 * smoothstep(foot - 160, foot, y)
    return true
  })
  const order = (x, y) => clamp(Math.hypot((x - peak[0]) / 1000, (y - peak[1]) / 500), 0, 1)
  const hatch = (options, look) => patches(rand, hatchField(rand, field, options), { cell: 56, dur: 0.55, jitter: 0.12, order, color, ...look })
  const list = [
    ...skyline(rand, outline, {
      start: peak[0],
      at,
      speed: 1100,
      weight: (x, y) => field.tone(x, y + 8) / 0.55,
      width: [lerp(0.55, 0.75, strength), lerp(0.8, 1.35, strength)],
      opacity: [lerp(0.3, 0.42, strength), lerp(0.42, 0.78, strength)],
      color,
    }),
    ...hatch({ spacing: lerp(6.4, 4.8, strength), length: [9, 20], light: 0.14, dark: 0.62 }, { at: at + 0.45, span, width: lerp(0.45, 0.62, strength), opacity: lerp(0.28, 0.56, strength) }),
  ]
  if (strength > 0.7) {
    // The darkest rock cross-hatched.
    list.push(...hatch({ spacing: 5.6, length: [7, 14], light: 0.5, dark: 0.86, turn: 0.9, wobble: 0.1 }, { at: at + 0.85, span: span * 0.9, width: 0.55, opacity: 0.44 }))
  }
  return { outline, ridge, field, peak, fill: `${line(outline)}L${round(x1)} ${foot + 80}L${round(x0)} ${foot + 80}Z`, strokes: list }
}

/* ── forests, trees and grass ────────────────────────────────────────────── */

/**
 * A band of forest as a pencil draws it from afar: the spires along its edge
 * against what lies behind, and their shade down to `depth` below it (a
 * number, or one for each x). `weight(x)` (0 … 1) lightens the shade where
 * the forest should stay pale.
 */
export function buildForest(rand, { x0, x1, baseAt, heights, spacing = [5, 9], depth = 40, at, speed = 1000, width = 0.7, opacity = 0.56, shade = 0.4, weight = () => 1, fade = 40 }) {
  const edge = treeTips(rand, x0, x1, baseAt, heights, spacing)
  const bottomAt = (x) => baseAt(x) + (typeof depth === 'function' ? depth(x) : depth)
  const lines = forestShade(rand, edge.tips, bottomAt, { fade, weight })
  const back = sample(x0, x1 + 40, 40, bottomAt).reverse()
  return {
    tips: edge.tips,
    fill: `${relative(edge)}${line(back).replace('M', 'L')}Z`,
    strokes: [
      ...penLine(rand, edge, { at, speed, width, opacity }),
      ...patches(rand, lines, { cell: 64, at: at + 0.4, span: (x1 - x0) / speed, width: width * 0.76, opacity: shade, order: (x) => (x - x0) / (x1 - x0) }),
    ],
  }
}

/** Spruces, each in its own small box, so it can sway without the scene being drawn again. */
export function buildSpruces(rand, list) {
  return list.map((tree, index) => {
    const drawn = spruce(rand, tree.x, tree.base, tree.height, tree.width)
    return {
      kind: 'spruce',
      box: drawn.box,
      sway: r2(5.4 + index * 0.9),
      at: tree.at,
      silhouette: drawn.silhouette,
      strokes: [
        stroke(drawn.leader, { width: 0.9, opacity: 0.7, at: tree.at, dur: 0.7 }),
        stroke(drawn.branches, { width: 0.75, opacity: 0.85, at: tree.at + 0.2, dur: 1.4 }),
        stroke(drawn.needles, { width: 0.68, opacity: 0.72, at: tree.at + 0.7, dur: 1.2 }),
        stroke(drawn.trunk, { width: 1.2, opacity: 0.75, at: tree.at + 1, dur: 0.4 }),
      ],
    }
  })
}

/** Clumps of grass scattered between `top(x)` and the foot of the drawing, bigger as they come closer; none where `clear(x, y)`. */
export function grass(rand, { count, x0, x1, top, at, clear = () => false, scale = 1 }) {
  const clumps = []
  for (let k = 0; k < count; k += 1) {
    const x = between(rand, x0, x1)
    const y0 = top(x) + 6
    const y = y0 + between(rand, 0, 1) ** 0.8 * (VIEW_H + 20 - y0)
    if (clear(x, y)) continue
    const near = clamp((y - 880) / 220, 0, 1)
    clumps.push(tuft(rand, x, y, lerp(7, 22, near) * scale * between(rand, 0.7, 1.2)))
  }
  return stroke(clumps.join(''), { width: 0.6, opacity: 0.62, at, dur: 1, color: OCHRE })
}

/* ── sky ─────────────────────────────────────────────────────────────────── */

const BIRD = 'M-1 0.15C-0.7 -0.35 -0.32 -0.42 -0.05 0.02C-0.02 0.1 0.02 0.1 0.05 0.02C0.32 -0.42 0.7 -0.35 1 0.15'

/**
 * Birds crossing the sky far off, flock by flock, and coming round again (as on the About and Contact pages),
 * already on their way when the drawing comes alive, `life` beats in at `pace` seconds a beat.
 */
export function buildBirds(rand, flocks, pace, life) {
  return {
    d: BIRD,
    view: '-1.2 -1 2.4 1.6',
    flocks: flocks.map(({ x, y, size, speed, members }) => {
      const from = -(x + 160)
      const to = 2400 - x + 260
      const period = (to - from) / speed
      return {
        from: from / 2400,
        to: to / 2400,
        period: Math.round(period * 10) / 10,
        delay: Math.round((life * pace - between(rand, 0.2, 0.7) * period) * 10) / 10,
        birds: members.map(([dx, dy]) => {
          const span = size * between(rand, 0.82, 1.1) * 0.5
          const height = span / 1.5
          return {
            box: { x: x + dx - span / 2, y: y + dy - height * 0.625, w: span, h: height },
            width: Math.round(((0.8 * 2.4) / span) * 1000) / 1000,
            opacity: r2(clamp(0.3 + span / 0.5 / 40, 0.4, 0.8)),
            flap: r2(between(rand, 2.8, 3.9)),
            phase: r2(between(rand, 0, 4)),
            bob: Math.round(between(rand, 5.5, 8.5) * 10) / 10,
            bobPhase: Math.round(between(rand, 0, 8) * 10) / 10,
          }
        }),
      }
    }),
  }
}

/** Stars, by night: where each is, how large, and how quickly it glimmers. Only in the sky's upper right, beside the page's title. */
export function buildStars(rand, count, below = () => Infinity) {
  return Array.from({ length: count }, () => ({
    x: r2(between(rand, 700, 2380)),
    y: r2(between(rand, 20, 560)),
    size: r2(between(rand, 0.9, 2.2)),
    period: r2(between(rand, 2.6, 6)),
    delay: r2(between(rand, 0, 6)),
    opacity: r2(between(rand, 0.35, 0.9)),
  })).filter((star) => star.y < below(star.x) - 30)
}

/**
 * A high, thin bank of cloud: a few long level strokes along its top, the pen
 * lifting now and then, and fainter ones beneath where it thins: drawn in
 * its own small box, so it can drift (SketchCloud).
 */
export function buildStreak(rand, { id, x0, x1, y, rows = 3, drift, period, start }) {
  const lines = []
  for (let row = 0; row < rows; row += 1) {
    const inset = (x1 - x0) * between(rand, 0.06, 0.2) * row
    const left = x0 + inset + between(rand, -20, 20)
    const right = x1 - inset * between(rand, 0.6, 1.2)
    const points = sample(left, right, 40, (x) => y + row * between(rand, 7, 11) + 2.5 * Math.sin(x / 70 + row))
    for (const piece of penLine(rand, tremor(points, rand, { step: 14, amount: 0.7 }), {
      at: start + row * 0.25,
      speed: 900,
      width: lerp(0.75, 0.5, row / rows),
      opacity: lerp(0.46, 0.24, row / rows),
      size: [80, 200],
    })) {
      lines.push(piece)
    }
  }
  return { id, drift, period, start, box: { x: x0 - 30, y: y - 20, w: x1 - x0 + 60, h: rows * 14 + 40 }, fill: '', strokes: lines }
}
