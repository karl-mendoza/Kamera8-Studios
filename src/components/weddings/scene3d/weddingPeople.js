/**
 * The Weddings scene's people in 3D, each modelled from the same `look` the
 * drawing draws them from (weddingFigures.js drawLook) and to its measures:
 * metres, x across as the drawing has it, y up from their feet, z towards
 * us. So each guest stands or sits, wears, holds and moves as the drawing has
 * them: in a suit or a dress, their hair, a fedora, their arms posed and what
 * they hold; seated from behind; the bride and groom celebrating, and from
 * behind; and the lanterns. Each is built in pieces (weddingBody.js figure):
 * their body, and the parts that move on their own about the same points as
 * the drawing's and under the same names (an arm waving a bouquet, a veil
 * lifting, hands clapping), which the cast (weddingCast.js) moves.
 *
 * Anyone the drawing draws for 1.7 m is modelled for 1.7 m too, and scaled to
 * their height by the cast; the bride and groom are in their own metres.
 */
import { Euler, Matrix4, TorusGeometry, Vector3 } from 'three'
import { clamp, lerp, smoothstep } from '../../sketch/pencil'
import { FEDORA, POSES } from '../weddingFigures'
import { LANTERN } from '../weddingScene'
import { ellipsoid, figure, limb, surface, turned } from './weddingBody'
import { colourOf } from './weddingColours'
import { block, posy } from './weddingSet'

const TAU = Math.PI * 2

/** Steps for a smooth shape at a level of detail (1: the most). */
const stepsOf = (detail) => (n) => Math.max(5, Math.round(n * detail))

/** The colours a face needs that the drawing leaves to its paper and ink. */
const FACE = {
  eye: colourOf('ink', 'none'),
  whites: colourOf('gown', 'none').multiplyScalar(0.86),
  lips: colourOf('rose', 'hair'),
  mouth: colourOf('burgundy', 'hair').multiplyScalar(0.55),
  teeth: colourOf('gown', 'none').multiplyScalar(0.9),
}
const SOLE = colourOf('ink', 'none').multiplyScalar(1.3)

/* ── shaping ─────────────────────────────────────────────────────────────── */

/** Each vertex of `geometry` moved (x, y, z → [x, y, z]), and shaded afresh. */
function deform(geometry, move) {
  const position = geometry.getAttribute('position')
  for (let k = 0; k < position.count; k += 1) {
    const [x, y, z] = move(position.getX(k), position.getY(k), position.getZ(k))
    position.setXYZ(k, x, y, z)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** A point `t` (0 … 1) of the way along a line of points, smoothly through them (Catmull-Rom). */
export function pathAt(points, t) {
  const n = points.length - 1
  const f = clamp(t, 0, 1) * n
  const i = Math.min(n - 1, Math.floor(f))
  const u = f - i
  const at = (k) => points[clamp(k, 0, n)]
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
  return p1.map((_, d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u * u + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * u * u * u))
}

/** A profile's ring at height `y` ([y, rx, rz, cz]: across, through, and how far forward its middle is), smoothly between its rings. */
function ringAt(profile, y) {
  const n = profile.length
  let k = 1
  while (k < n - 1 && profile[k][0] < y) k += 1
  const p1 = profile[k - 1]
  const p2 = profile[k]
  const t = clamp((y - p1[0]) / (p2[0] - p1[0] || 1), 0, 1)
  const p0 = profile[Math.max(0, k - 2)]
  const p3 = profile[Math.min(n - 1, k + 1)]
  const value = (d) => {
    const [a, b, c, e] = [p0[d] ?? 0, p1[d] ?? 0, p2[d] ?? 0, p3[d] ?? 0]
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t)
  }
  return [y, Math.max(0.001, value(1)), Math.max(0.001, value(2)), value(3)]
}

/** How far a rounded oblong reaches at `angle` (from +z, towards +x), as a share of its radii: 2 is an ellipse, more is squarer. */
const squareness = (angle, n) => (Math.abs(Math.sin(angle)) ** n + Math.abs(Math.cos(angle)) ** n) ** (-1 / n)

/** How far round from the front an angle is: 0 at the front (+z), π at the back. */
const fromFront = (angle) => Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)))

/**
 * A body round about (a torso, a skirt): the rings of `profile` ([y, rx, rz,
 * cz], from the bottom up), each a rounded oblong (`square`), from
 * `bottom(angle)` to `top(angle)`, swelled by `swell(angle, y)` (folds).
 */
function shell(profile, { sides = 32, rows = 20, bottom = null, top = null, square = 2.4, swell = null } = {}) {
  const y0 = profile[0][0]
  const y1 = profile[profile.length - 1][0]
  return surface(
    sides,
    rows,
    (u, v) => {
      const angle = u * TAU
      const lo = bottom ? bottom(angle) : y0
      const hi = top ? top(angle) : y1
      const y = lo + (hi - lo) * v
      const [, rx, rz, cz] = ringAt(profile, y)
      const k = squareness(angle, square) * (swell ? swell(angle, y) : 1)
      return [Math.sin(angle) * rx * k, y, cz + Math.cos(angle) * rz * k]
    },
    { round: true },
  )
}

/** Where the front of a profile's body is (z), `x` across at height `y`. */
function frontOf(profile, x, y, square = 2.4) {
  const [, rx, rz, cz] = ringAt(profile, y)
  const t = Math.min(1, Math.abs(x) / rx)
  return cz + rz * (1 - t ** square) ** (1 / square)
}

/* ── heads ───────────────────────────────────────────────────────────────── */

/**
 * A head about `centre`, `r` across and up as the drawing draws it (front to
 * back follows), turned `tilt` in the picture as the drawing turns it, its chin
 * lifted `lift`; facing us, with a face (eyes, brows, a nose, lips, or laughing
 * an open mouth), or `away`. Gives how it lies, for its hair and hat.
 */
