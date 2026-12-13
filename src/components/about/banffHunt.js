/**
 * How the eagle hunts from the page's title. Once it has landed there and
 * looked about it, a trout rises in the river; the eagle sees it, and from
 * there one thing follows from another:
 *
 *   OBSERVING      it turns its head to the trout, and holds it there, following it with its eyes
 *   TARGETING      leans out, low and forward, its head steady on the trout
 *   PREPARING      sinks on its legs, shifts its wings and opens them
 *   TAKEOFF        springs from the letter, with a stroke or two of its wings
 *   DIVING         rolls over and drops on half-closed wings, then flares over the water, legs forward and talons open
 *   FISH_CAPTURE   strikes: the trout is in its talons, the water thrown up around them
 *   WATER_TAKEOFF  beats its way up off the water with its catch, streaming
 *   FLYING_AWAY    carries it off, up and away past the right edge of the window
 *
 * Each is a function that moves the eagle (`state`, see banffPerch.js) on by
 * so many seconds. The trout, the water and the framing of the picture
 * (`scene.river`, banffRiver.js) do what they do at its word, so all of it
 * keeps time.
 */
import { pageDepth, pageNearness } from './banffEagleModel'
import { drawTrout, HELD_AT, troutFrame } from './banffFishModel'
import { AIMING, CROUCH, enter, pathBetween, stand, WATCHING } from './banffFlight'
import { clamp, ease, lerp, smooth } from './banffRig'
import { nearnessAt } from './banffSchool'
import { add, DEG, sub, times, wrap } from './banffSpace'
import { reflect } from './banffWater'

/** How large a metre of eagle is over the river, in the drawing's units (where the water is as near as the trout are measured), and beside its metre on the letter at least. */
const THERE = 120
const LEAST = 0.5
/** As it strikes: how high its body is over the water, how far behind the trout, and how far it leans back (degrees). */
const STRIKE = { high: 0.262, behind: 0.135, pitch: 42 }
/** Where its feet are as it carries its catch: along and up from the middle of its body. */
const CARRIED = [-0.045, -0.243]
/** How fast it is going as it strikes, and as it carries its catch off (metres a second, at life's size). */
const STRIKING = 2.5
const CARRYING = 4.7
/** How long it needs to drop on its prey, at least and at most; and when, before it strikes, it flares and its legs come down. */
const DIVE = { least: 1.6, most: 2.15, flare: 0.62, legs: 0.9 }
/**
 * How long it watches the trout once it has seen it, and how long it is then set on it before it goes: once the
 * water is in view, as the picture has tilted down to it since the eagle first looked along the river.
 */
const OBSERVED = 0.9
const TARGETED = 0.61
/** Its way into the page counts for this much as it turns, and turns it no further than so far (radians), so it is seen from its side. */
const SIDELONG = 0.16
const ASIDE = 0.16
/** It rolls over as it drops, its back toward us (radians). */
const ROLL = -0.72
/** Seen from its side its tail would be a line: it holds it twisted a little, as an eagle does to steer (degrees). */
const TWIST = 18
/** One foot is set before the other along the fish. */
const STAGGER = 0.1

const toward = (value, goal, time, dt) => value + (goal - value) * (1 - Math.exp(-dt / time))

/** How much smaller the eagle is over the river than on the letter. */
function nearnessThere({ page, metre, river }) {
  const there = THERE * nearnessAt(river.mark.y) * page.drawing.scale
  return clamp(Math.max(there / metre, LEAST), 0.2, 1)
}

/** How far down it tips its head, at most (degrees): in the air, and standing on the letter, where its eyes do the rest. */
const DEEPEST = -42
const DEEPEST_STANDING = -20

/** Turn its head to look at a point of the page: at it as it lies on the page, so that we see its face. Its eyes look lower than its bill points. */
function look(state, scene, [x, y], time, dt, deepest = DEEPEST) {
  const near = pageNearness(state.at[2], 1)
  const raised = 0.1 + 0.14 * clamp(state.pitch / 50, 0, 1)
  const [hx, hy] = scene.onPage(add(state.at, [0.15 * Math.cos(state.heading) * near, raised * near, 0]))
  const way = x >= hx ? 0.1 : Math.PI - 0.1
  ease(state, 'headTurn', clamp(-wrap(way - state.heading) / DEG, -80, 80), time, dt)
  ease(state, 'headTip', clamp((-0.68 * Math.atan2(y - hy, Math.max(1, Math.abs(x - hx)))) / DEG, deepest, 20), time, dt)
}

