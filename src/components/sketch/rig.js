/**
 * Geometry for the figures that move in the sketches (the About page's deer
 * and bride and groom, the Contact page's crew and couple): 2D transforms, a
 * two-segment reach for legs and arms, tapered limb outlines, and easing that
 * moves the way a body does; and writing a figure's named parts (`data-part`)
 * into its drawing frame by frame, only what has changed.
 */

export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
export const between = (rand, min, max) => min + rand() * (max - min)
/** Ease in and out over 0 … 1. */
export const smooth = (t) => t * t * (3 - 2 * t)

/* Transforms are [a, b, c, d, e, f], as SVG's matrix(a b c d e f): x' = a x + c y + e, y' = b x + d y + f. */

export const translate = (x, y) => [1, 0, 0, 1, x, y]
export const scale = (sx, sy = sx, [cx, cy] = [0, 0]) => [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy]
/** A turn of `degrees` (clockwise on screen) about `[cx, cy]`. */
export function rotate(degrees, [cx, cy] = [0, 0]) {
  const r = (degrees * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]
}

/** The transforms applied in turn, the last first, as in an SVG transform list. */
export function compose(...list) {
  return list.reduce((m, n) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ])
}

export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
/** A direction under a transform: turned and scaled, not moved. */
export const direct = (m, [x, y]) => [m[0] * x + m[2] * y, m[1] * x + m[3] * y]

export const add = (a, b) => [a[0] + b[0], a[1] + b[1]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]
export const times = (a, k) => [a[0] * k, a[1] * k]
export const length = (a) => Math.hypot(a[0], a[1])
export const unit = (a) => times(a, 1 / (length(a) || 1))
const degreesOf = ([x, y]) => (Math.atan2(y, x) * 180) / Math.PI

const num = (value) => (Math.abs(value) < 5e-4 ? '0' : String(Math.round(value * 1000) / 1000))
export const matrix = (m) => `matrix(${m.map(num).join(' ')})`
export const point = ([x, y]) => `${num(x)} ${num(y)}`

/** A circle as a path, from two half-arcs. */
export const circle = ([cx, cy], r) => `M${point([cx - r, cy])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

/**
 * A limb of two segments as it is drawn, from its root (hip, shoulder) through
 * its joint (knee, hock, elbow) to its end (hoof, wrist).
 */
export function limbAtRest(root, joint, end) {
  return {
    root,
    joint,
    l1: length(sub(joint, root)),
    l2: length(sub(end, joint)),
    a1: degreesOf(sub(joint, root)),
    a2: degreesOf(sub(end, joint)),
  }
}

/**
 * Pose a limb: with its root now at `root`, reach for `target` (as near as it
 * can), the joint bending to the side `bend` (1 or −1) of the line between
 * them. Returns transforms for the upper segment (drawn at rest) and for the
 * lower one, which is drawn inside the upper.
 */
export function reach(rest, root, target, bend) {
  const { l1, l2 } = rest
  const toward = sub(target, root)
  const d = clamp(length(toward), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3)
  const spread = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1))
  const a1 = Math.atan2(toward[1], toward[0]) + bend * spread
  const joint = [root[0] + l1 * Math.cos(a1), root[1] + l1 * Math.sin(a1)]
  const upper = (a1 * 180) / Math.PI - rest.a1
  const lower = degreesOf(sub(target, joint)) - rest.a2
  return {
    upper: compose(translate(root[0] - rest.root[0], root[1] - rest.root[1]), rotate(upper, rest.root)),
    lower: rotate(lower - upper, rest.joint),
  }
}

/**
 * The outline of one tapered segment of a limb, from `a` to `b`: `widths`
 * lists [t, w1, w2], the half-widths at a fraction t along it, w1 on the side
 * to the right of its direction (in front, for a deer's leg as it is drawn,
 * facing left) and w2 on the other. `foot` adds a hoof at `b`: how far its toe
 * and heel reach either side.
 */
export function band(a, b, widths, foot = null) {
  const along = sub(b, a)
  const normal = unit([-along[1], along[0]])
  const at = (t, w) => add(add(a, times(along, t)), times(normal, w))
  const one = widths.map(([t, w1]) => at(t, w1))
  const other = widths.map(([t, , w2]) => at(t, -w2)).reverse()
  const hoof = foot ? [add(b, times(normal, foot[0])), add(b, times(normal, -foot[1]))] : []
  return `M${[...one, ...hoof, ...other].map(point).join('L')}Z`
}

/**
 * Ease `state[key]` toward `target` the way a body moves: gathering speed,
 * then settling without overshooting, in about `time` seconds (a critically
 * damped spring). Speeds are kept in `state.speed`.
 */
export function ease(state, key, target, time, dt) {
  const omega = 2 / Math.max(time, 1e-3)
  const x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const speed = state.speed[key] ?? 0
  const change = state[key] - target
  const pull = (speed + omega * change) * dt
  state.speed[key] = (speed - omega * pull) * decay
  state[key] = target + (change + pull) * decay
}

/** Pick from `[weight, value]` pairs. */
export function pick(rand, list) {
  let roll = rand() * list.reduce((sum, [weight]) => sum + weight, 0)
  for (const [weight, value] of list) {
    roll -= weight
    if (roll <= 0) return value
  }
  return list[list.length - 1][1]
}

/* ── drawing them ────────────────────────────────────────────────────────── */

/** A figure's named parts (`data-part`), each with the values last written to it. */
export const partsOf = (node) =>
  Object.fromEntries([...node.querySelectorAll('[data-part]')].map((part) => [part.dataset.part, { node: part, values: {} }]))

/** Write an attribute of a part, if it changed. */
export function write(part, name, value) {
  if (!part || part.values[name] === value) return
  part.node.setAttribute(name, value)
  part.values[name] = value
}

export const px = (value) => String(Math.round(value * 100) / 100)