function head(shape, { centre, r: [rx, ry], tilt = 0, lift = 0, away = false, skin, brow, laugh = false, smile = 0, steps }) {
  const rz = ry * 0.94
  const turn = new Matrix4().makeRotationFromEuler(new Euler(away ? lift : -lift, away ? Math.PI : 0, tilt, 'ZXY'))
  const put = (geometry) => geometry.applyMatrix4(turn).translate(...centre)
  const jaw = (q) => smoothstep(-0.05, -1, q)
  // The skull and face: the jaw narrowing to the chin, the crown full at the back.
  const skull = deform(ellipsoid([0, 0, 0], [rx, ry, rz], { detail: [steps(26), steps(20)] }), (x, y, z) => {
    const j = jaw(y / ry)
    return [x * (1 - 0.2 * j), y, z > 0 ? z * (1 - 0.1 * j) : z * (1.04 - 0.05 * j)]
  })
  shape.add(put(skull), skin, 0.55)
  // The face, where it is (z) at x, y, as the skull is shaped.
  const faceAt = (x, y) => {
    const q = y / ry
    const j = jaw(q)
    const u = x / (1 - 0.2 * j) / rx
    return rz * Math.sqrt(Math.max(0, 1 - u * u - q * q)) * (1 - 0.1 * j)
  }
  for (const side of [-1, 1]) {
    shape.add(put(ellipsoid([side * rx * 0.95, -ry * 0.08, -rz * 0.08], [0.011, ry * 0.26, 0.017], { detail: [steps(10), steps(8)], turn: [0, side * 0.35, 0] })), skin, 0.6)
  }
  if (!away) {
    for (const side of [-1, 1]) {
      const ex = side * rx * 0.4
      const ey = ry * 0.06
      shape.add(put(ellipsoid([ex, ey, faceAt(ex, ey) - 0.0042], [0.0112, 0.0056, 0.005], { detail: [steps(10), steps(6)] })), FACE.whites, 0.25)
      shape.add(put(ellipsoid([ex, ey, faceAt(ex, ey) - 0.0012], [0.0056, 0.0054, 0.0032], { detail: [steps(8), steps(6)] })), FACE.eye, 0.2)
      const by = ry * 0.27
      shape.add(put(ellipsoid([ex * 1.03, by, faceAt(ex, by) - 0.0006], [0.0145, 0.0033, 0.004], { detail: [steps(8), steps(5)], turn: [0, 0, -side * 0.14] })), brow, 0.8)
    }
    // The nose, its bridge down from between the eyes to the round of its tip.
    const tip = -ry * 0.22
    shape.add(put(limb([0, ry * 0.03, faceAt(0, ry * 0.03) - 0.004], [0, tip, faceAt(0, tip) + 0.011], 0.0072, 0.009, { sides: steps(8) })), skin, 0.5)
    shape.add(put(ellipsoid([0, tip - 0.005, faceAt(0, tip) + 0.005], [0.013, 0.0085, 0.0095], { detail: [steps(10), steps(6)] })), skin, 0.5)
    const my = -ry * 0.5
    if (laugh) {
      shape.add(put(ellipsoid([0, my, faceAt(0, my) - 0.0028], [0.0185, 0.0115, 0.006], { detail: [steps(10), steps(6)] })), FACE.mouth, 0.5)
      shape.add(put(ellipsoid([0, my + 0.0065, faceAt(0, my + 0.0065) - 0.0014], [0.0145, 0.0034, 0.004], { detail: [steps(8), steps(5)] })), FACE.teeth, 0.3)
      shape.add(put(deform(ellipsoid([0, my - 0.011, faceAt(0, my - 0.011) - 0.002], [0.017, 0.0042, 0.005], { detail: [steps(8), steps(5)] }), (x, y, z) => [x, y + 0.012 * (x / 0.017) ** 2, z])), FACE.lips, 0.4)
    } else {
      shape.add(put(deform(ellipsoid([0, my, faceAt(0, my) - 0.0015], [0.0172, 0.0054, 0.0055], { detail: [steps(10), steps(6)] }), (x, y, z) => [x, y + smile * 0.005 * (x / 0.0172) ** 2, z])), FACE.lips, 0.4)
    }
  }
  return { centre, rx, ry, rz, put }
}

/** How far down the hair comes (shares of the head's height from its middle, up +): at the brow, beside the ears, at the nape. */
const HAIRLINE = {
  short: [0.56, 0.06, -0.5],
  long: [0.5, 0.3, -0.6],
  bob: [0.5, 0.22, -0.5],
  bun: [0.52, 0.22, -0.42],
  curls: [0.46, 0.14, -0.6],
  updo: [0.48, 0.24, -0.34],
  chignon: [0.5, 0.2, -0.45],
}

/** How hair falls below the head: to how far below its middle (m), and how far out about it at its ends (m). */
const FALL = { long: { to: -0.25, out: 0.1 }, bob: { to: -0.115, out: 0.096 }, curls: { to: -0.265, out: 0.126 } }

/**
 * Hair on a head, in a style the drawing names: a cap over the crown down to
 * its hairline (high at the brow, low at the nape), where it goes in under the
 * skin, and what falls from it (long hair, a bob, curls) or is gathered up
 * (a bun: on top, seen from the front; at the back, seen `away`).
 */
function hair(shape, h, style, colour, { steps, away = false }) {
  if (!style || style === 'none') return
  const { rx, ry, rz, put } = h
  const [brow, temple, nape] = HAIRLINE[style]
  const curly = style === 'curls'
  const volume = curly ? 1.15 : 1.07
  const cap = deform(ellipsoid([0, 0, 0], [rx * volume, ry * (volume - 0.01), rz * (volume + 0.01)], { detail: [steps(28), steps(22)] }), (x, y, z) => {
    const c = z / (Math.hypot(x, z) || 1)
    const line = (c >= 0 ? lerp(temple, brow, c ** 1.4) : lerp(temple, nape, (-c) ** 1.1)) * ry
    // Below its line the hair goes in under the skin, so its edge is the hairline.
    const under = smoothstep(line + 0.006, line - 0.006, y)
    let k = 1 - under * 0.3
    if (curly) k *= 1 + 0.07 * Math.sin(x * 150 + y * 80) * Math.sin(z * 130 - y * 70)
    const up = style === 'updo' ? 1 + 0.3 * smoothstep(0.25, 1, y / ry) : 1
    return [x * k, y * (y > 0 ? up : 1), z * k]
  })
  shape.add(put(cap), colour, 0.62)
  const fall = FALL[style]
  if (fall) {
    shape.add(
      put(
        surface(steps(20), steps(16), (u, v) => {
          const a = lerp(1.0, TAU - 1.0, u)
          const y = lerp(ry * 0.32, fall.to, v)
          const q = clamp(y / ry, -1, 1)
          const girth = Math.sqrt(Math.max(0, 1 - q * q))
          const down = smoothstep(ry * 0.1, fall.to, y)
          const rX = Math.max(rx * 1.09 * girth, lerp(rx * 1.02, fall.out, down))
          const rZ = Math.max(rz * 1.09 * girth, lerp(rz * 0.98, fall.out * 0.92, down))
          const wave = 1 + (curly ? 0.08 * Math.sin(a * 9 + v * 13) * Math.sin(v * 21 + a * 3) : 0.014 * Math.sin(a * 13 + v * 3))
          // In front, past the chin, it lies over the shoulders.
          const over = Math.cos(a) > 0 ? 0.065 * smoothstep(-ry * 1.1, fall.to, y) * Math.cos(a) : 0
          return [Math.sin(a) * rX * wave, y, Math.cos(a) * rZ * wave + over]
        }),
      ),
      colour,
      0.62,
    )
  }
  if (style === 'bun') shape.add(put(ellipsoid(away ? [0, ry * 0.12, -rz * 0.98] : [0, ry * 0.82, -rz * 0.48], [0.042, 0.038, 0.036], { detail: [steps(14), steps(10)] })), colour, 0.6)
  if (style === 'chignon') shape.add(put(ellipsoid([0, -ry * 0.1, -rz * 0.97], [0.042, 0.037, 0.034], { detail: [steps(14), steps(10)] })), colour, 0.6)
  if (style === 'updo') {
    shape.add(put(ellipsoid([0, ry * 0.55, -rz * 0.72], [0.062, 0.052, 0.05], { detail: [steps(14), steps(10)] })), colour, 0.6)
    // Loose curls by her ears.
    for (const side of [-1, 1]) shape.add(put(limb([side * rx * 0.97, -ry * 0.05, rz * 0.12], [side * rx * 1.02, -ry * 0.95, rz * 0.16], 0.0045, 0.0025, { sides: 5 })), colour, 0.6)
  }
}

/* ── hats ────────────────────────────────────────────────────────────────── */

