/**
 * The trout in the river of the Banff sketch, living: they swim about their
 * stretch of water at their own pace, turn, hang in the current, go deeper
 * and come up again. One of them, the quarry, can be called to a mark and
 * brought up to the surface there, for the eagle to see and to take
 * (banffHunt.js); the others then dart away into deep water, and after a
 * while another trout swims in to take its place.
 *
 * Places are in the drawing's own units: x across it, y down it, on the
 * surface of the river. It is seen from a little above, so a length away from
 * us spans LOOK of what it does across. Depth runs from 0 (its back at the
 * surface) to 1 (the bed).
 */
import { drawTrout, troutFrame } from './banffFishModel'
import { between, clamp, ease, lerp } from './banffRig'
import { wrap } from './banffSpace'

/** How steeply we look down into the water (radians), and how much that shortens lengths away from us. */
const LOOKING = 0.44
export const LOOK = Math.sin(LOOKING)
/** The stretch of the river they keep to: open water between the couple and the ducks, and on under the bridge. */
const REACH = { left: 1100, right: 1740, top: 950, bottom: 1030 }
/** The eye's level in the drawing: the nearer the water, the farther below it, and the larger a fish there. */
const EYE_LEVEL = 780
const NEARNESS_AT = 1000
export const nearnessAt = (y) => (y - EYE_LEVEL) / (NEARNESS_AT - EYE_LEVEL)

/** The trout, by length (where the water is as near as NEARNESS_AT): the first is the quarry. */
const LENGTHS = [74, 60, 52, 46]
/** How fast the quarry glides once it is up at the surface. */
export const DRIFT = 12
/** How far before the mark it comes up, so it reaches the mark as the eagle does. */
const LEAD = 84

/** Through the water, the more the deeper: paler, lower, and bent by the ripples. */
const seenThrough = (view, depth, time) => {
  const sway = 0.25 + 0.85 * depth
  return {
    ...view,
    point: (p) => {
      const [x, y] = view.point(p)
      return [x + sway * Math.sin(y * 0.21 + time * 2.3), y + sway * 0.8 * Math.sin(x * 0.09 + time * 1.7)]
    },
  }
}
/** The river as the trout are seen in it: straight on, from a little above. */
const ABOVE = [0, Math.cos(LOOKING), Math.sin(LOOKING)]
const SIGHT = [0, -Math.sin(LOOKING), Math.cos(LOOKING)]
const riverView = ([cx, cy]) => ({
  point: ([x, y, z]) => [cx + x, cy - (y * ABOVE[1] + z * ABOVE[2])],
  facing: ([x, y, z]) => -(y * SIGHT[1] + z * SIGHT[2]) / (Math.hypot(x, y, z) || 1),
})

/** Where a trout is drawn: a little lower the deeper it swims. */
export const drawnAt = ({ x, y, depth }) => [x, y + 8 * depth]
/** How long it is drawn: the nearer, the longer, and a little shorter the deeper it swims. */
export const drawnLength = ({ length, y, depth }) => length * nearnessAt(y) * (1 - 0.06 * depth)

/** Seen shorter than this on the screen (pixels), a trout is drawn without its finest lines (`small` in drawTrout). */
const SMALL = 24

/**
 * A trout as it is drawn now: its parts, how clearly it shows through the
 * water, and its shadow on the bed. Its scales only show close to, and drawn
 * `fine`; `scale` is how many pixels one of the drawing's units is seen.
 */
function draw(trout, time, fine = true, scale = 1) {
  const { depth, presence } = trout
  const size = drawnLength(trout)
  const at = drawnAt(trout)
  const view = seenThrough(riverView(at), depth, time + trout.seed)
  const frame = troutFrame([0, 0, 0], trout.heading, trout.rise, size)
  const parts = drawTrout(frame, view, { bend: trout.bend, wave: { phase: trout.phase, amp: trout.amp }, scull: trout.scull, close: fine && depth < 0.5, small: size * scale < SMALL })
  // Light bent by the ripples wanders over its back.
  const wander = time * 0.09 + trout.seed
  return {
    parts,
    size,
    opacity: Math.round(presence * lerp(0.94, 0.5, depth) * 100) / 100,
    light: parts.light([0, 1, 2].map((i) => [0.16 + 0.66 * ((wander + i / 3) % 1), 0.02 * Math.sin(time * 1.3 + i * 2)])),
    // The bed lies well below: the higher it swims, the farther its shadow falls from it.
    shadow: { d: parts.shade, x: 5 + 7 * (1 - depth), y: 11 + 15 * (1 - depth), opacity: Math.round(presence * lerp(0.1, 0.17, depth) * 100) / 100 },
  }
}

