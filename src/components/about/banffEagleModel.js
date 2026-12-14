/**
 * The bald eagle of the Banff sketch, as a model in three dimensions: a body,
 * wings jointed at the shoulder and the wrist that beat, soar and fold away
 * against its sides, the fingered primaries of its wingtips, a tail it fans
 * and closes, its white head and yellow bill, and legs that reach down, stand
 * and grip. It is drawn each frame as it is seen, part by part, far to near.
 * How it flies is elsewhere: over the range in banffEagle.js, and down onto
 * the page in banffPerch.js.
 *
 * The model is in metres: x forward, y to the eagle's left, z up. The world
 * it flies in is X across, Y up, Z away from us, in whatever units it is
 * drawn in: the drawing's own over the range (as they are at the picture
 * plane, Y from eye level), the page's pixels over the page.
 */
import { circle, clamp, lerp, smooth } from './banffRig'
import { DARK, VIEW_W } from './banffScene'
import { add, cross, DEG, dot, frameOf, hull, outline, place, strand, sub, times, turn, unit, UP } from './banffSpace'

/* ── the bird ────────────────────────────────────────────────────────────── */

/** Where each wing joins the body, and how far out along it the wrist is. */
const SHOULDER = [0, 0.06, 0.03]
const WRIST = 0.4
/**
 * A wing laid flat, seen from above: `u` out along it from the shoulder, `v`
 * forward of the line through its joints. The leading edge from the body to
 * the first of the fingers; the trailing edge from the hand's inner primaries
 * back in to the body.
 */
const LEADING = [
  [0, 0.105], [0.1, 0.117], [0.2, 0.122], [0.3, 0.12], [0.4, 0.112], [0.48, 0.1], [0.56, 0.08],
]
const TRAILING = [
  [0.6, -0.235], [0.5, -0.245], [0.4, -0.25], [0.3, -0.265], [0.2, -0.275], [0.1, -0.275], [0.03, -0.25], [0, -0.22],
]
/**
 * The six fingers of the wingtip, front to back: the outer primaries, free of
 * each other past `notch` (their emargination). They fan from `from`, at
 * angles (degrees forward of the span) spread wide as it soars and drawn in
 * as it glides; `reach` is how far each tip lies from there.
 */
const FINGERS = {
  from: [0.46, -0.04],
  reach: [0.4, 0.46, 0.49, 0.49, 0.47, 0.43],
  notch: [0.29, 0.28, 0.28, 0.29, 0.31, 0.33],
  soar: [14, 5, -4, -13, -22, -31],
  glide: [6, 1, -4, -9, -14, -19],
  width: 0.013,
}
/** Where the coverts end and the long flight feathers begin, drawn faintly across the wing. */
const COVERTS = [[0.04, -0.08], [0.2, -0.105], [0.38, -0.1], [0.5, -0.075], [0.6, -0.05]]
/** Seen close to: a second row of coverts above it, and the flight feathers, a line between each two from there to the trailing edge. */
const LESSER = [[0.05, 0.02], [0.2, 0.005], [0.38, 0.01], [0.52, 0.02]]
const QUILLS = [
  [[0.1, -0.115], [0.085, -0.25]], [[0.18, -0.12], [0.17, -0.25]], [[0.26, -0.12], [0.255, -0.245]], [[0.34, -0.118], [0.345, -0.235]],
  [[0.42, -0.11], [0.435, -0.225]], [[0.49, -0.095], [0.52, -0.215]], [[0.55, -0.08], [0.6, -0.19]],
]
/**
 * A wing folded away (`tuck` 1): turned back along the body and up on edge
 * against its side, the hand closed over the arm and the feathers stacked, so
 * it is shorter and narrower, its shoulder at the side of the breast and its
 * fingers closed to a point.
 */
const FOLDED = {
  joints: { raise: 0, sweep: -87, twist: 84, bend: 0, handSweep: -4, handTwist: 0 },
  shoulder: [0.095, 0.095, 0.03],
  long: 0.475,
  wide: 0.49,
  fingers: [1, -1, -3, -5, -7, -9],
}
/** The small coverts, close to: rows of scallops, one feather lying over the next. */
const SCALLOPS = [0.075, 0.035, -0.035].flatMap((v, row) =>
  Array.from({ length: 6 }, (_, k) => 0.07 + k * 0.077 + row * 0.026).map((u) => [[u - 0.026, v + 0.006], [u, v - 0.026], [u + 0.026, v + 0.006]]),
)
/** As a wing closes, its joints fold first and its feathers stack as they do. */
export const jointsFolded = (tuck) => smooth(clamp(tuck * 1.15, 0, 1))
export const feathersStacked = (tuck) => smooth(clamp((tuck - 0.12) / 0.88, 0, 1))

/**
 * The body, and the head on its neck: rings along them, each `[x, half its
 * width, half its depth, how far its middle lies above or below the body's
 * line]`. The head's rings are measured from the base of the neck, where it
 * turns; the bill's too.
 */