/** A fedora as the drawing draws one (FEDORA), its brim's foot at `base`, `size` times as big: a creased, pinched crown, a band, a brim turned up at the sides. */
function fedora(shape, { base, size = 1, colour, band, steps, turn = null }) {
  const s = size
  const at = (geometry) => {
    geometry.scale(1, 1, 1.14)
    if (turn) geometry.applyMatrix4(turn)
    return geometry.translate(...base)
  }
  const [crownHalf, crownTop] = [FEDORA.crown[0][0] * -1 + 0.002, FEDORA.crown[3][1] - FEDORA.brim[0][1]]
  const crown = deform(
    turned([[crownHalf * s, 0.003], [(crownHalf + 0.002) * s, 0.45 * crownTop * s], [(crownHalf - 0.01) * s, 0.86 * crownTop * s], [0.055 * s, crownTop * s], [0.025 * s, 0.93 * crownTop * s], [0.0005, 0.87 * crownTop * s]], { sides: steps(24) }),
    (x, y, z) => {
      const high = smoothstep(0.45 * crownTop * s, crownTop * s, y)
      const front = Math.max(0, z) / (crownHalf * s)
      return [x * (1 - 0.18 * high * front), y - 0.006 * high * front, z]
    },
  )
  shape.add(at(crown), colour, 0.85)
  const bandTop = FEDORA.band[2][1] - FEDORA.band[0][1]
  shape.add(at(turned([[(crownHalf + 0.0035) * s, 0.004], [(crownHalf + 0.0045) * s, bandTop * s], [(crownHalf + 0.0005) * s, (bandTop + 0.001) * s]], { sides: steps(24) })), band, 0.7)
  const brimHalf = FEDORA.brim[4][0]
  const brim = deform(
    turned([[(crownHalf - 0.003) * s, 0.006], [brimHalf * s, 0.009], [(brimHalf + 0.003) * s, 0.005], [brimHalf * s, 0.001], [(crownHalf - 0.003) * s, -0.001]], { sides: steps(32) }),
    (x, y, z) => {
      const side = (x / (brimHalf * s)) ** 2
      const front = Math.max(0, z) / (brimHalf * s)
      return [x, y + 0.016 * s * side * (1 - front) - 0.01 * s * front ** 2, z]
    },
  )
  shape.add(at(brim), colour, 0.85)
}

/** A wide straw sunhat, its brim at `base`, with a band. */
function sunhat(shape, { base, colour, band, steps }) {
  shape.add(turned([[0.0005, 0.004], [0.165, -0.008], [0.168, -0.011], [0.165, -0.014], [0.0005, -0.002]], { sides: steps(32), at: base }), colour, 0.85)
  shape.add(turned([[0.075, 0], [0.076, 0.045], [0.062, 0.075], [0.0005, 0.083]], { sides: steps(24), at: base }), colour, 0.85)
  shape.add(turned([[0.0775, 0.003], [0.0779, 0.021], [0.0765, 0.022]], { sides: steps(24), at: base }), band, 0.6)
}

/* ── arms and hands ──────────────────────────────────────────────────────── */

/**
 * A hand from the wrist `at`, its fingers along `along` and its palm facing
 * `palm`: palm and fingers in one, a little cupped, the thumb on the side
 * `thumb` says (the figure's left hand, our right: 1); or a fist.
 */
function hand(shape, at, along, palm, colour, { fist = false, thumb = 1, size = 1, steps }) {
  const y = new Vector3(...along).normalize()
  const p = new Vector3(...palm)
  const z = p.sub(y.clone().multiplyScalar(p.dot(y))).normalize()
  const x = new Vector3().crossVectors(y, z)
  const basis = new Matrix4().makeBasis(x, y, z).setPosition(...at)
  const length = (fist ? 0.07 : 0.086) * size
  const palmAndFingers = ellipsoid([0, length * 0.48, 0], [0.025 * size, length * 0.52, (fist ? 0.022 : 0.012) * size], { detail: [steps(12), steps(9)] })
  shape.add(palmAndFingers.applyMatrix4(basis), colour, 0.55)
  const t = -thumb * 0.021 * size
  shape.add(limb([t, length * 0.12, 0.004 * size], [t * 1.35, length * 0.5, 0.017 * size], 0.0085 * size, 0.0062 * size, { sides: 6 }).applyMatrix4(basis), colour, 0.55)
}

/**
 * How each pose brings the arms forward (the drawing draws them flat): how far
 * forward (z) the elbow and hand come, which way the fingers point and the palm
 * faces, for the figure's left arm, our right (the other mirrors it).
 */
const REACH = {
  rest: { elbow: -0.012, hand: 0.025, along: null, palm: [-1, 0, 0.15] },
  clap: { elbow: 0.07, hand: 0.27, along: [-0.22, 0.55, 0.8], palm: [-1, 0, 0] },
  posy: { elbow: 0.05, hand: 0.16, along: [-0.55, 0.25, 0.8], palm: [-0.3, 0.7, 0.1], fist: true },
  book: { elbow: 0.07, hand: 0.2, along: [-0.25, 0.75, 0.6], palm: [-1, 0, 0.1] },
  phone: { elbow: 0.13, hand: 0.29, along: [-0.15, 0.85, 0.5], palm: [-1, 0, -0.1] },
  hold: { elbow: 0.05, hand: 0.15, along: [-0.7, 0.1, 0.7], palm: [0, 1, 0] },
}

/** Both arms in a pose (POSES), sleeved or bare, the forearms parts of their own when clapping (clap-1, clap--1, as the drawing names them). */
function arms(shape, { root, pose, sleeve = null, skin, shirt, steps }) {
  const { elbow, hand: grip } = POSES[pose]
  const reach = REACH[pose]
  for (const side of [1, -1]) {
    const s = [side * root[0], root[1], 0]
    const e = [side * elbow[0], elbow[1], reach.elbow]
    const h = [side * grip[0], grip[1], reach.hand]
    const w = sleeve ? [0.042, 0.037, 0.031] : [0.031, 0.026, 0.0195]
    shape.add(limb(s, e, w[0], w[1], { sides: steps(12) }), sleeve ?? skin, sleeve ? 0.78 : 0.55)
    const forearm = () => {
      const n = new Vector3(h[0] - e[0], h[1] - e[1], h[2] - e[2]).normalize()
      const back = (k) => [h[0] - n.x * k, h[1] - n.y * k, h[2] - n.z * k]
      shape.add(limb(e, sleeve ? back(0.02) : h, w[1], w[2], { sides: steps(12) }), sleeve ?? skin, sleeve ? 0.78 : 0.55)
      // A cuff of shirt at the wrist, under the sleeve.
      if (sleeve) shape.add(limb(back(0.006), back(-0.01), 0.019, 0.018, { sides: steps(10) }), shirt, 0.6)
      const along = reach.along ? [side * reach.along[0], reach.along[1], reach.along[2]] : [n.x, n.y, n.z]
      hand(shape, back(sleeve ? -0.012 : -0.004), along, [side * reach.palm[0], reach.palm[1], reach.palm[2]], skin, { fist: reach.fist, thumb: side, steps })
    }
    if (pose === 'clap') shape.part(`clap-${side}`, e, forearm)
    else forearm()
  }
}

/* ── what people hold ────────────────────────────────────────────────────── */

