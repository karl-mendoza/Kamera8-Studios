/**
 * The pair of mallards on the river of the Banff sketch, and how they are startled as the eagle takes its trout
 * (banffHunt.js). They paddle upstream and back, turning round at either end. On the instant it strikes the water
 * they stop paddling; a moment later one, then the other, springs up off the water, wings beating hard, and flies
 * on low over it a little way, the way it was going, its neck stretched out. Then it sets its wings, glides down
 * with its feet thrown forward, and splashes down; it settles, folds its wings, and in a little while the pair
 * paddle on as before, from where they came down.
 *
 * Both views of the scene draw the same startle, from the same moment (createStartles, in the life they share:
 * BanffSketch.jsx): the drawing (drawnDuck, below) and the 3D view (banff3d/Wildlife.jsx). Each has the same
 * timing, the same flight and wingbeats, the same water thrown up and rings spreading, all in lengths of duck (bill
 * to tail) and seconds, in each duck's own frame: `ahead` the way it faces, `up` from the water. Each view keeps
 * its own pair paddling as it always has (createPaddling): stopped while they are startled, and carried on from
 * where they come down, so they keep their way and their places on the river.
 */
import { between, clamp, lerp, smooth } from './banffRig'
import { DUCKS } from './banffScene'
import { num, outline, strand } from './banffSpace'
import { ring } from './banffWater'

/** How hard drops fall, in lengths of duck a second each second: as the river's (banffWater.js). */
const GRAVITY = 560 / 48
/** The share of its way it flies before it touches the water: on the water it slides on the rest. */
const FLOWN = 0.88
const DEG = Math.PI / 180

/** Random numbers from a seed (mulberry32): a startle's own, so nothing else in the scene draws them. */
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ── the startle ─────────────────────────────────────────────────────────── */

/**
 * Water thrown up as it springs up (`rising`) or splashes down: drops, each when it is thrown, from where and how
 * fast (lengths, a second: on ahead, up, and across), and whether it is heavy; and the rings it leaves, each when
 * it starts, from where (`x`, a share of the way it slides on), how far it spreads, how long it lasts, and how
 * strongly it shows.
 */
function waterThrown(rand, rising) {
  const drops = Array.from({ length: rising ? 16 : 13 }, () =>
    rising
      ? { at: between(rand, 0, 0.12), x: between(rand, -0.3, 0.35), vx: between(rand, -0.9, 0.5), vy: between(rand, 1.2, 2.6), side: between(rand, -0.45, 0.45), heavy: rand() < 0.4 }
      : { at: between(rand, 0, 0.16), x: between(rand, -0.05, 0.15), vx: between(rand, 0.6, 1.7), vy: between(rand, 0.8, 1.9), side: between(rand, -0.5, 0.5), heavy: rand() < 0.4 },
  )
  const rings = rising
    ? [
        { at: 0, x: 0, reach: between(rand, 0.68, 0.82), life: 1.4, weight: 0.85 },
        { at: 0.12, x: 0, reach: between(rand, 0.45, 0.55), life: 1.1, weight: 0.6 },
      ]
    : [
        { at: 0, x: 0, reach: between(rand, 0.62, 0.76), life: 1.5, weight: 0.85 },
        { at: 0.25, x: 1, reach: between(rand, 0.48, 0.58), life: 1.3, weight: 0.6 },
      ]
  return { drops, rings }
}

/**
 * A startle, from a seed: for each duck (the drake first), when it springs up after the strike (`off`), how long
 * it is up (`air`), when it is `down`, and when it sets its wings to glide down (`glide`, at the top of a stroke,
 * long enough before it touches for its feet to be thrown forward); how fast its wings beat and how far they
 * sweep, how high it rises, how steeply it climbs, flies on and flares to land (degrees); and the water it throws
 * up. And, for both, how far they go (`reach`, in lengths of the drake), and when they paddle on (`settled`), over
 * how long (`resume`), and when it is `over`.
 */
