/**
 * How the eagle holds itself and moves, close to: its stances on the letter,
 * the ways it holds its wings apart from plain flight, how it stands over its
 * feet, and the curves it flies along. Used as it comes to the page and goes
 * (banffPerch.js) and as it hunts (banffHunt.js). Lengths are in metres of
 * eagle, from the spot it stands on.
 */
import { bodyOver } from './banffEagleModel'
import { clamp, ease, lerp } from './banffRig'
import { add, sub, times } from './banffSpace'

/** How it stands: how far its body leans back from level (degrees), how high its hips are and how far ahead of them its feet. */
export const STAND = { pitch: 51, height: 0.2, ahead: 0.035 }
export const LANDING = { pitch: 36, height: 0.215, ahead: 0.085 }
export const CROUCH = { pitch: 24, height: 0.135, ahead: -0.015 }
/** Leaning out to look at something below, and then low and forward, set on it. */
export const WATCHING = { pitch: 43, height: 0.2, ahead: 0.025 }
export const AIMING = { pitch: 31, height: 0.172, ahead: 0.012 }
/** Which way it faces as it stands: to the right, and somewhat toward us. Before it goes, to the right. */
export const FACING = -0.5
export const LEAVING = -0.12

/** The ways it holds its wings apart from flight: braking, held up for balance as it lands, raised for a first stroke, and half closed, to drop. */
export const BRAKING = { raise: 26, sweep: 13, twist: 9, bend: 7, handSweep: 3, handTwist: 5, fold: 0, splay: 1, curl: 0.5 }
export const BALANCING = { raise: 44, sweep: 0, twist: 0, bend: 6, handSweep: -10, handTwist: 0, fold: 0, splay: 0.75, curl: 0.3 }
export const RAISED = { raise: 56, sweep: 8, twist: 4, bend: 12, handSweep: -2, handTwist: 0, fold: 0, splay: 0.8, curl: 0.35 }
export const STOOPING = { raise: 14, sweep: 12, twist: -3, bend: -12, handSweep: -97, handTwist: -4, fold: 0.6, splay: 0.05, curl: 0.05 }
export const JOINTS = Object.keys(BRAKING)
export const blend = (a, b, t) => (t <= 0 ? a : Object.fromEntries(JOINTS.map((joint) => [joint, lerp(a[joint], b[joint], t)])))

/**
 * Along a curve from `from` to `to`, leaving and arriving along the given
 * ways (holding to each for a share of the distance, `out` and `into`): where
 * it is, and which way it is going, so many metres along.
 */
export function pathBetween(from, to, leaving, arriving, { out = 0.36, into = 0.36 } = {}) {
  const span = Math.hypot(...sub(to, from))
  const a = add(from, times(leaving, span * out))
  const b = sub(to, times(arriving, span * into))
  const at = (t) => {
    const s = 1 - t
    return add(add(times(from, s * s * s), times(a, 3 * s * s * t)), add(times(b, 3 * s * t * t), times(to, t * t * t)))
  }
  const toward = (t) => {
    const s = 1 - t
    const way = add(add(times(sub(a, from), s * s), times(sub(b, a), 2 * s * t)), times(sub(to, b), t * t))
    return times(way, 1 / Math.hypot(...way))
  }
  // Lengths along it, to go at a chosen speed.
  const STEPS = 60
  const lengths = [0]
  let last = from
  for (let i = 1; i <= STEPS; i += 1) {
    const next = at(i / STEPS)
    lengths.push(lengths[i - 1] + Math.hypot(...sub(next, last)))
    last = next
  }
  return {
    length: lengths[STEPS],
    along(distance) {
      const d = clamp(distance, 0, lengths[STEPS])
      let i = 1
      while (i < STEPS && lengths[i] < d) i += 1
      const t = (i - 1 + (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1])) / STEPS
      return { at: at(t), way: toward(t) }
    },
  }
}

/** Standing on the letter: its body over its feet, leaning and as high as `stance` has it, giving under it like a spring. */
export function stand(state, stance, time, dt) {
  ease(state, 'pitch', stance.pitch, time, dt)
  const [back, up] = bodyOver({ ...stance, pitch: state.pitch })
  const facing = [Math.cos(state.heading), 0, Math.sin(state.heading)]
  const goal = [facing[0] * back, up, facing[2] * back]
  const stiff = 3.2 / time
  const pull = sub(times(sub(goal, state.at), stiff * stiff), times(state.velocity, 1.55 * stiff))
  state.velocity = add(state.velocity, times(pull, dt))
  state.at = add(state.at, times(state.velocity, dt))
}

/** Change its mode: what it is doing, and since when. */
export const enter = (state, mode) => Object.assign(state, { mode, since: 0 })
