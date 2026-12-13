/**
 * The trout of the Banff sketch, as a model in three dimensions: a body of
 * rings along a spine that bends, a wave running down it to the tail, which
 * drives it; its fins, its gill covers, eyes, spots and scales, dark along
 * the back and pale beneath. It is drawn each frame as it is seen: through
 * the water of the river (banffSchool.js), or in the eagle's talons
 * (banffHunt.js).
 *
 * The model is in lengths of the fish: s runs from the snout (0) to the tips
 * of its tail (1); x forward, y to the fish's left, z up, from the point of
 * its spine it balances at.
 */
import { clamp, lerp } from './banffRig'
import { hull, num, outline, place, strand, sub, times } from './banffSpace'

/** Along the body: `[s, half its width, how far it reaches above the spine, and below]`. */
const BODY = [
  [0, 0.009, 0.006, 0.009], [0.022, 0.023, 0.022, 0.022], [0.06, 0.036, 0.042, 0.036], [0.115, 0.047, 0.061, 0.055], [0.185, 0.056, 0.078, 0.074],
  [0.27, 0.063, 0.092, 0.092], [0.37, 0.065, 0.098, 0.102], [0.47, 0.061, 0.092, 0.099], [0.57, 0.053, 0.078, 0.084], [0.66, 0.042, 0.061, 0.064],
  [0.74, 0.03, 0.047, 0.047], [0.81, 0.02, 0.038, 0.037], [0.87, 0.012, 0.037, 0.036],
]
const LAST = BODY.length - 1
/** Where along the spine it balances, and where the body ends and the tail fin carries on. */
const BALANCE = 0.4
/** The tail fin, in the plane of the body: `[s, above or below the spine]` from its root over the upper lobe, the fork and the lower lobe. */
const TAIL = [
  [0.845, 0.036], [0.885, 0.053], [0.94, 0.096], [0.99, 0.124], [1, 0.12], [0.985, 0.07], [0.962, 0.028], [0.954, 0],
  [0.962, -0.028], [0.985, -0.07], [1, -0.118], [0.99, -0.122], [0.94, -0.094], [0.885, -0.052], [0.845, -0.035],
]
/** The fins along its back and belly, likewise: the dorsal, the small adipose and the anal fin, each from its root forward round its tip. */
const DORSAL = [[0.415, 0.08], [0.445, 0.142], [0.47, 0.168], [0.5, 0.16], [0.55, 0.112], [0.565, 0.098], [0.57, 0.06]]
const ADIPOSE = [[0.745, 0.036], [0.768, 0.066], [0.795, 0.07], [0.8, 0.058], [0.785, 0.034]]
const ANAL = [[0.655, -0.05], [0.685, -0.1], [0.712, -0.126], [0.735, -0.118], [0.752, -0.068], [0.758, -0.036]]
/**
 * The paired fins: where each is rooted (s, and how far round the body:
 * degrees from its side, down), how long and broad it is, and the angles it
 * is held at: back from straight out, and down.
 */
const PECTORAL = { s: 0.205, at: -34, long: 0.135, broad: 0.05, back: 58, down: 26 }
const PELVIC = { s: 0.5, at: -58, long: 0.092, broad: 0.042, back: 60, down: 38 }

/** Its spots: thick over the back and toward the tail, few on the head, none on the belly. `[s, degrees round from its side, size]`, for either side. */
const SPOTS = []
for (let i = 0, a = 0.37; SPOTS.length < 44; i += 1) {
  // A spread that never clumps, as if by chance: the golden ratio's steps.
  a = (a + 0.618034) % 1
  const b = (i * 0.7548777) % 1
  const s = 0.14 + 0.7 * a ** 0.85
  const round = -12 + 92 * b
  if (round < lerp(34, -8, clamp((s - 0.1) / 0.6, 0, 1))) continue
  SPOTS.push([s, round, i % 3 === 0 ? 1 : 0.66])
}
/** Its scales, close to: rows of small scallops along each side. */
const SCALES = [44, 26, 8, -10, -28].flatMap((round, row) =>
  Array.from({ length: 21 }, (_, k) => [0.23 + k * 0.029 + (row % 2) * 0.0145, round]),
)
/** The lines of its head, `[s, degrees round from its side]`: the edge of the gill cover, the line of the mouth; and the lateral line down its side. */
const GILL = [[0.152, 62], [0.185, 34], [0.197, 4], [0.188, -28], [0.16, -56]]
const MOUTH = [[0.004, -10], [0.032, -22], [0.066, -30]]
const LATERAL = [[0.2, 16], [0.35, 9], [0.55, 4], [0.72, 2], [0.86, 0]]
/** Where its eye is, likewise. */
const EYE_AT = [0.068, 20]