export function planStartle(seed) {
  const rand = seeded(seed)
  const first = rand() < 0.55 ? 0 : 1
  const lead = between(rand, 0.1, 0.18)
  const lag = between(rand, 0.08, 0.22)
  const reach = between(rand, 2.6, 3.4)
  const ducks = [0, 1].map((index) => {
    const off = index === first ? lead : lead + lag
    const air = between(rand, 1.25, 1.6)
    const rate = between(rand, 4.8, 5.6)
    const strokes = Math.max(3, Math.floor(rate * (air - between(rand, 0.4, 0.5))))
    return {
      off,
      air,
      down: off + air,
      glide: off + strokes / rate,
      rate,
      sweep: between(rand, 50, 58),
      rise: between(rand, 0.5, 0.78),
      climb: between(rand, 30, 40),
      cruise: between(rand, 6, 12),
      flare: between(rand, 18, 26),
      rising: waterThrown(rand, true),
      landing: waterThrown(rand, false),
    }
  })
  const settled = Math.max(...ducks.map(({ down }) => down)) + 1
  return { ducks, reach, settled, resume: 2.2, over: settled + 2.2 }
}

/** How fast they are paddling (0 … 1), `time` into a startle: they stop at once, and paddle on gently once both have settled. */
export function paddlingAt(plan, time) {
  if (time < plan.settled) return 1 - smooth(clamp(time / 0.35, 0, 1))
  return smooth(clamp((time - plan.settled) / plan.resume, 0, 1))
}

/** How high it is, `u` of the way through its time up: springing up, slowing; on, a little higher; and down, still sinking a little as it touches. */
function height(u) {
  if (u <= 0 || u >= 1) return 0
  if (u < 0.25) return 0.85 * (1 - (1 - u / 0.25) ** 2)
  if (u < 0.6) return 0.85 + 0.15 * smooth((u - 0.25) / 0.35)
  const k = (u - 0.6) / 0.4
  return 1.5 * k ** 3 - 2.5 * k ** 2 + 1
}

/** How far on it has flown, of what it flies, `u` of the way through its time up: little at first, as it springs up; still going on as it touches. */
const onward = (u) => 0.25 * (u ** 3 - 2 * u ** 2 + u) + (3 * u ** 2 - 2 * u ** 3) + 0.85 * (u ** 3 - u ** 2)

/** Values at times, eased between each two: the value at `time`. */
function through(keys, time) {
  if (time <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i]
    if (time <= t1) {
      const [t0, v0] = keys[i - 1]
      return lerp(v0, v1, smooth((time - t0) / (t1 - t0)))
    }
  }
  return keys[keys.length - 1][1]
}

/** A duck as it paddles: on the water, its wings folded, its feet under it and its neck up. */
export const AT_REST = Object.freeze({ ahead: 0, up: 0, pitch: 0, spread: 0, raise: 0, flex: 0, feet: 0, afloat: 1, neck: 0 })

/**
 * One of the pair (`index`) as it is `time` (seconds) into a startle, `reach` (in its own lengths) on from where it
 * rose to where it comes to rest on the water, in its own frame: how far it is `ahead` of where it rose, how far
 * `up` off the water, and how far it is pitched up (`pitch`, degrees); its wings, how far `spread` (0, folded on
 * its back, to 1), how far raised (`raise`, degrees: up over its back, or below it), and how far the hands flex
 * back as they come up (`flex`, 0 … 1); its feet, thrown forward to land (`feet`, 0 … 1); how far it sits in the
 * water (`afloat`, 0 … 1); and how far its neck is stretched out to fly (`neck`, 0 … 1).
 */