const BODY = [
  [-0.21, 0.035, 0.028, 0], [-0.14, 0.062, 0.055, -0.005], [-0.05, 0.085, 0.078, -0.01], [0.04, 0.092, 0.085, -0.01],
  [0.11, 0.082, 0.078, -0.005], [0.17, 0.06, 0.062, 0], [0.2, 0.048, 0.052, 0.005],
]
/** How wide and deep the body is, halved, `x` along it. */
export function girth(x) {
  const i = clamp(BODY.findIndex((ring) => ring[0] >= x), 1, BODY.length - 1)
  const [a, b] = [BODY[i - 1], BODY[i]]
  const t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1)
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
const NECK = [0.16, 0, 0.01]
const HEAD = [
  [0, 0.05, 0.055, 0], [0.06, 0.05, 0.056, 0.005], [0.12, 0.054, 0.058, 0.012], [0.17, 0.05, 0.052, 0.012],
  [0.2, 0.036, 0.04, 0.006], [0.215, 0.022, 0.028, 0],
]
const BILL = [[0.195, 0.022, 0.028, -0.002], [0.23, 0.017, 0.024, -0.008], [0.26, 0.01, 0.016, -0.016], [0.275, 0.004, 0.008, -0.026]]
/**
 * Its bill opens as it calls (banffVoice.js). The upper half keeps its shape
 * and its hook; the lower, the mandible, swings down under it from the corner
 * of its mouth. The two meet along the line of its mouth (`line`, points
 * `[x, out, z]`, as it is drawn on either side of the head), back from where
 * the hook comes down over the mandible (`jaw`, along the head); inside the
 * hook the mandible narrows to its tip (`tip`). It turns about `hinge`
 * (`[x, z]`), as far as `open` (radians) with the bill opened wide.
 */
const MOUTH = { line: [[0.186, 0.036, -0.015], [0.212, 0.021, -0.0135], [0.248, 0.011, -0.021]], jaw: 0.24, tip: 0.256, hinge: [0.188, -0.0148], open: 28 * DEG }
/** How high the line of its mouth is, `x` along the head: through its points, and on past them as it goes. */
export function mouthAt(x) {
  const { line } = MOUTH
  let i = line.findIndex(([at]) => at >= x)
  if (i < 0) i = line.length - 1
  i = clamp(i, 1, line.length - 1)
  const [a, b] = [line[i - 1], line[i]]
  return a[2] + ((b[2] - a[2]) * (x - a[0])) / (b[0] - a[0])
}
/** A point of the mandible, in the head's frame, with the bill opened so far (radians): swung down about the hinge. */
export function swingJaw([x, y, z], angle) {
  const [hx, hz] = MOUTH.hinge
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [hx + (x - hx) * c + (z - hz) * s, y, hz - (x - hx) * s + (z - hz) * c]
}
/** The bill's ring at `x` along the head, between two of its own: `[half its width, half its depth, its middle]`. */
function billAt(x) {
  let i = BILL.findIndex(([at]) => at >= x)
  if (i < 0) i = BILL.length - 1
  i = clamp(i, 1, BILL.length - 1)
  const [a, b] = [BILL[i - 1], BILL[i]]
  const t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1)
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]
}
/**
 * Seen close to, the head is a rounder skull (its rings from the same point)
 * on a white hood that comes down over the neck (rings from the base of the
 * neck, along the body) and ends in ragged points over the brown.
 */
const SKULL = [
  [0.03, 0.03, 0.034, 0.008], [0.06, 0.046, 0.05, 0.01], [0.105, 0.054, 0.058, 0.013], [0.15, 0.052, 0.055, 0.011],
  [0.19, 0.04, 0.043, 0.004], [0.212, 0.024, 0.029, -0.001],
]
const HOOD = { ring: [-0.03, 0.062, 0.066, 0], points: 11, length: 0.042 }
/** The tail, hinged under the rump: its feathers fan from a point inside the body, `length` to their tips. */
const TAIL = { root: [-0.17, 0, 0], apex: -0.08, length: 0.36, base: 0.045 }
/**
 * A leg: the hip (in the body), the thigh down to the hock in its feathered
 * trousers, the shank to the foot, bare below `bare` of the way down; and its
 * toes, each the way it points (degrees from straight ahead, outward) and its
 * length: three forward, one back.
 */
const LEG = {
  hip: [-0.03, 0.045, -0.05],
  thigh: 0.135,
  shank: 0.115,
  bare: 0.36,
  toes: [[-26, 0.058], [0, 0.07], [26, 0.06], [180, 0.042]],
  /** How far each foot stands from the middle, and how thick a toe is at the foot. */
  apart: 0.05,
  thick: 0.0125,
}
/** How far a leg can reach, from the hip to the sole. */
export const LEG_REACH = LEG.thigh + LEG.shank
/** Standing: where the middle of the body is, along the way it faces and up, from between its feet, when it leans back `pitch` degrees with its hips `height` over its feet and its feet `ahead` of them. */
export function bodyOver({ pitch, height, ahead }) {
  const [x, , z] = LEG.hip
  const c = Math.cos(pitch * DEG)
  const s = Math.sin(pitch * DEG)
  return [-(x * c - z * s) - ahead, height - (x * s + z * c)]
}
/** Where its hips are, midway between the two, for a body at `at` (in metres) heading level and leaning back `pitch` (degrees) and `climb`. */
export function hipOf({ at, heading, climb, pitch }) {
  const [x, , z] = LEG.hip
  const lean = climb + pitch * DEG
  const along = x * Math.cos(lean) - z * Math.sin(lean)
  return add(at, [along * Math.cos(heading), x * Math.sin(lean) + z * Math.cos(lean), along * Math.sin(heading)])
}
/** A talon, from the tip of its toe (ahead, above): out of the toe, arching over and hooking down to a point. */
const TALON = [[-0.007, 0.0075], [0.008, 0.008], [0.019, 0], [0.0205, -0.024], [0.0115, -0.008], [0.002, -0.005], [-0.007, -0.004]]

