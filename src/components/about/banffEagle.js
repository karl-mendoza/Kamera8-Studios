/**
 * How the bald eagle of the Banff sketch soars over the range: along a path
 * that circles in a thermal and glides between, banked into its turns, its
 * wings beating a few slow, deep strokes and then held out for long glides,
 * seen in perspective from the riverbank. The bird itself, and how it is
 * drawn, is in banffEagleModel.js; how it comes down onto the page in
 * banffPerch.js. Its visits to the one and the other take turns.
 */
import { drawEagle, holdWings, HORIZON, nearness, placeAt, project } from './banffEagleModel'
import { createPerch } from './banffPerch'
import { between, clamp, ease, lerp, smooth } from './banffRig'
import { PACE, TIMING } from './banffScene'
import { DEG, wrap } from './banffSpace'
import { createVoice, pick } from './banffVoice'

/* ── how it flies ────────────────────────────────────────────────────────── */

/**
 * Speeds in the world's units a second: the bird flies slower than life, the
 * way a long lens and a slowed film see it. PULL is how hard the world pulls
 * down against the pull of its turns, which sets how far it banks (about 28°
 * as it circles), never past MAX_BANK.
 */
const GLIDE = 190
const SOAR = 150
const PULL = 140
const MAX_BANK = 38 * DEG
/** How fast it may climb or sink on its way to a point. */
const CLIMB = 40
/** One stroke of its wings, in seconds. */
const STROKE = 0.95
/** The band of sky it circles in, and how far it keeps from the edges of the view. */
const SKY = { top: 320, bottom: 490, margin: 70 }
/** The tall trees at the right of the drawing rise into the sky: it keeps left of them. */
const TREES = 2140
/** It fades into the haze between these depths. */
const HAZE = { near: 900, far: 3500 }
/** How deep in the drawing it comes from, and goes to, when it comes out of the haze or goes into it. */
const FAR = 3400
/**
 * Seconds from the start of a visit to the page until the eagle comes into view: it sets off from just past the
 * left edge, the same few of its own lengths away on a page of any size (banffPerch.js).
 */
const INTO_VIEW = 0.55

/**
 * A visit, as legs to fly: in from the right (or, after the first, out of
 * the haze), a glide to a thermal, round it once or twice, climbing, and
 * away into the haze or out past the right edge; where the sky is too narrow
 * for a thermal, a glide across. Each glide steers for its point `to`; the
 * circle about `centre`. `flaps` are when it beats its wings, and how often.
 */
function planVisit(state, sky, rand, first) {
  const width = sky.right - sky.left
  const legs = []
  const depth = between(rand, 200, 400)
  let radius = 300
  const fits = () => radius * nearness(depth - radius) <= width / 2 - 40
  while (radius > 200 && !fits()) radius -= 10
  const thermal = fits()
  const sNear = nearness(depth - radius)
  const reach = radius * sNear + 30
  const cx = lerp(sky.left + reach, sky.right - reach, between(rand, 0.3, 0.7))
  // The circle's near side, highest in the drawing, starts just below the top of the band: it climbs a little as it circles.
  const height = (HORIZON - (SKY.top + 25)) / sNear
  const centre = [placeAt([cx, HORIZON - height * nearness(depth)], depth)[0], height, depth]

  if (!first && rand() < 0.4) {
    const start = placeAt([lerp(sky.left, sky.right, between(rand, 0.55, 0.85)), between(rand, 430, 460)], FAR)
    Object.assign(state, { at: start, heading: -Math.PI / 2 + between(rand, -0.5, 0.5), presence: 0, fadeIn: 1.2 })
  } else {
    const start = placeAt([sky.right + 160, between(rand, SKY.top + 30, SKY.top + 110)], between(rand, 0, 300))
    Object.assign(state, { at: start, heading: Math.PI + between(rand, -0.25, 0.25), presence: 0, fadeIn: 0.5 })
  }

  if (thermal) {
    // Into the circle at its near side, gliding, then round it, soaring.
    const dir = rand() < 0.5 ? 1 : -1
    legs.push({ kind: 'glide', to: [centre[0] + radius * 0.2, height, depth - radius * 0.9], within: radius * 0.7, speed: GLIDE, soar: 0.4, flaps: [[0.5, 3]] })
    legs.push({ kind: 'circle', centre, radius, dir, turns: between(rand, 1.1, 1.7), speed: SOAR, climb: 2, soar: 1, flaps: rand() < 0.4 ? [[between(rand, 3, 6), 2]] : [] })
  } else {
    const across = placeAt([lerp(sky.left, sky.right, 0.4), between(rand, 330, 420)], between(rand, 200, 500))
    legs.push({ kind: 'glide', to: across, within: 160, speed: GLIDE, soar: 0.5, flaps: [[0.6, 3]] })
  }
  // Away: off into the haze above the peaks, climbing as it goes, or out past the right edge.
  if (rand() < 0.6) {
    const goal = placeAt([lerp(sky.left, sky.right, between(rand, 0.35, 0.75)), between(rand, 440, 490)], FAR + 600)
    legs.push({ kind: 'glide', to: goal, within: 200, speed: GLIDE, soar: 0.2, flaps: [[0.4, 2 + Math.floor(rand() * 3)]], away: true })
  } else {
    legs.push(outRight(sky, rand))
  }
  return legs
}