/** Turn its body to the way it is going (metres a second across and up the page, and into it), or `aside` from that, and roll into the turn, and `over`. */
function aim(state, [vx, vy, vz], time, dt, { aside = 0, over = 0 } = {}) {
  const near = pageNearness(state.at[2], 1)
  const going = [vx / near, vy / near, vz * SIDELONG]
  const before = state.heading
  ease(state, 'heading', clamp(Math.atan2(going[2], Math.max(going[0], 0.4)), -ASIDE, ASIDE) + aside, time, dt)
  ease(state, 'climb', clamp(Math.atan2(going[1], Math.hypot(going[0], going[2])), -1.05, 0.6), time * 0.8, dt)
  ease(state, 'bank', over + (dt > 0 ? clamp((0.32 * (state.heading - before)) / dt, -0.3, 0.3) : 0), 0.3, dt)
}

/** Whether the eagle, along a path, keeps clear of the page's text: to its right until it is below it. */
function clears({ page, metre, onPage }, path, depth) {
  const { text } = page
  if (!text) return true
  for (let i = 0; i <= 30; i += 1) {
    const { at } = path.along((path.length * i) / 30)
    const size = metre * pageNearness(depth(i / 30), 1)
    const [x, y] = onPage(at)
    if (y + size * 0.5 > text.top && y - size * 0.5 < text.bottom && x - size * 0.58 < text.right) return false
  }
  return true
}

/** Where the middle of its body is to be as it strikes, for a trout at a place in the river. */
function strikeAt(scene, trout, near) {
  const [x, y] = scene.fromPage(scene.river.at(trout))
  return [x - STRIKE.behind * near, y + STRIKE.high * near, 0]
}

/** The line it drops along, from where it is to where it will meet the trout: out past the page's text, down, and in low over the water. */
function planDive(state, scene) {
  const near = nearnessThere(scene)
  const deep = pageDepth(near)
  const { school } = scene.river
  const from = [state.at[0], state.at[1], 0]
  const speed = Math.hypot(state.velocity[0], state.velocity[1])
  const leaving = times([state.velocity[0], state.velocity[1], 0], 1 / (speed || 1))
  const arriving = [Math.cos(0.16), -Math.sin(0.16), 0]
  const depth = (t) => deep * smooth(t)
  let path = null
  let lasts = 1.9
  for (const out of [0.3, 0.4, 0.5, 0.62, 0.75, 0.9]) {
    // Where the trout will be depends on how long it takes, and that on how far it is: settled in a couple of goes.
    for (let i = 0; i < 2; i += 1) {
      path = pathBetween(from, strikeAt(scene, school.ahead(lasts), near), leaving, arriving, { out, into: 0.26 })
      lasts = clamp(path.length / 2.9, DIVE.least, DIVE.most)
    }
    if (clears(scene, path, depth)) break
  }
  const last = STRIKING * near
  // Gathering speed, then checked as it flares: how fast at most, for it to be there in time.
  const most = Math.max(last, 2 * (path.length / lasts - 0.275 * speed - 0.225 * last))
  state.dive = { near, deep, path, lasts, first: speed, most, last, gone: 0, to: path.along(path.length).at }
}

/** The trout it holds: as it was in the water, then thrashing, and tiring. */
function hold(state, scene) {
  const taken = scene.river.school.take()
  const near = pageNearness(state.at[2], 1)
  state.held = {
    size: (taken.size * scene.page.drawing.scale) / (near * scene.metre),
    heading: taken.heading,
    rise: 0,
    bend: taken.bend,
    phase: taken.phase,
    amp: 1,
    sag: 0,
    time: 0,
    wet: 1,
    due: 0,
    speed: {},
  }
}
function struggle(held, state, dt) {
  held.time += dt
  const t = held.time
  const tiring = Math.exp(-t / 1.3)
  const fit = Math.max(0, Math.sin(t * 1.7 - 0.6)) ** 4
  held.phase = (held.phase + lerp(2.1, 5.2, Math.max(tiring, 0.6 * fit)) * dt) % 1
  ease(held, 'amp', 0.35 + 1.75 * Math.max(tiring, 0.55 * fit), 0.12, dt)
  ease(held, 'bend', (0.75 * tiring + 0.3 * fit) * Math.sin(t * 6.1 + 0.8) + 0.08, 0.1, dt)
  ease(held, 'sag', 0.34, 0.5, dt)
  ease(held, 'heading', state.heading, 0.3, dt)
  // It swings a little, head and tail, under the beat of the wings.
  ease(held, 'rise', 0.5 * state.climb + 0.16 * Math.sin(t * 8.5) * Math.exp(-t / 1.1) + 0.04 * Math.sin(t * 5.3), 0.14, dt)
}