/** The bird's shape, for the scene's 3D view to model it on (banff3d/eagleRig.js). */
export const EAGLE_SHAPE = {
  shoulder: SHOULDER, wrist: WRIST, leading: LEADING, trailing: TRAILING, fingers: FINGERS, coverts: COVERTS, lesser: LESSER, quills: QUILLS, folded: FOLDED,
  body: BODY, neck: NECK, head: HEAD, bill: BILL, mouth: MOUTH, skull: SKULL, hood: HOOD, tail: TAIL, leg: LEG, talon: TALON,
}

/** Its browns are lighter at night (banffSketch.css). */
const BROWN = { top: 'var(--sk-plume-top)', under: 'var(--sk-plume-under)', body: 'var(--sk-plume-body)' }
const WHITE = { top: '#f7f5ef', under: '#dedad0' }
const GOLD = '#d4a536'
/** Where the light comes from, as in the rest of the drawing: the morning sun, high on the left and a little in front. */
export const LIGHT = unit([-0.5, 0.8, -0.35])
/** A colour part of the way from one to another. */
function mix(from, to, t) {
  if (t <= 0) return from
  if (t >= 1) return to
  return `color-mix(in srgb, ${from}, ${to} ${(t * 100).toFixed(1)}%)`
}

/* ── posing the bird ─────────────────────────────────────────────────────── */

/** The wing's arm and hand, for one side (1 its left, -1 its right), posed: each a frame to lay its outline in. */
export function wingFrames(body, side, pose) {
  const { f, l, u } = body
  const tuck = pose.tuck ?? 0
  const closed = jointsFolded(tuck)
  const stacked = feathersStacked(tuck)
  const bent = (joint) => lerp(pose[joint], FOLDED.joints[joint], closed) * DEG
  const shoulder = place(body, [
    lerp(SHOULDER[0], FOLDED.shoulder[0], stacked),
    lerp(SHOULDER[1], FOLDED.shoulder[1], stacked) * side,
    lerp(SHOULDER[2], FOLDED.shoulder[2], stacked),
  ])
  const long = lerp(1, FOLDED.long, stacked)
  const wide = lerp(1, FOLDED.wide, stacked)
  // The arm: raised, swept forward or back, and its leading edge tipped up or down.
  let [span, normal] = turn(times(l, side), u, bent('raise'))
  let chord = f
  ;[span, chord] = turn(span, chord, bent('sweep'))
  ;[chord, normal] = turn(chord, normal, bent('twist'))
  const reach = (1 - 0.12 * pose.fold) * long
  const arm = { at: shoulder, span: times(span, reach), chord: times(chord, wide), normal }
  // The hand, bent at the wrist the same three ways.
  let [hSpan, hNormal] = turn(span, normal, bent('bend'))
  let hChord = chord
  ;[hSpan, hChord] = turn(hSpan, hChord, bent('handSweep'))
  ;[hChord, hNormal] = turn(hChord, hNormal, bent('handTwist'))
  const hand = { at: add(shoulder, times(arm.span, WRIST)), span: times(hSpan, long), chord: times(hChord, wide), normal: hNormal, from: WRIST }
  return { arm, hand }
}

/** A point of the flat wing in the world: the arm carries it up to the wrist, the hand beyond, and the two blend over the joint. */
export function wingPoint({ arm, hand }, [u, v], lift) {
  const onArm = add(arm.at, add(add(times(arm.span, u), times(arm.chord, v)), times(arm.normal, lift)))
  const onHand = add(hand.at, add(add(times(hand.span, u - hand.from), times(hand.chord, v)), times(hand.normal, lift)))
  const t = smooth(clamp((u - WRIST + 0.06) / 0.12, 0, 1))
  return add(times(onArm, 1 - t), times(onHand, t))
}

/** The angles its fingers lie at (degrees forward of the span): splayed (0 … 1), and closed as the wing folds. */
export const fingerAngles = (splay, tuck) =>
  FINGERS.reach.map((_, i) => lerp(lerp(FINGERS.glide[i], FINGERS.soar[i], splay), FOLDED.fingers[i], feathersStacked(tuck)))

/** The outline of a wing laid flat, its fingers at `degrees`: `[u, v, sharp]`, the slots between the fingers sharp. */
export function wingOutline(degrees) {
  const points = LEADING.map(([u, v]) => [u, v, false])
  const [ou, ov] = FINGERS.from
  const angles = degrees.map((angle) => angle * DEG)
  FINGERS.reach.forEach((reach, i) => {
    const a = angles[i]
    const at = (r, w) => [ou + Math.cos(a) * r - Math.sin(a) * w, ov + Math.sin(a) * r + Math.cos(a) * w]
    const notch = FINGERS.notch[i]
    const w = FINGERS.width
    if (i > 0) {
      const mid = (a + angles[i - 1]) / 2
      const deep = Math.min(notch, FINGERS.notch[i - 1]) - 0.02
      points.push([ou + Math.cos(mid) * deep, ov + Math.sin(mid) * deep, true])
    }
    points.push([...at(notch, w), false], [...at(reach - 0.03, w), false], [...at(reach, 0), false], [...at(reach - 0.03, -w), false], [...at(notch, -w), false])
  })
  for (const [u, v] of TRAILING) points.push([u, v, false])
  return points
}

/** Seen close to, the wing narrows to its joint with the body, which nothing hides: its innermost points drawn in. */
const rooted = (points) => points.map(([u, v, sharp]) => [u, u < 0.05 ? v * lerp(0.5, 1, u / 0.05) : v, sharp])

/** How far a point of the wing lies above its plane: the thickness at its leading edge, the tips curled up under the load. */
export const liftAt = (u, lead, curl) => (lead ? 0.018 * (1 - u) : 0) + curl * Math.max(0, u - 0.55) ** 2

