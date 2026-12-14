/**
 * The eagle comes down onto the page. In from the top left of the window, it
 * flies down to the page's title, flares, and lands on its last letter (the T
 * of ABOUT); it folds its wings, and looks to the left and to the right,
 * shaking its feathers into place as it does (a few come loose and drift down:
 * banffFeathers.js). Then,
 * if the river is in reach, it hunts: a trout rises there, and it drops on it
 * and carries it off (banffHunt.js). If not, it crouches, opens its wings and
 * springs away to the right, out of the window.
 *
 * What it is doing is its `mode`, one at a time, each leading to the next:
 * ARRIVING, PERCHED, and then either the hunt's, from OBSERVING on, or
 * PREPARING, TAKEOFF and FLYING_AWAY.
 *
 * Lengths are in metres of eagle, measured from the spot it stands on (x to
 * the right, y up, z into the page), and turned into the page's pixels as it
 * is drawn (see overPage in banffEagleModel.js). How many pixels make a metre
 * follows from the height of the letter, so it keeps its size beside the
 * title at any width of screen.
 *
 * The page gives it, in pixels from the corner of the layer it is drawn in: a
 * `spot` (`x`, `y`: the point of the letter it stands on; `cap`: how tall the
 * letter is), the `screen` (`left`, `top`, `right`, `bottom`: what is in
 * view, below the site's navigation), the box of the page's `text`, and where
 * the `drawing` is (see landingPlace in banffPage.js).
 */
import { bodyOver, drawEagle, holdWings, LEG_REACH, hipOf, overPage, pageNearness } from './banffEagleModel'
import { createFeathers, planShedding } from './banffFeathers'
import { BALANCING, blend, BRAKING, CROUCH, enter, FACING, JOINTS, LANDING, LEAVING, pathBetween, RAISED, STAND, stand, STOOPING } from './banffFlight'
import { drawCatch, HUNT, reflectIn } from './banffHunt'
import { between, clamp, ease, lerp, smooth } from './banffRig'
import { add, DEG, sub, times, wrap } from './banffSpace'
import { createVoice, pick } from './banffVoice'

/** The eagle's metre, beside the letter's height; smaller where there is little room above the letter, down to the least it is worth. */
const SIZE = 1.3
const LEAST = 0.85
/** How much room it takes up above the letter as it stands there, with a little air over its head. */
const ROOM = 0.68

/** How fast it flies in, and how fast it is still going as its feet touch. */
const CRUISE = 2.9
const TOUCH = 0.6
/** How steeply it comes down onto the letter, and how far into the page it starts. */
const SLOPE = 13 * DEG
const DEEP = 1.7
/** It brakes in the last of its way in: how long before it touches that begins, and the legs come down. */
const FLARE = 0.95
const LEGS_DOWN = 0.75

/** How long, at most, it watches the water a while longer for a trout that is on its way to where it can be taken. */
const PATIENCE = 4
/**
 * What it looks at as it stands, each a turn of the head (degrees, toward its
 * left; we see it from its left), a tip up or down, and how long it looks.
 * With a trout on its way (`fishing`): round to the left of the page as it
 * settles, then to its right, along the `river`, where the trout will rise;
 * two unhurried looks, its head still between them. Otherwise it looks all
 * about it: ahead, once to the left of the page, then to its right, along the
 * river.
 */
function planGlances(rand, fishing) {
  const hold = (seconds) => seconds * between(rand, 0.95, 1.08)
  if (fishing) {
    return [
      { turn: 70, tip: -3, hold: hold(0.5) },
      { turn: between(rand, -28, -22), tip: -6, hold: hold(0.8), river: true },
    ]
  }
  return [
    { turn: -16, tip: -4, hold: hold(0.55) },
    { turn: between(rand, 72, 84), tip: -3, hold: hold(1.05) },
    { turn: between(rand, -28, -22), tip: -6, hold: hold(0.95) },
  ]
}