/** Water streams, then drips, from its catch, down onto the river. */
function drip(state, scene, rate, dt) {
  const { held } = state
  const { river, metre, rand } = scene
  held.due += rate * dt
  const near = pageNearness(state.at[2], 1)
  while (held.due >= 1) {
    held.due -= 1
    const along = rand() * 1.1 - 0.75
    const [x, y] = river.from([state.feetAt[0] + along * held.size * metre * near * Math.cos(held.heading), state.feetAt[1] + 0.1 * held.size * metre * near])
    const high = river.mark.y + 6 - y
    if (high > 2) river.water.drip({ x, y: river.mark.y + 6, high, vx: (state.velocity[0] * metre * 0.55) / river.scale, heavy: rand() < 0.45 })
  }
}

/** Away from the water with its catch: so fast across, so fast up (metres a second, at life's size), and out of the page again. */
function climbOut(state, dt, { across, up, out, time }) {
  const [vx, vy, vz] = state.life
  state.life = [toward(vx, across, time, dt), toward(vy, up, time * 0.45, dt), toward(vz, out, time, dt)]
  const near = pageNearness(state.at[2], 1)
  // Each stroke lifts it, and it sinks a little between.
  const lift = 1 + 0.4 * clamp(state.flap.amp, 0, 1) * Math.sin(state.flap.phase)
  state.velocity = [state.life[0] * near, state.life[1] * near * (state.life[1] > 0 ? lift : 1), state.life[2]]
  state.at = add(state.at, times(state.velocity, dt))
  state.at[2] = Math.max(0, state.at[2])
  aim(state, state.velocity, 0.45, dt, { aside: 0.2 })
}

/** Its feet on its catch, one before the other, its talons right round it. */
function grasp(state, dt) {
  ease(state, 'grip', 1, 0.07, dt)
  ease(state, 'clutch', 1, 0.09, dt)
  ease(state, 'stagger', STAGGER, 0.3, dt)
  ease(state, 'legs', 1, 0.1, dt)
}