/** Rings around a body, as points in the world. */
function rings(frame, list, count = 12) {
  const points = []
  for (const [x, w, h, z] of list) {
    for (let k = 0; k < count; k += 1) {
      const t = (k / count) * Math.PI * 2
      points.push(place(frame, [x, w * Math.cos(t), z + h * Math.sin(t)]))
    }
  }
  return points
}

/** Of points around a body (`count` to a ring), those on its shaded side: turned from the light by more than `turned` (0: edge on to it). */
function shaded(frame, points, count, turned) {
  const across = unit(frame.l)
  const high = unit(frame.u)
  return points.filter((_, i) => {
    const t = ((i % count) / count) * Math.PI * 2
    return dot(across, LIGHT) * Math.cos(t) + dot(high, LIGHT) * Math.sin(t) < -turned
  })
}

const H = Math.SQRT1_2
const ALL_ROUND = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  [H, H, 0], [-H, H, 0], [H, -H, 0], [-H, -H, 0], [H, 0, H], [-H, 0, H], [H, 0, -H], [-H, 0, -H], [0, H, H], [0, -H, H], [0, H, -H], [0, -H, -H],
]
/** Points all round `at`, `radius` from it: a joint of a limb, whichever way it is seen. */
const knob = (at, radius) => ALL_ROUND.map((way) => add(at, times(way, radius)))
const SHADED_WAYS = ALL_ROUND.filter((way) => dot(way, LIGHT) < -0.05)
/** The same, its shaded side only. */
const shadedKnob = (at, radius) => SHADED_WAYS.map((way) => add(at, times(way, radius)))

/* ── how it is seen ──────────────────────────────────────────────────────── */

/**
 * Over the range, the eye is on the riverbank. Eye level crosses the drawing
 * at HORIZON and its line of sight at AXIS; FOCAL is how far in front of it
 * the picture plane lies (the drawing spans about 85° across). METRE is how
 * many of the drawing's units a metre of eagle spans at the picture plane.
 */
export const HORIZON = 780
const AXIS = VIEW_W / 2
const FOCAL = 1300
export const METRE = 56

/** How much nearer things look at depth Z. */
export const nearness = (Z) => FOCAL / (FOCAL + Z)
/** A point of the world, where it falls in the drawing. */
export function project(point) {
  const s = FOCAL / (FOCAL + point[2])
  return [AXIS + (point[0] - AXIS) * s, HORIZON - point[1] * s]
}
/** A point of the drawing seen at depth Z: where it lies in the world. */
export const placeAt = ([x, y], Z) => [AXIS + (x - AXIS) / nearness(Z), (HORIZON - y) / nearness(Z), Z]

/**
 * Where it is in the drawing, and how large, follows the eye's perspective;
 * its own shape is seen as through a long lens following it: looked up at
 * from below (more steeply the higher it flies), turned a little toward where
 * it is across the drawing, without the wide view's skew. `point` places a
 * point of it in the drawing, `depth` is how far a point lies along the line
 * of sight, `facing` which way a surface faces: toward the eye (1), away
 * (-1), edge on (0).
 */
function rangeView(centre) {
  const [cx, cy] = project(centre)
  const s = nearness(centre[2])
  const across = clamp((cx - AXIS) / 3000, -0.25, 0.25)
  const up = (16 + 0.025 * (HORIZON - cy)) * DEG
  const sight = [Math.sin(across) * Math.cos(up), Math.sin(up), Math.cos(across) * Math.cos(up)]
  const right = [Math.cos(across), 0, -Math.sin(across)]
  const above = [-Math.sin(up) * Math.sin(across), Math.cos(up), -Math.sin(up) * Math.cos(across)]
  return {
    point: (p) => {
      const r = sub(p, centre)
      return [cx + s * dot(r, right), cy - s * dot(r, above)]
    },
    depth: (p) => dot(sub(p, centre), sight),
    facing: (normal) => -dot(unit(normal), sight),
  }
}
/** The eagle as it is drawn in the sketch, over the range. */
const OVER_RANGE = { metre: METRE, view: rangeView, close: false }

/** How far from us the page is, in metres of eagle: how quickly it grows smaller as it flies into the page. */
const PAGE_AWAY = 13
/** How much smaller it looks, `z` pixels into the page. */
export const pageNearness = (z, metre) => PAGE_AWAY / (PAGE_AWAY + z / metre)
/** How far into the page it is, in metres, when it looks so much smaller. */
export const pageDepth = (nearness) => PAGE_AWAY / nearness - PAGE_AWAY
/**
 * The eagle over the page, close to: `metre` pixels long to the metre, seen
 * straight on (X and Y are the page's own, Y up), or from `below` (radians)
 * as it passes overhead; a little smaller the farther it is into the page.
 */
export const overPage = (metre, below = 0) => ({
  metre,
  below,
  close: true,
  view: (centre) => {
    const s = pageNearness(centre[2], metre)
    const sight = [0, Math.sin(below), Math.cos(below)]
    const above = [0, Math.cos(below), -Math.sin(below)]
    return {
      point: (p) => {
        const r = sub(p, centre)
        return [centre[0] + s * r[0], -centre[1] - s * dot(r, above)]
      },
      depth: (p) => dot(sub(p, centre), sight),
      facing: (normal) => -dot(unit(normal), sight),
    }
  },
})

/* ── drawing it ──────────────────────────────────────────────────────────── */

/** How many parts the bird is drawn in: its wings, tail, body, head and bill, and the trousers and foot of each leg. */
export const EAGLE_PARTS = 10
/** Its pencil line, drawn under its fill so only the outer half shows. */
export const EAGLE_LINE = { stroke: DARK, opacity: 0.8, width: 1.1, detail: 0.5 }
/** A part that is not there. */
const NOTHING = { depth: Infinity, layer: -1, d: '', fill: 'none', detail: '', detailOpacity: 0 }

