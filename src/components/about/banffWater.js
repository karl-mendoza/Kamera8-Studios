/**
 * How the river of the Banff sketch moves, and answers what touches it: small
 * waves that come and go along it; rings that widen from a rising trout, a
 * falling drop, the eagle's talons; and the splash as it strikes: tongues of
 * water thrown up and leaning the way it flies, drops flung on from them, a
 * veil of spray, foam, and the drips from its catch as it is carried off.
 *
 * In the drawing's own units: x across, y down it, for a place on the
 * surface, and a height above that. Everything goes by the time that has
 * passed, not by frames, and falls a little slower than life, as the eagle
 * flies.
 */
import { between, clamp, lerp, smooth } from './banffRig'
import { num, outline } from './banffSpace'

/** How much a circle on the water is flattened, as low as we look across it. */
const FLAT = 0.23
/** How hard drops fall. */
const FALL = 560
/** The most rings and drops there are at a time. */
export const RINGS = 14
const DROPS = 170
/** How long the splash lasts, and over how long its drops are thrown up, so many. */
const SPLASH = 1.7
const THROW = 0.24
const THROWN = 118
/** How far on what struck it drags the foot of the splash, as a share of a second's flight. */
const DRAG = 0.17

/** The small waves: each comes and goes in its own time, drifting a little downstream. */
const WAVES = Array.from({ length: 34 }, (_, i) => {
  const row = (i * 0.618034) % 1
  const y = 922 + 112 * row
  return {
    x: 690 + ((i * 0.7548777) % 1) * 1600,
    y,
    long: 16 + 34 * ((i * 0.5698403) % 1) + 22 * row,
    high: 0.7 + 1.1 * row,
    pace: 0.5 + 0.5 * ((i * 0.3819) % 1),
    start: i * 1.7,
  }
}).filter(({ x, y }) => y > 944 || x > 1120)

/** The waves as they lie at a time: half of them dark lines, half the light along a crest. */
export function wavesAt(time) {
  const lines = ['', '']
  WAVES.forEach(({ x, y, long, high, pace, start }, i) => {
    const turn = time * pace + start
    const shown = Math.max(0, Math.sin(turn)) ** 1.4
    if (shown < 0.06) return
    const half = (long * shown) / 2
    const at = x + 9 * (turn / Math.PI - Math.floor(turn / Math.PI)) - 4
    lines[i % 2] += `M${num(at - half)} ${num(y)}q${num(half / 2)} ${num(-high * shown)} ${num(half)} 0t${num(half)} 0`
  })
  return lines
}

/** A ring on the water, broken at its sides, as a pencil draws one; and the light along the near and far of it, a little inside. */
export function ring(x, y, radius) {
  const arc = (from, to, r = radius) => {
    const at = (degrees) => {
      const angle = (degrees * Math.PI) / 180
      return `${num(x + Math.cos(angle) * r)} ${num(y + Math.sin(angle) * r * FLAT)}`
    }
    return `M${at(from)}A${num(r)} ${num(r * FLAT)} 0 0 1 ${at(to)}`
  }
  const inside = Math.max(1, radius - 5)
  return { d: arc(9, 86) + arc(95, 170) + arc(194, 262) + arc(270, 349), light: arc(28, 152, inside) + arc(206, 330, inside) }
}

