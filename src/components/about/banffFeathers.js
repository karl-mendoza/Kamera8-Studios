/**
 * The feathers the eagle shakes loose as it rouses on the letter (banffPerch.js). As it shakes its feathers
 * into place, a few small body feathers (two to four) come away from its breast and belly, flicked out a
 * little by the shake, and drift down past the letter as a feather falls through still air: slowly, never
 * dropping, swinging from side to side and rocking as it goes, turning a little, and carried a little by the
 * air, until each fades from sight below the letter.
 *
 * Each is a body feather of a bald eagle, as long beside the bird as it would be: a broad, dark brown vane,
 * rounded at its tip and often a little split, on a pale shaft, with pale down about its base. It is lit as
 * the eagle is, from high on the left, and shows its paler underside as it turns over.
 *
 * Lengths are in metres of eagle from the spot it stood on, as in banffPerch.js: x to the right, y up, z into
 * the page. Which feathers it sheds, and how each falls, follows from its visit's seed, so the eagle's own
 * random numbers, and with them all else it does, are just as they would be without them.
 */
import { bodyFrame, girth, LIGHT, pageNearness } from './banffEagleModel'
import { between, clamp, lerp, smooth } from './banffRig'
import { add, cross, DEG, dot, outline, place, strand, sub, times, turn, unit, UP } from './banffSpace'

const TAU = Math.PI * 2

/** At most so many are falling at once. */
export const LOOSE_FEATHERS = 4
/** What each is drawn with (LooseFeathers in SketchFeathers.jsx): its vane, its darker tip, the barbs across it, the down about its base and wisps of it, and its shaft. */
export const FEATHER_SHAPES = ['vane', 'tip', 'barbs', 'down', 'wisps', 'shaft']

/** How quickly the air takes up a feather's way: it keeps little of how it was going for longer than this (seconds). */
const DRAG = 0.16
/** How long it takes to show as it comes away (seconds): until then it is one with the plumage it lay in. */
const LOOSENING = 0.12
/** However slowly it falls, it is gone after so long (seconds), fading over the last of it. */
const LONGEST = [8, 1.5]

/** Random numbers from a seed (mulberry32), as the drawing makes its own. */
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Which feathers its shake loosens, from its visit's `seed` (banffPerch.js): two to four, each `at` so many
 * seconds into the shake, as it shakes hardest, from `x` along its body and `round` it (radians from its side
 * toward us, down round its breast and belly), and the `seed` of all else about it.
 */
export function planShedding(seed) {
  const rand = seeded(Math.floor(seed * 1e5) + 1013)
  const roll = rand()
  const count = roll < 0.3 ? 2 : roll < 0.8 ? 3 : 4
  return Array.from({ length: count }, (_, index) => ({
    at: 0.2 + (0.56 * (index + between(rand, 0.15, 0.85))) / count,
    x: between(rand, -0.07, 0.07),
    round: between(rand, -115, -55) * DEG,
    seed: Math.floor(rand() * 2 ** 31),
  }))
}

/* ── its shape ───────────────────────────────────────────────────────────── */

/** A feather in its own units: LENGTH from the end of its quill to its tip, along x; it turns about PIVOT along it, nearer its heavier quill. */
const LENGTH = 100
const PIVOT = 36
/** How wide its vane is, from where its bare quill ends (0) to its tip (1), of its widest: broad, and rounded at the tip. */
const VANE = [[0, 0.34], [0.12, 0.7], [0.3, 0.94], [0.5, 1], [0.68, 0.93], [0.82, 0.75], [0.92, 0.5], [0.98, 0.2], [1, 0]]
function widthOf(t) {
  if (t <= 0) return VANE[0][1]
  for (let i = 1; i < VANE.length; i += 1) {
    const [t1, w1] = VANE[i]
    if (t <= t1) {
      const [t0, w0] = VANE[i - 1]
      return lerp(w0, w1, (t - t0) / (t1 - t0))
    }
  }
  return 0
}

/**
 * A body feather of a bald eagle, as it is drawn (once, as it comes away): its vane, broad and rounded, a
 * little wider on one side and often split; its darker tip, and the barbs across it; the pale down about its
 * base, ragged where the vane begins, and wisps of it; and its shaft, curving a little.
 */