/**
 * One leg, for one side, as its joints in the world: the hip in the body, the
 * hock bent back behind the line between, and the foot on `feet` (the point
 * midway between the two, which stand facing along `ahead`), or as near it as
 * the leg can reach. `stagger` sets its left foot so far before its right.
 */
export function legJoints(body, side, { feet, ahead, stagger = 0 }, m) {
  const hip = place(body, [LEG.hip[0], LEG.hip[1] * side, LEG.hip[2]])
  const out = times(cross(UP, ahead), side)
  // The ball of the foot, its sole on the ground.
  const goal = add(feet, add(add(times(out, LEG.apart * m), times(ahead, (stagger / 2) * side * m)), times(UP, LEG.thick * m)))
  const thigh = LEG.thigh * m
  const shank = LEG.shank * m
  const toward = sub(goal, hip)
  const reach = clamp(Math.hypot(...toward), (thigh - shank) * 1.2, (thigh + shank) * 0.999)
  const along = unit(toward)
  const down = (thigh * thigh - shank * shank + reach * reach) / (2 * reach)
  const back = times(body.f, -1)
  const bend = unit(sub(back, times(along, dot(back, along))))
  const hock = add(hip, add(times(along, down), times(bend, Math.sqrt(Math.max(0, thigh * thigh - down * down)))))
  return { hip, hock, ball: add(hip, times(along, reach)), out }
}

/**
 * The toes of a foot, from its `ball` (see legJoints), its foot facing along
 * `ahead`, `out` its outer side: each toe's knuckle and tip, which way its
 * last joint points (`end`) and its upper side faces (`over`), where its
 * talon hooks; `grip` and `clutch` as for drawLeg.
 */
export function toesOf(ball, ahead, out, { grip, clutch = 0 }, m) {
  return LEG.toes.map(([angle, length]) => {
    const hind = angle === 180
    const spread = (hind ? angle : angle * lerp(1.25, 1, grip)) * DEG
    const way = add(times(ahead, Math.cos(spread)), times(out, Math.sin(spread)))
    // Reaching, it points down and ahead; gripping, it lies along the ground to its knuckle, and the front ones close over the edge.
    const [toe] = turn(way, UP, lerp(lerp(hind ? -20 : -38, -4, grip), hind ? -40 : -30, clutch) * DEG)
    const [end, over] = turn(way, UP, lerp(lerp(hind ? -20 : -46, hind ? -12 : -52, grip), hind ? -96 : -92, clutch) * DEG)
    const knuckle = add(ball, times(toe, length * 0.6 * m))
    const tip = add(knuckle, times(end, length * 0.4 * m))
    return { knuckle, tip, end, over, hind }
  })
}

/**
 * A leg as it is drawn: its feathered trousers, and its bare yellow foot with
 * black talons, `grip` 0 (toes spread, reaching) to 1 (closed on what it
 * stands on). Drawn up (`legs` toward 0), it shrinks away into the feathers.
 * `clutch` (0 … 1) closes the toes right round what it has caught.
 */
function drawLeg(body, side, { feet, ahead, grip, legs, clutch = 0, stagger = 0 }, metre, flatten) {
  const m = metre * legs
  const { hip, hock, ball, out } = legJoints(body, side, { feet, ahead, stagger }, m)
  const down = (t) => add(hock, times(sub(ball, hock), t))
  const blob = (...knobs) => outline(hull(flatten(knobs.flat())))
  const thighs = (round) => blob(
    round(hip, 0.056 * m),
    round(add(hip, times(sub(hock, hip), 0.55)), 0.052 * m),
    round(hock, 0.036 * m),
    round(down(LEG.bare), 0.021 * m),
  )
  let foot = blob(knob(down(LEG.bare - 0.08), 0.013 * m), knob(ball, LEG.thick * m))
  let talons = ''
  for (const { knuckle, tip, end, over } of toesOf(ball, ahead, out, { grip, clutch }, m)) {
    foot += blob(knob(ball, 0.011 * m), knob(knuckle, 0.0102 * m)) + blob(knob(knuckle, 0.0102 * m), knob(tip, 0.0074 * m))
    talons += outline(flatten(TALON.map(([x, y]) => add(tip, add(times(end, x * m), times(over, y * m))))), [false, false, false, true])
  }
  return { trousers: thighs(knob), shade: thighs(shadedKnob), foot, talons, sole: add(ball, times(UP, -LEG.thick * m)), middle: hock }
}

/**
 * The frame of its body (see frameOf), `metre` long to the metre: where it is
 * (bobbing to its wingbeats), heading, climbing and banked as it flies, and
 * leaning back by its `pitch`.
 */
export function bodyFrame(state, metre) {
  const { at, heading, climb, bank } = state
  const forward = [Math.cos(heading) * Math.cos(climb), Math.sin(climb), Math.sin(heading) * Math.cos(climb)]
  // Up, banked about the line of flight: a positive bank leans it toward the side its heading turns to as it grows.
  const level = unit(cross(cross(forward, UP), forward))
  const inside = [-Math.sin(heading), 0, Math.cos(heading)]
  const up = add(times(level, Math.cos(bank)), times(inside, Math.sin(bank)))
  return frameOf(add(at, times(up, metre * state.bob)), turn(forward, up, state.pitch * DEG)[0], up, metre)
}

