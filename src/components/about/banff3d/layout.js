/**
 * Where everything in the 3D Banff scene stands, each placed where the
 * drawing shows it (banffScene.js), seen from the front, and at its own size
 * in the world: the footbridge and its trestle, the bride and groom, where
 * the doe and her yearling graze, the trees and bushes, boulders in the river,
 * the mallards, the clouds, the mist, the birds; and the sun, low behind us
 * on the left, where the rainbow opposite it says it is.
 */
import {
  ASPENS,
  BRIDGE,
  BUSHES,
  CLOUD_PLACES,
  COUPLE_AT,
  DUCKS,
  FAR_SHORE,
  FLOCKS,
  MIST,
  SPRUCES,
  TRESTLE,
  WATER_STONES,
} from '../banffScene'
import { SUN_POSITION } from '../banffRainbow'
import { AHEAD, EYE, FOCAL, HORIZON, onGround, unproject } from './frame'
import { heightAt } from './land'

const toRadians = (degrees) => (degrees * Math.PI) / 180
const unit = ([x, y, z]) => {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

/**
 * Toward the sun: 19° up, behind us and to the left. It is where the
 * drawing's rainbow says it is: the bow, 42° about the point opposite the sun,
 * then falls where the drawing has it (to within half a degree).
 */
export const SUN = (() => {
  const bearing = toRadians(44.25)
  const below = toRadians(19.25)
  return unit([-Math.sin(bearing) * Math.cos(below), Math.sin(below), Math.cos(bearing) * Math.cos(below)])
})()
/** Where its small visible disk falls in the drawing's clear sky, converted to a direction from the initial 3D view. */
export const SUN_DISC = unit([(SUN_POSITION.x - AHEAD) / FOCAL, (HORIZON - SUN_POSITION.y) / FOCAL, -1])
/** The point opposite the sun, which the rainbow stands about. */
export const ANTISOLAR = SUN.map((value) => -value)

/** A point of the drawing on the ground there, settled onto the land's own height (a few rounds, as the height moves it). */
export function standing(point) {
  let level = 0
  let at = onGround(point, level)
  for (let round = 0; round < 4; round += 1) {
    level = Math.max(0, heightAt(at[0], at[2]))
    at = onGround(point, level)
  }
  return at
}

/** How large `units` of the drawing are, seen `depth` metres ahead (metres). */
export const metresAt = (units, depth) => (units / FOCAL) * depth

/* ── the footbridge ───────────────────────────────────────────────────── */

/**
 * The footbridge: a timber pony truss, nearer at its left end, where it stands
 * on its trestle at the tip of the point. Seen from the front it is the
 * drawing's (its near rail on the drawing's rail); its width runs away from
 * us. `at(u)` is a point along its near side (0 … 1), with the heights there
 * of the handrail's top and underside, the deck and the fascia beam's foot.
 */
export const FOOTBRIDGE = (() => {
  const [post] = TRESTLE
  const foot = standing([BRIDGE.x0 + post.foot, FAR_SHORE + post.ground])
  const near = -foot[2]
  const heightOf = (y, depth) => EYE + ((HORIZON - y) / FOCAL) * depth
  const at = (u) => {
    const x = BRIDGE.x0 + (BRIDGE.x1 - BRIDGE.x0) * u
    const depth = near / BRIDGE.size(u)
    return {
      x: ((x - AHEAD) / FOCAL) * depth,
      z: -depth,
      rail: heightOf(BRIDGE.rail(u), depth),
      railLow: heightOf(BRIDGE.railLow(u), depth),
      deck: heightOf(BRIDGE.deck(u), depth),
      beam: heightOf(BRIDGE.beam(u), depth),
    }
  }
  const start = at(0)
  const end = at(1)
  const length = Math.hypot(end.x - start.x, end.z - start.z)
  const along = [(end.x - start.x) / length, (end.z - start.z) / length]
  // Its width runs away from us: square to its line, the far way.
  const square = [along[1], -along[0]]
  const away = square[1] < 0 ? square : [-square[0], -square[1]]
  return {
    at,
    length,
    along,
    away,
    width: 2.2,
    /** Posts along each side, as the drawing spaces them: one at every bay. */
    bays: (() => {
      const list = []
      for (let x = BRIDGE.x0 + 24; x < BRIDGE.x1 - 14; x += 104 * BRIDGE.size((x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0))) {
        list.push((x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0))
      }
      return list
    })(),
    /** The trestle's posts under its near end, on the bank: each from the beam to its foot. */
    trestle: TRESTLE.map((each) => {
      const top = BRIDGE.x0 + each.top
      const u = (top - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)
      const base = standing([BRIDGE.x0 + each.foot, FAR_SHORE + each.ground])
      return { u, foot: base, size: metresAt(each.width[1], -base[2]) }
    }),
  }
})()

/* ── people, animals and trees ────────────────────────────────────────── */

/** The bride and groom: where her feet and his stand, on the point at the water's edge (he is to her right). */
export const COUPLE = {
  her: standing([COUPLE_AT.x, COUPLE_AT.y]),
  his: standing([COUPLE_AT.x + 17.3 * COUPLE_AT.scale, COUPLE_AT.y]),
}

/** The bank the doe and her yearling walk and graze along: the drawing's ground line for them, in the world. */
const DEER_GROUND = 899
export const deerAt = (x) => standing([x, DEER_GROUND])

/** The trees on the banks: spruces and bare aspens, each at its foot, as tall and wide as drawn. */
export const TREES = [
  ...SPRUCES.map(({ x, base, height, width }) => {
    const foot = standing([x, base])
    return { kind: 'spruce', foot, height: metresAt(height, -foot[2]), width: metresAt(width, -foot[2]) }
  }),
  ...ASPENS.map(({ x, base, height }) => {
    const foot = standing([x, base])
    return { kind: 'aspen', foot, height: metresAt(height, -foot[2]), width: metresAt(height * 0.42, -foot[2]) }
  }),
]

/** The bare bushes on the bank. */
export const BUSH_PLACES = BUSHES.map(([x, y, width, height]) => {
  const foot = standing([x, y])
  return { foot, width: metresAt(width, -foot[2]), height: metresAt(height, -foot[2]) }
})

/** Boulders rising out of the river: where each sits on the water, how wide (half) and how high it stands out of it. */
export const BOULDERS = WATER_STONES.map(({ cx, cy, rx, ry }) => {
  const at = onGround([cx, cy], 0)
  return { at, radius: metresAt(rx, -at[2]), rise: metresAt(ry, -at[2]) * 1.4 }
})

/** The mallards, side by side on the water, and how far upstream they paddle before turning back. */
export const MALLARDS = (() => {
  const pair = DUCKS.pair.map(({ x, y, scale }) => ({ at: onGround([x, y], 0), scale }))
  const depth = -pair[0].at[2]
  return { pair, swim: metresAt(DUCKS.swim, depth), speed: metresAt(DUCKS.speed, depth) * 2.2 }
})()

/* ── the sky ──────────────────────────────────────────────────────────── */

/** How far off each of the drawing's clouds is: the bank behind the range, the cumulus over the valley, the small one high up. */
const CLOUD_DEPTH = { bank: 9800, west: 5200, high: 7400 }

/**
 * The clouds, each as billows: where each billow is and how big, filling the
 * cloud from its flat base up to its drawn top, with some depth to it.
 */
export const CLOUDS = CLOUD_PLACES.map(({ id, top, base }) => {
  const depth = CLOUD_DEPTH[id]
  const billows = []
  const step = Math.max(14, (top[top.length - 1][0] - top[0][0]) / 26)
  let seed = id.length * 977
  const next = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let x = top[0][0] + step / 2; x < top[top.length - 1][0]; x += step * (0.8 + 0.4 * next())) {
    const index = top.findIndex(([px]) => px >= x)
    const y = top[Math.max(0, index)][1]
    const thick = base - y
    if (thick < 6) continue
    // Billows from the top down: the biggest along the top, so its outline is the drawing's.
    const radius = Math.max(step * 0.85, thick * 0.42)
    for (let fill = radius * 0.6; fill < thick; fill += radius * 0.9) {
      const r = (fill === radius * 0.6 ? radius : radius * (0.9 + 0.3 * next())) * (fill === radius * 0.6 ? 1 : 1.08)
      const ahead = depth + (next() - 0.5) * metresAt(r * 2.2, depth) * 4
      billows.push({ at: unproject([x + (next() - 0.5) * step * 0.4, y + fill], ahead), size: metresAt(r * 2.1, ahead), shade: fill / thick })
    }
  }
  return { id, billows, drift: metresAt(70, depth) }
})

/** Mist: low cloud lying along the valley at the range's foot, and thin veils across the peaks. */
export const MIST_BANKS = MIST.map(({ x, y, w, h, opacity, drift, period }, index) => {
  const depth = y > 700 ? 3300 + index * 420 : 5200 + index * 300
  return {
    at: unproject([x, y], depth),
    width: metresAt(w, depth),
    height: metresAt(h, depth) * 1.3,
    opacity,
    drift: metresAt(drift, depth),
    period,
  }
})

/** The small birds: each flock where the drawing has it, 90–160 m off, crossing from left to right. */
export const BIRD_FLOCKS = FLOCKS.map(({ x, y, size, members }, index) => {
  const depth = [110, 150, 170][index] ?? 140
  return {
    leader: unproject([x, y], depth),
    members: members.map(([dx, dy]) => [metresAt(dx, depth), -metresAt(dy, depth)]),
    span: Math.max(0.36, metresAt(size * 0.5, depth) * 0.9),
  }
})