export const HUNT = {
  OBSERVING(state, dt, scene) {
    const t = state.since
    const { river } = scene
    if (!river.reachable(scene.page.drawing, scene.page.screen)) return giveUp(state, river)
    if (!state.risen) {
      // The trout comes up: a ring where its back breaks the surface.
      state.risen = true
      river.school.rise()
    }
    if (!state.ringed && t > 0.16) {
      state.ringed = true
      const { x, y } = river.school.quarry
      river.water.touch({ x: x + 22, y: y - 3, reach: 46, life: 2.1, weight: 0.6 })
      river.water.touch({ x: x + 23, y: y - 3, reach: 28, life: 1.7, weight: 0.5, delay: 0.25 })
    }
    stand(state, { ...WATCHING, pitch: WATCHING.pitch + 0.8 * Math.sin(state.time * 1.9 + state.seed) }, 0.6, dt)
    settleFeathers(state, dt)
    ease(state, 'heading', -0.26, 0.9, dt)
    // At the first stir its head goes smoothly to the trout, and stays on it, following it as it glides.
    ease(state, 'neck', 1, 0.4, dt)
    if (t > 0.2) look(state, scene, river.at(river.school.quarry), t < 0.8 ? 0.26 : 0.4, dt, DEEPEST_STANDING)
    river.looking = true
    if (t > OBSERVED) enter(state, 'TARGETING')
  },

  TARGETING(state, dt, scene) {
    const t = state.since
    const { river } = scene
    if (!river.reachable(scene.page.drawing, scene.page.screen)) return giveUp(state, river)
    stand(state, AIMING, 0.7, dt)
    settleFeathers(state, dt)
    ease(state, 'heading', -0.1, 0.8, dt)
    // Locked on it: its head drawn in a little as it leans out, and held steady on the trout.
    ease(state, 'neck', 0.75, 0.35, dt)
    look(state, scene, river.at(river.school.quarry), 0.25, dt, DEEPEST_STANDING)
    ease(state, 'tailSpread', 22, 0.5, dt)
    ease(state, 'tailPitch', -7, 0.5, dt)
    if ((t > TARGETED && river.settled(scene.page.drawing, scene.page.screen)) || t > TARGETED + 2.5) enter(state, 'PREPARING')
  },

  PREPARING(state, dt, scene) {
    const t = state.since
    stand(state, CROUCH, 0.5, dt)
    ease(state, 'heading', 0.02, 0.45, dt)
    look(state, scene, scene.river.at(scene.river.school.quarry), 0.12, dt, DEEPEST_STANDING)
    ease(state, 'neck', 0.4, 0.4, dt)
    ease(state, 'balancing', 0, 0.2, dt)
    ease(state, 'raised', t > 0.4 ? 1 : 0, 0.25, dt)
    ease(state, 'tailPitch', 4, 0.4, dt)
    ease(state, 'tailSpread', t > 0.45 ? 46 : 18, 0.4, dt)
    ease(state, 'tailTwist', -TWIST, 0.5, dt)
    // A shrug of its wings into place, then they open.
    state.tuck = t < 0.4 ? 1 - 0.1 * Math.sin((t / 0.4) * Math.PI) : 1 - smooth(clamp((t - 0.46) / 0.5, 0, 1))
    if (t >= 1) {
      Object.assign(state, { beats: 99, period: 0.58, aloft: 0 })
      state.flap.phase = 0
      enter(state, 'TAKEOFF')
    }
  },

  TAKEOFF(state, dt, scene) {
    const { page, metre, river } = scene
    state.aloft += dt
    const t = state.aloft
    if (t < 0.2) {
      // Its legs straighten under it.
      state.velocity = add(state.velocity, times([5.4 * Math.cos(state.heading), 5.4, 0], dt))
    } else {
      const ceiling = clamp((page.spot.y - page.screen.top) / metre - 0.6, 0.15, 1.2)
      const rising = clamp((ceiling - state.at[1]) / 0.9, -0.5, 0.5)
      const [vx, vy, vz] = state.velocity
      state.velocity = [toward(vx, 4.6, 1, dt), toward(vy, rising, 0.4, dt), toward(vz, 0.9, 0.8, dt)]
    }
    state.at = add(state.at, times(state.velocity, dt))
    aim(state, state.velocity, 0.6, dt)
    ease(state, 'pitch', t < 0.45 ? 14 : 5, 0.45, dt)
    ease(state, 'raised', 0, 0.3, dt)
    ease(state, 'soar', 0.3, 0.8, dt)
    ease(state, 'neck', 0, 0.4, dt)
    look(state, scene, river.at(river.school.quarry), 0.15, dt)
    ease(state, 'tailPitch', 0, 0.5, dt)
    ease(state, 'tailSpread', t < 0.5 ? 46 : 24, 0.5, dt)
    ease(state, 'below', -0.06, 0.6, dt)
    if (t > 0.74) {
      planDive(state, scene)
      state.beats = 0
      const { trailX = -0.2, trailY = -0.16, trailZ = 0 } = state
      state.reach = [trailX * Math.cos(state.heading) + trailZ * Math.sin(state.heading), trailY]
      enter(state, 'DIVING')
    }
  },

  DIVING(state, dt, scene) {
    const { dive } = state
    const { river } = scene
    const t = clamp(state.since / dive.lasts, 0, 1)
    const left = dive.lasts - state.since
    const speed = t < 0.55 ? lerp(dive.first, dive.most, smooth(t / 0.55)) : lerp(dive.most, dive.last, smooth((t - 0.55) / 0.45))
    dive.gone = t >= 1 ? dive.path.length : Math.min(dive.path.length, dive.gone + speed * dt)
    const gone = dive.gone / dive.path.length
    const { at, way } = dive.path.along(dive.gone)
    // The river may have shifted a little since it set out, with the pointer or the framing: it steers for where the trout is.
    const shifted = sub(strikeAt(scene, river.school.ahead(Math.max(0, left)), dive.near), dive.to)
    const before = state.at
    state.at = add(at, times(shifted, smooth(gone)))
    state.at[2] = dive.deep * smooth(gone)
    const sinking = dt > 0 ? (state.at[2] - before[2]) / dt : 0
    state.velocity = [way[0] * speed, way[1] * speed, sinking]
    const flaring = smooth(clamp((DIVE.flare - left) / (DIVE.flare - 0.1), 0, 1))
    // It trims its wings to the air as it drops, never quite still.
    const trim = (1 - flaring) * Math.sin(state.since * 8.6 + state.seed)
    aim(state, state.velocity, lerp(0.26, 0.16, flaring), dt, { aside: 0.28 * flaring, over: lerp(ROLL * smooth(clamp(state.since / 0.4, 0, 1)), -0.14, flaring) + 0.13 * trim })
    ease(state, 'pitch', lerp(0, STRIKE.pitch - state.climb / DEG, flaring), 0.2, dt)
    ease(state, 'stooping', (1 - flaring) * (0.93 + 0.11 * trim), flaring > 0 ? 0.2 : 0.42, dt)
    ease(state, 'braking', flaring, 0.18, dt)
    ease(state, 'raised', left < 0.14 ? 0.8 : 0, 0.16, dt)
    ease(state, 'soar', flaring > 0 ? 1 : 0.2, 0.5, dt)
    ease(state, 'neck', 0, 0.3, dt)
    ease(state, 'tailSpread', lerp(14, 88, flaring), 0.24, dt)
    ease(state, 'tailPitch', lerp(2, -20, flaring), 0.24, dt)
    ease(state, 'tailTwist', 0, 0.4, dt)
    ease(state, 'below', lerp(0.08, -0.17, smooth(gone)), 0.4, dt)
    look(state, scene, river.at(river.school.quarry), 0.14, dt)
    // Its legs swing down and forward, its talons open.
    ease(state, 'legs', left < DIVE.legs ? 1 : 0, 0.28, dt)
    const reaching = smooth(clamp((DIVE.legs - 0.12 - left) / (DIVE.legs - 0.12), 0, 1))
    state.reach = [lerp(state.reach[0], STRIKE.behind, reaching ** 2), lerp(state.reach[1], -STRIKE.high, reaching ** 2)]
    ease(state, 'grip', 0, 0.12, dt)
    if (t >= 1) {
      hold(state, scene)
      state.life = [STRIKING, -0.25, 0]
      river.water.strike({ ...river.school.quarry, way: (dive.last * scene.metre) / river.scale })
      enter(state, 'FISH_CAPTURE')
    }
  },

  FISH_CAPTURE(state, dt) {
    const t = state.since
    // The water drags at its legs and its catch: they swing back under it as it goes on over them.
    climbOut(state, dt, { across: 1.35, up: t < 0.12 ? -0.1 : 1, out: 0, time: 0.2 })
    grasp(state, dt)
    state.reach = [toward(state.reach[0], CARRIED[0], 0.15, dt), toward(state.reach[1], CARRIED[1], 0.15, dt)]
    ease(state, 'pitch', 34, 0.25, dt)
    ease(state, 'stooping', 0, 0.1, dt)
    ease(state, 'braking', t < 0.12 ? 0.6 : 0, 0.16, dt)
    ease(state, 'raised', t < 0.14 ? 1 : 0, t < 0.14 ? 0.1 : 0.16, dt)
    ease(state, 'headTip', -16, 0.3, dt)
    ease(state, 'headTurn', 0, 0.4, dt)
    // The first great stroke, from its wings held high.
    if (t >= 0.14 && state.beats === 0) {
      Object.assign(state, { beats: 99, period: 0.5, deep: 1.32 })
      state.flap.phase = 0.2
    }
    if (t > 0.45) enter(state, 'WATER_TAKEOFF')
  },

  WATER_TAKEOFF(state, dt, scene) {
    const t = state.since
    climbOut(state, dt, { across: 3, up: 1.75, out: -0.9, time: 0.75 })
    carry(state, dt)
    ease(state, 'pitch', lerp(26, 16, clamp(t / 1.2, 0, 1)), 0.3, dt)
    ease(state, 'tailSpread', 52, 0.4, dt)
    ease(state, 'tailPitch', -5, 0.4, dt)
    // It rises past us: seen from above at first, then from below.
    ease(state, 'below', 0.16, 1, dt)
    drip(state, scene, lerp(58, 20, clamp(t / 1.2, 0, 1)), dt)
    if (t > 1.25) enter(state, 'FLYING_AWAY')
  },

  FLYING_AWAY(state, dt, scene) {
    const t = state.since
    const near = pageNearness(state.at[2], 1)
    state.level ??= levelOff(state, scene)
    const up = clamp((scene.fromPage([0, state.level])[1] - state.at[1]) / (near * 1.2), -0.25, 1.5)
    climbOut(state, dt, { across: CARRYING, up, out: state.at[2] > pageDepth(Math.min(0.92, state.dive.near * 1.5)) ? -1.7 : 0, time: 1.1 })
    carry(state, dt)
    ease(state, 'pitch', 9, 0.7, dt)
    ease(state, 'soar', 0.4, 0.8, dt)
    ease(state, 'tailSpread', 42, 0.8, dt)
    ease(state, 'tailPitch', -2, 0.8, dt)
    ease(state, 'below', 0.2, 1.2, dt)
    ease(state, 'headTip', -5 + 4 * Math.sin(t * 1.3), 0.5, dt)
    state.period = lerp(0.54, 0.7, clamp(t / 1.6, 0, 1))
    state.deep = lerp(1.3, 1.05, clamp(t / 2, 0, 1))
    drip(state, scene, 20 * Math.exp(-t / 0.9), dt)
    if (t > 0.35) scene.river.looking = false
  },
}