const HELD = {
  /** A posy held at the waist in both hands. */
  posy(shape) {
    shape.add(limb([0, 1.07, 0.19], [0, 0.985, 0.16], 0.013, 0.01, { sides: 7 }), colourOf('green'), 0.7)
    posy(shape, [0, 1.075, 0.205], 0.075, { blooms: 7, leaves: 10, tint: 0.45, seed: 41 })
  },
  /** A small book held open at the chest, its covers to us. */
  book(shape) {
    const cover = colourOf('burgundy')
    const pages = colourOf('cream', 'none')
    for (const side of [-1, 1]) {
      const leaf = block([0, 0.088], [-0.055, 0.055], [-0.002, 0.002], 0.0015)
      leaf.rotateY(side < 0 ? Math.PI - 0.42 : 0.42)
      shape.add(leaf.translate(0, 1.215, 0.225), cover, 0.6)
      const sheaf = block([0.003, 0.083], [-0.052, 0.052], [-0.006, -0.002], 0.001)
      sheaf.rotateY(side < 0 ? Math.PI - 0.42 : 0.42)
      shape.add(sheaf.translate(0, 1.215, 0.225), pages, 0.85)
    }
  },
  /** A phone held up to film, its back to us. */
  phone(shape) {
    shape.add(block([-0.045, 0.045], [1.43, 1.6], [0.296, 0.305], 0.004), colourOf('phone'), 0.32)
    shape.add(ellipsoid([-0.025, 1.575, 0.306], [0.011, 0.011, 0.002], { detail: [10, 6] }), colourOf('ink', 'none'), 0.15)
  },
  /** A toddler on the hip (our right), waving a hand over the crowd. */
  toddler(shape, steps) {
    const skin = colourOf('skin', 'skin')
    const top = colourOf('cream')
    const blond = colourOf('blond', 'hair')
    for (const [x, z] of [[0.165, 0.13], [0.285, 0.05]]) {
      shape.add(limb([x, 1.04, z - 0.03], [x + 0.008, 0.9, z], 0.033, 0.026, { sides: steps(10) }), colourOf('dusty'), 0.8)
      shape.add(ellipsoid([x + 0.008, 0.875, z + 0.02], [0.023, 0.019, 0.037], { detail: [steps(10), steps(7)] }), top, 0.7)
    }
    const body = [[1.05, 0.088, 0.072, 0], [1.16, 0.095, 0.07, 0], [1.25, 0.085, 0.06, 0], [1.29, 0.04, 0.04, 0]]
    shape.add(shell(body, { sides: steps(20), rows: steps(8) }).translate(0.218, 0, 0.08), top, 0.8)
    shape.add(limb([0.15, 1.24, 0.06], [0.09, 1.31, 0.02], 0.02, 0.017, { sides: steps(8) }), top, 0.8)
    const h = head(shape, { centre: [0.218, 1.355, 0.085], r: [0.066, 0.072], skin, brow: blond.clone().multiplyScalar(0.7), smile: 0.8, steps })
    hair(shape, h, 'short', blond, { steps })
    shape.part('wave', [0.29, 1.25, 0.08], () => {
      shape.add(limb([0.29, 1.25, 0.08], [0.37, 1.36, 0.1], 0.022, 0.019, { sides: steps(8) }), top, 0.8)
      shape.add(limb([0.37, 1.36, 0.1], [0.39, 1.45, 0.11], 0.017, 0.014, { sides: steps(8) }), skin, 0.55)
      hand(shape, [0.391, 1.452, 0.11], [0.05, 1, 0.1], [0, 0, 1], skin, { thumb: -1, size: 0.55, steps })
    })
  },
}

/* ── standing, from the front ────────────────────────────────────────────── */

/** A dress's neckline, round from the front (0) to the back (π): a V, the straps over the shoulders, under the arms, and lower at the back. */
function neckline(angle) {
  const t = fromFront(angle)
  if (t < 0.9) return lerp(1.318, 1.428, t / 0.9)
  if (t < 1.2) return 1.428
  if (t < 1.95) return 1.428 - 0.1 * Math.sin(((t - 1.2) / 0.75) * Math.PI)
  return lerp(1.428, 1.37, (t - 1.95) / (Math.PI - 1.95))
}

/** Bare shoulders and neck above a dress. */
const SHOULDERS = [[1.22, 0.125, 0.098, 0.008], [1.3, 0.142, 0.104, 0.01], [1.36, 0.16, 0.094, 0], [1.405, 0.15, 0.074, -0.01], [1.43, 0.09, 0.058, -0.01], [1.445, 0.04, 0.044, -0.006], [1.53, 0.03, 0.036, -0.004]]

/** A suit's jacket, as the drawing outlines it, from its hem up to its collar. */
const JACKET = [[0.78, 0.168, 0.118, 0.004], [0.9, 0.166, 0.112, 0.004], [1.05, 0.168, 0.108, 0.01], [1.2, 0.19, 0.118, 0.012], [1.3, 0.2, 0.117, 0.008], [1.39, 0.205, 0.104, 0], [1.43, 0.185, 0.086, -0.01], [1.462, 0.1, 0.066, -0.01], [1.478, 0.046, 0.05, -0.006]]

/**
 * A suit from the front: trousers and shoes, the jacket (`jacket`: its
 * outline), the shirt and tie in its V between the lapels, buttoned. Built
 * about its own middle and moved `dx` across (the groom stands beside the
 * bride).
 */
function suit(shape, { cloth, tie, steps, jacket = JACKET, legs, v = [0.038, 1.476, 1.27], lapel, collar = 1.465, dx = 0 }) {
  const shirt = colourOf('gown', 'none').multiplyScalar(0.92)
  const trousers = cloth.clone().multiplyScalar(0.96)
  const add = (geometry, colour, rough) => shape.add(geometry.translate(dx, 0, 0), colour, rough)
  for (const [[x0, y0, z0], [x1, y1, z1], [x2, , z2], [r0, r1, r2]] of legs) {
    add(limb([x0, y0, z0], [x1, y1, z1], r0, r1, { sides: steps(12) }), trousers, 0.8)
    add(limb([x1, y1, z1], [x2, 0.075, z2], r1, r2, { sides: steps(12) }), trousers, 0.8)
    add(ellipsoid([x2, 0.04, z2 + 0.04], [0.047, 0.04, 0.125], { detail: [steps(14), steps(9)], cut: -0.036 }), SOLE, 0.35)
  }
  add(ellipsoid([0, 0.89, 0], [0.155, 0.09, 0.1], { detail: [steps(16), steps(10)] }), trousers, 0.8)
  add(shell(jacket, { sides: steps(36), rows: steps(22) }), cloth, 0.8)
  const [half, top, point] = v
  const edgeAt = (y) => (y > point ? half * ((y - point) / (top - point)) : 0)
  // The shirt in the V, and the tie down it.
  add(surface(6, steps(10), (u, w) => {
    const y = lerp(top, point, w)
    const x = (u - 0.5) * 2 * edgeAt(y)
    return [x, y, frontOf(jacket, x, y) + 0.002]
  }), shirt, 0.6)
  add(turned([[0.041, 0], [0.0415, 0.026]], { sides: steps(16), at: [0, collar, frontOf(jacket, 0, collar) - 0.045] }), shirt, 0.6)
  add(surface(3, steps(8), (u, w) => {
    const y = lerp(top - 0.01, point + 0.005, w)
    const width = w < 0.82 ? lerp(0.012, 0.017, w / 0.82) : lerp(0.017, 0, (w - 0.82) / 0.18)
    const x = (u - 0.5) * 2 * width
    return [x, y, frontOf(jacket, x, y) + 0.005 + 0.002 * (1 - Math.abs(u - 0.5) * 2)]
  }), tie, 0.5)
  add(ellipsoid([0, top - 0.017, frontOf(jacket, 0, top - 0.017) + 0.007], [0.012, 0.01, 0.006], { detail: [8, 6] }), tie, 0.5)
  // The lapels, rolled back from the V to the line the drawing draws, down to the top button.
  for (const side of [-1, 1]) {
    add(surface(3, steps(12), (u, w) => {
      const [ox, y] = pathAt(lapel, w)
      const x = side * lerp(edgeAt(y), ox, u)
      return [x, y, frontOf(jacket, x, y) + 0.003 + 0.004 * (1 - u)]
    }), cloth.clone().multiplyScalar(0.9), 0.7)
  }
  const button = lapel[lapel.length - 1][1] - 0.04
  add(ellipsoid([0, button, frontOf(jacket, 0, button) + 0.002], [0.008, 0.008, 0.004], { detail: [8, 6] }), cloth.clone().multiplyScalar(0.45), 0.4)
}