/** Its tail's frame, hinged under the rump at `root`: pointing `back`, `lateral` to its left, `up`, tipped and twisted to steer; `half` its spread (radians). */
export function tailFrame(state, body) {
  const root = place(body, TAIL.root)
  let back = times(body.f, -1)
  let tUp = body.u
  let lateral = body.l
  ;[back, tUp] = turn(back, tUp, state.tailPitch * DEG)
  ;[lateral, tUp] = turn(lateral, tUp, state.tailTwist * DEG)
  return { root, back, lateral, up: tUp, half: state.tailSpread * DEG * 0.5 }
}

/**
 * Its head's frame, turned and tipped to look about. Close to, it is held
 * level however the body lies, as a bird's is, and drawn up off the shoulders
 * as it stands; `neck` is then the frame at the base of its neck. Far off,
 * it turns with the body.
 */
export function headFrame(state, body, metre, close) {
  // As it calls (banffVoice.js), its head lifts a little at each note, and its neck stretches.
  const tip = (state.headTip + (state.lift ?? 0)) * DEG
  if (close) {
    const { heading } = state
    const ahead = [Math.cos(heading), 0, Math.sin(heading)]
    const [lookF, lookL] = turn(ahead, cross(UP, ahead), state.headTurn * DEG)
    const [headF, headU] = turn(lookF, UP, tip)
    const base = place(body, NECK)
    const neck = state.neck + (state.stretch ?? 0)
    const drawnUp = add(times(UP, 0.085 * neck * metre), times(headF, -0.055 * neck * metre))
    return { head: { at: add(base, drawnUp), f: times(headF, metre), l: times(lookL, metre), u: times(headU, metre) }, neck: { ...body, at: base } }
  }
  const [lookF, lookL] = turn(body.f, body.l, state.headTurn * DEG)
  const [headF, headU] = turn(lookF, body.u, tip)
  return { head: { at: place(body, NECK), f: headF, l: lookL, u: headU }, neck: null }
}

/**
 * The bill open as it calls (`gape`, 0 … 1; see MOUTH): the upper half as it
 * is, its underside along the line of its mouth back from the hook; the
 * mandible swung down beneath it, narrowing inside the hook to its tip; and,
 * between them, the dark of its mouth (`inside`, drawn with its eyes).
 */
function openBill(head, gape, flatten) {
  const angle = gape * MOUTH.open
  const upper = []
  const lower = []
  const from = BILL[0][0]
  const to = BILL[BILL.length - 1][0]
  const along = [...Array.from({ length: 11 }, (_, i) => lerp(from, to, i / 10)), MOUTH.jaw, MOUTH.tip].sort((a, b) => a - b)
  for (const x of along) {
    const [w, h, middle] = billAt(x)
    const cut = mouthAt(x)
    const taper = x <= MOUTH.jaw ? 1 : clamp((MOUTH.tip - x) / (MOUTH.tip - MOUTH.jaw), 0, 1)
    for (let k = 0; k < 12; k += 1) {
      const t = (k / 12) * Math.PI * 2
      const point = [x, w * Math.cos(t), middle + h * Math.sin(t)]
      if (x > MOUTH.jaw || point[2] >= cut) upper.push(point)
      if (x <= MOUTH.tip && point[2] < cut) lower.push([x, point[1] * Math.sqrt(taper), cut - (cut - point[2]) * taper])
    }
    // Where the two halves meet, at the line of its mouth on either side.
    const q = (cut - middle) / h
    if (x <= MOUTH.jaw && Math.abs(q) < 1) {
      const out = w * Math.sqrt(1 - q * q)
      for (const side of [1, -1]) {
        upper.push([x, out * side, cut])
        lower.push([x, out * side, cut])
      }
    }
  }
  const swung = (point) => place(head, swingJaw(point, angle))
  const d = outline(hull(flatten(upper.map((point) => place(head, point))))) + outline(hull(flatten(lower.map(swung))))
  const edge = along.filter((x) => x <= MOUTH.jaw).map((x) => place(head, [x, 0, mouthAt(x)]))
  const parted = along
    .filter((x) => x <= MOUTH.tip)
    .map((x) => swung([x, 0, mouthAt(x)]))
    .reverse()
  const mouth = flatten([...edge, ...parted])
  return { d, inside: outline(mouth, mouth.map(() => true)) }
}

/**
 * The bird drawn as it is seen: each part an outline (its fill and pencil
 * line) and a few faint feather lines, ordered far to near so the nearer hide
 * the farther. `state` holds where it is (`at`), its heading and climb, its
 * bank, the way it holds its wings, its tail and head. `seen` is where it is
 * seen from.
 *
 * Over the page, close to, `state` also holds its legs: how far down they are
 * (`legs`, 0 … 1), where its `feet` are and which way they point (`ahead`),
 * and their `grip` (see drawLeg); how far its `neck` is drawn up, as it
 * stands; and how far its feathers are fluffed out (`fluff`). Each part then
 * has its `shade` too (an ink wash over the part of it turned from the light,
 * or its darkest marks), and says how heavy its feather lines are (`weight`,
 * in metres) and whether it is a `foot`.
 */