/** A glide out past the right edge of the view. */
const outRight = (sky, rand) => ({
  kind: 'glide',
  to: placeAt([sky.right + 420, between(rand, SKY.top + 20, SKY.top + 100)], between(rand, 0, 300)),
  within: 120,
  speed: GLIDE,
  soar: 0.2,
  flaps: [[0.4, 3]],
  away: true,
})

/** The bird as it is drawn when nothing moves: soaring over the peaks on the right, banked a little. */
export function stillState() {
  return {
    at: placeAt([1720, 360], 260),
    heading: Math.PI + 0.3,
    climb: 0.02,
    bank: -18 * DEG,
    pitch: 2,
    bob: 0,
    wings: holdWings({ soar: 1, flap: { amp: 0, phase: 0 }, seed: 0 }, 0),
    tailSpread: 60,
    tailPitch: 3,
    tailTwist: 0,
    headTurn: 10,
    headTip: -10,
  }
}
export const EAGLE_STILL = drawEagle(stillState())

/**
 * The eagle's visits to the sky over the range. `begin(sky)` starts one (see
 * planVisit) in the stretch of sky it may use (`left`, `right`, in the
 * drawing's units: in view and clear of the page's text), or returns false if
 * that is too narrow; then `update(dt, sky)` each frame until it is `done`.
 * `opacity` and `parts` say how to draw it. Now and then it calls as it soars,
 * far off: `voice` (banffVoice.js).
 */