function standingModel(look, steps) {
  const shape = figure()
  const skin = colourOf('skin', 'skin')
  const cloth = colourOf(look.outfit)
  const hairColour = colourOf(look.hairColor, 'hair')
  const shirt = colourOf('gown', 'none').multiplyScalar(0.92)
  const { dress, hem } = look
  if (dress) {
    const hemW = 0.17 + (0.92 - hem) * 0.16
    const gown = [[hem, hemW, hemW * 0.8, 0], [(0.92 + hem) / 2, hemW * 0.76, hemW * 0.63, -0.004], [0.92, 0.15, 0.114, -0.006], [1.06, 0.114, 0.094, 0.006], [1.2, 0.134, 0.106, 0.012], [1.33, 0.15, 0.116, 0.012], [1.41, 0.13, 0.082, -0.004], [1.435, 0.1, 0.066, -0.008]]
    shape.add(shell(SHOULDERS, { sides: steps(28), rows: steps(10) }), skin, 0.55)
    const folds = (a, y) => 1 + (0.032 * Math.sin(a * 8 + 0.4) + 0.014 * Math.sin(a * 13 + 1.7)) * smoothstep(0.95, hem, y)
    shape.add(shell(gown, { sides: steps(40), rows: steps(30), top: neckline, swell: folds }), cloth, 0.74)
    if (hem > 0.12) {
      for (const side of [-1, 1]) {
        shape.add(limb([side * 0.056, hem + 0.05, 0], [side * 0.055, 0.09, 0.004], 0.031, 0.021, { sides: steps(10) }), skin, 0.55)
        shape.add(ellipsoid([side * 0.056, 0.034, 0.03], [0.028, 0.032, 0.082], { detail: [steps(12), steps(8)], cut: -0.03 }), colourOf('beige'), 0.4)
      }
    }
  } else {
    suit(shape, {
      cloth,
      tie: colourOf(look.tie),
      steps,
      legs: [-1, 1].map((side) => [[side * 0.084, 0.93, 0], [side * 0.099, 0.5, 0.005], [side * 0.096, 0.075, 0], [0.076, 0.058, 0.045]]),
      lapel: [[0.042, 1.476], [0.082, 1.39], [0.058, 1.28], [0, 1.12]],
    })
    shape.add(limb([0, 1.45, -0.008], [0, 1.545, 0], 0.036, 0.034, { sides: steps(12) }), skin, 0.55)
  }
  const centre = dress ? [0, 1.585, 0.006] : [0, 1.6, 0.004]
  const h = head(shape, { centre, r: dress ? [0.072, 0.098] : [0.077, 0.103], skin, brow: hairColour.clone().multiplyScalar(0.65), smile: 0.5, steps })
  hair(shape, h, look.hair, hairColour, { steps })
  if (look.hat) fedora(shape, { base: [0, FEDORA.brim[0][1], 0.004], colour: colourOf('hat'), band: colourOf('suit'), steps })
  arms(shape, { root: dress ? [0.145, 1.395] : [0.172, 1.405], pose: look.pose, sleeve: dress ? null : cloth, skin, shirt, steps })
  if (look.holding) HELD[look.holding](shape, steps)
  return shape
}

/* ── seated, from behind ─────────────────────────────────────────────────── */

/**
 * A guest seated, from behind (they face away, −z): their back and shoulders
 * above the chair, their arms, their legs under it, their head and hair; the
 * head a part of its own if they turn it now and then (`tilt`).
 */
function seatedModel(look, steps) {
  const shape = figure()
  const skin = colourOf('skin', 'skin')
  const cloth = colourOf(look.outfit)
  const hairColour = colourOf(look.hairColor, 'hair')
  const woman = look.narrow
  const w = woman ? 0.86 : 1
  const torso = [[0.47, 0.15 * w, 0.1, -0.05], [0.62, 0.145 * w, 0.095, -0.04], [0.8, 0.152 * w, 0.098, -0.035], [0.95, 0.165 * w, 0.1, -0.035], [1.03, 0.16 * w, 0.09, -0.04], [1.075, 0.09 * w, 0.065, -0.04], [1.1, 0.045, 0.048, -0.035]]
  shape.add(shell(torso, { sides: steps(28), rows: steps(14) }), cloth, 0.8)
  for (const side of [-1, 1]) {
    shape.add(limb([side * 0.165 * w, 1.0, -0.035], [side * 0.185 * w, 0.76, -0.05], 0.042 * w, 0.037 * w, { sides: steps(10) }), cloth, 0.8)
    shape.add(limb([side * 0.185 * w, 0.76, -0.05], [side * 0.11, 0.6, -0.3], 0.037 * w, 0.03, { sides: steps(10) }), cloth, 0.8)
    hand(shape, [side * 0.105, 0.595, -0.315], [-side * 0.3, -0.2, -0.9], [0, -1, 0], skin, { thumb: -side, steps })
    shape.add(limb([side * 0.085, 0.5, -0.05], [side * 0.095, 0.52, -0.42], 0.075 * w, 0.058 * w, { sides: steps(10) }), cloth, 0.8)
    shape.add(limb([side * 0.095, 0.5, -0.44], [side * 0.095, 0.09, -0.42], 0.05 * w, 0.038 * w, { sides: steps(10) }), woman ? skin : cloth, woman ? 0.55 : 0.8)
    shape.add(ellipsoid([side * 0.095, 0.035, -0.47], [0.042 * w, 0.034, 0.115], { detail: [steps(12), steps(8)], cut: -0.03 }), woman ? colourOf('beige') : SOLE, 0.4)
  }
  if (!woman) shape.add(turned([[0.046, 0], [0.047, 0.022]], { sides: steps(14), at: [0, 1.085, -0.036] }), colourOf('gown', 'none').multiplyScalar(0.92), 0.6)
  const top = () => {
    shape.add(limb([0, 1.08, -0.035], [0, 1.18, -0.02], 0.031, 0.03, { sides: steps(10) }), skin, 0.55)
    const h = head(shape, { centre: [0, 1.24, -0.012], r: [0.074, 0.098], away: true, skin, steps })
    hair(shape, h, look.hair, hairColour, { steps, away: true })
    if (look.sunhat) sunhat(shape, { base: [0, 1.305, -0.012], colour: colourOf('cream', 'none'), band: colourOf('blush'), steps })
  }
  if (look.tilt) shape.part('head', [0, 1.1, -0.03], top)
  else top()
  return shape
}

/* ── the bride and groom, celebrating ────────────────────────────────────── */

/** Her bodice: strapless, a sweetheart neckline at its top (two rounds and a dip between), lower at the back. */
function sweetheart(angle) {
  const t = Math.abs(Math.sin(angle))
  const bump = t < 0.7 ? Math.sin((t / 0.7) * (Math.PI / 2)) : Math.cos(((t - 0.7) / 0.3) * (Math.PI / 2))
  return lerp(1.268, 1.262 + 0.04 * bump, smoothstep(0.1, 0.6, Math.cos(angle)))
}

const BODICE = [[1.01, 0.112, 0.09, 0.005], [1.06, 0.118, 0.094, 0.006], [1.16, 0.137, 0.108, 0.012], [1.24, 0.149, 0.118, 0.016], [1.31, 0.152, 0.11, 0.01]]
/** The groom's jacket, as the drawing outlines it: he is drawn in his own metres, broader than a guest. */
const GROOM_JACKET = [[0.77, 0.188, 0.125, 0.005], [0.9, 0.188, 0.12, 0.005], [1.05, 0.192, 0.118, 0.01], [1.25, 0.216, 0.128, 0.012], [1.38, 0.226, 0.12, 0.005], [1.44, 0.226, 0.105, 0], [1.5, 0.205, 0.085, -0.01], [1.535, 0.1, 0.065, -0.01], [1.55, 0.045, 0.05, -0.005]]
const BRIDE_SHOULDERS = [[1.2, 0.13, 0.098, 0.01], [1.28, 0.16, 0.1, 0.008], [1.325, 0.178, 0.088, 0], [1.355, 0.165, 0.075, -0.008], [1.378, 0.1, 0.06, -0.01], [1.4, 0.04, 0.042, -0.008], [1.47, 0.033, 0.038, -0.004]]

/**
 * The bride and groom coming back down the aisle, just married (the drawing's
 * celebratingCouple): she at the origin, her bouquet held high and laughing,
 * her veil streaming out behind; he `apart` to her left (our right) in a
 * charcoal suit and fedora, punching the air; their other hands joined.
 */