export function startlePose(plan, index, time, reach) {
  const duck = plan.ducks[index]
  const { off, air, down, glide, rate } = duck
  const flown = reach * FLOWN
  // Its speed as it touches, on and down, from which it slides on and settles.
  const touching = (0.85 * flown) / air
  const sinking = (0.5 * duck.rise) / (0.4 * air)
  if (time < off) {
    // Alert, still on the water, its head up.
    return { ...AT_REST, pitch: 3 * smooth(clamp(time / Math.min(0.12, off), 0, 1)) }
  }
  if (time < down) {
    const t = time - off
    const u = t / air
    // Its wings open at once, lifting as they unfold, and beat from the top of a stroke, hardest at first; then they are set,
    // raised, as it glides down.
    const spread = smooth(clamp(t / 0.08, 0, 1))
    const stroke = (at) => 8 + duck.sweep * (1 + 0.25 * Math.exp(-at / 0.3)) * Math.cos(2 * Math.PI * rate * at)
    let raise = stroke(t) * spread
    let flex = 0.6 * Math.max(0, -Math.sin(2 * Math.PI * rate * t))
    if (time > glide) {
      const g = time - glide
      const set = smooth(clamp(g / 0.18, 0, 1))
      const flutter = 2 * Math.sin(2 * Math.PI * 9 * g) * clamp((down - time) / 0.15, 0, 1)
      raise = lerp(stroke(glide - off), 38 + flutter, set)
      flex = lerp(0, 0.15, set)
    }
    return {
      ahead: flown * onward(u),
      up: duck.rise * height(u),
      pitch: through(
        [
          [0, 3],
          [0.12, duck.climb],
          [0.35, duck.cruise],
          [Math.max(0.36, (glide - off) / air), duck.cruise],
          [1, duck.flare],
        ],
        u,
      ),
      spread,
      raise,
      flex,
      feet: smooth(clamp((time - glide - 0.1) / 0.25, 0, 1)),
      afloat: 1 - smooth(clamp(t / 0.15, 0, 1)),
      neck: smooth(clamp(t / 0.25, 0, 1)),
    }
  }
  // Down: it slides on and settles, bobbing once; its wings lifted, then folded away; its feet under it and its neck up again.
  const d = time - down
  const slide = reach - flown
  const bob = 0.16
  return {
    ahead: flown + slide * (1 - Math.exp(-(d * touching) / Math.max(slide, 1e-3))),
    up: -((sinking * bob) / Math.E) * (d / bob) * Math.exp(1 - d / bob),
    pitch: through(
      [
        [0, duck.flare],
        [0.25, -3],
        [0.8, 0],
      ],
      d,
    ),
    spread: 1 - smooth(clamp((d - 0.2) / 0.45, 0, 1)),
    raise: through(
      [
        [0, 38],
        [0.15, 70],
        [0.65, 55],
      ],
      d,
    ),
    flex: lerp(0.15, 0, smooth(clamp(d / 0.15, 0, 1))),
    feet: 1 - smooth(clamp(d / 0.3, 0, 1)),
    afloat: smooth(clamp(d / 0.3, 0, 1)),
    neck: 1 - smooth(clamp(d / 0.45, 0, 1)),
  }
}

/**
 * The water one of the pair throws up, `time` into a startle (`reach` as for startlePose), in its own frame from
 * where it rose (lengths: `at` ahead, `high` up, `side` across, toward its left): the drops in the air, heavy and
 * fine, and which way each is going (`way`: on and up, lengths a second); the rings spreading on the water, how
 * far (`radius`) and how strongly (`opacity`); and the foam it leaves as it slides to rest (`from`, `to`,
 * `opacity`), if any.
 */
export function startleWater(plan, index, time, reach) {
  const duck = plan.ducks[index]
  const touched = reach * FLOWN
  const drops = []
  const rings = []
  const events = [
    [duck.off, 0, duck.rising, 0],
    [duck.down, touched, duck.landing, reach - touched],
  ]
  for (const [when, spot, thrown, slid] of events) {
    const age = time - when
    if (age < 0) continue
    for (const drop of thrown.drops) {
      const a = age - drop.at
      if (a <= 0) continue
      const high = 0.02 + drop.vy * a - 0.5 * GRAVITY * a * a
      if (high <= 0) continue
      drops.push({ at: spot + drop.x + drop.vx * a, high, side: drop.side * a, heavy: drop.heavy, way: [drop.vx, drop.vy - GRAVITY * a] })
    }
    for (const one of thrown.rings) {
      const k = (age - one.at) / one.life
      if (k <= 0 || k >= 1) continue
      rings.push({ at: spot + one.x * slid, radius: 0.05 + one.reach * (1 - (1 - k) ** 1.7), opacity: one.weight * (1 - k) ** 1.2 * clamp(k * 9, 0, 1) })
    }
  }
  const settling = time - duck.down
  const foam = settling > 0 && settling < 1.2 ? { from: touched, to: touched + (reach - touched) * clamp(settling / 0.4, 0, 1), opacity: 0.75 * (1 - smooth(settling / 1.2)) } : null
  return { drops, rings, foam }
}

/* ── when ────────────────────────────────────────────────────────────────── */