/** The metre it is drawn at on this page, or 0 where there is no room for it over the letter. */
/**
 * When it calls (banffVoice.js; heard in banffSound.js): as it comes in, softly
 * once it has landed, now and then as it looks about when there is nothing to
 * fish for, sharply as it sees a trout, and as it goes. Each once in a visit,
 * the moment it comes to pass; how high it pitches each, and whether it calls
 * at all where it may or may not, follows from its `seed`.
 */
function vocalize(state, voice) {
  const { says, since: t } = state
  const pitch = (salt) => lerp(0.97, 1.03, pick(state.seed, salt))
  const once = (why, now, call, rate) => {
    if (says.done[why] || !now) return
    says.done[why] = true
    voice.say(call, why, rate)
  }
  if (state.mode === 'ARRIVING') once('coming', t >= 0.2, 'call', pitch(3))
  else if (state.mode === 'PERCHED') {
    once('greeting', t >= 0.5, 'chirp', pitch(4))
    if (!says.fishing && says.idle) once('idle', t >= 2.9, 'chirp', pitch(5))
  } else if (state.mode === 'OBSERVING') once('alert', t >= 0.3, 'chirp', 1.05)
  else if (state.mode === 'FLYING_AWAY' && (state.hunting || says.parting)) once('going', t >= 0.2, 'call', pitch(6))
}

function metreFor({ spot, screen }) {
  const metre = Math.min(spot.cap * SIZE, (spot.y - screen.top) / ROOM)
  return metre >= spot.cap * LEAST ? metre : 0
}

/**
 * The eagle's visits to the page. `begin(page, river)` starts one, if it can
 * be seen (false if not); then `update(dt, page, river)` each frame until it
 * is `done`. `river` (banffRiver.js) is where it may hunt, if anywhere.
 * `parts` are how to draw it, in the layer's pixels, and `held` the trout it
 * carries, if any; `standing` (0 … 1) is how far it is standing on the
 * letter: the title then hides what of it hangs down behind; `line` is how
 * heavy its pencil line is. `voice` is its voice (banffVoice.js): what it says,
 * and how far its bill is open as it does. `feathers` are those it shakes
 * loose as it stands there (banffFeathers.js): `fall(dt, page)` lets them
 * drift down, every frame, whether it is still there or has gone.
 */