function celebratingModel(steps, apart = 0.72) {
  const shape = figure()
  const skin = colourOf('skin', 'skin')
  const satin = colourOf('gown', 'none').multiplyScalar(0.93)
  const suitColour = colourOf('suit')
  const shirt = colourOf('gown', 'none').multiplyScalar(0.92)
  const brown = colourOf('brown', 'hair')
  const dark = colourOf('dark', 'hair')

  // Her veil, pinned at the crown and streaming out behind her to our left on the breeze.
  shape.part('veil', [-0.02, 1.62, -0.09], () => {
    const top = [[0.01, 1.64], [-0.14, 1.675], [-0.36, 1.645], [-0.58, 1.54], [-0.76, 1.36], [-0.89, 1.13], [-0.96, 0.92]]
    const under = [[-0.07, 1.52], [-0.16, 1.43], [-0.3, 1.33], [-0.47, 1.22], [-0.64, 1.1], [-0.79, 0.98], [-0.9, 0.9]]
    shape.add(surface(steps(10), steps(28), (u, v) => {
      const [x0, y0] = pathAt(top, v)
      const [x1, y1] = pathAt(under, v)
      const billow = Math.sin(Math.min(1, v * 1.1) * Math.PI)
      return [lerp(x0, x1, u), lerp(y0, y1, u), -0.105 - 0.3 * billow * (0.7 + 0.3 * u) - 0.1 * v + 0.02 * Math.sin(u * 5.5 + v * 8)]
    }), colourOf('veil', 'none'), 0.9)
  }, { sheer: true })

  // Her skirt, swishing as she walks: an A-line to the grass, its folds falling from the waist, trailing a little behind.
  shape.part('skirt', [0, 1.03, 0], () => {
    const skirt = [[0.01, 0.45, 0.52, -0.13], [0.18, 0.39, 0.4, -0.07], [0.42, 0.3, 0.29, -0.035], [0.66, 0.215, 0.2, -0.014], [0.88, 0.152, 0.132, -0.002], [1.04, 0.112, 0.092, 0.004]]
    const folds = (a, y) => 1 + (0.042 * Math.sin(a * 7 + 0.6) + 0.022 * Math.sin(a * 12 + 2.1) + 0.012 * Math.sin(a * 19 + 0.3)) * smoothstep(1.0, 0.05, y) ** 1.2
    const hemAt = (a) => 0.005 + 0.016 * Math.max(0, Math.cos(a)) * (0.5 + 0.5 * Math.sin(a * 3 + 0.8))
    shape.add(shell(skirt, { sides: steps(56), rows: steps(30), bottom: hemAt, swell: folds }), satin, 0.42)
  })

  shape.add(shell(BRIDE_SHOULDERS, { sides: steps(28), rows: steps(10) }), skin, 0.55)
  shape.add(shell(BODICE, { sides: steps(36), rows: steps(12), top: sweetheart }), satin, 0.42)
  const h = head(shape, { centre: [-0.004, 1.538, 0.004], r: [0.08, 0.106], tilt: 0.12, lift: 0.2, skin, brow: brown.clone().multiplyScalar(0.7), laugh: true, steps })
  hair(shape, h, 'updo', brown, { steps })
  // Her other arm, down to his hand.
  shape.add(limb([0.168, 1.335, 0], [0.24, 1.1, 0.02], 0.034, 0.028, { sides: steps(12) }), skin, 0.55)
  shape.add(limb([0.24, 1.1, 0.02], [0.312, 0.925, 0.06], 0.027, 0.021, { sides: steps(12) }), skin, 0.55)
  hand(shape, [0.314, 0.922, 0.062], [0.35, -0.7, 0.4], [0.3, 0, 1], skin, { thumb: 1, steps })

  // The bouquet held high: the arm turns at the shoulder as she waves it.
  shape.part('bouquet', [-0.168, 1.335, 0], () => {
    shape.add(limb([-0.168, 1.335, 0], [-0.3, 1.565, 0.05], 0.034, 0.027, { sides: steps(12) }), skin, 0.55)
    shape.add(limb([-0.3, 1.565, 0.05], [-0.292, 1.8, 0.05], 0.027, 0.021, { sides: steps(12) }), skin, 0.55)
    hand(shape, [-0.292, 1.8, 0.05], [0, 1, 0.1], [1, 0, 0.2], skin, { fist: true, thumb: -1, steps })
    shape.add(limb([-0.293, 1.9, 0.055], [-0.29, 1.79, 0.05], 0.016, 0.012, { sides: 7 }), colourOf('green'), 0.7)
    // Ribbons trailing from her hand.
    for (const [points, tone] of [[[[-0.29, 1.82, 0.07], [-0.27, 1.74, 0.075], [-0.252, 1.66, 0.07], [-0.262, 1.6, 0.06]], colourOf('blush')], [[[-0.296, 1.82, 0.065], [-0.318, 1.73, 0.06], [-0.33, 1.66, 0.05]], colourOf('gown', 'none')]]) {
      shape.add(surface(1, steps(10), (u, v) => {
        const [x, y, z] = pathAt(points, v)
        return [x + (u - 0.5) * 0.012, y, z + 0.004 * Math.sin(v * 9)]
      }, { both: true, thickness: 0.0008 }), tone, 0.5)
    }
    posy(shape, [-0.302, 1.935, 0.06], 0.1, { blooms: 10, leaves: 14, tint: 0.4, seed: 77 })
  })

  // Him, beside her: drawn from his feet up.
  const at = (x) => x + apart
  suit(shape, {
    cloth: suitColour,
    tie: suitColour.clone().multiplyScalar(0.8),
    steps,
    dx: apart,
    jacket: GROOM_JACKET,
    legs: [
      [[-0.083, 0.93, -0.02], [-0.105, 0.52, -0.04], [-0.105, 0.075, -0.06], [0.075, 0.06, 0.047]],
      [[0.082, 0.93, 0.02], [0.103, 0.5, 0.08], [0.117, 0.075, 0.1], [0.075, 0.053, 0.045]],
    ],
    v: [0.043, 1.548, 1.3],
    lapel: [[0.046, 1.548], [0.088, 1.44], [0.062, 1.3], [0, 1.13]],
    collar: 1.535,
  })
  shape.add(limb([at(0), 1.53, -0.01], [at(0), 1.61, 0], 0.038, 0.036, { sides: steps(12) }), skin, 0.55)
  const g = head(shape, { centre: [at(0), 1.668, 0.006], r: [0.086, 0.112], skin, brow: dark.clone().multiplyScalar(0.8), smile: 1, steps })
  hair(shape, g, 'short', dark, { steps })
  fedora(shape, { base: [at(-0.002), 1.75, 0.006], size: 1.06, colour: colourOf('hat'), band: suitColour, steps })
  // A pocket square and a buttonhole posy.
  shape.add(surface(1, 1, (u, v) => {
    const x = lerp(0.088, 0.128, u)
    const y = lerp(1.398, 1.372, v * (1 - u * 0.4))
    return [at(x), y, frontOf(GROOM_JACKET, x, y) + 0.003]
  }), shirt, 0.6)
  posy(shape, [at(0.07), 1.44, frontOf(GROOM_JACKET, 0.07, 1.44) + 0.012], 0.026, { blooms: 2, leaves: 3, tint: 0.6, seed: 91 })
  // His arm down to her hand, his hand closing over hers.
  shape.add(limb([at(-0.205), 1.475, 0], [at(-0.292), 1.19, 0.02], 0.05, 0.044, { sides: steps(12) }), suitColour, 0.8)
  shape.add(limb([at(-0.292), 1.19, 0.02], [at(-0.36), 0.985, 0.055], 0.044, 0.036, { sides: steps(12) }), suitColour, 0.8)
  shape.add(limb([at(-0.364), 0.975, 0.058], [at(-0.378), 0.945, 0.062], 0.024, 0.022, { sides: steps(10) }), shirt, 0.6)
  hand(shape, [at(-0.38), 0.942, 0.066], [-0.35, -0.75, 0.25], [-0.3, 0, 1], skin, { thumb: -1, steps })

  // His fist punched up into the air, pumping.
  shape.part('fist', [at(0.205), 1.475, 0], () => {
    shape.add(limb([at(0.205), 1.475, 0], [at(0.372), 1.665, 0.06], 0.05, 0.044, { sides: steps(12) }), suitColour, 0.8)
    shape.add(limb([at(0.372), 1.665, 0.06], [at(0.384), 1.875, 0.05], 0.044, 0.038, { sides: steps(12) }), suitColour, 0.8)
    shape.add(limb([at(0.385), 1.885, 0.05], [at(0.386), 1.912, 0.05], 0.026, 0.025, { sides: steps(10) }), shirt, 0.6)
    hand(shape, [at(0.386), 1.91, 0.05], [0, 1, 0], [-1, 0, 0.3], skin, { fist: true, thumb: 1, steps })
  })
  return shape
}