/**
 * The startles, as they come: on the frame the eagle strikes the water for its trout (its visit's state, as
 * `perching.look()` gives it, comes to FISH_CAPTURE), one begins (`startle`: its `id`, its `plan` from the visit's
 * seed, and its `time`); it is over once the pair paddle on as before. Both views draw it (see the top of this file).
 */
export function createStartles() {
  const startles = { startle: null }
  let count = 0
  let seen = null
  /** On by `dt` seconds, `perching` the eagle as it is on the page (banffPerch.js). */
  startles.update = (dt, perching) => {
    const now = startles.startle
    if (now) {
      now.time += dt
      if (now.time > now.plan.over) startles.startle = null
    }
    const state = perching?.look()
    if (state?.mode === 'FISH_CAPTURE' && seen !== state) {
      seen = state
      count += 1
      startles.startle = { id: count, plan: planStartle(Math.floor(state.seed * 1e5) + 4271), time: 0 }
    }
    return startles
  }
  return startles
}

/* ── paddling, startled ──────────────────────────────────────────────────── */

/** How soon after a startle begins a view must be drawing to take it up: one that was not drawn as it began lets it go by. */
const TAKEN_UP = 0.25
/** As they paddle on after a startle, so much of the way they go makes up how far they were carried beyond where their paddling has them. */
const ABSORB = 0.35
/** Their paddling is carried on to no nearer this (seconds) to where they turn. */
const MARGIN = 1

/**
 * A view's pair paddling, startled now and then. `swim(time)` is where its pair are, paddling, `time` seconds in:
 * how far along the river (`along`, in the view's own units, less upstream), which way they face (`facing`: 0
 * upstream, 1 down, between as they turn round), whether they are `turning`, and when the leg or the turn they
 * are on began and ends (`from`, `until`). `unit` is how long a duck of the drawing's size is, in those units.
 *
 * Step it on each frame (`step`), with the scene's startle if there is one (createStartles); then `duck` says
 * where each of the pair is and how it is posed. Their paddling stops as they are startled, and is carried on as
 * far as they fly, short of where they turn: so they come down where it has them, and paddle on from there. What
 * it cannot carry them, they make up as they paddle on (`carry`), going a little slower or quicker than they would.
 */
export function createPaddling(swim, unit) {
  const pair = { time: 0, clock: 0, carry: 0, startle: null, seen: 0 }

  /** Take up a startle: they fly on the way they face (caught turning, the way they nearly face). */
  function begin({ id, plan, time }) {
    const now = swim(pair.clock)
    let start = pair.clock
    let end = Math.max(start, now.until - MARGIN)
    let facing = now.facing
    if (now.turning) {
      const before = swim(now.from - 1e-3).facing
      if (Math.abs(now.facing - before) <= 0.5) {
        // Nearer how they faced: back to where the turn began.
        start = now.from
        end = now.from
        facing = before
      } else {
        // Nearer how they will face: on to where the turn ends, and the leg after it.
        const after = swim(now.until + 1e-3)
        start = now.until
        end = Math.max(start, after.until - MARGIN)
        facing = after.facing
      }
    }
    const reach = plan.reach * unit
    const origin = swim(start).along
    const gone = (at) => Math.abs(swim(at).along - origin)
    let to = end
    if (gone(end) > reach) {
      let [low, high] = [start, end]
      for (let i = 0; i < 40; i += 1) {
        const middle = (low + high) / 2
        if (gone(middle) < reach) low = middle
        else high = middle
      }
      to = high
    }
    const dir = facing < 0.5 ? -1 : 1
    // Where they are drawn does not change: what their paddling is carried on, less how far they fly, they carry.
    pair.carry += now.along - swim(to).along + dir * reach
    pair.clock = to
    pair.startle = { id, plan, time, dir, reach, facing: now.facing, wake: now.wake ?? 1 }
  }

  /** On by `dt` seconds, `startle` the scene's (createStartles), if any. */
  pair.step = (dt, startle = null) => {
    pair.time += dt
    let began = false
    if (startle && startle.id !== pair.seen) {
      pair.seen = startle.id
      if (startle.time < TAKEN_UP) {
        begin(startle)
        began = true
      }
    }
    const now = pair.startle
    let rate = 1
    if (now) {
      if (!began) now.time += dt
      if (now.time >= now.plan.over) pair.startle = null
      else rate = paddlingAt(now.plan, now.time)
    }
    const before = swim(pair.clock).along
    pair.clock += dt * rate
    if (!pair.carry || pair.startle) return pair
    const step = Math.abs(swim(pair.clock).along - before)
    pair.carry -= Math.sign(pair.carry) * Math.min(Math.abs(pair.carry), ABSORB * step)
    return pair
  }

  /**
   * One of the pair (`index`, the drake first), `length` long in the view's units: where it is along the river
   * (`along`), as the pair are (`base`) and as far again as it has flown on from them (`shift`); which way it
   * faces; how strongly the pair's wake shows (`wake`, from `swim`); how it is posed (startlePose) and the water it
   * throws up (startleWater, or null); the way it flies on (`dir`: −1 upstream, 1 down) and how far, in its own
   * lengths, from where it rose to where it comes to rest (`reach`); and how fast they paddle (`paddling`, 0 … 1).
   */
  pair.duck = (index, length) => {
    const at = swim(pair.clock)
    const base = at.along + pair.carry
    const now = pair.startle
    if (!now) return { along: base, base, shift: 0, facing: at.facing, wake: at.wake ?? 1, pose: AT_REST, water: null, dir: at.facing < 0.5 ? -1 : 1, reach: 0, paddling: 1 }
    const { plan, time, dir, reach } = now
    const own = reach / length
    const pose = startlePose(plan, index, time, own)
    const shift = dir * (pose.ahead * length - reach)
    // Caught turning, each whirls round the way it flies as it springs up.
    const turned = smooth(clamp(time / plan.ducks[index].off, 0, 1))
    return {
      along: base + shift,
      base,
      shift,
      facing: lerp(now.facing, at.facing, turned),
      wake: lerp(now.wake, at.wake ?? 1, smooth(clamp(time / plan.over, 0, 1))),
      pose,
      water: startleWater(plan, index, time, own),
      dir,
      reach: own,
      paddling: paddlingAt(plan, time),
    }
  }
  return pair
}