/** At rest again after it has shaken itself: whatever was left of that eases away. */
function settleFeathers(state, dt) {
  ease(state, 'bank', 0, 0.25, dt)
  ease(state, 'tailTwist', 0, 0.2, dt)
  ease(state, 'fluff', 0, 0.3, dt)
  ease(state, 'balancing', 0, 0.3, dt)
  ease(state, 'tuck', 1, 0.3, dt)
}

/** Its feet close on its catch, drawn up under it. */
function carry(state, dt) {
  grasp(state, dt)
  state.reach = [toward(state.reach[0], CARRIED[0], 0.15, dt), toward(state.reach[1], CARRIED[1], 0.15, dt)]
  ease(state, 'raised', 0, 0.15, dt)
  ease(state, 'braking', 0, 0.2, dt)
  ease(state, 'neck', 0, 0.3, dt)
  ease(state, 'tailTwist', TWIST, 0.5, dt)
  ease(state, 'headTip', -6, 0.4, dt)
  ease(state, 'headTurn', 0, 0.4, dt)
}

/** How high on the page it levels off as it leaves: where it can be seen well, clear of the navigation, and low enough to be over the river still where the page is narrow. */
function levelOff(state, { page, metre, onPage, river }) {
  const [x, y] = onPage(state.at)
  const size = metre * state.dive.near
  const ahead = Math.max(0, page.screen.right - x)
  const rise = Math.max(0.34 * ahead, 1.1 * size)
  return Math.max(page.screen.top + 1.35 * size, Math.min(y - rise, river.at(river.mark)[1] - 1.8 * size))
}