export function drawEagle(state, seen = OVER_RANGE) {
  const { at, wings } = state
  const { metre, close } = seen
  const body = bodyFrame(state, metre)
  const view = seen.view(at)
  const flatten = (points) => points.map(view.point)
  // Which side of it is toward us (1 its left), and whether its back is: close to, its parts overlap by these.
  const near = view.facing(body.l) >= 0 ? 1 : -1
  const turnedAway = view.facing(body.f) < -0.25

  const parts = []
  // The wings, left and right: brown above, darker in the shade beneath; the edge of the coverts faint across them.
  const tuck = wings.tuck ?? 0
  const fingers = fingerAngles(wings.splay, tuck)
  const flat = close ? rooted(wingOutline(fingers)) : wingOutline(fingers)
  for (const sideOf of [1, -1]) {
    const frames = wingFrames(body, sideOf, wings)
    const points = flat.map(([u, v], i) => wingPoint(frames, [u, v], liftAt(u, i < LEADING.length, wings.curl)))
    const middle = wingPoint(frames, [0.42, -0.06], 0)
    const toward = view.facing(frames.arm.normal)
    const show = clamp((Math.abs(toward) - 0.12) / 0.3, 0, 1)
    const line = (list) => strand(flatten(list.map((p) => wingPoint(frames, p, 0.004 * Math.sign(toward) + liftAt(p[0], false, wings.curl)))))
    let detail = show > 0 ? line(COVERTS) : ''
    if (close && show > 0) {
      detail += line(LESSER) + QUILLS.map(line).join('')
      detail += SCALLOPS.map(line).join('')
      fingers.forEach((angle, i) => {
        const along = (r) => [FINGERS.from[0] + Math.cos(angle * DEG) * r, FINGERS.from[1] + Math.sin(angle * DEG) * r]
        detail += line([along(0.16), along(FINGERS.reach[i] - 0.03)])
      })
    }
    // Folded, it is the wing's upper side that shows, whichever side of the body it lies on: the one brown turns to the other as it closes.
    const spread = toward > 0 ? BROWN.top : BROWN.under
    const folded = view.facing(times(body.l, sideOf)) > 0 ? BROWN.top : BROWN.under
    const part = {
      depth: view.depth(middle),
      layer: sideOf === near ? 6 : 0,
      d: outline(flatten(points), flat.map((p) => p[2])),
      fill: mix(spread, folded, (tuck - 0.2) / 0.45),
      detail,
      detailOpacity: Math.round(0.34 * show * 100) / 100,
      weight: 0.0042,
    }
    if (close) {
      // The long flight feathers, darker than the coverts over them.
      const covered = [...COVERTS].reverse().map((p) => wingPoint(frames, p, 0))
      part.shade = outline(flatten([...points.slice(LEADING.length), ...covered.reverse()]), flat.slice(LEADING.length).map((p) => p[2]))
      part.shadeOpacity = 0.2
    }
    parts.push(part)
  }

  // The tail: hinged under the rump, fanned, tipped and twisted to steer.
  {
    const { root, back, lateral, up: tUp, half } = tailFrame(state, body)
    const tailPoint = (t, s) => add(root, add(times(back, t), times(lateral, s)))
    const edge = []
    for (let k = 0; k <= 8; k += 1) {
      const angle = lerp(half, -half, k / 8)
      const r = TAIL.length * (1 - 0.07 * (angle / (half || 1)) ** 2)
      edge.push(tailPoint(TAIL.apex + r * Math.cos(angle), r * Math.sin(angle)))
    }
    const points = [tailPoint(-0.02, TAIL.base), ...edge, tailPoint(-0.02, -TAIL.base)]
    const toward = view.facing(tUp)
    const show = clamp((Math.abs(toward) - 0.15) / 0.3, 0, 1)
    const feathers = [-0.5, 0, 0.5].map((k) =>
      strand(flatten([tailPoint(0.06, k * 0.02), tailPoint(TAIL.apex + TAIL.length * 0.9 * Math.cos(k * half), TAIL.length * 0.9 * Math.sin(k * half))])),
    )
    parts.push({
      depth: view.depth(tailPoint(0.12, 0)) + 0.004 * metre,
      layer: turnedAway ? 5 : 2,
      d: outline(flatten(points)),
      fill: toward > 0 ? WHITE.top : WHITE.under,
      detail: show > 0 ? feathers.join('') : '',
      detailOpacity: Math.round(0.22 * show * 100) / 100,
      weight: 0.0042,
    })
  }

  // The body: its silhouette, the outline around its rings. Close to, its feathers fill it out as it stands.
  {
    const full = close ? state.neck + (state.fluff ?? 0) * 0.9 : 0
    const around = rings(body, full > 0 ? BODY.map(([x, w, h, z]) => [x, w * (1 + 0.1 * full), h * (1 + 0.16 * full), z]) : BODY)
    const part = {
      depth: view.depth(place(body, [0, 0, 0])) - 0.085 * metre,
      layer: 3,
      d: outline(hull(flatten(around))),
      fill: BROWN.body,
      detail: '',
      detailOpacity: 0,
    }
    if (close) {
      part.shade = outline(hull(flatten(shaded(body, around, 12, 0.1))))
      part.shadeOpacity = 0.3
      for (let row = 0; row < 7; row += 1) {
        for (let k = 0; k < 14; k += 1) {
          const t = ((k + (row % 2) / 2) / 14) * Math.PI * 2
          const out = add(times(body.l, Math.cos(t)), times(body.u, Math.sin(t)))
          if (view.facing(out) < 0.3) continue
          const x = 0.13 - row * 0.043
          const [wide, deep] = girth(x)
          const on = (dx, dt) => place(body, [x + dx, 0.95 * wide * (1 + 0.1 * full) * Math.cos(t + dt), 0.95 * deep * (1 + 0.16 * full) * Math.sin(t + dt) - 0.008])
          part.detail += strand(flatten([on(0.008, -0.16), on(-0.016, 0), on(0.008, 0.16)]))
        }
      }
      part.detailOpacity = 0.4
      part.weight = 0.0038
    }
    parts.push(part)
  }

  // The head on its neck, turned and tipped to look about, and its bill.
  {
    const { head, neck } = headFrame(state, body, metre, close)
    let face
    if (close) {
      const skull = rings(head, SKULL)
      const [hx, hw, hh] = HOOD.ring
      const hood = rings(neck, [HOOD.ring])
      face = outline(hull(flatten([...skull, ...hood])))
      for (let k = 0; k < HOOD.points; k += 1) {
        const t = ((k + 0.5) / HOOD.points) * Math.PI * 2
        const on = (dx, dt, r) => place(neck, [hx + dx, hw * r * Math.cos(t + dt), hh * r * Math.sin(t + dt)])
        const long = HOOD.length * (k % 2 ? 1 : 0.72)
        face += outline(hull(flatten([on(0.03, -0.36, 0.92), on(0.03, 0.36, 0.92), on(-long * 0.6, -0.13, 1.06), on(-long, 0, 1.08), on(-long * 0.6, 0.13, 1.06)])))
      }
      face = { d: face, shade: outline(hull(flatten([...shaded(head, skull, 12, 0.25), ...shaded(neck, hood, 12, 0.25)]))) }
    }
    // Close to, its eyes under their heavy brows, on the sides of its head we see, and the line of its mouth.
    let eyes = ''
    let mouth = ''
    if (close) {
      for (const sideOf of [1, -1]) {
        if (view.facing(add(times(head.l, sideOf), times(head.f, 0.35))) < 0.12) continue
        const on = (list) => flatten(list.map(([x, y, z]) => place(head, [x, y * sideOf, z])))
        eyes += circle(on([[0.165, 0.048, 0.02]])[0].map((value) => Math.round(value * 100) / 100), Math.round(0.0088 * metre * 100) / 100)
        eyes += outline(hull(on([[0.146, 0.05, 0.034], [0.168, 0.0505, 0.036], [0.197, 0.034, 0.02], [0.196, 0.034, 0.0165], [0.168, 0.0505, 0.0285], [0.148, 0.05, 0.03]])))
        mouth += strand(on(MOUTH.line))
      }
    }
    parts.push({
      depth: view.depth(place(head, [0.12, 0, 0.012])) - 0.05 * metre,
      layer: 7,
      d: face ? face.d : outline(hull(flatten(rings(head, HEAD, 10)))),
      fill: view.facing(head.u) > -0.35 ? WHITE.top : WHITE.under,
      shade: face?.shade,
      shadeOpacity: 0.1,
      detail: '',
      detailOpacity: 0,
    })
    // The bill, closed, or open as it calls (`gape`, see openBill). It hides behind the head as it looks away from us;
    // its eyes are then out of sight.
    const gape = clamp(state.gape ?? 0, 0, 1)
    const bill = gape > 0.01 ? openBill(head, gape, flatten) : { d: outline(hull(flatten(rings(head, BILL, 8)))), inside: '' }
    parts.push({
      depth: view.depth(place(head, [0.24, 0, -0.01])) - 0.02 * metre,
      layer: view.facing(head.f) > -0.45 ? 8 : 6.5,
      d: bill.d,
      fill: GOLD,
      shade: eyes + bill.inside,
      shadeOpacity: 0.92,
      detail: mouth,
      detailOpacity: mouth ? 0.7 : 0,
      weight: 0.0045,
    })
  }

  // The legs, when they are down: the near one over the body, the far one behind it.
  const soles = []
  for (const sideOf of [1, -1]) {
    if (!close || !(state.legs > 0.05)) {
      parts.push(NOTHING, NOTHING)
      continue
    }
    const leg = drawLeg(body, sideOf, state, metre, flatten)
    const nearSide = sideOf === near
    const depth = view.depth(leg.middle)
    soles.push(view.point(leg.sole))
    parts.push({ depth, layer: nearSide ? 4.5 : 1.5, d: leg.trousers, fill: BROWN.body, shade: leg.shade, shadeOpacity: 0.3, detail: '', detailOpacity: 0 })
    parts.push({ depth, layer: nearSide ? 4 : 1, d: leg.foot, fill: GOLD, shade: leg.talons, shadeOpacity: 0.95, detail: '', detailOpacity: 0, foot: true })
  }

  parts.sort(close ? (a, b) => a.layer - b.layer : (a, b) => b.depth - a.depth)
  const drawn = parts.map(({ depth: _depth, layer: _layer, ...part }) => part)
  // Where the soles of its feet are drawn, when its legs are down.
  drawn.soles = soles
  return drawn
}