/** How the body tapers at s: half its width, and its reach above and below the spine. */
function girth(s) {
  const i = clamp(BODY.findIndex((ring) => ring[0] >= s), 1, LAST)
  const [a, b] = [BODY[i - 1], BODY[i]]
  const t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1)
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]
}

/** How far the wave that drives it swings the body at s: a little at the snout, least behind the head, most at the tail. */
const swing = (s) => 0.02 - 0.0825 * s + 0.1625 * s * s
const WAVELENGTH = 0.95

/**
 * The spine, posed: where it is at each s and which way is forward and left
 * there. `bend` is how far the body is curved to its left from snout to tail
 * (radians); `wave` the beat of its tail (`phase` in beats, `amp` how deep);
 * `sag` how far its ends hang below its middle, out of the water.
 */
function poseSpine({ bend = 0, sag = 0, wave }) {
  const STEPS = 20
  const points = []
  let x = 0
  let y = 0
  for (let i = 0; i <= STEPS; i += 1) {
    points.push([x, y])
    const angle = bend * (BALANCE - (i + 0.5) / STEPS)
    x -= Math.cos(angle) / STEPS
    y -= Math.sin(angle) / STEPS
  }
  const read = (list, s) => {
    const at = clamp(s, 0, 1) * STEPS
    const i = Math.min(STEPS - 1, Math.floor(at))
    return [lerp(list[i][0], list[i + 1][0], at - i), lerp(list[i][1], list[i + 1][1], at - i)]
  }
  const middle = read(points, BALANCE)
  const swum = points.map(([px, py], i) => {
    const s = i / STEPS
    const angle = bend * (BALANCE - s)
    const aside = wave.amp * swing(s) * Math.sin(Math.PI * 2 * (s / WAVELENGTH - wave.phase))
    return [px - middle[0] - Math.sin(angle) * aside, py - middle[1] + Math.cos(angle) * aside]
  })
  return (s) => {
    const [px, py] = read(swum, s)
    const ahead = read(swum, s - 0.04)
    const behind = read(swum, s + 0.04)
    const dx = ahead[0] - behind[0]
    const dy = ahead[1] - behind[1]
    const size = Math.hypot(dx, dy) || 1
    return { at: [px, py, -sag * (s - BALANCE) ** 2], left: [-dy / size, dx / size, 0], forward: [dx / size, dy / size, 0] }
  }
}

const RAD = Math.PI / 180
const TURN = Math.PI * 2

/**
 * The trout as it is seen: outlines and lines, to be laid one over another in
 * the order they are given (see Trout in SketchRiver.jsx), and where its eye
 * is, if we see it. `frame` is its place in the world and its
 * ways forward, left and up, a fish's length long each; `view` how it is
 * seen; `pose` how it holds itself (see poseSpine), with `scull` (degrees)
 * how far its paired fins are swung out; `close` whether it is seen near
 * enough for its scales to show; `small` whether it is seen so small that
 * its finest lines (the rays of its fins, its smaller spots, the line down
 * its side) would be finer than a pixel, and are left out.
 */