/* ── the drawing's paddling ──────────────────────────────────────────────── */

/** CSS's ease-in-out (a cubic Bézier through 0.42, 0 and 0.58, 1): how far on at `x` of the way. */
function easeInOut(x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let [low, high] = [0, 1]
  for (let i = 0; i < 24; i += 1) {
    const s = (low + high) / 2
    const at = 3 * (1 - s) ** 2 * s * 0.42 + 3 * (1 - s) * s * s * 0.58 + s ** 3
    if (at < x) low = s
    else high = s
  }
  const s = (low + high) / 2
  return 3 * s * s - 2 * s ** 3
}

/** A keyframed value, eased between each two keyframes as CSS eases them: its value `p` (0 … 1) of the way through. */
function keyframed(keys, p) {
  for (let i = 1; i < keys.length; i += 1) {
    const [p1, v1] = keys[i]
    if (p <= p1) {
      const [p0, v0] = keys[i - 1]
      return v0 === v1 ? v0 : lerp(v0, v1, easeInOut((p - p0) / (p1 - p0)))
    }
  }
  return keys[keys.length - 1][1]
}

/** The drawing's pair go round in so many seconds: upstream (to 46% of the way round), turning, back (from 50% to 96%), and turning again. */
export const DRAWN_ROUND = Math.round((DUCKS.swim / DUCKS.speed / 0.46) * 10) / 10
const SWIM_KEYS = [
  [0, 0],
  [0.46, 1],
  [0.5, 1],
  [0.96, 0],
  [1, 0],
]
const TURN_KEYS = [
  [0, 0],
  [0.46, 0],
  [0.5, 1],
  [0.96, 1],
  [1, 0],
]
/** Their wakes settle as they slow to turn. */
const WAKE_KEYS = [
  [0, 0.15],
  [0.1, 1],
  [0.38, 1],
  [0.46, 0.15],
  [0.5, 0.15],
  [0.6, 1],
  [0.88, 1],
  [0.96, 0.15],
  [1, 0.15],
]
const LEGS = [
  [0, 0.46, false],
  [0.46, 0.5, true],
  [0.5, 0.96, false],
  [0.96, 1, true],
]