function featherShape(rand) {
  const half = between(rand, 21, 28)
  const lean = between(rand, -0.14, 0.14)
  const bend = between(rand, -9, 9)
  const quill = between(rand, 8, 12)
  const downTo = between(rand, 34, 46)
  const shaftAt = (x) => bend * (x / LENGTH) ** 2
  const onShaft = (x) => [x - PIVOT, shaftAt(x)]
  // A point `t` of the way along its vane, `share` of the way out from its shaft to one `side` (1 or -1).
  const vane = (t, side, share = 1) => {
    const x = lerp(quill, LENGTH, t)
    return [x - PIVOT, shaftAt(x) + side * share * half * widthOf(t) * (1 + side * lean)]
  }
  // Its edges, base to tip: on one of them, as often as not, its barbs have parted, a narrow split toward the tip.
  const split = rand() < 0.75 ? { side: rand() < 0.5 ? 1 : -1, at: between(rand, 0.52, 0.78), deep: between(rand, 0.32, 0.45) } : null
  const edge = (side) => {
    const marks = VANE.slice(0, -1).map(([t]) => ({ t, share: 1, sharp: false }))
    if (split?.side !== side) return marks
    return [
      ...marks.filter(({ t }) => t < split.at - 0.035 || t > split.at + 0.06),
      { t: split.at - 0.035, share: 1, sharp: false },
      { t: split.at + 0.015, share: 1 - split.deep, sharp: true },
      { t: split.at + 0.06, share: 1, sharp: false },
    ].sort((a, b) => a.t - b.t)
  }
  const near = edge(-1)
  const far = edge(1).reverse()
  const rim = [...near.map(({ t, share }) => vane(t, -1, share)), vane(1, 0), ...far.map(({ t, share }) => vane(t, 1, share))]
  const corners = [...near.map(({ sharp }) => sharp), false, ...far.map(({ sharp }) => sharp)]
  const ends = VANE.filter(([t]) => t >= 0.7 && t < 1)
  const tip = [...ends.map(([t]) => vane(t, -1, 0.97)), vane(1, 0), ...ends.reverse().map(([t]) => vane(t, 1, 0.97))]

  // The barbs, from the shaft out to the edge and on toward the tip.
  const firm = (downTo - quill) / (LENGTH - quill)
  let barbs = ''
  for (let k = 0; k < 12; k += 1) {
    const side = k % 2 ? 1 : -1
    const from = clamp(lerp(firm + 0.05, 0.84, Math.floor(k / 2) / 5) + between(rand, -0.02, 0.02), 0, 0.9)
    barbs += strand([onShaft(lerp(quill, LENGTH, from)), vane(Math.min(0.97, from + between(rand, 0.1, 0.15)), side, 0.94)])
  }

  // The down: from round the quill up each side of it to where the vane begins, ragged with tufts.
  const fluff = (x, side, tuft) => {
    const w = half * widthOf((x - quill) / (LENGTH - quill))
    return [x - PIVOT, shaftAt(x) + side * Math.max(w, 5) * (tuft ? between(rand, 1.12, 1.32) : between(rand, 0.9, 1.04))]
  }
  const down = [onShaft(quill - 5)]
  const tufts = [false]
  for (let j = 0; j <= 6; j += 1) {
    down.push(fluff(lerp(quill - 2, downTo, j / 6), -1, j % 2 === 1))
    tufts.push(j % 2 === 1)
  }
  // Across the vane where it begins: tufts of down reaching up into it.
  for (let k = 0; k <= 4; k += 1) {
    const reaching = k % 2 === 0
    const x = downTo + (reaching ? between(rand, 3, 6) : between(rand, -3, -1))
    const w = half * widthOf(firm)
    down.push([x - PIVOT, shaftAt(x) + lerp(-0.8, 0.8, k / 4) * w])
    tufts.push(reaching)
  }
  for (let j = 6; j >= 0; j -= 1) {
    down.push(fluff(lerp(quill - 2, downTo, j / 6), 1, j % 2 === 1))
    tufts.push(j % 2 === 1)
  }
  let wisps = ''
  for (let k = 0; k < 7; k += 1) {
    const side = k % 2 ? 1 : -1
    const x = lerp(quill + 2, downTo - 4, rand())
    const w = Math.max(half * widthOf((x - quill) / (LENGTH - quill)), 5)
    const out = between(rand, 1.25, 1.6)
    wisps += strand([onShaft(x), [x + between(rand, 1, 4) - PIVOT, shaftAt(x) + side * w * out * 0.6], [x + between(rand, 6, 13) - PIVOT, shaftAt(x) + side * w * out]])
  }

  return {
    vane: outline(rim, corners),
    tip: outline(tip),
    barbs,
    down: outline(down, tufts),
    wisps,
    shaft: strand([onShaft(0), onShaft(quill), onShaft(LENGTH * 0.5), onShaft(LENGTH * 0.93)]),
  }
}

/* ── how it falls ────────────────────────────────────────────────────────── */