export function drawTrout(frame, view, { scull = 0, close = false, small = false, ...pose }) {
  const posed = poseSpine(pose)
  // Each place along the spine is asked for again and again: worked out once.
  const known = new Map()
  const spine = (s) => {
    let found = known.get(s)
    if (found === undefined) {
      found = posed(s)
      known.set(s, found)
    }
    return found
  }
  const see = (p) => view.point(place(frame, p))
  const faces = (way) => view.facing(sub(place(frame, way), frame.at))
  const upward = faces([0, 0, 1])
  // A point on the body's skin: at s, so far round from its left side (radians: up over the back at a quarter turn).
  const skin = (s, round, out = 1) => {
    const { at, left } = spine(s)
    const [wide, above, below] = girth(s)
    const y = wide * Math.cos(round) * out
    const z = (Math.sin(round) >= 0 ? above : below) * Math.sin(round) * out
    return [at[0] + left[0] * y, at[1] + left[1] * y, at[2] + z]
  }
  const rings = BODY.map(([s, wide, above, below]) => {
    const { left } = spine(s)
    // The half of the skin there that we see runs from `from` half a turn round.
    const from = Math.atan2(-faces(left) / wide, upward / ((above + below) / 2))
    return { s, from }
  })
  /** The seen part of a band round the body, between two angles round: for each ring where it begins and ends. */
  const band = (low, high, first = 0, last = LAST) => {
    const one = []
    const other = []
    for (const { s, from } of rings.slice(first, last + 1)) {
      let best = null
      for (const shift of [-TURN, 0, TURN]) {
        const a = Math.max(low + shift, from)
        const b = Math.min(high + shift, from + Math.PI)
        if (!best || b - a > best[1] - best[0]) best = [a, b]
      }
      const [a, b] = best[1] >= best[0] ? best : [clamp(best[0], from, from + Math.PI), clamp(best[0], from, from + Math.PI)]
      one.push(see(skin(s, a)))
      other.push(see(skin(s, b)))
    }
    return outline([...one, ...other.reverse()])
  }
  const visible = (s, round) => {
    const { left } = spine(s)
    const [wide, above, below] = girth(s)
    return faces([(left[0] * Math.cos(round)) / wide, (left[1] * Math.cos(round)) / wide, Math.sin(round) / ((above + below) / 2)])
  }
  // Which of its sides is toward us: 1 its left, -1 its right. Angles round the body are measured from that side.
  const near = faces(spine(BALANCE).left) >= 0 ? 1 : -1
  const onSide = (round) => (near > 0 ? round : Math.PI - round)

  /** A fin in the plane of the body, and its rays. */
  const blade = (points) => outline(points.map(([s, z]) => {
    const { at } = spine(s)
    return see([at[0], at[1], at[2] + z])
  }))
  const ray = (s0, z0, s1, z1) => {
    const a = spine(s0).at
    const b = spine(s1).at
    return strand([see([a[0], a[1], a[2] + z0]), see([b[0], b[1], b[2] + z1])])
  }
  /** A paired fin on one side: rooted on the skin, swept back and down from it, broadest near its tip. */
  const paddle = ({ s, at: round, long, broad, back, down }, side) => {
    const root = skin(s, (side > 0 ? round : 180 - round) * RAD, 0.94)
    const { forward, left } = spine(s)
    const b = (back - scull) * RAD
    const d = (down - scull * 0.35) * RAD
    const way = [0, 1, 2].map((i) => -forward[i] * Math.sin(b) + left[i] * side * Math.cos(b) * Math.cos(d) - (i === 2 ? Math.cos(b) * Math.sin(d) : 0))
    const across = [0, 1, 2].map((i) => forward[i] * Math.cos(b) * 0.8 + left[i] * side * Math.sin(b) * 0.35 - (i === 2 ? 0.5 * Math.sin(b) : 0))
    const on = (t, w) => see([0, 1, 2].map((i) => root[i] + way[i] * long * t + across[i] * broad * w))
    return {
      d: outline([on(-0.06, 0.3), on(0.45, 0.62), on(0.9, 0.56), on(1, 0.1), on(0.86, -0.5), on(0.4, -0.45), on(-0.06, -0.3)]),
      // Only the fins toward us show their rays.
      rays: () => [0.35, 0, -0.35].map((w) => strand([on(0.15, w * 0.5), on(0.88, w)])).join(''),
    }
  }
  const far = [paddle(PECTORAL, -near), paddle(PELVIC, -near)]
  const nearer = [paddle(PECTORAL, near), paddle(PELVIC, near)]

  const tailRays = small ? '' : [0.085, 0.05, 0.018, -0.018, -0.05, -0.085].map((z) => ray(0.875, z * 0.36, 0.975 - 0.2 * Math.abs(0.05 - Math.abs(z)), z)).join('')
  const finRays = small ? '' : ray(0.45, 0.085, 0.475, 0.155) + ray(0.485, 0.085, 0.512, 0.145) + ray(0.52, 0.08, 0.543, 0.112) + ray(0.685, -0.055, 0.712, -0.115) + ray(0.71, -0.05, 0.732, -0.105)

  const line = (list) => strand(list.map(([s, round]) => see(skin(s, onSide(round * RAD)))))
  // The head: the edge of the gill cover, the line of the mouth, and the lateral line down its side.
  const gill = line(GILL)
  const mouth = line(MOUTH)
  const lateral = small ? '' : line(LATERAL)

  const eye = skin(EYE_AT[0], onSide(EYE_AT[1] * RAD), 1)
  const seenEye = faces(sub(skin(EYE_AT[0], onSide(EYE_AT[1] * RAD), 1.4), eye)) > 0.1 ? see(eye) : null
  const dots = (size) => SPOTS.filter((spot) => spot[2] === size).map(([s, round]) => {
    const r = onSide(round * RAD)
    if (visible(s, r) < 0.12) return ''
    const [x, y] = see(skin(s, r))
    return `M${num(x)} ${num(y)}h0`
  }).join('')

  return {
    /** The fins beyond the body and in its plane, and their rays. */
    fins: far.map((fin) => fin.d).join('') + blade(TAIL) + blade(DORSAL) + blade(ADIPOSE) + blade(ANAL),
    rays: tailRays + finRays,
    /** The whole silhouette; its dark back, deepest along the top; its pale belly; the flush along its side and under its jaw. */
    body: band(-TURN, TURN),
    back: band(24 * RAD, 156 * RAD),
    ridge: band(56 * RAD, 124 * RAD, 2),
    belly: band(-148 * RAD, -32 * RAD, 1),
    flush: near > 0 ? band(-9 * RAD, 13 * RAD, 4, 11) : band(167 * RAD, 189 * RAD, 4, 11),
    spots: dots(1),
    specks: small ? '' : dots(0.66),
    scales: close && !small ? SCALES.map(([s, round]) => line([[s - 0.012, round + 8], [s + 0.006, round], [s - 0.012, round - 8]])).join('') : '',
    marks: gill + mouth,
    lateral,
    /** The fins on the side toward us. */
    paddles: nearer.map((fin) => fin.d).join(''),
    paddleRays: small ? '' : nearer.map((fin) => fin.rays()).join(''),
    eye: seenEye,
    /** The outline of it all, for its shadow: worked out only if it is wanted, as in the river. */
    get shade() {
      return outline(hull(BODY.map(([s]) => see(spine(s).at)).concat(TAIL.map(([s, z]) => see([spine(s).at[0], spine(s).at[1], spine(s).at[2] + z * 0.4])))))
    },
    /** Light lying across its back at s: bent by the ripples in the water, or on its wet skin. */
    light: (list) => list.map(([s, lean]) => strand([100, 78, 52, 26].map((round, i) => see(skin(clamp(s + lean * (i - 1.5), 0.05, 0.84), onSide(round * RAD)))))).join(''),
    /** The shine along its wet back, out of the water: likewise only if it is wanted. */
    get gloss() {
      return line([[0.11, 50], [0.2, 56], [0.34, 58], [0.5, 56], [0.64, 52]]) + line([[0.68, 50], [0.76, 48]])
    },
  }
}