export function createSchool(rand = Math.random) {
  /** The quarry's mark, and the water about it that it keeps to. */
  let mark = { x: 1320, y: 985 }
  const water = (trout) => (trout.quarry ? { left: mark.x - 190, right: mark.x + 110, top: mark.y - 22, bottom: mark.y + 26 } : REACH)
  /** Somewhere else to swim to, usually along the river, at its own pace and depth. */
  const wander = (trout) => {
    const { left, right, top, bottom } = water(trout)
    const far = between(rand, 0.35, 0.8) * (right - left)
    const ahead = trout.x + (Math.cos(trout.heading) >= 0 ? far : -far)
    const turned = trout.x + (Math.cos(trout.heading) >= 0 ? -far : far)
    const inside = (x) => x > left && x < right
    trout.to = { x: clamp(inside(ahead) && rand() < 0.75 ? ahead : turned, left, right), y: between(rand, top, bottom) }
    trout.pace = between(rand, 15, 34)
    trout.deep = trout.quarry ? between(rand, 0.15, 0.45) : between(rand, 0.15, 0.85)
    trout.rest = rand() < 0.3 ? between(rand, 0.8, 2.4) : 0
  }
  const members = LENGTHS.map((length, i) => {
    const quarry = i === 0
    const trout = {
      quarry,
      length,
      mode: 'roaming',
      x: quarry ? mark.x - 60 : lerp(REACH.left + 60, REACH.right - 40, (i - 0.5) / (LENGTHS.length - 1)) + between(rand, -40, 40),
      y: quarry ? mark.y : between(rand, REACH.top + 8, REACH.bottom - 8),
      heading: rand() < 0.5 ? between(rand, -0.2, 0.2) : Math.PI + between(rand, -0.2, 0.2),
      turning: 0,
      velocity: 18,
      depth: 0.4,
      rise: 0,
      bend: 0,
      phase: rand(),
      amp: 0.8,
      scull: 8,
      presence: 1,
      seed: between(rand, 0, 9),
      since: 0,
      speed: {},
    }
    wander(trout)
    return trout
  })
  const [quarry] = members
  /**
   * `called`: the quarry is wanted at its mark, or the next one is, once it
   * comes. `fine`: the river is seen large enough for the trout's scales to
   * show; `scale`: pixels to one of the drawing's units. `frames`: how many
   * times they have been drawn.
   */
  const school = { members, drawn: [], time: 0, ready: false, called: false, fine: true, scale: 1, frames: 0 }

  /** Steer for a point: its heading turns to it, its body bending into the turn. */
  function steer(trout, { x, y }, dt, hardest = 1) {
    const want = Math.atan2((trout.y - y) / LOOK, x - trout.x)
    ease(trout, 'turning', clamp(1.7 * wrap(want - trout.heading), -hardest, hardest), 0.45, dt)
  }
  const away = (trout, { x, y }) => Math.hypot(x - trout.x, (y - trout.y) / LOOK)

  function swim(trout, dt) {
    trout.since += dt
    let pace = trout.pace
    let deep = trout.deep
    if (trout.mode === 'gone') {
      trout.wait -= dt
      if (trout.wait > 0) return
      // Another one, up from deep water at the far end of the reach.
      Object.assign(trout, { mode: 'roaming', x: mark.x + 150, y: mark.y + 6, heading: Math.PI, depth: 1, presence: 0, bend: 0, turning: 0, velocity: 16, speed: {} })
      wander(trout)
      trout.to = { x: mark.x - 40, y: mark.y }
      if (school.called) Object.assign(trout, { mode: 'called', there: false })
    }
    trout.presence = Math.min(1, trout.presence + dt / 2.5)
    if (trout.mode === 'called') {
      // Briskly to the start of its glide, then along it to the right.
      const start = { x: mark.x - LEAD, y: mark.y }
      const left = away(trout, start)
      pace = clamp(left * 1.3, DRIFT, 70)
      deep = 0.3
      if (left > 14 && !trout.there) steer(trout, start, dt, 2)
      else {
        // Turned about, near enough, to glide on to the right: it finishes the turn as it rises.
        trout.there = true
        steer(trout, { x: trout.x + 160, y: mark.y }, dt, 2.6)
        pace = DRIFT * 0.4
        school.ready = Math.abs(wrap(trout.heading)) < 0.4
      }
    } else if (trout.mode === 'rising') {
      steer(trout, { x: trout.x + 200, y: mark.y }, dt)
      pace = DRIFT
      deep = 0.04
    } else if (trout.mode === 'fleeing') {
      // Off like an arrow, and down; then calm again.
      pace = lerp(210, 30, clamp(trout.since / 1.1, 0, 1))
      deep = 1
      steer(trout, trout.to, dt, 5)
      if (trout.since > 2.6) {
        trout.mode = 'roaming'
        wander(trout)
      }
    } else {
      if (away(trout, trout.to) < 16 || trout.since > 16) {
        if (trout.rest > 0) {
          trout.rest -= dt
          pace = 3
        } else {
          trout.since = 0
          wander(trout)
        }
      }
      steer(trout, trout.to, dt, trout.rest > 0 && pace === 3 ? 0.15 : 1)
    }
    ease(trout, 'velocity', pace, trout.mode === 'fleeing' ? 0.16 : trout.mode === 'called' ? 0.55 : 0.9, dt)
    ease(trout, 'depth', deep, trout.mode === 'fleeing' ? 0.7 : trout.mode === 'rising' ? 1 : 2.4, dt)
    trout.heading = wrap(trout.heading + trout.turning * dt)
    trout.x += Math.cos(trout.heading) * trout.velocity * dt
    trout.y -= Math.sin(trout.heading) * trout.velocity * LOOK * dt
    trout.y = clamp(trout.y, REACH.top - 6, REACH.bottom + 8)
    // Its tail beats faster and deeper the faster it swims; its fins scull as it hangs still.
    const hurry = trout.velocity / 30
    trout.phase = (trout.phase + (0.7 + 0.75 * hurry) * dt) % 1
    ease(trout, 'amp', clamp(0.62 + 0.3 * hurry, 0, 1.7), 0.3, dt)
    ease(trout, 'bend', clamp(trout.turning * 0.85, -1.15, 1.15), 0.25, dt)
    ease(trout, 'rise', clamp((trout.depth - deep) * 0.5, -0.2, 0.2), 0.5, dt)
    trout.scull = 8 + 16 * clamp(1 - hurry, 0.15, 1) * Math.sin(school.time * 3.1 + trout.seed)
  }

  return Object.assign(school, {
    quarry,
    /** The quarry makes for its mark, and waits near by; `ready` once it is there. If it has been taken, the next one will, once it comes. */
    call(at) {
      mark = at
      school.ready = false
      school.called = true
      if (quarry.mode !== 'gone') Object.assign(quarry, { mode: 'called', there: false })
    },
    /** Up to the surface, and gliding slowly along it, to the right. */
    rise() {
      quarry.mode = 'rising'
    },
    /** Where the quarry will be, so many seconds on, as it glides. */
    ahead: (seconds) => ({ x: quarry.x + Math.cos(quarry.heading) * quarry.velocity * seconds, y: quarry.y }),
    /** The quarry is taken out of the water; the rest dart away from there. */
    take() {
      const taken = { ...quarry, size: quarry.length * nearnessAt(quarry.y) }
      Object.assign(quarry, { mode: 'gone', wait: between(rand, 8, 13), presence: 0 })
      school.ready = false
      school.called = false
      for (const trout of members) {
        if (trout === quarry) continue
        const side = trout.x >= taken.x ? 1 : -1
        Object.assign(trout, { mode: 'fleeing', since: 0, rest: 0, to: { x: clamp(trout.x + side * between(rand, 160, 260), REACH.left - 60, REACH.right + 120), y: between(rand, REACH.top, REACH.bottom) } })
      }
      return taken
    },
    /** Never mind: back to swimming about. */
    release() {
      if (quarry.mode === 'called' || quarry.mode === 'rising') {
        quarry.mode = 'roaming'
        wander(quarry)
      }
      school.ready = false
      school.called = false
    },
    /** On by `dt` seconds; drawn too, if they are `shown`. */
    update(dt, shown = true) {
      school.time += dt
      for (const trout of members) swim(trout, dt)
      if (!shown) return
      school.frames += 1
      school.drawn = members.map((trout, index) => {
        if (trout.mode === 'gone') return null
        // A trout about its own business moves too little from one frame to the next to tell: each is drawn every
        // other frame, by turns. One darting off, or the quarry on its way to the eagle, every frame.
        const before = school.drawn[index]
        const lively = trout.mode === 'fleeing' || (trout.quarry && trout.mode !== 'roaming')
        if (before && !lively && (school.frames + index) % 2) return before
        return draw(trout, school.time, school.fine, school.scale)
      })
    },
  })
}

/** The trout when nothing moves: hanging in the current, one near the surface. */
export const STILL_TROUT = [
  { length: 74, x: 1300, y: 986, heading: 0.06, depth: 0.1, bend: 0.12, phase: 0.1 },
  { length: 60, x: 1520, y: 1012, heading: Math.PI - 0.12, depth: 0.45, bend: -0.2, phase: 0.6 },
  { length: 52, x: 1178, y: 1004, heading: 0.2, depth: 0.6, bend: 0.3, phase: 0.35 },
  { length: 46, x: 1660, y: 984, heading: Math.PI + 0.1, depth: 0.7, bend: 0.1, phase: 0.8 },
]

/** The trout as they are drawn when nothing moves. */
export function stillSchool() {
  return STILL_TROUT.map((trout, i) => draw({ rise: 0, amp: 0.8, scull: 8, presence: 1, seed: i * 2.3, ...trout }, 0))
}
export const TROUT_COUNT = LENGTHS.length
