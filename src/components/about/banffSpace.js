/**
 * The space the eagle and the fish of the Banff sketch are modelled in, and
 * how their shapes become pencil outlines: points and directions in three
 * dimensions (X across, Y up, Z away from us), a creature's own frame in it,
 * and outlines drawn through points of the drawing.
 */

/* ── points and directions ───────────────────────────────────────────────── */

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const unit = (a) => times(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1))
export const UP = [0, 1, 0]
export const DEG = Math.PI / 180
/** An angle brought within half a turn either way. */
export const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
/** Two perpendicular directions turned together in their plane, `a` toward `b`. */
export function turn(a, b, angle) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [add(times(a, c), times(b, s)), sub(times(b, c), times(a, s))]
}

/**
 * A creature's frame in the world: where it is and which ways are forward,
 * left and up, `size` long each (a unit of its model in the world's units).
 */
export function frameOf(at, forward, up, size) {
  const f = unit(forward)
  const l = unit(cross(up, f))
  const u = cross(f, l)
  return { at, f: times(f, size), l: times(l, size), u: times(u, size) }
}
/** A point of a model (x forward, y to its left, z up, in `frame`) in the world. */
export const place = (frame, [x, y, z]) => add(frame.at, add(add(times(frame.f, x), times(frame.l, y)), times(frame.u, z)))

/* ── outlines ────────────────────────────────────────────────────────────── */

/** The outline around points of the drawing (their convex hull), anticlockwise. */
export function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const side = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower = []
  for (const p of sorted) {
    while (lower.length >= 2 && side(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper = []
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i]
    while (upper.length >= 2 && side(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

/**
 * How heavy the drawing's pencil lines are (`--sk-k`, banffSketch.css), for it shown `width` CSS pixels wide: a fine,
 * even weight on screen however large it is, a little lighter on small screens, where the hatching packs closer, so
 * the shading keeps its tone.
 */
export const lineWeight = (width) => Math.min(2, Math.max(0.75, (2160 / width) ** 0.65))

/** Whole numbers as text, ready: the most of what num writes, which it writes thousands of times a frame. */
const WHOLE = Array.from({ length: 4096 }, (_, i) => String(i))
/**
 * A number to a tenth, as text for a path: just as String(Math.round(value * 10) / 10) has it, but built from whole
 * numbers, which is the quicker by far.
 */
export function num(value) {
  const tenths = Math.round(value * 10)
  if (!Number.isFinite(tenths)) return String(tenths / 10)
  const size = tenths < 0 ? -tenths : tenths
  const digit = size % 10
  const whole = (size - digit) / 10
  const text = whole < 4096 ? WHOLE[whole] : String(whole)
  const signed = tenths < 0 ? `-${text}` : text
  return digit === 0 ? signed : `${signed}.${digit}`
}
/**
 * A closed, rounded outline through points of the drawing: the curve passes
 * between each pair, drawn toward each point, except where a point is
 * `sharp` (the slots between an eagle's fingers), which it meets in a corner.
 */
export function outline(points, sharp = []) {
  const n = points.length
  if (n < 3) return ''
  const mid = (i) => {
    const a = points[i % n]
    const b = points[(i + 1) % n]
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  }
  // From a corner if there is one (closing on it), else from between the last point and the first.
  const start = Math.max(0, sharp.indexOf(true))
  const corner = sharp[start] === true
  const begin = corner ? points[start] : mid((start + n - 1) % n)
  let d = `M${num(begin[0])} ${num(begin[1])}`
  for (let k = corner ? 1 : 0; k < n; k += 1) {
    const i = (start + k) % n
    const p = points[i]
    if (sharp[i]) {
      d += `L${num(p[0])} ${num(p[1])}`
    } else {
      const m = mid(i)
      d += `Q${num(p[0])} ${num(p[1])} ${num(m[0])} ${num(m[1])}`
    }
  }
  return `${d}Z`
}
/** An open line through points of the drawing, rounded the same way. */
export function strand(points) {
  if (points.length < 2) return ''
  let d = `M${num(points[0][0])} ${num(points[0][1])}`
  for (let i = 1; i < points.length - 1; i += 1) {
    const m = [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2]
    d += `Q${num(points[i][0])} ${num(points[i][1])} ${num(m[0])} ${num(m[1])}`
  }
  const last = points[points.length - 1]
  return `${d}L${num(last[0])} ${num(last[1])}`
}