export function createSoaring(rand = Math.random) {
  const state = {
    first: true,
    legs: [],
    legTime: 0,
    at: [0, 0, 0],
    heading: Math.PI,
    turnRate: 0,
    velocity: GLIDE,
    rise: 0,
    climb: 0,
    bank: 0,
    pitch: 0,
    bob: 0,
    soar: 0.3,
    presence: 0,
    fadeIn: 1,
    flap: { amp: 0, phase: 0, beats: 0 },
    flapAmp: 0,
    tailSpread: 20,
    tailPitch: 0,
    tailTwist: 0,
    headTurn: 0,
    headTip: 0,
    time: 0,
    seed: between(rand, 0, 10),
    // How fast each eased quantity is changing (see ease in banffRig.js).
    speed: {},
    // How many visits it has made, and whether it calls on this one, which call, how high, and when (see begin).
    visits: 0,
    says: null,
  }
  const voice = createVoice()
  const soaring = { visible: false, done: true, opacity: 0, parts: [], voice }

  function begin(sky) {
    const usable = { left: sky.left + SKY.margin, right: Math.min(sky.right - SKY.margin, TREES) }
    if (usable.right - usable.left < 360) return false
    state.legs = planVisit(state, usable, rand, state.first).map((leg) => ({ ...leg, flaps: leg.flaps.map((flap) => [...flap]) }))
    Object.assign(state, { first: false, legTime: 0, turnRate: 0, rise: 0, velocity: GLIDE, soar: 0.3, speed: {} })
    // Whether it calls on this visit, and when: decided from its seed, so that its flight is as it would be anyway.
    state.visits += 1
    const salt = 10 + state.visits * 4
    state.says = {
      calls: pick(state.seed, salt) < 0.65,
      when: lerp(1.5, 4.5, pick(state.seed, salt + 1)),
      call: pick(state.seed, salt + 2) < 0.5 ? 'callShort' : 'call',
      rate: lerp(0.97, 1.03, pick(state.seed, salt + 3)),
      time: 0,
    }
    voice.hush()
    Object.assign(soaring, { visible: true, done: false })
    return true
  }

  function next() {
    state.legs.shift()
    state.legTime = 0
  }

  /** Steer along the leg it is on: for its point, or round its circle. */
  function fly(dt, sky) {
    if (!state.legs.length) state.legs.push(outRight(sky, rand))
    const leg = state.legs[0]
    state.legTime += dt
    for (const flap of leg.flaps) {
      if (!flap.done && state.legTime >= flap[0]) {
        flap.done = true
        if (state.flap.beats === 0 && state.flap.amp < 0.05) state.flap.phase = 0
        state.flap.beats += flap[1]
      }
    }
    let want = 0
    let rise = 0
    if (leg.kind === 'glide') {
      const dx = leg.to[0] - state.at[0]
      const dz = leg.to[2] - state.at[2]
      const away = Math.hypot(dx, dz)
      want = clamp(1.1 * wrap(Math.atan2(dz, dx) - state.heading), -0.4, 0.4)
      // Climbing or sinking to the point's height by the time it gets there.
      rise = clamp((leg.to[1] - state.at[1]) / Math.max(1, away / state.velocity), -CLIMB, CLIMB)
      if (away < leg.within) next()
    } else {
      const rx = state.at[0] - leg.centre[0]
      const rz = state.at[2] - leg.centre[2]
      const off = Math.hypot(rx, rz)
      const along = Math.atan2(rz, rx) + (leg.dir * Math.PI) / 2
      const aim = along + leg.dir * clamp(((off - leg.radius) / leg.radius) * 1.4, -0.9, 0.9)
      want = (leg.dir * state.velocity) / leg.radius + 1.2 * wrap(aim - state.heading)
      rise = leg.climb
      leg.turned = (leg.turned ?? 0) + Math.abs(state.turnRate) * dt
      // Out of the circle when it has been round enough and is heading the way it goes next.
      const after = state.legs[1]
      const out = after ? Math.atan2(after.to[2] - state.at[2], after.to[0] - state.at[0]) : state.heading
      if (leg.turned >= leg.turns * Math.PI * 2 && Math.abs(wrap(out - state.heading)) < 0.3) next()
    }
    // Kept to its band of sky: brought down if it rises above it (up among the small birds), and, but on its way
    // out, up if it sinks below it.
    const [, y] = project(state.at)
    const above = Math.max(0, SKY.top - 20 - y)
    const below = leg.away ? 0 : Math.max(0, y - SKY.bottom - 20)
    rise += (below - above) / nearness(state.at[2])
    ease(state, 'turnRate', want, 0.9, dt)
    ease(state, 'velocity', leg.speed, 2, dt)
    ease(state, 'rise', rise, 1.5, dt)
    ease(state, 'soar', leg.soar, 1.6, dt)
  }

  function update(dt, sky) {
    voice.frame()
    if (soaring.done) return soaring
    state.time += dt
    fly(dt, sky)
    state.heading = wrap(state.heading + state.turnRate * dt)
    const step = state.velocity * dt
    state.at = [state.at[0] + Math.cos(state.heading) * step, state.at[1] + state.rise * dt, state.at[2] + Math.sin(state.heading) * step]
    state.climb = Math.atan2(state.rise, state.velocity)
    // Banked into its turn as hard as the turn pulls, rocking a little in the air.
    const rock = Math.sin(state.time * 0.9 + state.seed) * 0.03 + Math.sin(state.time * 1.6 + state.seed * 3) * 0.02
    state.bank = clamp(Math.atan2(state.velocity * state.turnRate, PULL), -MAX_BANK, MAX_BANK) + rock

    // The beat of its wings: strokes while it has some to make, easing into and out of them.
    const flap = state.flap
    if (flap.beats > 0 || flap.amp > 0.01) {
      const before = flap.phase
      flap.phase += ((Math.PI * 2) / STROKE) * dt
      if (flap.beats > 0 && Math.floor(flap.phase / (Math.PI * 2)) > Math.floor(before / (Math.PI * 2))) flap.beats -= 1
    }
    ease(state, 'flapAmp', flap.beats > 0 ? 1 : 0, 0.35, dt)
    flap.amp = clamp(state.flapAmp, 0, 1)
    state.bob = -0.03 * flap.amp * Math.sin(flap.phase)
    state.pitch = lerp(-3, 2, state.soar) + 2 * flap.amp * Math.cos(flap.phase)
    ease(state, 'tailSpread', lerp(18, 64, state.soar) + 10 * flap.amp, 1.2, dt)
    ease(state, 'tailTwist', clamp(-state.turnRate * 30, -12, 12) + rock * 40, 0.8, dt)
    ease(state, 'tailPitch', lerp(-2, 4, state.soar), 1, dt)
    // It looks into its turn, and down at the valley as it soars; now and then it glances about.
    const glance = Math.sin(state.time * 0.37 + state.seed) > 0.85 ? 14 * Math.sign(Math.sin(state.time * 0.11 + state.seed)) : 0
    ease(state, 'headTurn', -0.6 * clamp(state.bank / DEG, -30, 30) + glance, 0.7, dt)
    ease(state, 'headTip', lerp(-4, -12, state.soar), 1, dt)

    // Faded in as it comes, into the haze as it goes far off; gone once out of sight on its way out.
    state.presence = Math.min(1, state.presence + dt / state.fadeIn)
    const haze = 1 - smooth(clamp((state.at[2] - HAZE.near) / (HAZE.far - HAZE.near), 0, 1))
    const [x] = project(state.at)
    const leg = state.legs[0]
    if ((haze <= 0.01 || x > sky.right + 260) && (!leg || leg.away)) return Object.assign(soaring, { visible: false, done: true })
    soaring.opacity = Math.round(smooth(state.presence) * haze * 100) / 100
    // Once, now and then, it calls, once it can be seen well; its bill opens with each note, its head lifting.
    const { says } = state
    says.time += dt
    if (says.calls && says.time >= says.when && soaring.opacity >= 0.4) {
      says.calls = false
      voice.say(says.call, 'soaring', says.rate)
    }
    voice.update(dt)
    // As it is drawn: `pose` for the scene's 3D view to pose its own eagle so (banff3d/eagleRig.js).
    soaring.pose = { ...state, wings: holdWings(state, state.time), gape: voice.gape, lift: voice.lift }
    soaring.parts = drawEagle(soaring.pose)
    return soaring
  }

  return Object.assign(soaring, { begin, update, state })
}