export function createWater(rand = Math.random) {
  const rings = Array.from({ length: RINGS }, () => null)
  const drops = []
  let splash = null
  const water = {
    time: 0,
    /** What lies on the water: the waves, the rings, the foam, and what is reflected in it (set by whatever flies over it). */
    waves: wavesAt(0),
    /** How many frames it has been on. */
    frames: 0,
    rings: rings.map(() => ({ d: '', light: '', opacity: 0 })),
    foam: { d: '', opacity: 0 },
    mirror: { d: '', opacity: 0 },
    /** What is thrown up from it, behind what strikes it and in front: tongues of water, and drops, fine and heavy. */
    spray: ['back', 'front'].map(() => ({ sheet: '', opacity: 0, fine: '', heavy: '' })),
    /** The veil of fine spray over it: a soft round of white, `wide` and `high`. */
    mist: { x: 0, y: 0, wide: 0, high: 0, opacity: 0 },
    /**
     * The same as it is, not drawn, for the scene's 3D view to show
     * (banff3d/Splash.jsx): the rings, each null or `x`, `y`, `reach`, `life`,
     * `weight` and `age`; the drops; and the splash, while there is one: where
     * its foot is and how `wide`, how high the water `heave`s, its tongues and
     * the flecks of its foam.
     */
    touches: rings,
    drops,
    splashed: null,
    lastStrike: null,
  }

  /** A ring widening from a place to `reach`, over `life` seconds, `weight` strong, after a `delay`. */
  function touch({ x, y, reach, life = 1.8, weight = 0.5, delay = 0 }) {
    const free = rings.indexOf(null)
    if (free >= 0) rings[free] = { x, y, reach, life, weight, age: -delay }
  }

  /** A drop thrown up, or falling: `over` the water, moving across, up and away from us. */
  function fling(drop) {
    if (drops.length < DROPS) drops.push(drop)
  }

  /** One side of the splash, its tongues of water: where each stands along it, how tall it grows and how broad, how far it leans, and when. */
  const tonguesOf = (count, tall) =>
    Array.from({ length: count }, (_, i) => {
      const along = clamp((i / (count - 1)) * 2 - 1 + between(rand, -0.1, 0.1), -1, 1)
      return {
        along,
        tall: tall * between(rand, 0.35, 1) * (1 - 0.4 * along * along),
        broad: between(rand, 1.6, 4.2),
        lean: 0.42 + 0.8 * along + between(rand, -0.2, 0.2),
        wait: between(rand, 0, 0.08) + 0.07 * Math.abs(along),
        lasts: between(rand, 0.46, 0.82),
      }
    })
  /** The flecks its foam breaks into: which way each drifts from the middle, how far, and how large it is. */
  const flecksOf = (count) =>
    Array.from({ length: count }, (_, i) => ({
      angle: i * 2.39996 + between(rand, -0.3, 0.3),
      far: Math.sqrt((i + 0.4) / count) * between(rand, 0.85, 1.15),
      size: between(rand, 3.5, 9),
      edge: Array.from({ length: 7 }, () => between(rand, 0.6, 1.3)),
    }))

  /** Struck: from here the splash plays itself out, carried along the way it was struck (`way`, units a second to the right). */
  function strike({ x, y, way }) {
    // The bank can still be watching the catch after the spray has fallen.
    water.lastStrike = { x, y, time: water.time }
    const on = way * DRAG
    splash = { x, y, way, age: 0, thrown: 0, sides: [tonguesOf(16, 88), tonguesOf(13, 58)], flecks: flecksOf(22) }
    touch({ x: x + on * 0.3, y, reach: 138, life: 3, weight: 0.62 })
    touch({ x: x + on * 0.5, y, reach: 108, life: 2.8, weight: 0.52, delay: 0.18 })
    touch({ x: x + on * 0.75, y, reach: 80, life: 2.5, weight: 0.45, delay: 0.42 })
    touch({ x: x + on * 0.9, y, reach: 54, life: 2.1, weight: 0.4, delay: 0.72 })
  }

  /** The drops the strike throws up: most the way it goes, some back, to both sides. */
  function throwDrops() {
    const { x, y, way, age } = splash
    const due = Math.round(THROWN * clamp(age / THROW, 0, 1))
    for (; splash.thrown < due; splash.thrown += 1) {
      const aside = between(rand, -1, 1)
      const up = between(rand, 0.15, 1) ** 1.3
      const heavy = rand() < 0.3
      fling({
        x: x + way * Math.min(age, DRAG) * 0.8 + between(rand, -13, 15),
        y: y + aside * 3,
        high: between(rand, 0, 9),
        vx: way * between(rand, 0.05, 0.85) + between(rand, -95, 100),
        vy: aside * 34,
        vh: lerp(50, heavy ? 235 : 305, up),
        heavy,
        front: aside > 0,
        ring: heavy && rand() < 0.24,
      })
    }
  }

  /** A tongue of water, so far through its time (`t`): a blade standing up from the water and bent over the way it leans; as it falls it thins, and comes away from its foot. */
  function tongue(foot, level, high, { lean, broad }, t) {
    const half = broad * (1 - 0.65 * t)
    const up = high * 0.9 * Math.max(0, t - 0.5)
    const at = (share, aside) => `${num(foot + lean * high * share * share + aside)} ${num(level - high * share)}`
    const from = up / (high || 1)
    return `M${at(from, -half)}Q${at(0.68, -half * 0.8)} ${at(1, 0)}Q${at(0.6, half * 0.8)} ${at(from, half)}Z`
  }

  function drawSplash() {
    const { x, y, way, age, sides, flecks } = splash
    // The foot of the splash is dragged along a little, and widens.
    const foot = x + way * DRAG * (1 - Math.exp(-age * 7))
    const wide = lerp(9, 33, smooth(clamp(age / 0.4, 0, 1)))
    // The water heaves up where it was struck, and sinks back.
    const heave = 11 * Math.sin(Math.PI * clamp(age / 0.62, 0, 1))
    const shown = { x, y, foot, wide, heave, age, tongues: [], flecks: [], sheet: 0, foam: 0 }
    sides.forEach((tongues, side) => {
      const level = y + (side === 1 ? 3 : -2)
      let d = heave > 0.4 ? outline([[-1.15, 0], [-0.7, 0.75], [-0.2, 1], [0.35, 0.85], [0.85, 0.5], [1.25, 0], [0.6, -0.22], [-0.5, -0.22]].map(([along, high]) => [foot + along * wide, level - high * heave])) : ''
      for (const one of tongues) {
        const t = (age - one.wait) / one.lasts
        if (t <= 0 || t >= 1) continue
        const high = one.tall * 4 * t * (1 - t)
        if (high > 1.5) {
          d += tongue(foot + one.along * wide, level, high, one, t)
          shown.tongues.push({ x: foot + one.along * wide, y: level, high, lean: one.lean, broad: one.broad, t, front: side === 1 })
        }
      }
      Object.assign(water.spray[side], { sheet: d, opacity: Math.round(clamp(1.2 - age / 0.8, 0, 0.8) * 100) / 100 })
    })
    shown.sheet = water.spray[0].opacity
    // A veil of spray hangs over it a moment, and drifts on.
    const veil = clamp(age / 0.8, 0, 1)
    Object.assign(water.mist, {
      x: Math.round(foot + 10 + 26 * veil),
      y: Math.round(y - 12 - 16 * veil),
      wide: Math.round(lerp(22, 64, smooth(veil))),
      high: Math.round(lerp(16, 42, smooth(veil))),
      opacity: Math.round(0.72 * clamp(age / 0.07, 0, 1) * (1 - veil) ** 1.5 * 100) / 100,
    })
    // Foam spreads from its foot, breaks into flecks, and melts away.
    const spread = 1 - (1 - clamp(age / 1.3, 0, 1)) ** 2.2
    const left = clamp(1 - age / SPLASH, 0, 1)
    let foam = ''
    for (const { angle, far, size, edge } of flecks) {
      const r = size * lerp(0.7, 1, spread) * (0.35 + 0.65 * left)
      const [cx, cy] = [foot + 5 + Math.cos(angle) * far * lerp(10, 62, spread), y + 1 + Math.sin(angle) * far * lerp(10, 62, spread) * FLAT]
      foam += outline(edge.map((rough, i) => [cx + Math.cos((i / edge.length) * Math.PI * 2) * r * rough * 1.25, cy + Math.sin((i / edge.length) * Math.PI * 2) * r * rough * FLAT * 1.2]))
      // Across and away from us alike: the drawing flattens the flecks as it sees the water, the 3D view as it does.
      shown.flecks.push({ x: cx, y: y + 1 + Math.sin(angle) * far * lerp(10, 62, spread), r: r * 1.25 })
    }
    water.foam = { d: foam, opacity: Math.round(0.8 * left ** 1.2 * 100) / 100 }
    shown.foam = water.foam.opacity
    water.splashed = shown
  }

  function moveDrops(dt) {
    const lines = [['', ''], ['', '']]
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i]
      drop.vh -= FALL * dt
      drop.x += drop.vx * dt
      drop.y += drop.vy * dt
      drop.high += drop.vh * dt
      if (drop.high <= 0) {
        if (drop.ring) touch({ x: drop.x, y: drop.y, reach: between(rand, 9, 20), life: 1.1, weight: 0.4 })
        drops.splice(i, 1)
        continue
      }
      // Drawn as far as it moves while a shutter is open.
      const open = 0.024
      const y = drop.y - drop.high
      lines[drop.front ? 1 : 0][drop.heavy ? 1 : 0] += `M${num(drop.x - drop.vx * open)} ${num(y + drop.vh * open)}L${num(drop.x)} ${num(y)}`
    }
    water.spray.forEach((spray, side) => {
      ;[spray.fine, spray.heavy] = lines[side]
    })
  }

  return Object.assign(water, {
    touch,
    strike,
    /** A drip from something wet, `high` over the water. */
    drip: ({ x, y, high, vx, heavy = true }) =>
      fling({ x, y, high, vx: vx + between(rand, -10, 10), vy: 0, vh: between(rand, -30, 12), heavy, front: rand() < 0.6, ring: heavy && rand() < 0.45 }),
    /** Whether anything is still falling or spreading; whether anything is thrown up, over the water. */
    stirred: () => splash !== null || drops.length > 0 || rings.some(Boolean),
    thrown: () => splash !== null || drops.length > 0,
    /** On by `dt` seconds; its waves drawn too, if they are `shown`. */
    update(dt, shown = true) {
      water.time += dt
      // The waves come and go slowly: drawn every other frame.
      water.frames += 1
      if (shown && water.frames % 2) water.waves = wavesAt(water.time)
      rings.forEach((touched, i) => {
        if (!touched) return
        touched.age += dt
        const t = touched.age / touched.life
        if (t >= 1) rings[i] = null
        const spread = 1 - (1 - clamp(t, 0, 1)) ** 1.7
        water.rings[i] = t <= 0 || t >= 1
          ? { d: '', light: '', opacity: 0 }
          : { ...ring(touched.x, touched.y, 2 + touched.reach * spread), opacity: Math.round(touched.weight * (1 - t) ** 1.2 * clamp(t * 9, 0, 1) * 100) / 100 }
      })
      if (splash) {
        splash.age += dt
        if (splash.age < THROW + 0.05) throwDrops()
        drawSplash()
        if (splash.age > SPLASH) {
          splash = null
          water.splashed = null
          water.foam = { d: '', opacity: 0 }
          for (const spray of water.spray) Object.assign(spray, { sheet: '', opacity: 0 })
          water.mist.opacity = 0
        }
      }
      moveDrops(dt)
    },
  })
}

