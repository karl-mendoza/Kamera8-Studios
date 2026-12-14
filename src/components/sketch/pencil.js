/**
 * The pencil the sketches are drawn with: the About page's Banff panorama
 * (about/banffScene.js) and the Contact page's lake (contact/sketch/). Seeded
 * randomness makes the strokes look hand-drawn but come out the same on every
 * visit; lines waver as a pen's do; hatching follows a form's light and shade;
 * and every stroke carries its timing, so the pen draws each line on at a
 * steady pace.
 *
 * Coordinates are in a 2400 × 1100 drawing. Each stroke carries its timing:
 * `at` (beats after the drawing starts), `dur` (how long the pen takes) and
 * `len` (its longest line, so the pen draws every line at a steady pace).
 */

export const VIEW_W = 2400
export const VIEW_H = 1100

/*
 * The colours are custom properties, set for each theme in banffSketch.css:
 * changing the theme recolours the drawing without drawing it again.
 */
/** Pencil lines of the landscape, and the paper that hides what is behind each plane of it. */
export const INK = 'var(--sk-ink)'
export const PAPER = 'var(--sk-paper)'
/** The people's and animals' own darks (outlines, eyes) and whites, dark and pale in either theme. */
export const DARK = 'var(--sk-dark)'
export const PALE = 'var(--sk-pale)'

/**
 * Seconds on the page for each beat of a sketch's schedule: the whole drawing
 * plays at this pace, every line and wash in the same order and proportion.
 * At 0.69 it is drawn about 45% faster than its beats (10 seconds in 6.9).
 */
export const PACE = 0.69

/**
 * How heavy the drawing's pencil lines are (`--sk-k`, banffSketch.css), for it shown `width` CSS pixels wide: a fine,
 * even weight on screen however large it is, a little lighter on small screens, where the hatching packs closer, so
 * the shading keeps its tone.
 */
export const lineWeight = (width) => Math.min(2, Math.max(0.75, (2160 / width) ** 0.65))

/* ── helpers ─────────────────────────────────────────────────────────────── */