export function createPerch(rand = Math.random) {
  const voice = createVoice()
  const feathers = createFeathers()
  const perch = { visible: false, done: true, parts: [], held: null, standing: 0, line: 1, voice, feathers }
  let state = null

  function begin(page, river = null) {
    const metre = metreFor(page)
    const { spot, screen } = page
    if (!metre || spot.x < screen.left || spot.x > screen.right || spot.y > screen.bottom - spot.cap / 2) return false
    // From off the left edge, high up under the navigation, to just over the letter.
    const from = [(screen.left - spot.x) / metre - 1.45, (spot.y - screen.top) / metre + 0.12, DEEP]
    const heading = -Math.atan2(DEEP, -from[0]) * 0.9
    const ahead = [Math.cos(heading), 0, Math.sin(heading)]
    const [back, up] = bodyOver(LANDING)
    const to = [ahead[0] * back, up, ahead[2] * back]
    const way = sub(to, from)
    const level = Math.hypot(way[0], way[2])
    const start = times([way[0], way[1] * 0.55, way[2]], 1 / Math.hypot(way[0], way[1] * 0.55, way[2]))
    const end = [(way[0] / level) * Math.cos(SLOPE), -Math.sin(SLOPE), (way[2] / level) * Math.cos(SLOPE)]
    const path = pathBetween(from, to, start, end)
    // At a steady speed for the first part of the way, then slower and slower.
    const steady = 0.38
    const pace = steady + (1 - steady) * 0.5 * (1 + TOUCH / CRUISE)
    const lasts = clamp(path.length / (CRUISE * pace), 2.7, 4.2)
    const cruise = path.length / (lasts * pace)
    const touch = (cruise * TOUCH) / CRUISE
    // Whether a trout can be had: if so, one is called to where it can be taken, below.
    const fishing = Boolean(river?.reachable(page.drawing, screen))

    state = {
      mode: 'ARRIVING',
      time: 0,
      // Since this mode began.
      since: 0,
      // Since it sprang from the letter; null until then.
      aloft: null,
      // Whether it is after a trout.
      hunting: false,
      screen,
      path,
      lasts,
      steady,
      cruise,
      touch,
      gone: 0,
      at: from,
      velocity: times(start, cruise),
      heading: Math.atan2(start[2], start[0]),
      climb: 0,
      pitch: 4,
      bank: 0,
      seed: between(rand, 0, 10),
      soar: 0.45,
      flap: { phase: 0, amp: 1 },
      beating: 1,
      beats: lasts > 3.3 ? 3 : 2,
      period: 0.82,
      braking: 0,
      balancing: 0,
      raised: 0,
      stooping: 0,
      tuck: 0,
      tailSpread: 26,
      tailPitch: 0,
      tailTwist: 0,
      headTurn: 0,
      headTip: -8,
      neck: 0,
      fluff: 0,
      legs: 0,
      grip: 0,
      clutch: 0,
      stagger: 0,
      hang: [-0.1, -0.16],
      ahead: [1, 0, 0],
      standing: 0,
      below: 0.16,
      glances: planGlances(rand, fishing),
      // How long it has looked about for a trout, past its glances.
      waited: 0,
      // When it shakes its feathers into place: with a trout on its way, once its wings are folded, before it looks for it.
      ruffle: fishing ? between(rand, 1, 1.3) : between(rand, 1.9, 3.4),
      speed: {},
    }
    // Whether it calls as it stands about with nothing to fish for, and as it goes (see vocalize).
    state.says = { fishing, idle: pick(state.seed, 1) < 0.35, parting: pick(state.seed, 2) < 0.8, done: {} }
    // The feathers its shake will loosen, and when (banffFeathers.js): from its seed too.
    state.shedding = planShedding(state.seed)
    voice.hush()
    Object.assign(perch, { visible: true, done: false, held: null })
    // A trout makes for the place it can be taken, in case.
    if (fishing) river.school.call(river.mark)
    return true
  }

  /** In along its path, slowing; its wings brake and its legs reach as it nears. */
  function come(dt) {
    const { lasts, steady, cruise, touch } = state
    const t = clamp(state.since / lasts, 0, 1)
    const slowing = clamp((t - steady) / (1 - steady), 0, 1)
    const speed = lerp(cruise, touch, smooth(slowing))
    state.gone = t >= 1 ? state.path.length : state.gone + speed * dt
    const { at, way } = state.path.along(state.gone)
    state.at = at
    state.velocity = times(way, speed)
    state.heading = Math.atan2(way[2], way[0])
    state.climb = Math.atan2(way[1], Math.hypot(way[0], way[2]))
    const left = lasts - state.since
    const flaring = smooth(clamp((FLARE - left) / (FLARE - 0.2), 0, 1))
    ease(state, 'pitch', lerp(4, LANDING.pitch - state.climb / DEG, flaring), 0.22, dt)
    ease(state, 'braking', flaring, 0.2, dt)
    ease(state, 'soar', flaring > 0 ? 1 : 0.45, 0.6, dt)
    ease(state, 'tailSpread', lerp(26, 78, flaring), 0.3, dt)
    ease(state, 'tailPitch', lerp(0, -16, flaring), 0.3, dt)
    ease(state, 'below', left < 0.7 ? 0 : 0.16, 0.35, dt)
    // A last couple of quick, shallow strokes against the air.
    if (left < 0.72 && !state.braked) {
      state.braked = true
      state.beats += 1
      state.period = 0.52
      if (state.flap.amp < 0.1) state.flap.phase = 0
    }
    // Its eyes on the letter.
    const [x, y, z] = times(state.at, -1)
    ease(state, 'headTurn', clamp(-wrap(Math.atan2(z, x) - state.heading) / DEG, -40, 40) * (1 - flaring), 0.4, dt)
    ease(state, 'headTip', clamp(Math.atan2(y, Math.hypot(x, z)) / DEG, -32, 0), 0.3, dt)
    // Its legs come forward and down, then reach for the letter.
    ease(state, 'legs', left < LEGS_DOWN ? 1 : 0, 0.3, dt)
    const reaching = smooth(clamp((LEGS_DOWN - left) / 0.45, 0, 1))
    state.hang = [lerp(-0.12, 0.1, reaching), lerp(-0.14, -0.3, reaching)]
    state.ahead = [Math.cos(state.heading), 0, Math.sin(state.heading)]
    if (t >= 1) {
      // Down: from here its body follows from its feet, carrying on with the speed it had.
      state.pitch += state.climb / DEG
      state.climb = 0
      enter(state, 'PERCHED')
    }
  }

  /** Landed: it takes its weight on its legs, holds its wings up for balance, folds them, and looks about. */
  function rest(dt, { page, river }) {
    const t = state.since
    // It breathes, and once shakes its feathers into place.
    const shake = t - state.ruffle
    const ruffling = shake > 0 && shake < 0.9 ? Math.sin((shake / 0.9) * Math.PI) ** 2 : 0
    const breath = Math.sin(state.time * 1.9 + state.seed)
    stand(state, { ...STAND, pitch: STAND.pitch + 0.9 * breath, height: STAND.height + 0.003 * breath + 0.006 * ruffling }, t < 0.7 ? 0.42 : 0.6, dt)
    ease(state, 'braking', 0, 0.3, dt)
    ease(state, 'balancing', t < 0.4 ? 1 : 0.6, 0.22, dt)
    state.tuck = smooth(clamp((t - 0.38) / 1.05, 0, 1)) - 0.1 * ruffling
    state.bank = ruffling * 5 * DEG * Math.sin(shake * 46)
    ease(state, 'fluff', ruffling, 0.12, dt)
    ease(state, 'heading', t < 0.45 ? state.heading : FACING, 0.9, dt)
    ease(state, 'neck', t < 0.3 ? 0.2 : 1, 0.8, dt)
    ease(state, 'tailSpread', t < 0.4 ? 60 : 15 + 14 * ruffling, 0.55, dt)
    ease(state, 'tailPitch', t < 0.4 ? -8 : -13, 0.6, dt)
    state.tailTwist = 9 * ruffling * Math.sin(shake * 40)
    // As it shakes hardest, a few feathers come away from its breast and belly, and drift down (banffFeathers.js).
    while (state.shedding.length && shake >= state.shedding[0].at) feathers.shed(state, state.shedding.shift(), ruffling * 5 * DEG * 46 * Math.cos(shake * 46))
    // Each glance a smooth turn of the head, then quite still.
    const glance = state.glances[0]
    if (t < 0.5) {
      ease(state, 'headTurn', 0, 0.4, dt)
      ease(state, 'headTip', -10, 0.4, dt)
    } else if (t > 1.1) {
      // As it looks along the river, the picture tilts down with its gaze, to the water where the trout will rise.
      if (glance.river && river && !river.looking && river.school.called && river.reachable(page.drawing, page.screen)) river.looking = true
      ease(state, 'headTurn', glance.turn, 0.24 + Math.abs(glance.turn - state.headTurn) / 800, dt)
      ease(state, 'headTip', glance.tip, 0.3, dt)
      glance.hold -= dt
      if (glance.hold <= 0) state.glances.shift()
      if (!state.glances.length) {
        // It has seen all about it. Is there a trout to be had? If one is on its way, it watches the water a little longer, its head all but still.
        const school = river?.school
        const reachable = Boolean(river?.reachable(page.drawing, page.screen))
        if (reachable && school.called && !school.ready && state.waited < PATIENCE) {
          const hold = between(rand, 0.6, 0.9)
          state.waited += hold
          state.glances.push({ turn: between(rand, -27, -21), tip: -7, hold })
        } else {
          state.hunting = Boolean(school?.ready && reachable)
          if (!state.hunting) {
            school?.release()
            if (river) river.looking = false
          }
          enter(state, state.hunting ? 'OBSERVING' : 'PREPARING')
        }
      }
    } else {
      ease(state, 'headTurn', glance.turn, 0.45, dt)
      ease(state, 'headTip', glance.tip, 0.45, dt)
    }
  }

  /** About to go: it turns the way it will fly, leans forward and bends its legs, then throws its wings up. */
  function crouch(dt) {
    const t = state.since
    state.bank = 0
    state.tailTwist = 0
    stand(state, CROUCH, 0.55, dt)
    ease(state, 'heading', LEAVING, 0.45, dt)
    ease(state, 'headTurn', 0, 0.35, dt)
    ease(state, 'headTip', 2, 0.4, dt)
    ease(state, 'neck', 0.3, 0.5, dt)
    ease(state, 'fluff', 0, 0.2, dt)
    ease(state, 'balancing', 0, 0.2, dt)
    ease(state, 'raised', t > 0.35 ? 1 : 0, 0.25, dt)
    ease(state, 'tailPitch', 4, 0.45, dt)
    ease(state, 'tailSpread', t > 0.4 ? 46 : 18, 0.4, dt)
    state.tuck = 1 - smooth(clamp((t - 0.42) / 0.5, 0, 1))
    if (t >= 0.94) {
      Object.assign(state, { beats: 99, period: 0.62, aloft: 0 })
      state.flap.phase = 0
      enter(state, 'TAKEOFF')
    }
  }

  /** Away: a push of its legs and deep strokes of its wings carry it off to the right, faster and faster, and a little into the page. */
  function leave(dt, { metre, page: { spot } }) {
    state.aloft += dt
    const t = state.aloft
    if (state.mode === 'TAKEOFF' && t > 0.7) enter(state, 'FLYING_AWAY')
    const { velocity } = state
    if (t < 0.2) {
      // Its legs straighten under it.
      const push = [5.2 * Math.cos(state.heading), 5.6, 0]
      state.velocity = add(velocity, times(push, dt))
    } else {
      // Level with the letter or climbing gently, but not up under the navigation.
      const ceiling = clamp((spot.y - state.screen.top) / metre - 0.6, 0.15, 1.2)
      const climbing = clamp((ceiling - state.at[1]) / 0.9, -0.5, 0.5)
      const toward = (value, goal, time) => value + ((goal - value) * dt) / time
      state.velocity = [toward(velocity[0], 6.4, 1.15), toward(velocity[1], climbing, 0.4), toward(velocity[2], 1.25, 1)]
    }
    state.at = add(state.at, times(state.velocity, dt))
    const [vx, vy, vz] = state.velocity
    const level = Math.hypot(vx, vz)
    ease(state, 'heading', t < 0.2 ? LEAVING : Math.atan2(vz, vx), 0.8, dt)
    ease(state, 'climb', clamp(Math.atan2(vy, Math.max(level, 1.6)), -0.2, 0.5), 0.3, dt)
    ease(state, 'pitch', t < 0.7 ? 14 : 5, 0.5, dt)
    ease(state, 'raised', 0, 0.3, dt)
    ease(state, 'soar', 0.3, 0.8, dt)
    ease(state, 'neck', 0, 0.4, dt)
    ease(state, 'headTurn', 0, 0.4, dt)
    ease(state, 'headTip', 0, 0.4, dt)
    ease(state, 'tailPitch', 0, 0.5, dt)
    ease(state, 'tailSpread', t < 0.5 ? 46 : 24, 0.5, dt)
    ease(state, 'below', t > 0.25 ? 0.1 : 0, 0.8, dt)
    state.period = lerp(0.6, 0.74, clamp((t - 0.8) / 1.5, 0, 1))
    state.bank = 0.045 * Math.sin(t * 2.6) * clamp(t - 0.4, 0, 1)
  }

  function update(dt, page, river = null) {
    voice.frame()
    if (perch.done || !state) return perch
    const metre = metreFor(page) || page.spot.cap * LEAST
    const { spot } = page
    const scene = {
      page,
      metre,
      river,
      rand,
      /** From its own metres to the page's pixels, and back. */
      onPage: ([x, y]) => [spot.x + metre * x, spot.y - metre * y],
      fromPage: ([x, y]) => [(x - spot.x) / metre, (spot.y - y) / metre],
    }
    state.time += dt
    state.since += dt

    if (state.hunting) HUNT[state.mode](state, dt, scene)
    else if (state.mode === 'ARRIVING') come(dt)
    else if (state.mode === 'PERCHED') rest(dt, scene)
    else if (state.mode === 'PREPARING') crouch(dt)
    else leave(dt, scene)
    vocalize(state, voice)
    voice.update(dt)

    // The beat of its wings: strokes while it has some to make, easing into and out of them.
    const { flap } = state
    if (state.beats > 0 || flap.amp > 0.01) {
      const before = Math.floor(flap.phase / (Math.PI * 2))
      flap.phase += ((Math.PI * 2) / state.period) * dt
      if (Math.floor(flap.phase / (Math.PI * 2)) > before && state.beats > 0) state.beats -= 1
    }
    const standing = state.mode !== 'ARRIVING' && state.aloft === null
    const aloft = state.aloft !== null
    const strokes = state.beats > 0 && !standing
    ease(state, 'beating', strokes ? (aloft ? (state.deep ?? 1.22) : 1) : 0, aloft ? 0.18 : 0.3, dt)
    flap.amp = clamp(state.beating, 0, state.deep ?? 1.25)

    // Its feet: on the letter while they can reach it, else hanging from it, drawn up as it flies.
    const foot = [0, 0, 0]
    let feet = foot
    if (state.reach) {
      // Over the river: held where the hunt has them, from its body.
      feet = add(state.at, [Math.cos(state.heading) * state.reach[0], state.reach[1], Math.sin(state.heading) * state.reach[0]])
    } else if (state.mode === 'ARRIVING') {
      const left = state.lasts - state.since
      const hang = add(state.at, [state.ahead[0] * state.hang[0], state.hang[1], state.ahead[2] * state.hang[0]])
      const near = smooth(clamp((0.42 - left) / 0.3, 0, 1))
      feet = add(times(hang, 1 - near), times(foot, near))
      ease(state, 'grip', 0, 0.1, dt)
    } else if (standing) {
      ease(state, 'grip', 1, 0.13, dt)
    } else {
      const hips = hipOf(state)
      if (!state.lifted && Math.hypot(...sub(foot, hips)) > LEG_REACH) {
        state.lifted = true
        const trail = sub(foot, state.at)
        Object.assign(state, { trailX: trail[0], trailY: trail[1], trailZ: trail[2] })
      }
      if (state.lifted) {
        // Trailing behind it, then drawn up under its tail.
        ease(state, 'trailX', -0.27, 0.35, dt)
        ease(state, 'trailY', -0.13, 0.35, dt)
        ease(state, 'trailZ', 0, 0.35, dt)
        ease(state, 'grip', 0.35, 0.2, dt)
        ease(state, 'legs', state.aloft > 0.55 ? 0 : 1, 0.45, dt)
        feet = add(state.at, [state.trailX, state.trailY, state.trailZ])
      }
    }
    ease(state, 'standing', standing || (aloft && !state.lifted) ? 1 : 0, 0.16, dt)

    // Its wings: gliding or beating, or held in one of the other ways, and folded away as it rests.
    const still = holdWings({ ...state, flap: { amp: 0, phase: 0 } }, state.time)
    const beat = holdWings(state, state.time)
    let wings = blend(blend(blend(blend(still, STOOPING, state.stooping), BRAKING, state.braking), BALANCING, state.balancing), RAISED, state.raised)
    wings = Object.fromEntries(JOINTS.map((joint) => [joint, wings[joint] + (beat[joint] - still[joint])]))
    wings.splay = clamp(wings.splay, 0, 1)
    wings.fold = clamp(wings.fold, 0, 1)
    wings.curl *= 1 - state.tuck
    wings.tuck = state.tuck

    const base = [spot.x, -spot.y, 0]
    const inPage = (point) => add(base, times(point, metre))
    const at = inPage(state.at)
    const seen = overPage(metre, state.below)
    const view = seen.view(at)
    // Where its feet are drawn, on the page.
    state.feetAt = view.point(inPage(feet))
    perch.held = state.hunting ? drawCatch(state, scene, view, inPage(feet), dt) : null
    // As it is drawn: `pose` for the scene's 3D view to pose its own eagle so (banff3d/eagleRig.js).
    perch.pose = {
      state: {
        ...state,
        at,
        ahead: state.reach ? [Math.cos(state.heading), 0, Math.sin(state.heading)] : state.ahead,
        pitch: state.pitch + (standing ? 0 : 2.5 * flap.amp * Math.cos(flap.phase)),
        bob: standing ? 0 : -0.03 * flap.amp * Math.sin(flap.phase),
        wings,
        feet: inPage(feet),
        // As it calls: its bill open, its head lifted and its neck stretched with each note (banffVoice.js).
        gape: voice.gape,
        lift: voice.lift,
        stretch: voice.stretch,
      },
      seen,
    }
    perch.parts = drawEagle(perch.pose.state, seen)
    perch.standing = clamp(Math.round(state.standing * 100) / 100, 0, 1)
    perch.line = lineFor(state.hunting ? metre * pageNearness(state.at[2], 1) : metre)
    if (state.hunting) reflectIn(state, scene, perch.parts.filter((part) => part.d && !part.foot).map((part) => part.d))
    if (aloft && spot.x + metre * (state.at[0] - 1.2 * pageNearness(state.at[2], 1)) > page.screen.right) {
      Object.assign(perch, { visible: false, done: true, standing: 0, held: null })
      if (river) river.looking = false
    }
    return perch
  }

  /** The feathers it has shaken loose, falling on (banffFeathers.js), on the page as it is now (as for update), or none. */
  function fall(dt, page = null) {
    feathers.update(dt, page && { spot: page.spot, metre: metreFor(page) || page.spot.cap * LEAST })
  }

  return Object.assign(perch, { begin, update, fall, look: () => state })
}