/** How much of a thing over the water shows in it at most, and how high over it (in metres of the thing) it stops showing. */
const MIRROR = { strength: 0.22, fades: 1.6 }

/**
 * Something's reflection in the water, as the sketch draws reflections: level
 * strokes, broken and swaying with the ripples. `shapes` are the outlines of
 * what is over the water (as path data, curves through points), in any units
 * with y down; `surface` the water under it, there; `put` takes a point of
 * those units into the drawing's; `high` how high over the water it is.
 */
export function reflect(shapes, { surface, put, step, high, time }) {
  const strength = MIRROR.strength * smooth(clamp(1 - high / MIRROR.fades, 0, 1))
  if (strength < 0.02) return { d: '', opacity: 0 }
  const rings = shapes.map((d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[QLZM])/g)].map((m) => [Number(m[1]), Number(m[2])]))
  let d = ''
  for (let row = 0; row < 15; row += 1) {
    const below = (row + 0.6) * step
    // What is so far above the water shows so far below its line.
    const level = surface - below
    for (const points of rings) {
      const cuts = []
      points.forEach(([x, y], i) => {
        const [px, py] = points[(i + points.length - 1) % points.length]
        if (y > level !== py > level) cuts.push(px + ((level - py) / (y - py)) * (x - px))
      })
      cuts.sort((a, b) => a - b)
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const sway = Math.sin(time * 3.1 + row * 1.9) * step * (0.12 + 0.03 * row)
        const [x0, y0] = put([cuts[i] + sway, surface + below * 0.92])
        const [x1] = put([cuts[i + 1] + sway, surface])
        if (x1 - x0 > 1) d += `M${num(x0)} ${num(y0)}H${num(x1)}`
      }
    }
  }
  return { d, opacity: Math.round(strength * 100) / 100 }
}