/**
 * How it would hold itself, falling freely, at its age: its shaft (`a`, from its quill to its tip) heading
 * `yaw` round, turning slowly, its tip a little above its quill; its vane rolled about its shaft (`b`, across
 * it; `n`, the way its upper side faces). It rocks and pitches with each swing of its fall (`swing`, the
 * phase of it), the more as it settles into its fall (`settled`, 0 … 1).
 */
function freeFrame(feather, settled) {
  const swing = feather.phase + feather.rate * feather.age
  const yaw = feather.yaw + feather.spin * feather.age + 0.22 * Math.sin(swing * 0.5 + feather.phase) * settled
  const tilt = feather.tilt + feather.pitching * Math.sin(swing + 0.7) * settled
  const roll = feather.roll + feather.rocking * Math.sin(swing) * settled
  const a = [Math.cos(tilt) * Math.cos(yaw), Math.sin(tilt), Math.cos(tilt) * Math.sin(yaw)]
  const across = [-Math.sin(yaw), 0, Math.cos(yaw)]
  const [b, n] = turn(across, cross(across, a), roll)
  return { a, b, n, swing, yaw }
}

/** Its colours, lit and in shade: its upper side, dark brown; its underside, duller and paler. As the eagle's, they are lighter by night (banffSketch.css). */
const UPPER = ['var(--sk-plume-under)', 'var(--sk-plume-top)']
const UNDER = ['color-mix(in srgb, var(--sk-plume-under), var(--sk-pale) 14%)', 'color-mix(in srgb, var(--sk-plume-top), var(--sk-pale) 26%)']
const tone = ([shade, lit], k) => (k <= 0 ? shade : k >= 1 ? lit : `color-mix(in srgb, ${shade}, ${lit} ${Math.round(k * 100)}%)`)

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places

/**
 * The feathers the eagle has shaken loose (createPerch in banffPerch.js keeps them). `shed(eagle, plan,
 * rolling)` lets one come away from the eagle (its state, as banffPerch.js keeps it) as `plan` says
 * (planShedding), its body rolling to and fro so fast as it shakes (`rolling`, radians a second).
 * `update(dt, onPage)` lets them fall, and says how each is to be drawn (`drawn`, one for each of the
 * LOOSE_FEATHERS that may be falling at once, null where none is), if there is a page to draw them on
 * (`onPage`: the `spot` it stood on, and how many pixels make its `metre`): its `shape`, in its own units, and
 * the `transform` that places, turns and sizes it on the page; how it is lit (`fill`), and its `opacity`.
 */