/** How large its eye is, and the pupil in it, in lengths of the fish. */
export const EYE = 0.0155
export const PUPIL = 0.009

/**
 * The trout's measurements, as above, for the 3D scene to model it by
 * (banff3d/Trout.jsx): in lengths of the fish and degrees round its body.
 */
export const TROUT_SHAPE = {
  body: BODY,
  balance: BALANCE,
  tail: TAIL,
  dorsal: DORSAL,
  adipose: ADIPOSE,
  anal: ANAL,
  pectoral: PECTORAL,
  pelvic: PELVIC,
  spots: SPOTS,
  gill: GILL,
  mouth: MOUTH,
  lateral: LATERAL,
  eye: EYE_AT,
  wavelength: WAVELENGTH,
}
/** How far below the point it is held by its middle hangs: the depth of its back there. */
export const HELD_AT = 0.094

/** A frame for a trout heading so many radians round (0 to the right, a quarter turn away from us) and nosing up by `rise`, `length` long. */
export function troutFrame(at, heading, rise, length) {
  const forward = [Math.cos(heading) * Math.cos(rise), Math.sin(rise), Math.sin(heading) * Math.cos(rise)]
  const left = [Math.sin(heading), 0, -Math.cos(heading)]
  const up = [-Math.cos(heading) * Math.sin(rise), Math.cos(rise), -Math.sin(heading) * Math.sin(rise)]
  return { at, f: times(forward, length), l: times(left, length), u: times(up, length) }
}