/* ── the bride and groom, from behind ────────────────────────────────────── */

/**
 * The bride and groom from behind, at the arbour (the drawing's
 * coupleFromBehind): for the vows a step apart holding hands, each leaning in
 * now and then (him, her); in an embrace close, his arm round her waist and her
 * head on his shoulder. Her veil falls from her hair over her back to the
 * train spread on the grass towards us; the breeze lifts it.
 */
function behindModel(look, steps) {
  const embrace = look.embrace
  const apart = embrace ? 0.4 : 0.56
  const shape = figure()
  const skin = colourOf('skin', 'skin')
  const satin = colourOf('gown', 'none').multiplyScalar(0.93)
  const suitColour = colourOf('suit')
  const brown = colourOf('brown', 'hair')
  const dark = colourOf('dark', 'hair')
  const at = (x) => x + apart
  const lean = !embrace

  // Him: trousers and heels, the back of his jacket, his head and fedora.
  for (const side of [-1, 1]) {
    shape.add(limb([at(side * 0.085), 0.93, 0], [at(side * 0.092), 0.5, 0], 0.075, 0.058, { sides: steps(12) }), suitColour, 0.8)
    shape.add(limb([at(side * 0.092), 0.5, 0], [at(side * 0.09), 0.075, 0], 0.058, 0.045, { sides: steps(12) }), suitColour, 0.8)
    shape.add(ellipsoid([at(side * 0.09), 0.04, -0.04], [0.047, 0.04, 0.125], { detail: [steps(14), steps(9)], cut: -0.036 }), SOLE, 0.35)
  }
  shape.add(ellipsoid([at(0), 0.89, 0], [0.155, 0.09, 0.1], { detail: [steps(16), steps(10)] }), suitColour, 0.8)
  const upper = () => {
    const jacket = [[0.78, 0.17, 0.115, 0], [1.04, 0.17, 0.108, 0], [1.2, 0.19, 0.118, 0], [1.38, 0.205, 0.108, 0], [1.45, 0.19, 0.085, 0], [1.48, 0.08, 0.06, 0], [1.49, 0.045, 0.05, 0]]
    shape.add(shell(jacket, { sides: steps(36), rows: steps(20) }).translate(at(0), 0, 0), suitColour, 0.8)
    // The seam down the middle of his back.
    shape.add(surface(1, steps(12), (u, v) => {
      const y = lerp(1.46, 0.96, v)
      return [at((u - 0.5) * 0.004), y, frontOf(jacket, 0, y) + 0.0012]
    }), suitColour.clone().multiplyScalar(0.6), 0.8)
    shape.add(limb([at(0.17), 1.41, 0], [at(0.2), 1.12, -0.01], 0.04, 0.036, { sides: steps(12) }), suitColour, 0.8)
    shape.add(limb([at(0.2), 1.12, -0.01], [at(0.21), 0.89, 0], 0.036, 0.032, { sides: steps(12) }), suitColour, 0.8)
    hand(shape, [at(0.211), 0.87, 0], [0.02, -1, 0], [-1, 0, 0], skin, { thumb: -1, steps })
    shape.add(limb([at(0), 1.46, 0], [at(0), 1.56, -0.01], 0.036, 0.034, { sides: steps(12) }), skin, 0.55)
    shape.add(turned([[0.042, 0], [0.043, 0.02]], { sides: steps(14), at: [at(0), 1.47, -0.002] }), colourOf('gown', 'none').multiplyScalar(0.92), 0.6)
    const hx = embrace ? -0.012 : -0.008
    const g = head(shape, { centre: [at(hx), 1.62, -0.01], r: [0.078, 0.104], away: true, skin, steps })
    hair(shape, g, 'short', dark, { steps, away: true })
    fedora(shape, { base: [at(hx - 0.002), FEDORA.brim[0][1] + 0.02, -0.01], colour: colourOf('hat'), band: suitColour, steps, turn: new Matrix4().makeRotationY(Math.PI) })
    if (lean) {
      // His hand reaching for hers.
      shape.add(limb([at(-0.17), 1.41, 0], [at(-0.21), 1.12, -0.02], 0.04, 0.036, { sides: steps(12) }), suitColour, 0.8)
      shape.add(limb([at(-0.21), 1.12, -0.02], [at(-0.255), 0.985, -0.04], 0.036, 0.032, { sides: steps(12) }), suitColour, 0.8)
    }
  }
  if (lean) shape.part('him', [at(0), 0.95, 0], upper)
  else upper()

  // Her: the long skirt and its train spread on the grass towards us.
  const skirt = [[0.004, 0.45, 0.72, 0.37], [0.06, 0.36, 0.46, 0.14], [0.3, 0.26, 0.26, 0.03], [0.7, 0.17, 0.15, 0.005], [1.03, 0.115, 0.09, 0]]
  const folds = (a, y) => 1 + (0.04 * Math.sin(a * 6 + 0.3) + 0.018 * Math.sin(a * 11 + 1.9)) * smoothstep(1.0, 0.1, y)
  shape.add(shell(skirt, { sides: steps(56), rows: steps(30), swell: folds }), satin, 0.42)
  const headX = embrace ? 0.05 : 0.01
  const herUpper = () => {
    shape.add(shell(BRIDE_SHOULDERS.map(([y, rx, rz, cz]) => [y, rx * 0.95, rz, -cz]), { sides: steps(28), rows: steps(10) }), skin, 0.55)
    const bodice = [[1.01, 0.115, 0.09, 0], [1.16, 0.135, 0.105, 0], [1.24, 0.147, 0.11, -0.004], [1.3, 0.15, 0.104, -0.004]]
    shape.add(shell(bodice, { sides: steps(36), rows: steps(12), top: (a) => 1.29 - 0.012 * Math.max(0, Math.cos(a)) }), satin, 0.42)
    // The lacing down the back of her bodice.
    for (let y = 1.24; y > 1.05; y -= 0.04) {
      const z = frontOf(bodice, 0, y) + 0.0015
      for (const side of [-1, 1]) shape.add(limb([-0.009 * side, y + 0.012, z], [0.009 * side, y - 0.012, z], 0.0018, 0.0018, { sides: 4 }), satin.clone().multiplyScalar(0.8), 0.5)
    }
    if (!embrace) {
      shape.add(limb([-0.15, 1.33, 0], [-0.19, 1.12, -0.01], 0.028, 0.024, { sides: steps(10) }), skin, 0.55)
      shape.add(limb([-0.19, 1.12, -0.01], [-0.2, 0.91, 0], 0.024, 0.019, { sides: steps(10) }), skin, 0.55)
      hand(shape, [-0.2, 0.9, 0], [0, -1, 0], [1, 0, 0], skin, { thumb: 1, steps })
    }
    shape.add(limb([0.15, 1.33, 0], [0.2, 1.13, -0.01], 0.028, 0.024, { sides: steps(10) }), skin, 0.55)
    shape.add(limb([0.2, 1.13, -0.01], embrace ? [0.3, 1.08, -0.06] : [0.29, 0.97, -0.01], 0.024, 0.019, { sides: steps(10) }), skin, 0.55)
    shape.add(limb([0, 1.4, 0], [headX * 0.6, 1.5, 0], 0.03, 0.029, { sides: steps(10) }), skin, 0.55)
    const h = head(shape, { centre: [headX, 1.54, 0], r: [0.073, 0.098], tilt: embrace ? -0.32 : 0, away: true, skin, steps })
    hair(shape, h, 'chignon', brown, { steps, away: true })
    // The veil, from her hair to the grass, over her back and onto the train; the breeze lifts it.
    const veil = () => {
      const left = embrace ? [[headX - 0.04, 1.57], [-0.12, 1.4], [-0.24, 1.0], [-0.36, 0.5], [-0.5, 0.06]] : [[headX - 0.04, 1.57], [-0.15, 1.38], [-0.22, 1.0], [-0.3, 0.45], [-0.38, 0.06]]
      const right = embrace ? [[headX + 0.04, 1.57], [0.12, 1.4], [0.17, 1.0], [0.2, 0.4], [0.2, 0.06]] : [[headX + 0.04, 1.57], [0.15, 1.38], [0.2, 1.0], [0.26, 0.45], [0.35, 0.06]]
      const backAt = (y) => (y > 1.03 ? 0.105 : frontOf(skirt, 0, y) + 0.012)
      // How high the train lies, `z` towards us (it slopes down from where the skirt meets the grass to its end).
      const trainAt = (z) => 0.004 + clamp((1.09 - z) / 0.49, 0, 1) * 0.056 + 0.008
      shape.add(surface(steps(12), steps(30), (u, v) => {
        const fall = Math.min(1, v / 0.86)
        const [lx, ly] = pathAt(left, fall)
        const [rx, ry] = pathAt(right, fall)
        const x = lerp(lx, rx, u)
        let y = lerp(ly, ry, u)
        let z = backAt(y) + 0.012 + 0.022 * Math.sin(u * Math.PI) + 0.006 * Math.sin(u * 7 + v * 5)
        if (v > 0.86) {
          // Lying on the train, towards us.
          const on = (v - 0.86) / 0.14
          z += on * (0.2 + 0.06 * Math.sin(u * Math.PI))
          y = lerp(y, trainAt(z), Math.min(1, on * 3))
        }
        return [x, y, z]
      }), colourOf('veil', 'none'), 0.9)
    }
    shape.part('veil', [headX, 1.56, 0.08], veil, { sheer: true })
  }
  if (lean) shape.part('her', [0, 1.0, 0], herUpper)
  else herUpper()

  // Their hands joined between them (vows), or his arm round her waist (embrace).
  if (embrace) {
    shape.add(limb([at(-0.17), 1.41, 0], [at(-0.24), 1.17, 0.03], 0.04, 0.036, { sides: steps(12) }), suitColour, 0.8)
    shape.add(limb([at(-0.24), 1.17, 0.03], [at(-0.47), 1.08, 0.06], 0.036, 0.032, { sides: steps(12) }), suitColour, 0.8)
    hand(shape, [at(-0.48), 1.08, 0.065], [-1, 0, -0.3], [0, 0, -1], skin, { thumb: 1, steps })
  } else {
    hand(shape, [0.3, 0.965, -0.015], [0.4, -0.8, -0.1], [0, 0, -1], skin, { thumb: 1, steps })
  }
  return shape
}