/**
 * Where the drawing's pair are paddling `time` seconds in, round after round, as the drawing has always had them
 * (for createPaddling): how far upstream (`along`, in its units, to the left), which way they face (0 upstream, to
 * the left; 1 down), and how strongly their wakes show (`wake`).
 */
export function drawnSwim(time) {
  const round = Math.floor(time / DRAWN_ROUND)
  const p = time / DRAWN_ROUND - round
  const [from, until, turning] = LEGS.find(([, end]) => p < end) ?? LEGS[LEGS.length - 1]
  return {
    along: -DUCKS.swim * keyframed(SWIM_KEYS, p),
    facing: keyframed(TURN_KEYS, p),
    wake: keyframed(WAKE_KEYS, p),
    turning,
    from: (round + from) * DRAWN_ROUND,
    until: (round + until) * DRAWN_ROUND,
  }
}

/* ── wings ───────────────────────────────────────────────────────────────── */

/**
 * A mallard's wing, as both views draw it, in lengths of duck: where it is hinged on the back (back, up, and out
 * from the middle of the body, on the water), and its outline, spread: the arm from the body to the wrist, along
 * its leading edge and back along its trailing edge, and the hand from the wrist to the tip and back; each point
 * `x` back along the body and `s` out from it. The speculum lies along the arm's trailing edge.
 */
export const WING = {
  shoulder: [-0.12, 0.215, 0.1],
  wrist: [-0.07, 0.25],
  arm: [
    [-0.05, 0],
    [-0.08, 0.13],
    [-0.07, 0.25],
    [0.15, 0.25],
    [0.2, 0.12],
    [0.2, 0],
  ],
  hand: [
    [-0.07, 0.25],
    [-0.03, 0.4],
    [0.06, 0.53],
    [0.14, 0.61],
    [0.16, 0.5],
    [0.17, 0.38],
    [0.15, 0.25],
  ],
  speculum: [
    [0.12, 0.03],
    [0.19, 0.03],
    [0.15, 0.22],
    [0.1, 0.22],
  ],
}
/** How far back a folded wing lies along the body, and how far back the hand turns on the arm, flexed (radians). */
export const WING_FOLD = 1.2
export const WING_FLEX = 1
/** How short a folded wing is, of its span. */
export const WING_SHORT = 0.5

/**
 * Where a point of a wing's outline (`hand`: on the hand) is, the wing posed (startlePose), in lengths of duck from
 * the middle of its body on the water: back, up, and out toward the wing's side. The hand turns back at the wrist
 * as it flexes; the wing lies back along the body as it folds, raised or lowered at the shoulder as it beats.
 */
export function wingPoint([x, s], hand, { spread, raise, flex }) {
  if (hand) {
    const [wx, ws] = WING.wrist
    const turn = flex * WING_FLEX
    const [dx, ds] = [x - wx, s - ws]
    x = wx + dx * Math.cos(turn) + ds * Math.sin(turn)
    s = ws - dx * Math.sin(turn) + ds * Math.cos(turn)
  }
  const sweep = (1 - spread) * WING_FOLD
  const span = s * lerp(WING_SHORT, 1, spread)
  const back = x * Math.cos(sweep) + span * Math.sin(sweep)
  const out = -x * Math.sin(sweep) + span * Math.cos(sweep)
  const angle = raise * DEG
  return [WING.shoulder[0] + back, WING.shoulder[1] + out * Math.sin(angle), WING.shoulder[2] + out * Math.cos(angle)]
}

/* ── the drawing's ducks ─────────────────────────────────────────────────── */

/** How much lower a thing a length nearer us is drawn, as low as we look across the water (banffWater.js). */
const FLAT = 0.23
/** A duck of the drawing, in its own units: so long, bill to tail. */
const LENGTH = 48
/** Where it is pitched about, in the middle of its body; and the middle of it on the water, where it turns round and rocks. */
const PIVOT = [-1, -7]
const MIDDLE = -3
const fixed = (value, places = 2) => String(Math.round(value * 10 ** places) / 10 ** places)
const mixed = (color, share) => `color-mix(in srgb, var(--sk-pale), ${color} ${share}%)`
/** Its wings as the drawing colours them, the drake's and the hen's: the upper side, the primaries, and the far wing, in shade; under, both pale. */
const WINGS = [
  { upper: mixed('#6b6760', 44), primaries: mixed('#45423d', 58), far: mixed('#5a5650', 62) },
  { upper: mixed('#5f4a37', 48), primaries: mixed('#44352a', 60), far: mixed('#4e3e30', 64) },
]
const UNDER = mixed('#9aa0a5', 22)
/** How far its head moves as it stretches its neck out to fly: forward and down. */
const STRETCH = [-5, 3.5]

