/**
 * How the Weddings drawing's people move, in numbers: the keyframes the
 * drawing animates them with (weddingSketch.css), sampled at any moment, so
 * the 3D view (scene3d/) moves the same people the same way at the same time,
 * and the scene's sound (weddingSound.js) claps when their hands meet.
 *
 * Every moving part of a figure (weddingFigures.js) turns about its own point
 * by `anim` (its keyframes), `a` degrees at most, over `p` seconds, from `pd`
 * seconds after its figure is washed in. The drawing's moments take turns
 * (WeddingSketch.jsx); a turn's figures are drawn `lead` beats after it
 * begins (leadOf), and begin to move once washed in.
 */
import { PACE } from '../sketch/pencil'
import { TIMING } from './weddingScene'

/** How long after a moment comes in its pen begins (beats), so the last has mostly faded first. The first waits for the landscape. */
export const ENTER = 1.1
export const leadOf = (turn) => (turn === 0 ? TIMING.people : ENTER)

/** How long the last moment's people take to fade as the next comes in (seconds), as WeddingSketch's Gathering has it. */
export const LEAVE = 1.4

/* ── easing, as CSS has it ───────────────────────────────────────────────── */

/** A CSS cubic-bezier() timing function: progress (0 … 1) for the time (0 … 1) through its interval. */
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t) => ((ay * t + by) * t + cy) * t
  const slopeX = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    // Newton's method from x itself, then bisection if it strays: as browsers solve it.
    let t = x
    for (let i = 0; i < 8; i += 1) {
      const error = sampleX(t) - x
      if (Math.abs(error) < 1e-6) return sampleY(t)
      const slope = slopeX(t)
      if (Math.abs(slope) < 1e-6) break
      t -= error / slope
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 30; i += 1) {
      const value = sampleX(t)
      if (Math.abs(value - x) < 1e-6) break
      if (value < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return sampleY(t)
  }
}

const LINEAR = (x) => x
const EASE_IN_OUT = cubicBezier(0.42, 0, 0.58, 1)
/* The pendulum's swing: quick through the middle, slowing to each end (wd-swing). */
const OUT = cubicBezier(0.61, 1, 0.88, 1)
const IN = cubicBezier(0.12, 0, 0.39, 0)
/* Hands brought together quickly and held, then parted (wd-clap). */
const MEET = cubicBezier(0.2, 0.7, 0.4, 1)
const PART = cubicBezier(0.6, 0, 0.85, 0.35)
const PUMP = cubicBezier(0.3, 0, 0.3, 1)

/* ── the keyframes (weddingSketch.css) ───────────────────────────────────── */

/**
 * Each animation: its keyframes ([offset, value as a share of `a`, the easing
 * from there to the next]) and how many times `p` one loop takes. Flutter
 * also stretches a little ([offset, scale x, scale y]).
 */
const TRACKS = {
  swing: {
    loop: 2,
    keys: [
      [0, 0, OUT], [0.125, 1, IN], [0.25, 0, OUT], [0.375, -1, IN], [0.5, 0, OUT], [0.625, 0.8, IN], [0.75, 0, OUT], [0.875, -0.8, IN], [1, 0, LINEAR],
    ],
  },
  pump: {
    loop: 1,
    keys: [[0, 0, PUMP], [0.1, -1, PUMP], [0.22, 0.25, PUMP], [0.33, -0.75, PUMP], [0.46, 0, PUMP], [1, 0, PUMP]],
  },
  clap: {
    loop: 2,
    keys: [
      [0, 0, MEET], [0.025, 1, PART], [0.05, 0, MEET], [0.075, 1, PART], [0.1, 0, MEET], [0.125, 1, PART], [0.15, 0, MEET], [0.175, 1, PART],
      [0.2, 0, MEET], [0.225, 0.7, PART], [0.25, 0, LINEAR], [0.5, 0, MEET], [0.525, 1, PART], [0.55, 0, MEET], [0.575, 1, PART], [0.6, 0, MEET],
      [0.625, 1, PART], [0.65, 0, MEET], [0.675, 0.7, PART], [0.7, 0, LINEAR], [1, 0, LINEAR],
    ],
  },
  flutter: {
    loop: 1,
    keys: [[0, 0, EASE_IN_OUT], [0.28, 1, EASE_IN_OUT], [0.62, -0.45, EASE_IN_OUT], [1, 0, EASE_IN_OUT]],
    stretch: [[0, 1, 1], [0.28, 1.025, 0.985], [0.62, 0.99, 1.01], [1, 1, 1]],
  },
  tilt: { loop: 1, keys: [[0, 0, EASE_IN_OUT], [0.52, 0, EASE_IN_OUT], [0.62, 1, EASE_IN_OUT], [0.86, 1, EASE_IN_OUT], [1, 0, EASE_IN_OUT]] },
  lean: { loop: 1, keys: [[0, 0, EASE_IN_OUT], [0.44, 0, EASE_IN_OUT], [0.58, 1, EASE_IN_OUT], [0.84, 1, EASE_IN_OUT], [1, 0, EASE_IN_OUT]] },
}