/**
 * The eagle, living: away for a while, then a visit, then away again. It comes
 * down onto the page first (`perching`, see banffPerch.js), then soars over
 * the range (`soaring`), and so on by turns; only over the range while the
 * page has nowhere for it to land (`page` is null, or its title out of view).
 * On the page, it may hunt in the `river` (banffRiver.js), if there is one.
 * Call `update(dt, sky, page, river)` each frame, then draw whichever is
 * `visible`.
 */
export function createEagle(rand = Math.random) {
  const soaring = createSoaring(rand)
  const perching = createPerch(rand)
  const eagle = { soaring, perching }
  let visit = null
  let pageNext = true
  // The first visit is timed so that the eagle comes into view as the footbridge starts to be drawn: it flies in
  // while the bridge is being sketched, and lands on the title before the bridge is finished.
  let wait = TIMING.bridge * PACE - INTO_VIEW

  eagle.update = (dt, sky, page = null, river = null) => {
    // Feathers it shook loose on the page drift down on, whether it is still there or not.
    perching.fall(dt, page)
    if (!visit) {
      wait -= dt
      if (wait > 0) return
      if (pageNext && page && perching.begin(page, river)) visit = perching
      else if (soaring.begin(sky)) visit = soaring
      else {
        wait = 4
        return
      }
      pageNext = visit === soaring
    }
    if (visit === perching) perching.update(dt, page, river)
    else soaring.update(dt, sky)
    if (visit.done) {
      visit = null
      wait = between(rand, 7, 13)
    }
  }
  return eagle
}