export function random(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The same seeded stream, begun `draws` in: its state steps by the same amount at every draw, so it can start anywhere. */
export const randomFrom = (seed, draws) => random(seed + Math.imul(draws, 0x6d2b79f5))

export const round = (value) => Math.round(value * 10) / 10
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
export const between = (rand, min, max) => min + rand() * (max - min)
export const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** "M x y L x y …", to a tenth of a unit, or to whole units for small, busy marks. */
export function line(points, whole = false) {
  const r = whole ? Math.round : round
  return points.map(([x, y], index) => `${index ? 'L' : 'M'}${r(x)} ${r(y)}`).join('')
}

/** Drop points closer than `gap` to the last one kept: smooth lines need far fewer of them. */
export function thin(points, gap) {
  const kept = [points[0]]
  for (let index = 1; index < points.length - 1; index += 1) {
    const [x, y] = kept[kept.length - 1]
    if (Math.hypot(points[index][0] - x, points[index][1] - y) >= gap) kept.push(points[index])
  }
  kept.push(points[points.length - 1])
  return kept
}

/** A short straight stroke, written compactly: whole units are plenty for marks this small. */
export function seg([[x0, y0], [x1, y1]]) {
  const sx = Math.round(x0)
  const sy = Math.round(y0)
  return `M${sx} ${sy}l${Math.round(x1) - sx} ${Math.round(y1) - sy}`
}

/** Smooth curve through the points (Catmull-Rom → cubic Bézier). */
export function curve(points, closed = false) {
  const count = points.length
  const at = (index) => (closed ? points[(index + count) % count] : points[clamp(index, 0, count - 1)])
  let d = `M${round(points[0][0])} ${round(points[0][1])}`
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`
  }
  return closed ? `${d}Z` : d
}

/** A pen never draws a perfectly straight line: add a small sideways tremor. */
export function tremor(points, rand, { step = 12, amount = 0.8 } = {}) {
  const result = [points[0]]
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1]
    const [x1, y1] = points[index]
    const length = Math.hypot(x1 - x0, y1 - y0)
    const parts = Math.max(1, Math.round(length / step))
    const nx = -(y1 - y0) / (length || 1)
    const ny = (x1 - x0) / (length || 1)
    for (let part = 1; part < parts; part += 1) {
      const t = part / parts
      const offset = (rand() - 0.5) * 2 * amount
      result.push([lerp(x0, x1, t) + nx * offset, lerp(y0, y1, t) + ny * offset])
    }
    result.push(points[index])
  }
  return result
}

/** Rock is never smooth: split each segment and nudge the midpoints (midpoint displacement). */
export function rugged(points, rand, { depth = 2, factor = 0.1 } = {}) {
  let result = points
  for (let level = 0; level < depth; level += 1) {
    const next = [result[0]]
    for (let index = 1; index < result.length; index += 1) {
      const [x0, y0] = result[index - 1]
      const [x1, y1] = result[index]
      const length = Math.hypot(x1 - x0, y1 - y0)
      if (length > 4) {
        const offset = (rand() - 0.5) * 2 * length * factor
        next.push([(x0 + x1) / 2 - ((y1 - y0) / length) * offset, (y0 + y1) / 2 + ((x1 - x0) / length) * offset])
      }
      next.push(result[index])
    }
    result = next
  }
  return result
}

/** Round off a polyline's corners (Chaikin). */
export function smooth(points, passes = 2) {
  let result = points
  for (let pass = 0; pass < passes && result.length > 2; pass += 1) {
    const next = [result[0]]
    for (let index = 0; index < result.length - 1; index += 1) {
      const [x0, y0] = result[index]
      const [x1, y1] = result[index + 1]
      next.push([lerp(x0, x1, 0.25), lerp(y0, y1, 0.25)], [lerp(x0, x1, 0.75), lerp(y0, y1, 0.75)])
    }
    next.push(result[result.length - 1])
    result = next
  }
  return result
}

export function lengthOf(points) {
  let length = 0
  for (let index = 1; index < points.length; index += 1) {
    length += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1])
  }
  return length
}

/** Cut a long line into pencil strokes, with small gaps where the pencil lifts and lands again. */
export function pieces(points, rand, [min, max], [gapMin, gapMax] = [2, 5]) {
  const result = []
  let current = [points[0]]
  let target = between(rand, min, max)
  let length = 0
  let skip = 0
  for (let index = 1; index < points.length; index += 1) {
    const segment = Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1])
    if (skip > 0) {
      skip -= segment
      if (skip <= 0) current = [points[index]]
      continue
    }
    current.push(points[index])
    length += segment
    if (length >= target) {
      result.push(current)
      current = []
      length = 0
      target = between(rand, min, max)
      skip = between(rand, gapMin, gapMax)
    }
  }
  if (current.length > 1) result.push(current)
  return result
}

/** y of a polyline at x (polyline sorted by x). */
export function heightAt(points, x) {
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1]
    const [x1, y1] = points[index]
    if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0 || 1))
  }
  return x < points[0][0] ? points[0][1] : points[points.length - 1][1]
}

/** The same, looked up at every whole x across the drawing (and a little beyond), for speed. */
export function heightTable(points) {
  const table = new Float32Array(3000)
  let index = 1
  for (let column = 0; column < table.length; column += 1) {
    const x = column - 300
    while (index < points.length - 1 && points[index][0] < x) index += 1
    const [x0, y0] = points[index - 1]
    const [x1, y1] = points[index]
    table[column] = x <= x0 ? y0 : x >= x1 ? y1 : lerp(y0, y1, (x - x0) / (x1 - x0 || 1))
  }
  return (x) => table[clamp(Math.round(x) + 300, 0, 2999)]
}

/** The point at a fraction of a polyline's length. */
export function along(points, t) {
  const lengths = [0]
  for (let index = 1; index < points.length; index += 1) {
    lengths.push(lengths[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]))
  }
  const target = t * lengths[lengths.length - 1]
  for (let index = 1; index < points.length; index += 1) {
    if (lengths[index] >= target) {
      const k = (target - lengths[index - 1]) / (lengths[index] - lengths[index - 1] || 1)
      return [lerp(points[index - 1][0], points[index][0], k), lerp(points[index - 1][1], points[index][1], k)]
    }
  }
  return points[points.length - 1]
}

/**
 * The longest line in a path, measured along its control points (never
 * shorter than the curve itself): the dash that draws it on must cover it.
 */
export function measure(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []
  let longest = 0
  let length = 0
  let x = 0
  let y = 0
  let command = 'M'
  let index = 0
  const next = () => Number(tokens[index++])
  const go = (nx, ny) => {
    length += Math.hypot(nx - x, ny - y)
    x = nx
    y = ny
  }
  while (index < tokens.length) {
    if (tokens[index].charCodeAt(0) > 64) {
      command = tokens[index]
      index += 1
      if (command === 'Z' || command === 'z') continue
    }
    const x0 = x
    const y0 = y
    switch (command) {
      case 'M':
      case 'm': {
        longest = Math.max(longest, length)
        length = 0
        const mx = next()
        const my = next()
        x = command === 'm' ? x + mx : mx
        y = command === 'm' ? y + my : my
        command = command === 'm' ? 'l' : 'L'
        break
      }
      case 'L':
        go(next(), next())
        break
      case 'l':
        go(x0 + next(), y0 + next())
        break
      case 'H':
        go(next(), y)
        break
      case 'h':
        go(x0 + next(), y)
        break
      case 'V':
        go(x, next())
        break
      case 'v':
        go(x, y0 + next())
        break
      case 'Q':
        go(next(), next())
        go(next(), next())
        break
      case 'q':
        go(x0 + next(), y0 + next())
        go(x0 + next(), y0 + next())
        break
      case 'C':
        go(next(), next())
        go(next(), next())
        go(next(), next())
        break
      case 'c':
        go(x0 + next(), y0 + next())
        go(x0 + next(), y0 + next())
        go(x0 + next(), y0 + next())
        break
      case 'A':
      case 'a': {
        index += 5
        const ex = next()
        const ey = next()
        const tx = command === 'a' ? x0 + ex : ex
        const ty = command === 'a' ? y0 + ey : ey
        length += Math.hypot(tx - x0, ty - y0) * 1.6
        x = tx
        y = ty
        break
      }
      default:
        index += 1
    }
  }
  return Math.max(longest, length)
}

export function stroke(d, { width = 1, opacity = 0.85, at = 0, dur = 1, color = INK } = {}) {
  return { d, width, opacity, at: Math.round(at * 100) / 100, dur: Math.round(dur * 100) / 100, color, len: Math.ceil(measure(d) + 2) }
}

/** Smooth value noise in [0, 1]: soft, natural variation for the rock drawn without a photo. */
export function valueNoise(seed) {
  const hash = (x, y) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed, 1103515245)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  return (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const u = x - xi
    const v = y - yi
    const su = u * u * (3 - 2 * u)
    const sv = v * v * (3 - 2 * v)
    const a = hash(xi, yi)
    const b = hash(xi + 1, yi)
    const c = hash(xi, yi + 1)
    const d = hash(xi + 1, yi + 1)
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
  }
}

/** Which way the ground falls under each x: −1 to the left (a west face), 1 to the right. */
export function fallSides(summits, ridge) {
  const marks = [summits[0]]
  for (let index = 1; index < summits.length; index += 1) {
    let valley = summits[index - 1]
    for (let x = valley; x <= summits[index]; x += 1) if (ridge(x) > ridge(valley)) valley = x
    marks.push(valley, summits[index])
  }
  const sides = Int8Array.from({ length: 3000 }, (_, index) => (marks.filter((mark) => index - 300 >= mark).length % 2 ? 1 : -1))
  return (x) => sides[clamp(Math.round(x) + 300, 0, 2999)]
}

/* ── shading ─────────────────────────────────────────────────────────────── */

/**
 * Light and shade over a form, read once on a fine grid: the tone (−1 off
 * the form, else 0 for white paper to 1 for the darkest pencil) and the
 * direction strokes run there.
 */
export function sampleField({ x0, x1, y0, y1 }, step, read) {
  const cols = Math.ceil((x1 - x0) / step) + 1
  const rows = Math.ceil((y1 - y0) / step) + 1
  const tone = new Float32Array(cols * rows).fill(-1)
  const angle = new Float32Array(cols * rows)
  const out = { tone: 0, angle: 0 }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (read(x0 + col * step, y0 + row * step, out)) {
        tone[row * cols + col] = out.tone
        angle[row * cols + col] = out.angle
      }
    }
  }
  const index = (x, y) => {
    const col = Math.round((x - x0) / step)
    const row = Math.round((y - y0) / step)
    return col < 0 || col >= cols || row < 0 || row >= rows ? -1 : row * cols + col
  }
  return {
    x0,
    x1,
    y0,
    y1,
    tone: (x, y) => {
      const i = index(x, y)
      return i < 0 ? -1 : tone[i]
    },
    angle: (x, y) => {
      const i = index(x, y)
      return i < 0 ? 0 : angle[i]
    },
  }
}

/** Ordered dithering (4 × 4): the order in which seeds join the hatching as the tone darkens. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/**
 * Pencil hatching that follows the form. From seeds spread evenly over the
 * field, each stroke runs along the field's direction for a pencil's length,
 * stopping where the shade lightens, at the edge of the form or where another
 * stroke already lies — so the strokes keep their spacing and never clump.
 * Light tones get a few strokes, dark ones every seed.
 */
export function hatchField(rand, field, { spacing, length: [shortest, longest], light, dark, turn = 0, step = 1.8, wobble = 0.06 }) {
  const { x0, x1, y0, y1 } = field
  const cols = Math.floor((x1 - x0) / spacing)
  const rows = Math.floor((y1 - y0) / spacing)
  const buckets = Array.from({ length: 16 }, () => [])
  for (let index = 0; index < cols * rows; index += 1) {
    buckets[BAYER[(((index / cols) | 0) % 4) * 4 + ((index % cols) % 4)]].push(index)
  }

  // Where strokes already lie, a little finer than their spacing.
  const cell = spacing * 0.8
  const ocols = Math.ceil((x1 - x0) / cell) + 2
  const orows = Math.ceil((y1 - y0) / cell) + 2
  const taken = new Uint8Array(ocols * orows)
  const slot = (x, y) => {
    const col = Math.floor((x - x0) / cell) + 1
    const row = Math.floor((y - y0) / cell) + 1
    return col < 0 || col >= ocols || row < 0 || row >= orows ? -1 : row * ocols + col
  }

  const trace = (sx, sy, sign, reach, need, points) => {
    let dx = Math.cos(field.angle(sx, sy) + turn) * sign
    let dy = Math.sin(field.angle(sx, sy) + turn) * sign
    let x = sx
    let y = sy
    for (let length = 0; length < reach; length += step) {
      const a = field.angle(x, y) + turn + (rand() - 0.5) * wobble
      let nx = Math.cos(a)
      let ny = Math.sin(a)
      if (nx * dx + ny * dy < 0) {
        nx = -nx
        ny = -ny
      }
      dx = nx
      dy = ny
      x += dx * step
      y += dy * step
      const s = slot(x, y)
      if (s < 0 || taken[s] || field.tone(x, y) < need - 0.05) break
      points.push([x, y])
    }
  }

  const lines = []
  for (let rank = 0; rank < 16; rank += 1) {
    const need = lerp(light, dark, rank / 15)
    for (const index of buckets[rank]) {
      const sx = x0 + ((index % cols) + 0.15 + rand() * 0.7) * spacing
      const sy = y0 + (((index / cols) | 0) + 0.15 + rand() * 0.7) * spacing
      if (field.tone(sx, sy) < need) continue
      const s = slot(sx, sy)
      if (s < 0 || taken[s]) continue
      const reach = between(rand, shortest, longest) / 2
      const back = []
      trace(sx, sy, -1, reach, need, back)
      const ahead = []
      trace(sx, sy, 1, reach, need, ahead)
      const points = [...back.reverse(), [sx, sy], ...ahead]
      if ((points.length - 1) * step < shortest * 0.6) continue
      for (const [x, y] of points) {
        const k = slot(x, y)
        if (k >= 0) taken[k] = 1
      }
      // A straight, crisp stroke from end to end, drawn downhill, the way a pencil pulls.
      const first = points[0]
      const last = points[points.length - 1]
      lines.push(first[1] <= last[1] ? [first, last] : [last, first])
    }
  }
  return lines
}

/**
 * Short strokes as one path, in whole units, each starting from where the
 * last one ended: compact. A stroke of more than two points becomes a slight
 * curve through its middle, as a flick of the wrist makes.
 */
export function compact(lines) {
  let d = ''
  let px = 0
  let py = 0
  for (const points of lines) {
    const [x, y] = points[0]
    const [x2, y2] = points[points.length - 1]
    const sx = Math.round(x)
    const sy = Math.round(y)
    const ex = Math.round(x2)
    const ey = Math.round(y2)
    d += d ? `m${sx - px} ${sy - py}` : `M${sx} ${sy}`
    if (points.length === 2) d += `l${ex - sx} ${ey - sy}`
    else {
      const [xm, ym] = points[points.length >> 1]
      d += `q${Math.round(2 * xm - (x + x2) / 2) - sx} ${Math.round(2 * ym - (y + y2) / 2) - sy} ${ex - sx} ${ey - sy}`
    }
    px = ex
    py = ey
  }
  return d
}

/**
 * Strokes grouped into small patches, each drawn in turn: the way an artist
 * works across a shaded area, a few quick strokes at a time. `order` maps a
 * patch's place to when (0 … 1 of `span`) the pen reaches it, give or take
 * `jitter`; `dur` is about how long the pen takes over each patch.
 */
export function patches(rand, lines, { cell = 44, at, span, dur = 0.6, jitter = 0.15, width, opacity, color = INK, order, dim = () => 1 }) {
  const groups = new Map()
  for (const points of lines) {
    const [x, y] = points[0]
    const key = Math.floor(x / cell) * 1000 + Math.floor(y / cell)
    let group = groups.get(key)
    if (!group) {
      group = { lines: [], x: 0, y: 0 }
      groups.set(key, group)
    }
    group.lines.push(points)
    group.x += x
    group.y += y
  }
  return [...groups.values()].map((group) => {
    const cx = group.x / group.lines.length
    const cy = group.y / group.lines.length
    return stroke(compact(group.lines), {
      width,
      color,
      opacity: opacity * dim(cx, cy) * between(rand, 0.84, 1.12),
      at: at + span * clamp(order(cx, cy), 0, 1) + between(rand, 0, jitter),
      dur: dur * between(rand, 0.85, 1.25),
    })
  })
}

/** Contour segments where a sampled field crosses a level (marching squares). */
export function marchingSquares(field, step, x0, y0, level) {
  const segments = []
  const cut = (p, q) => (level - p) / (q - p)
  for (let r = 0; r < field.length - 1; r += 1) {
    for (let c = 0; c < field[r].length - 1; c += 1) {
      const a = field[r][c]
      const b = field[r][c + 1]
      const e = field[r + 1][c + 1]
      const d = field[r + 1][c]
      if (a === null || b === null || e === null || d === null) continue
      const code = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (e >= level ? 2 : 0) | (d >= level ? 1 : 0)
      if (code === 0 || code === 15) continue
      const x = x0 + c * step
      const y = y0 + r * step
      const top = () => [x + step * cut(a, b), y]
      const right = () => [x + step, y + step * cut(b, e)]
      const bottom = () => [x + step * cut(d, e), y + step]
      const left = () => [x, y + step * cut(a, d)]
      if (code === 5) segments.push([left(), top()], [bottom(), right()])
      else if (code === 10) segments.push([top(), right()], [left(), bottom()])
      else if (code === 1 || code === 14) segments.push([left(), bottom()])
      else if (code === 2 || code === 13) segments.push([bottom(), right()])
      else if (code === 3 || code === 12) segments.push([left(), right()])
      else if (code === 4 || code === 11) segments.push([top(), right()])
      else if (code === 6 || code === 9) segments.push([top(), bottom()])
      else segments.push([left(), top()])
    }
  }
  return segments
}

/** Join contour segments that share ends into long lines. */
export function chain(segments) {
  const key = ([x, y]) => `${Math.round(x * 100)},${Math.round(y * 100)}`
  const ends = new Map()
  segments.forEach((segment, index) => {
    segment.forEach((point) => {
      const k = key(point)
      if (!ends.has(k)) ends.set(k, [])
      ends.get(k).push(index)
    })
  })
  const used = new Uint8Array(segments.length)
  const lines = []
  segments.forEach((segment, start) => {
    if (used[start]) return
    used[start] = 1
    const points = [...segment]
    for (const atTail of [true, false]) {
      for (;;) {
        const tip = atTail ? points[points.length - 1] : points[0]
        const next = ends.get(key(tip)).find((index) => !used[index])
        if (next === undefined) break
        used[next] = 1
        const [a, b] = segments[next]
        const other = key(a) === key(tip) ? b : a
        if (atTail) points.push(other)
        else points.unshift(other)
      }
    }
    lines.push(points)
  })
  return lines
}

/** Drop contour scraps: tiny loops read as blots, not as snowfields. */
export const substantial = (minLength, minExtent) => (points) => {
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (const [x, y] of points) {
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  return lengthOf(points) > minLength && Math.max(x1 - x0, y1 - y0) > minExtent
}

/**
 * A skyline as the pen draws it, outward from `start` in both directions:
 * heavier where dark rock falls away beneath it, lighter over snow. Its pace
 * is measured along `outline`; `place` sets each point where it is drawn (the
 * ranges are drawn raised, at the pace of the photo's proportions).
 */
export function skyline(rand, outline, { start, at, speed, weight, width: [thin0, thick], opacity: [light, dark], color = INK, place = (point) => point }) {
  let split = outline.findIndex(([x]) => x >= start)
  if (split < 0) split = outline.length - 1
  const strokes = []
  for (const run of [outline.slice(split), outline.slice(0, split + 1).reverse()]) {
    let travelled = 0
    for (let index = 0; index < run.length - 1; ) {
      const target = between(rand, 34, 96)
      let end = index + 1
      let length = Math.hypot(run[end][0] - run[index][0], run[end][1] - run[index][1])
      while (end < run.length - 1 && length < target) {
        end += 1
        length += Math.hypot(run[end][0] - run[end - 1][0], run[end][1] - run[end - 1][1])
      }
      const points = run.slice(index, end + 1).map(place)
      const [mx, my] = points[points.length >> 1]
      const w = clamp(weight(mx, my), 0, 1)
      strokes.push(
        stroke(line(points), {
          width: lerp(thin0, thick, w),
          opacity: lerp(light, dark, w),
          at: at + travelled / speed,
          dur: Math.max(0.12, (length / speed) * 1.08),
          color,
        }),
      )
      travelled += length
      index = end
    }
  }
  return strokes
}

/**
 * A skyline of spruce tips along `baseAt`, as a pencil draws a far forest:
 * slender spires of uneven height, now and then a taller one or a clearing,
 * their sides meeting in sharp notches. The line never crosses itself: a spire
 * standing behind a taller neighbour's flank is left out.
 */
export function treeTips(rand, x0, x1, baseAt, [shortest, tallest], [closest, farthest] = [5, 9]) {
  const kept = []
  for (let x = x0; x < x1; x += between(rand, closest, farthest)) {
    if (rand() < 0.025) x += between(rand, 10, 28)
    const height = between(rand, shortest, tallest) * (rand() < 0.14 ? between(rand, 1.3, 1.6) : 1)
    const tip = { x, y: baseAt(x) - height, k: between(rand, 2.3, 3.3) }
    let hidden = false
    while (kept.length) {
      const last = kept[kept.length - 1]
      if (tip.y > last.y + (tip.x - last.x) * last.k) {
        hidden = true
        break
      }
      if (last.y > tip.y + (tip.x - last.x) * tip.k) kept.pop()
      else break
    }
    if (!hidden) kept.push(tip)
  }
  const points = []
  kept.forEach((tip, index) => {
    const prev = kept[index - 1]
    if (!prev) points.push([tip.x - (baseAt(tip.x) - tip.y) / tip.k, baseAt(tip.x)])
    else {
      // Where this spire's left flank meets the last one's right flank — or, in a clearing, the ground between.
      const nx = (tip.y - prev.y + prev.x * prev.k + tip.x * tip.k) / (prev.k + tip.k)
      const ny = prev.y + (nx - prev.x) * prev.k
      if (ny < baseAt(nx)) points.push([nx, ny])
      else {
        points.push([prev.x + (baseAt(prev.x) - prev.y) / prev.k, baseAt(prev.x)])
        points.push([tip.x - (baseAt(tip.x) - tip.y) / tip.k, baseAt(tip.x)])
      }
    }
    points.push([tip.x, tip.y])
  })
  const last = kept[kept.length - 1]
  points.push([last.x + (baseAt(last.x) - last.y) / last.k, baseAt(last.x)])
  points.tips = kept
  return points
}

/**
 * A forest's shade, tree by tree: a few strokes down the shadowed flank of
 * each spire from just under its tip, then its trunk and the shadow between
 * the trees, thinning towards the ground. `weight` (0 … 1) lightens it where
 * the forest should stay pale.
 */
export function forestShade(rand, tips, bottomAt, { fade, weight = () => 1 }) {
  const lines = []
  for (const tip of tips) {
    const keep = weight(tip.x)
    if (rand() > 0.35 + 0.65 * keep) continue
    const bottom = bottomAt(tip.x)
    const flank = Math.round(between(rand, 1, 2.2 + keep))
    for (let k = 0; k < flank; k += 1) {
      const ox = 0.5 + k * between(rand, 1.3, 2)
      const y0 = tip.y + ox * tip.k * 0.9 + between(rand, 0.5, 2.5)
      const length = between(rand, 7, 16) * (1 - k * 0.22)
      if (y0 < bottom - 3) lines.push([[tip.x + ox, y0], [tip.x + ox + between(rand, -0.4, 0.6), Math.min(bottom, y0 + length)]])
    }
    // Lower down: the trunk and the shade between the trees, fading out.
    for (let y = tip.y + between(rand, 16, 24); y < bottom - 4; y += between(rand, 5, 13)) {
      const length = between(rand, 5, 13)
      if (rand() < smoothstep(0, fade, y - tip.y) * 0.9 + (1 - keep) * 0.35) continue
      const x = tip.x + between(rand, -2.5, 3)
      lines.push([[x, y], [x + between(rand, -0.6, 0.6), Math.min(bottom, y + length)]])
      y += length
    }
  }
  return lines
}

/** A polyline in whole units, each point written relative to the last: compact for long, busy lines. */
export function relative(points) {
  let px = Math.round(points[0][0])
  let py = Math.round(points[0][1])
  let d = `M${px} ${py}l`
  for (let index = 1; index < points.length; index += 1) {
    const x = Math.round(points[index][0])
    const y = Math.round(points[index][1])
    if (x === px && y === py) continue
    d += `${index > 1 ? ' ' : ''}${x - px} ${y - py}`
    px = x
    py = y
  }
  return d
}

/** Draws a long line in pieces, left to right, the pen moving across at `speed` units a second. */
export function penLine(rand, points, { at, speed, width, opacity, color = INK, size = [60, 160] }) {
  const x0 = points[0][0]
  return pieces(points, rand, size, [1, 3]).map((piece) => {
    const from = piece[0][0]
    const to = piece[piece.length - 1][0]
    return stroke(relative(piece), {
      width,
      opacity,
      color,
      at: at + (from - x0) / speed,
      dur: Math.max(0.25, (Math.abs(to - from) / speed) * 1.05),
    })
  })
}

/**
 * A rounded river stone, lit from the upper left: a contour over its top,
 * the shaded side hatched, a dark line where it sits on the ground. The lower
 * left is left open, as the light wraps round it.
 */
export function riverStone(rand, { cx, cy, rx, ry }) {
  const count = 12
  const squash = between(rand, 0.5, 0.7)
  const points = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + between(rand, -0.1, 0.1)
    const r = between(rand, 0.86, 1.1)
    const sin = Math.sin(angle)
    return [cx + Math.cos(angle) * rx * r, cy + sin * ry * r * (sin > 0 ? squash : 1)]
  })
  // From the left (180°), over the top, round to the lower right (30°).
  const outline = curve([...points.slice(6), points[0], points[1]])
  let shade = ''
  for (let x = cx - rx * 0.1; x < cx + rx * 0.92; x += between(rand, 1.8, 2.8)) {
    const u = (x - cx) / rx
    const bottom = cy + ry * squash * Math.sqrt(Math.max(0, 1 - u * u)) * 0.94
    const top = cy + ry * (lerp(0.3, -0.45, clamp(u, 0, 1)) + between(rand, 0, 0.18))
    if (bottom - top > 1.2) shade += seg([[x, top], [x + 0.5, bottom]])
  }
  const ground = line([[cx - rx * 0.15, cy + ry * squash + 0.4], [cx + rx * 1.2, cy + ry * squash * 0.8]])
  return { outline, fill: curve(points, true), shade, ground }
}

/** A boulder rising out of the water: a dome above the waterline, its reflection broken below. */
export function waterStone(rand, { cx, cy, rx, ry }) {
  const count = 9
  const lean = between(rand, -0.25, 0.25)
  const dome = Array.from({ length: count }, (_, index) => {
    const angle = Math.PI + (index / (count - 1)) * Math.PI
    const r = index === 0 || index === count - 1 ? 1 : between(rand, 0.86, 1.08)
    const rise = Math.sin(angle) * ry * r
    return [cx + Math.cos(angle) * rx * r + lean * rise, cy + rise * (1 - 0.25 * Math.cos(angle) ** 4)]
  })
  let shade = ''
  for (let x = cx - rx * 0.05; x < cx + rx * 0.95; x += between(rand, 1.8, 2.8)) {
    const u = (x - cx) / rx
    const surface = cy - ry * Math.sqrt(Math.max(0, 1 - u * u))
    shade += seg([[x, surface + 2 + between(rand, 0, ry * 0.25)], [x + 0.4, cy - 1]])
  }
  let water = line([[cx - rx * 1.4, cy], [cx - rx * 0.15, cy + 0.5]]) + line([[cx + rx * 0.1, cy + 0.5], [cx + rx * 1.35, cy]])
  for (let k = 1; k <= 4; k += 1) {
    const y = cy + k * 5
    const half = rx * (0.95 - k * 0.18)
    water += line([[cx - half + between(rand, -4, 4), y], [cx + half + between(rand, -4, 4), y + between(rand, -0.5, 0.5)]])
  }
  return { outline: curve(dome), fill: `${curve(dome)}Z`, shade, water }
}

/** A clump of dry grass. */
export function tuft(rand, x, y, size) {
  let d = ''
  const blades = Math.round(between(rand, 9, 15))
  for (let index = 0; index < blades; index += 1) {
    const lean = between(rand, -1, 1)
    const height = size * between(rand, 0.55, 1)
    const bx = x + between(rand, -size * 0.3, size * 0.3)
    d += `M${round(bx)} ${round(y)}Q${round(bx + lean * height * 0.15)} ${round(y - height * 0.6)} ${round(bx + lean * height * 0.6)} ${round(y - height)}`
  }
  return d
}

/** A bare bush: thin twigs fanning up from the ground. */
export function shrub(rand, x, y, width, height) {
  let d = ''
  const stems = Math.round(width / 3.5)
  for (let index = 0; index < stems; index += 1) {
    const angle = between(rand, -0.95, 0.95)
    const length = height * between(rand, 0.45, 1) * (1 - Math.abs(angle) * 0.3)
    const sx = x + between(rand, -width * 0.12, width * 0.12)
    const end = [sx + Math.sin(angle) * width * 0.55, y - Math.cos(angle) * length]
    d += line(tremor([[sx, y], end], rand, { step: 9, amount: 0.9 }))
    if (rand() < 0.65) {
      const fork = [lerp(sx, end[0], 0.55), lerp(y, end[1], 0.55)]
      d += line([fork, [fork[0] + between(rand, -9, 9), fork[1] - between(rand, 6, 14)]])
    }
  }
  return d
}

/** A spruce drawn bough by bough: drooping strokes off a straight leader, needles hanging below. */
export function spruce(rand, x, base, height, width) {
  const top = base - height
  const crown = height * 0.93
  const gap = clamp(height / 72, 3.2, 7)
  let branches = ''
  const needles = []
  const left = []
  const right = []
  let side = rand() < 0.5 ? -1 : 1
  for (let y = top + 4; y < top + crown; y += gap * between(rand, 0.6, 1.25)) {
    const t = (y - top) / crown
    if (rand() > 0.07) {
      const reach = (width / 2) * (0.08 + 0.92 * t ** 0.85) * between(rand, 0.62, 1.1)
      const droop = 1.5 + t * 4.5
      const tip = [x + side * reach, y + droop + between(rand, -1, 1.5)]
      branches += `M${round(x)} ${round(y)}Q${round(x + side * reach * 0.5)} ${round(y - between(rand, 0.4, 2))} ${round(tip[0])} ${round(tip[1])}`
      // A second, shorter bough just below fills out the tier.
      if (reach > 10 && rand() < 0.5) {
        const inner = reach * between(rand, 0.45, 0.75)
        const y2 = y + gap * 0.45
        branches += `M${round(x)} ${round(y2)}Q${round(x + side * inner * 0.5)} ${round(y2 - 1)} ${round(x + side * inner)} ${round(y2 + droop * 0.8)}`
      }
      // Needles hang from every bough; the right-hand side is in shadow, and thick with them near the trunk.
      const count = Math.round((reach / 4.2) * (side > 0 ? 1.5 : 0.8) * between(rand, 0.7, 1.2))
      for (let k = 0; k < count; k += 1) {
        const u = side > 0 ? between(rand, 0.1, 0.98) ** 0.8 : between(rand, 0.35, 0.98)
        const nx = lerp(x, tip[0], u)
        const ny = lerp(y, tip[1], u * u) + 0.6
        needles.push([[nx, ny], [nx + side * between(rand, 0.3, 1.4), ny + between(rand, 2.5, 6)]])
      }
      ;(side < 0 ? left : right).push(tip)
    }
    side = -side
  }
  const leader = line([[x + between(rand, -0.5, 0.5), top - 4], [x, top + crown]])
  const trunk = line([[x, top + crown - 6], [x + between(rand, -1.2, 1.2), base]])
  const silhouette = `${line([[x, top - 4], ...left, [x - 3, base - height * 0.04], [x + 3, base - height * 0.04], ...right.reverse()])}Z`
  const box = { x: x - width * 0.62 - 4, y: top - 8, w: width * 1.24 + 8, h: height + 12 }
  return { leader, branches, needles: compact(needles), trunk, silhouette, box }
}

/** A bare aspen: a pale trunk, dark knots in the bark and fine upward branches. */
export function aspen(rand, x, base, height) {
  const trunk = tremor([[x, base], [x + between(rand, -4, 4), base - height * 0.5], [x + between(rand, -6, 6), base - height]], rand, {
    step: 12,
    amount: 0.7,
  })
  // Aspens keep their branches high: a fine crown over a long bare trunk.
  let branches = ''
  const reach = [...trunk]
  const count = Math.round(between(rand, 16, 24))
  for (let index = 0; index < count; index += 1) {
    const t = between(rand, 0.4, 0.98) ** 0.7
    const [bx, by] = along(trunk, t)
    const side = index % 2 ? 1 : -1
    const length = between(rand, 14, 42) * (1.15 - t * 0.55)
    const angle = between(rand, 0.6, 1.2)
    const end = [bx + side * Math.cos(angle) * length, by - Math.sin(angle) * length]
    reach.push(end)
    branches += line([[bx, by], end])
    for (let k = 0; k < 2; k += 1) {
      if (rand() < 0.7) {
        const fork = [lerp(bx, end[0], between(rand, 0.4, 0.8)), lerp(by, end[1], between(rand, 0.4, 0.8))]
        branches += line([fork, [fork[0] + side * between(rand, 2, 8), fork[1] - between(rand, 4, 11)]])
      }
    }
  }
  let bark = ''
  for (let index = 0; index < 8; index += 1) {
    const [bx, by] = along(trunk, between(rand, 0.08, 0.8))
    bark += line([[bx - 1.4, by], [bx + 1.4, by + 0.5]])
  }
  const xs = reach.map(([px]) => px)
  const ys = reach.map(([, py]) => py)
  const box = { x: Math.min(...xs) - 16, y: Math.min(...ys) - 16, w: Math.max(...xs) - Math.min(...xs) + 32, h: base - Math.min(...ys) + 20 }
  return { trunk: line(trunk), branches, bark, box }
}

/** A cloud's top as a row of rounded towers over a flat base: `[centre 0 … 1 across, height, half-width 0 … 1]`. */
export function towers(x0, x1, base, list) {
  const points = []
  for (let x = x0; x <= x1; x += 8) {
    const u = (x - x0) / (x1 - x0)
    let rise = 4
    for (const [centre, height, half] of list) rise = Math.max(rise, height * Math.sqrt(Math.max(0, 1 - ((u - centre) / half) ** 2)))
    points.push([x, base - rise])
  }
  return points
}

/**
 * A cumulus as a pencil draws one: a line of billows along its sunlit top,
 * the pen lifting where two billows meet; a few smaller billows inside for
 * its volume; soft level strokes where it turns grey, under each billow and
 * towards the base; and no line along the base, where it melts into the sky.
 */
export function buildCloud(rand, { id, top, base, size: [smallest, largest], drift, period, start }, hiddenAt = () => Infinity) {
  const envelope = heightTable(top)
  const x0 = top[0][0]
  const x1 = top[top.length - 1][0]
  const shown = (x, y) => y < hiddenAt(x) - 3

  // Billows resting just under the line of the top, bigger where the cloud is thicker.
  const billows = []
  for (let x = x0 + smallest * 0.6; x < x1 - smallest * 0.4; ) {
    // No billow where the photo shows no cloud above the peaks.
    if (envelope(x) > hiddenAt(x) - 12) {
      x += smallest
      continue
    }
    const r = clamp((base - envelope(x)) * between(rand, 0.3, 0.46), smallest, largest)
    const cx = x + r * 0.55
    billows.push({ cx, cy: envelope(cx) + r * between(rand, 0.9, 1.05), r })
    x += r * between(rand, 1.0, 1.4)
  }

  // The top of their union, scallop by scallop.
  const outline = []
  let current = null
  let owner = -1
  for (let x = x0; x <= x1; x += 2) {
    let best = Infinity
    let which = -1
    billows.forEach(({ cx, cy, r }, index) => {
      const dx = x - cx
      if (Math.abs(dx) >= r) return
      const y = cy - Math.sqrt(r * r - dx * dx)
      if (y < best) {
        best = y
        which = index
      }
    })
    if (which < 0 || !shown(x, best)) {
      current = null
      owner = -1
      continue
    }
    if (which !== owner) {
      current = []
      outline.push(current)
      owner = which
    }
    current.push([x, best])
  }
  const topAt = (x) => {
    let best = Infinity
    for (const { cx, cy, r } of billows) {
      const dx = x - cx
      if (Math.abs(dx) < r) best = Math.min(best, cy - Math.sqrt(r * r - dx * dx))
    }
    return best
  }

  const across = (x) => clamp((x - x0) / (x1 - x0), 0, 1)
  const edges = outline
    .filter((points) => points.length > 2 && rand() > 0.1)
    .map((points) =>
      stroke(line(thin(points, 2.5)), {
        width: 0.75,
        opacity: between(rand, 0.4, 0.56),
        at: start + across(points[0][0]) * 1.8 + between(rand, 0, 0.12),
        dur: Math.max(0.25, lengthOf(points) / 160),
      }),
    )

  // Smaller billows inside, overlapping the ones above them: the cloud's volume.
  let inner = ''
  billows.forEach(({ cx, cy, r }) => {
    if (r < smallest * 1.3 || rand() < 0.4) return
    const ix = cx + r * between(rand, 0.15, 0.4)
    const iy = cy + r * between(rand, 0.5, 0.7)
    const ir = r * between(rand, 0.5, 0.7)
    const arc = []
    for (let a = -2.5; a <= -0.5; a += 0.2) arc.push([ix + Math.cos(a) * ir, iy + Math.sin(a) * ir])
    if (arc.every(([x, y]) => shown(x, y) && y > topAt(x) + 3)) inner += line(arc)
  })

  // Grey under each billow, on the side away from the light, and deepening towards the base.
  let ymin = Infinity
  billows.forEach(({ cy, r }) => (ymin = Math.min(ymin, cy - r)))
  const field = sampleField({ x0, x1, y0: ymin, y1: base + 10 }, 3, (x, y, out) => {
    const surface = topAt(x)
    if (y < surface + 2 || !shown(x, y) || y > base + 6 * Math.sin(x / 37)) return false
    let side = 0
    for (const { cx, cy, r } of billows) {
      const dx = x - cx
      const dy = y - cy
      if (dx * dx + dy * dy < r * r) side = Math.max(side, smoothstep(0.05, 0.95, (dx * 0.55 + dy * 0.85) / r))
    }
    const depth = (y - surface) / Math.max(24, base - surface)
    out.tone = Math.max(smoothstep(0.3, 1, depth) * 0.8, side * 0.55)
    out.angle = -0.06
    return true
  })
  const shade = patches(rand, hatchField(rand, field, { spacing: 6, length: [12, 28], light: 0.3, dark: 0.9, wobble: 0.03 }), {
    cell: 70,
    at: start + 0.8,
    span: 2,
    dur: 0.8,
    width: 0.5,
    opacity: 0.19,
    order: across,
  })

  const pad = 20
  const lowest = Math.min(base + 12, ...billows.map(({ cx }) => hiddenAt(cx)))
  return {
    id,
    drift,
    period,
    start,
    box: { x: x0 - pad, y: ymin - pad, w: x1 - x0 + pad * 2, h: Math.max(base, lowest) - ymin + pad * 2 },
    fill: `M${round(x0)} ${round(base)}${outline.flat().map(([x, y]) => `L${round(x)} ${round(y)}`).join('')}L${round(x1)} ${round(base)}Z`,
    strokes: [
      ...edges,
      ...(inner ? [stroke(inner, { width: 0.6, opacity: 0.26, at: start + 0.6, dur: 1.2 })] : []),
      ...shade,
    ],
  }
}