/** How heavy its pencil line is, drawn at this size. */
const lineFor = (metre) => Math.round(clamp(metre * 0.0095, 0.9, 1.9) * 100) / 100

/** The eagle as it is drawn when nothing moves: perched on the letter, looking our way. Null where there is no room for it. */
export function perchedStill(page) {
  const metre = metreFor(page)
  if (!metre) return null
  const { spot } = page
  const facing = [Math.cos(FACING), 0, Math.sin(FACING)]
  const [back, up] = bodyOver(STAND)
  const base = [spot.x, -spot.y, 0]
  const wings = { ...holdWings({ soar: 0.5, flap: { amp: 0, phase: 0 }, seed: 0 }, 0), curl: 0, tuck: 1 }
  const pose = {
    state: {
      at: add(base, times([facing[0] * back, up, facing[2] * back], metre)),
      heading: FACING,
      climb: 0,
      pitch: STAND.pitch,
      bank: 0,
      bob: 0,
      wings,
      tailSpread: 15,
      tailPitch: -13,
      tailTwist: 0,
      headTurn: 34,
      headTip: -4,
      neck: 1,
      fluff: 0,
      legs: 1,
      grip: 1,
      feet: base,
      ahead: facing,
    },
    seen: overPage(metre),
  }
  return { visible: true, parts: drawEagle(pose.state, pose.seen), standing: 1, line: lineFor(metre), pose }
}