/** Each part's motion by the name the drawing gives it (WeddingSketch.jsx MOTION). */
export const MOTION = { wave: 'swing', swish: 'swing', sway: 'swing', pump: 'pump', clap: 'clap', flutter: 'flutter', tilt: 'tilt', lean: 'lean' }

function sample(keys, at) {
  let index = 0
  while (index < keys.length - 2 && keys[index + 1][0] <= at) index += 1
  const [from, value, ease] = keys[index]
  const [to, next] = keys[index + 1]
  const t = to > from ? (at - from) / (to - from) : 1
  return value + (next - value) * ease(Math.min(1, Math.max(0, t)))
}

function stretchAt(keys, at) {
  let index = 0
  while (index < keys.length - 2 && keys[index + 1][0] <= at) index += 1
  const [from, sx, sy] = keys[index]
  const [to, nx, ny] = keys[index + 1]
  const e = EASE_IN_OUT(to > from ? Math.min(1, Math.max(0, (at - from) / (to - from))) : 1)
  return [sx + (nx - sx) * e, sy + (ny - sy) * e]
}

/** How far through its loop an animation is (0 … 1) `t` seconds after it was set going with `delay`, or −1 before it begins. */
export function phaseOf(anim, p, delay, t) {
  const track = TRACKS[MOTION[anim] ?? anim]
  const duration = p * track.loop
  const run = t - delay
  if (run < 0) return -1
  return (run % duration) / duration
}

/**
 * A moving part's pose `t` seconds after its figure was set down, its figure
 * washed in `alive` seconds after that: how far it is turned (degrees, as the
 * drawing turns it: clockwise on the page) and stretched.
 */
export function poseAt({ anim, a, p, pd = 0 }, alive, t, out = { turn: 0, sx: 1, sy: 1 }) {
  const name = MOTION[anim] ?? anim
  const track = TRACKS[name]
  const at = phaseOf(name, p, alive + pd, t)
  out.turn = at < 0 ? 0 : a * sample(track.keys, at)
  if (track.stretch) {
    const [sx, sy] = at < 0 ? [1, 1] : stretchAt(track.stretch, at)
    out.sx = sx
    out.sy = sy
  } else {
    out.sx = 1
    out.sy = 1
  }
  return out
}

/** When a figure is washed in and begins to move, in seconds from the start of its turn (WeddingSketch's Figure). */
export const aliveAt = (figure, lead) => (lead + figure.wash) * PACE

/** When the pen reaches a figure, in seconds from the start of its turn. */
export const drawnAt = (figure, lead) => (lead + (figure.place?.at ?? figure.wash)) * PACE

/** A whole figure's sway from its feet, set going 0.4 s after it is washed in (as the drawing's is). */
export const swayOf = (figure) => (figure.sway ? { anim: 'sway', a: figure.sway.a, p: figure.sway.p, pd: 0.4 } : null)

/**
 * When the hands of a clapping part meet, in its loop (shares of it): five
 * claps and a hold, then four and a hold (the keyframes where it comes back
 * to rest from apart).
 */
export const CLAPS = TRACKS.clap.keys.filter(([, value], index, keys) => value === 0 && index > 0 && keys[index - 1][1] > 0).map(([at]) => at)

/** The times (seconds from the start of the turn) in [from, to) at which a clapping part's hands meet. */
export function clapTimes(part, alive, from, to) {
  const duration = part.p * TRACKS.clap.loop
  const start = alive + (part.pd ?? 0)
  const times = []
  const first = Math.max(0, Math.floor((from - start) / duration))
  for (let loop = first; start + loop * duration < to; loop += 1) {
    for (const at of CLAPS) {
      const time = start + (loop + at) * duration
      if (time >= from && time < to) times.push(time)
    }
  }
  return times
}

/** The shared sway of the tall spruces (sk-sway, banffSketch.css): from −a to a and back, easing, each `p` seconds. */
export function treeSway(p, delay, t, a = 0.45) {
  const run = t - delay
  const k = ((run % (2 * p)) + 2 * p) % (2 * p)
  const x = k < p ? k / p : 2 - k / p
  return -a + 2 * a * EASE_IN_OUT(x)
}