/** How far a point of the drawn duck moves as it stretches its neck out: its head all the way, its neck less, its body not at all. */
const neckWeight = (x, y) => smooth(clamp((-y - 11) / 6, 0, 1)) * smooth(clamp((-x - 8) / 4, 0, 1))

/** A shape of the drawn duck (path data) with its neck stretched `k` (0 … 1) of the way out: only its points move; relative steps go with the one before. */
export function stretched(d, k) {
  if (k < 0.001) return d
  return d.replace(/([MLQ])([^A-Za-z]*)/g, (_, command, numbers) => {
    const values = numbers
      .trim()
      .split(/[\s,]+|(?=-)/)
      .filter(Boolean)
      .map(Number)
    for (let i = 0; i + 1 < values.length; i += 2) {
      const weight = neckWeight(values[i], values[i + 1]) * k
      values[i] += STRETCH[0] * weight
      values[i + 1] += STRETCH[1] * weight
    }
    return command + values.map(num).join(' ')
  })
}

/** How far through its rocking a duck is (0 … 1), as the drawing's CSS once rocked it: to and fro, easing in and out, `rock` seconds each way. */
function rocking(time, rock, phase) {
  const cycle = (time + phase) / rock
  const turn = Math.floor(cycle)
  const share = cycle - turn
  return easeInOut(turn % 2 ? 1 - share : share)
}

/** A wing of the drawn duck as it is seen, near us or beyond the body: its points in the duck's own units. */
function wingSeen(points, hand, pose, near) {
  return points.map((point) => {
    const [x, y, z] = wingPoint(point, hand, pose)
    return [x * LENGTH, -(y - (near ? z : -z) * FLAT) * LENGTH]
  })
}

/** A wing's whole outline, from the arm and the hand: from the body out along the leading edge to the tip, and back. */
const wholeWing = (arm, hand) => [...arm.slice(0, 2), ...hand.slice(0, -1), ...arm.slice(3)]
/** Where its outline turns sharp: at the body, and at the tip. */
const WING_CORNERS = wholeWing(WING.arm, WING.hand).map((_, i, all) => i === 0 || i === 5 || i === all.length - 1)

/** Its feet, thrown forward `feet` of the way to land: a leg each, and the web of the foot spread at its end. */
function feetDrawn(feet) {
  const angle = (10 + 50 * feet) * DEG
  let legs = ''
  let webs = ''
  for (const [dx, dy] of [
    [1.8, -0.4],
    [0, 0],
  ]) {
    const [bx, by] = [3 + dx, 1.4 + dy]
    const [ex, ey] = [bx - 8 * Math.sin(angle), by + 8 * Math.cos(angle)]
    legs += `M${num(bx)} ${num(by)}L${num(ex)} ${num(ey)}`
    const toe = (turn, far) => [ex - far * Math.cos(angle + turn), ey - far * Math.sin(angle + turn)]
    webs += outline([[ex, ey], toe(-0.2, 4.4), toe(0.45, 4)], [true, true, true])
  }
  return { legs, webs }
}

/**
 * How to draw one of the drawing's pair now (`duck`, from its paddling pair's `duck`): the transforms, paths and
 * strengths of its parts (SketchDuck in BanffSketch.jsx), in its own units, for drawDucks to write (banffDraw.js).
 * `look` is what the drawing has for it: which of the pair (`index`), its `scale`, its body's `shapes`
 * (banffScene.js), how long it takes to rock each way (`rock`) and where in that it began (`phase`). `time` is how
 * long the pair have been on the water.
 */