/** The river has gone out of view: it thinks better of it, and will fly off as it does from anywhere else. */
function giveUp(state, river) {
  river.school.release()
  river.looking = false
  Object.assign(state, { hunting: false, speed: { ...state.speed } })
  enter(state, 'PREPARING')
}

/** The trout it carries, as it is drawn: in the same view as the eagle, hanging from its talons. Null until it has one. */
export function drawCatch(state, scene, view, feet, dt) {
  const { held } = state
  if (!held) return null
  struggle(held, state, dt)
  const { metre } = scene
  const length = held.size * metre
  const frame = troutFrame(feet, held.heading, held.rise, length)
  // Held by the back: it hangs from there.
  frame.at = sub(feet, times(frame.u, HELD_AT * 0.86))
  const pose = { frame, bend: held.bend, sag: held.sag, phase: held.phase, amp: held.amp, scull: 20 * Math.sin(held.time * 9) }
  const parts = drawTrout(frame, view, { bend: pose.bend, sag: pose.sag, wave: { phase: pose.phase, amp: pose.amp }, scull: pose.scull, close: true })
  // `pose`: as it is drawn, for the scene's 3D view to pose its own trout so.
  return { parts, size: length * pageNearness(state.at[2], 1), light: parts.gloss, pose }
}

/** The eagle's reflection in the river, as it comes low over it. `shapes` are its largest outlines, as drawn. */
export function reflectIn(state, scene, shapes) {
  const { river, metre } = scene
  const { water } = river
  if (!state.dive) return
  const near = pageNearness(state.at[2], 1)
  const surface = river.at({ x: 0, y: river.mark.y + 4 })[1]
  const high = (surface - scene.onPage(state.at)[1]) / (metre * near) + Math.max(0, near - state.dive.near) * 3
  water.mirror = reflect(shapes, { surface, put: river.from, step: Math.max(2.6, 0.042 * metre * near), high, time: state.time })
}