/**
 * The way it holds its wings in flight, gliding (soar 0) or soaring (1), and
 * the beat of a stroke over the top (`flap`: its phase, and how deep it is).
 */
export function holdWings(state, t) {
  const g = state.soar
  const a = state.flap.amp
  const phase = state.flap.phase
  const c = Math.cos(phase)
  const s = Math.sin(phase)
  const down = Math.max(0, s) * a
  const up = Math.max(0, -s) * a
  // A glide is never quite still: the wings give a little in the air.
  const drift = (1 - a) * (Math.sin(t * 1.7 + state.seed) * 0.6 + Math.sin(t * 2.9 + state.seed * 2) * 0.4)
  return {
    raise: lerp(3, 5, g) + a * (30 * c - 6) + drift * 1.2,
    sweep: lerp(-3, 2, g) - 8 * up,
    twist: -4 * down,
    bend: lerp(2, 5, g) + a * 16 * Math.cos(phase - 0.7) + drift * 1.6,
    handSweep: lerp(-16, -5, g) - 30 * up + 4 * down,
    handTwist: lerp(-2, 0, g) + 14 * up - 8 * down,
    fold: up,
    splay: clamp(lerp(g, 0.25, down) + 0.6 * up, 0, 1),
    curl: lerp(0.15, 0.35, g) + 0.25 * down,
  }
}