export function drawnDuck(duck, { index, scale, shapes, rock, phase }, time) {
  const { pose, water, dir } = duck
  // Rocking gently on the water, as it always has; not in the air.
  const swing = rocking(time, rock, phase)
  const tilt = lerp(-1.5, 1.2, swing) * pose.afloat
  const bob = lerp(-0.54, 0.54, swing) * pose.afloat
  const lifted = Math.max(0, pose.up)
  const drawn = {
    shift: `translate(${num(duck.shift / scale)} 0)`,
    turn: `translate(${MIDDLE} 0) scale(${fixed(1 - 2 * duck.facing, 3)} 1) translate(${-MIDDLE} 0)`,
    wake: fixed(lerp(0.15, duck.wake, duck.paddling) * pose.afloat),
    mirror: `translate(0 ${num(lifted * LENGTH)})`,
    mirrored: fixed(duck.wake * smooth(clamp(1 - lifted / 1.6, 0, 1))),
    flight: `translate(0 ${num(-pose.up * LENGTH)}) rotate(${fixed(pose.pitch, 1)} ${PIVOT[0]} ${PIVOT[1]})`,
    rock: `translate(${MIDDLE} 0) rotate(${fixed(tilt)}) translate(0 ${fixed(bob)}) translate(${-MIDDLE} 0)`,
    shapes: shapes.map((shape) => stretched(shape.d, pose.neck)),
    folded: fixed(1 - pose.spread),
    belly: fixed(1 - pose.afloat),
    feet: null,
    wings: null,
    rings: [],
    foam: null,
    drops: null,
  }
  const standing = pose.feet * (1 - pose.afloat)
  if (standing > 0.01) drawn.feet = { ...feetDrawn(pose.feet), opacity: fixed(standing) }
  if (pose.spread > 0.02) {
    const colours = WINGS[index]
    // How far the near wing shows its pale underside: raised above where we look from, as it beats up.
    const under = Math.round(smooth(clamp((pose.raise - 13) / 20 + 0.5, 0, 1)) * 10) * 10
    const arm = wingSeen(WING.arm, false, pose, true)
    const hand = wingSeen(WING.hand, true, pose, true)
    const far = wholeWing(wingSeen(WING.arm, false, pose, false), wingSeen(WING.hand, true, pose, false))
    const speculum = wingSeen(WING.speculum, false, pose, true)
    const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    drawn.wings = {
      far: outline(far, WING_CORNERS),
      farLine: strand(far),
      farFill: colours.far,
      arm: outline(arm, [true, false, false, false, false, true]),
      hand: outline(hand, [true, false, false, true, false, false, true]),
      line: strand(wholeWing(arm, hand)),
      armFill: under ? `color-mix(in srgb, ${colours.upper}, ${UNDER} ${under}%)` : colours.upper,
      handFill: under ? `color-mix(in srgb, ${colours.primaries}, ${UNDER} ${under}%)` : colours.primaries,
      speculum: strand([middle(speculum[0], speculum[1]), middle(speculum[2], speculum[3])]),
      specular: fixed(1 - under / 100),
    }
  }
  if (!water) return drawn
  // The water it throws up, in its own units from where the pair are: on the way it flies, from where it rose.
  const across = (at) => dir * LENGTH * (at - duck.reach)
  drawn.rings = water.rings.map(({ at, radius, opacity }) => ({ ...ring(across(at), 0.6, radius * LENGTH), opacity: fixed(opacity) }))
  if (water.foam) {
    const { from, to, opacity } = water.foam
    const [a, b] = [across(from), across(to) + dir * 3]
    const middle = (a + b) / 2
    drawn.foam = {
      d: outline([
        [a, 0.5],
        [middle, -0.4],
        [b, 0.6],
        [middle, 1.8],
      ]),
      opacity: fixed(opacity),
    }
  }
  // Each drop as far as it moves while a shutter is open, as the river's are: behind the duck, and before it.
  const open = 0.024
  const thrown = [
    { heavy: '', fine: '' },
    { heavy: '', fine: '' },
  ]
  for (const drop of water.drops) {
    const x = across(drop.at)
    const y = -drop.high * LENGTH + drop.side * LENGTH * FLAT
    const [vx, vy] = [dir * drop.way[0] * LENGTH, -drop.way[1] * LENGTH]
    thrown[drop.side > 0 ? 1 : 0][drop.heavy ? 'heavy' : 'fine'] += `M${num(x - vx * open)} ${num(y - vy * open)}L${num(x)} ${num(y)}`
  }
  drawn.drops = thrown
  return drawn
}