export function createFeathers() {
  const falling = Array.from({ length: LOOSE_FEATHERS }, () => null)
  const loose = { drawn: falling.map(() => null) }

  function shed(eagle, plan, rolling = 0) {
    const slot = falling.indexOf(null)
    if (slot < 0) return
    const rand = seeded(plan.seed)
    // Where it lies on its body, fluffed out as the drawing has it, and how: back toward its tail, flat to it.
    const body = bodyFrame({ ...eagle, bob: 0 }, 1)
    const full = eagle.neck + (eagle.fluff ?? 0) * 0.9
    const [wide, deep] = girth(plan.x)
    const across = wide * (1 + 0.1 * full)
    const down = deep * (1 + 0.16 * full)
    const c = Math.cos(plan.round)
    const s = Math.sin(plan.round)
    const at = place(body, [plan.x, across * c, down * s - 0.008])
    const out = unit(add(times(body.l, c / across), times(body.u, s / down)))
    const tail = times(body.f, -1)
    const back = unit(sub(tail, times(out, dot(tail, out))))
    // It goes on as the body carried it, rolling to and fro about its heading, flicked out and a little up.
    const heading = [Math.cos(eagle.heading), 0, Math.sin(eagle.heading)]
    const carried = add(eagle.velocity ?? [0, 0, 0], cross(times(heading, rolling), sub(at, eagle.at)))
    const flick = add(times(out, between(rand, 0.1, 0.2)), times(UP, between(rand, 0.04, 0.1)))
    const feather = {
      at,
      velocity: add(carried, flick),
      age: 0,
      // As it lay on the body.
      lay: { a: back, b: cross(back, out) },
      // How long it is; how fast it falls at most, through the middle of each swing a little faster, at its ends slower.
      size: between(rand, 0.075, 0.1),
      fall: between(rand, 0.34, 0.46),
      // Its swing from side to side, and how far (metres), along its shaft or across its vane (`glide`, 0 … 1) or between.
      rate: between(rand, 3.6, 5),
      phase: rand() * TAU,
      reach: between(rand, 0.07, 0.12),
      glide: rand(),
      // Which way it heads, and how it turns; its tip over its quill, and how it pitches; how it lies rolled, and rocks.
      yaw: Math.atan2(back[2], back[0]) + between(rand, -0.45, 0.45),
      spin: between(rand, 0.12, 0.45) * (rand() < 0.5 ? -1 : 1),
      tilt: between(rand, 8, 28) * DEG,
      pitching: between(rand, 6, 14) * DEG,
      roll: between(rand, 28, 52) * DEG * (rand() < 0.5 ? -1 : 1),
      rocking: between(rand, 18, 32) * DEG,
      // The air it falls through: a little drift, mostly away from the title, that comes and goes.
      air: { drift: between(rand, -0.02, 0.06), gust: between(rand, 0.015, 0.035), eddy: between(rand, 0.01, 0.025), deep: between(rand, -0.02, 0.02), when: [rand() * TAU, rand() * TAU] },
      // How long it takes to settle into its fall, and how far below the letter's top it fades from sight, and over how far.
      settle: between(rand, 0.7, 1),
      fade: [between(rand, 0.85, 1.15), between(rand, 0.45, 0.75)],
      shape: featherShape(rand),
    }
    // It keeps the way it lay as it comes away and turns only gradually to the way it falls, never right over at once.
    if (dot(freeFrame(feather, 0).b, feather.lay.b) < 0) feather.roll += Math.PI
    falling[slot] = feather
  }

  /** One falling: on its way, and how it is drawn now; null once it has gone. */
  function fall(feather, dt, onPage) {
    feather.age += dt
    const { age, air } = feather
    const settled = smooth(clamp(age / feather.settle, 0, 1))
    const free = freeFrame(feather, settled)
    // Its swing: along its shaft or across its vane, quickest through the middle of each, and falling faster then.
    const along = unit([free.a[0], 0, free.a[2]])
    const side = [-Math.sin(free.yaw), 0, Math.cos(free.yaw)]
    const way = unit(add(times(along, Math.cos(feather.glide * Math.PI * 0.5)), times(side, Math.sin(feather.glide * Math.PI * 0.5))))
    const swaying = feather.reach * feather.rate * Math.cos(free.swing) * settled
    const breeze = [
      air.drift + air.gust * Math.sin(0.9 * age + air.when[0]) + air.eddy * Math.sin(1.7 * age + air.when[1]),
      0.025 * Math.sin(1.3 * age + air.when[1]) * settled,
      air.deep,
    ]
    const want = add(add(breeze, times(way, swaying)), [0, -feather.fall * (1 + 0.45 * Math.cos(2 * free.swing) * settled), 0])
    feather.velocity = add(feather.velocity, times(sub(want, feather.velocity), 1 - Math.exp(-dt / DRAG)))
    feather.at = add(feather.at, times(feather.velocity, dt))

    // Fading from sight once it is well below the letter's top, or at last however slowly it falls.
    const below = smooth(clamp((-feather.at[1] - feather.fade[0]) / feather.fade[1], 0, 1))
    const late = smooth(clamp((age - LONGEST[0]) / LONGEST[1], 0, 1))
    const left = (1 - below) * (1 - late)
    if (left <= 0) return null
    if (!onPage) return { feather }

    // Turning from the way it lay on the body to the way it falls.
    const a = unit(add(times(feather.lay.a, 1 - settled), times(free.a, settled)))
    const blended = add(times(feather.lay.b, 1 - settled), times(free.b, settled))
    const b = unit(sub(blended, times(a, dot(blended, a))))
    const n = cross(b, a)
    // Seen straight on, as the eagle is over the page, and a little smaller the farther it is into the page.
    const { spot, metre } = onPage
    const k = (feather.size * metre * pageNearness(feather.at[2], 1)) / LENGTH
    const x = spot.x + metre * feather.at[0]
    const y = spot.y - metre * feather.at[1]
    const matrix = [k * a[0], -k * a[1], k * b[0], -k * b[1]].map((value) => round(value, 4))
    // Lit as the eagle is: its upper side toward us, or its underside.
    const upper = n[2] <= 0
    const lit = clamp(0.5 + 0.6 * dot(upper ? n : times(n, -1), LIGHT), 0, 1)
    return {
      feather,
      drawn: {
        shape: feather.shape,
        transform: `matrix(${matrix.join(' ')} ${round(x, 2)} ${round(y, 2)})`,
        fill: tone(upper ? UPPER : UNDER, Math.round(lit * 20) / 20),
        opacity: round(smooth(clamp(age / LOOSENING, 0, 1)) * left, 2),
      },
    }
  }

  function update(dt, onPage = null) {
    falling.forEach((feather, index) => {
      const now = feather && fall(feather, dt, onPage)
      falling[index] = now ? feather : null
      loose.drawn[index] = now?.drawn ?? null
    })
    return loose
  }

  return Object.assign(loose, { shed, update, falling: () => falling.filter(Boolean).length })
}