/* ── lanterns ────────────────────────────────────────────────────────────── */

/**
 * A lantern on the grass (LANTERN): its frame of dark metal (a base, posts at
 * its corners, a bar across and down each face), its roof and ring, the candle
 * inside and the glass about it (a part of its own, `sheer`).
 */
function lanternModel(steps) {
  const shape = figure()
  const metal = colourOf('suit').multiplyScalar(0.62)
  const { glass, roof, ring, candle } = LANTERN
  const g = glass.half
  shape.add(block([-g - 0.008, g + 0.008], [0, glass.from], [-g - 0.008, g + 0.008], 0.003), metal, 0.45)
  shape.add(block([-g - 0.006, g + 0.006], [glass.to - 0.006, glass.to + 0.002], [-g - 0.006, g + 0.006], 0.002), metal, 0.45)
  for (const cx of [-g, g]) for (const cz of [-g, g]) shape.add(limb([cx, glass.from, cz], [cx, glass.to, cz], 0.0045, 0.0045, { sides: 6 }), metal, 0.45)
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const across = (k) => [nx * g + nz * k, glass.bar, nz * g + nx * k]
    shape.add(limb(across(-g), across(g), 0.0028, 0.0028, { sides: 5 }), metal, 0.45)
    shape.add(limb([nx * g, glass.from, nz * g], [nx * g, glass.to, nz * g], 0.0024, 0.0024, { sides: 5 }), metal, 0.45)
  }
  // The roof: four faces rising to its top.
  const [eave, peak] = roof.half
  for (let k = 0; k < 4; k += 1) {
    const turn = new Matrix4().makeRotationY((k * Math.PI) / 2)
    shape.add(surface(1, 1, (u, v) => [lerp(-1, 1, u) * lerp(eave, peak, v), lerp(roof.from, roof.to, v), lerp(eave, peak, v)]).applyMatrix4(turn), metal, 0.45)
  }
  shape.add(block([-peak, peak], [roof.to - 0.003, roof.to + 0.004], [-peak, peak], 0.002), metal, 0.45)
  const hoop = new TorusGeometry(ring.r, 0.0035, 6, steps(18))
  hoop.deleteAttribute('uv')
  shape.add(hoop.translate(0, ring.h, 0), metal, 0.45)
  shape.add(turned([[0.0005, 0], [candle.half, 0], [candle.half, candle.to - candle.from], [0.0005, candle.to - candle.from + 0.002]], { sides: steps(12), at: [0, candle.from, 0] }), colourOf('cream', 'none'), 0.6)
  shape.add(limb([0, candle.to, 0], [0, candle.to + 0.008, 0], 0.0012, 0.0008, { sides: 4 }), colourOf('ink', 'none'), 0.8)
  shape.part('glass', [0, glass.bar, 0], () => {
    for (let k = 0; k < 4; k += 1) {
      const turn = new Matrix4().makeRotationY((k * Math.PI) / 2)
      shape.add(surface(1, 1, (u, v) => [lerp(-g, g, u), lerp(glass.from, glass.to - 0.004, v), g * 0.98]).applyMatrix4(turn), colourOf('glass', 'none'), 0.08)
    }
  }, { sheer: true })
  return shape
}

/* ── anyone ──────────────────────────────────────────────────────────────── */

/**
 * The model of someone (or a lantern) from their `look`, at a level of detail
 * (1: the most): its pieces (weddingBody.js figure), and whether they face
 * away from us.
 */
export function modelOf(look, detail = 1) {
  const steps = stepsOf(detail)
  if (look.kind === 'standing') return { shape: standingModel(look, steps), away: false }
  if (look.kind === 'seated') return { shape: seatedModel(look, steps), away: true }
  if (look.kind === 'celebrating') return { shape: celebratingModel(steps), away: false }
  if (look.kind === 'behind') return { shape: behindModel(look, steps), away: true }
  if (look.kind === 'lantern') return { shape: lanternModel(steps), away: false }
  throw new Error(`Nobody to model for a look of kind ${look.kind}`)
}

