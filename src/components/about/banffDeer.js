/**
 * The deer on the riverbank in the Banff sketch: how a deer is drawn, how it
 * moves, and how it behaves.
 *
 * A deer is a jointed drawing, side-on and facing left with its hooves at 0
 * (it is mirrored to walk to the right): a body, a tail, four legs of two
 * segments each (upper leg and cannon, hinged at the knee or the hock), a
 * head with two ears, and a neck drawn afresh every frame between the
 * shoulders and the head. `poseDeer` turns a pose (how far into its stride,
 * how briskly it walks, where it holds its head …) into transforms for the
 * parts. `createHerd` decides, moment by moment, what each deer is doing.
 */
import {
  add,
  apply,
  band,
  between,
  circle,
  clamp,
  compose,
  direct,
  ease,
  length,
  lerp,
  limbAtRest,
  matrix,
  point,
  reach,
  rotate,
  scale,
  smooth,
  sub,
  times,
  translate,
  unit,
} from './banffRig'
import { COUPLE_AT, curve, DARK, PACE, PALE, TIMING } from './banffScene'
import { onGround, unproject } from './banff3d/frame'

/* ── how a deer is drawn ───────────────────────────────────────────────── */

const COAT = '#c4b19c'
export const NEAR_LEG = '#86664a'
const FAR_LEG = '#5a4634'

/** The body, from the withers along the back, round the rump, under the belly and up the chest. */
export const BODY = [
  [-14.6, -53.4], [-8, -51.8], [4, -50.6], [16, -51.4], [27.6, -52.4], [33.2, -49.8], [35.2, -45.4],
  [34.2, -40.2], [30.8, -34.8], [26.4, -30.2], [19, -30.6], [14, -30.8], [6, -28.6], [-6, -27.4],
  [-17.6, -27.8], [-24.2, -29.8], [-27.8, -35], [-29, -41], [-26.2, -47], [-20.4, -51.6],
]
/** Where the neck meets the body: the withers, the brisket, and two points inside the shoulder it closes through. */
export const WITHERS = [-14.6, -53.4]
export const BRISKET = [-28.4, -42.6]
const NECK_ROOT = [[-20, -42], [-16.4, -48.6]]
/** The body tips about the hips, forward to graze and with each stride. */
export const PITCH_PIVOT = [21, -38]

/** Shade under the belly: short strokes up from its line (fixed, so every deer is drawn alike). */
function bellyShade() {
  const belly = [[-24.2, -29.8], [-17.6, -27.8], [-6, -27.4], [6, -28.6], [14, -30.8], [19, -30.6], [26.4, -30.2]]
  const at = (x) => {
    const index = clamp(belly.findIndex(([bx]) => bx >= x), 1, belly.length - 1)
    const [[x0, y0], [x1, y1]] = [belly[index - 1], belly[index]]
    return y0 + ((y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1))
  }
  let seed = 7
  const next = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  let d = ''
  for (let x = -20; x <= 23; x += 1.9 + next()) {
    const bottom = at(x + 1) - 0.9
    d += `M${point([x, bottom - 3.4 - 2.2 * next()])}L${point([x + 1.4, bottom])}`
  }
  // The haunch and the shoulder.
  return `${d}M30.2 -40.6l2.4 4.2M28 -38.2l2.4 3.8M-24.6 -40l1.6 3.4M-22.8 -38.6l1.4 3`
}

export const TAIL = {
  pivot: [33.6, -49.4],
  shapes: [
    { d: 'M33 -50.4Q37.4 -49.2 38 -44.6Q38.2 -41.4 36.6 -40.2Q34.6 -42.6 33.6 -46.6Z', fill: COAT, line: 0.72, width: 0.7 },
    // The white of its underside.
    { d: 'M36.9 -41.2Q35.3 -42.8 34.3 -46.2', stroke: PALE, line: 0.9, width: 0.8 },
  ],
}

/**
 * The legs, far side first (they are drawn first, in shade): hip, knee or
 * hock, and hoof as drawn. A walk is a four-beat gait: each hoof comes down a
 * quarter of a stride after the last, hind then fore on one side, then the
 * other (`footfall`). Knees bend forward, hocks back (`bend`); grazing, the
 * forelegs stand a little apart (`splay`: how far forward).
 */
const LEG_FORM = {
  fore: {
    upper: [[-0.25, 3.6, 3.4], [0, 3.4, 3.2], [0.45, 2.4, 2.4], [0.85, 1.6, 1.6], [1.06, 1.7, 1.5]],
    lower: [[-0.08, 1.5, 1.4], [0.12, 1.15, 1.05], [0.7, 0.95, 0.95], [0.84, 1.15, 1.05], [0.9, 1, 1]],
    lift: 3.4,
    bend: 1,
  },
  hind: {
    upper: [[-0.22, 5.2, 4.6], [0, 4.8, 4.4], [0.42, 3, 3.4], [0.82, 1.6, 2.2], [1, 1.5, 2.6], [1.08, 1.3, 1.8]],
    lower: [[-0.06, 1.4, 1.8], [0.14, 1.15, 1.1], [0.7, 0.95, 0.95], [0.84, 1.1, 1.05], [0.9, 1, 1]],
    lift: 2.6,
    bend: -1,
  },
}
export const LEGS = [
  { kind: 'fore', near: false, footfall: 0.75, splay: -1.6, hip: [-16.6, -33.4], knee: [-17.8, -15.8], hoof: [-18, -0.6] },
  { kind: 'hind', near: false, footfall: 0.5, splay: 0, hip: [18.8, -36.4], knee: [24, -16.2], hoof: [21, -0.6] },
  { kind: 'fore', near: true, footfall: 0.25, splay: 2.4, hip: [-21, -33], knee: [-22.2, -15.4], hoof: [-22.4, 0] },
  { kind: 'hind', near: true, footfall: 0, splay: 0, hip: [23.2, -36], knee: [28.4, -15.6], hoof: [25.4, 0] },
].map((leg) => ({ ...leg, ...LEG_FORM[leg.kind], rest: limbAtRest(leg.hip, leg.knee, leg.hoof) }))

/** The head, about the joint where it meets the neck (0, 0), muzzle to the left. */
export const HEAD = [
  [1, -3.8], [-3.6, -5], [-7.4, -4.4], [-12.2, -2.6], [-15.8, -0.9], [-17.3, 0.9], [-16.9, 2.6],
  [-14.6, 3.2], [-12.2, 4.1], [-6.6, 5], [-2, 5.4], [1.8, 3.4], [2.6, -0.2],
]
/** Where the crest and the throat meet the head. */
const POLL = [1, -3.8]
const THROATLATCH = [1.8, 3.4]
const EAR_NEAR = { pivot: [-0.4, -4.4], d: 'M-1.6 -4.6Q-1.8 -12 4.6 -14.8Q5.6 -8.4 1.4 -3.8Z', inner: 'M0.2 -5.6Q0.6 -10.6 3.8 -13.2' }
const EAR_FAR = { pivot: [-2.6, -4.6], d: 'M-3.8 -4.8Q-4.6 -12.2 0.6 -15.4Q1.6 -9 -1.4 -4.2Z' }

/** Everything the page needs to draw a deer, part by part. Mirrored in `view`, so the deer face right. */
export const DEER = {
  view: '-44 -90 100 93',
  // Its shadow on the bank under it: a soft pencil line, as the bride and groom's (couple in banffScene.js).
  shadow: { d: 'M-28 0.8Q1 2.8 31 0.6', line: 0.2, width: 1.2 },
  legs: LEGS.map((leg) => {
    const look = { fill: leg.near ? NEAR_LEG : FAR_LEG, opacity: 0.95, line: leg.near ? 0.62 : 0.34, width: 0.5 }
    return {
      upper: { d: band(leg.hip, leg.knee, leg.upper), ...look },
      lower: { d: band(leg.knee, leg.hoof, leg.lower, [2.2, 1.1]), ...look },
    }
  }),
  body: [
    { d: curve(BODY, true), fill: COAT, line: 0.75, width: 0.8 },
    { d: bellyShade(), line: 0.34, width: 0.5 },
  ],
  tail: TAIL.shapes,
  neck: { fill: COAT, line: 0.72, width: 0.78 },
  farEar: { d: EAR_FAR.d, fill: '#8a6f55', line: 0.5, width: 0.5 },
  head: [
    { d: curve(HEAD, true), fill: COAT, line: 0.75, width: 0.75 },
    // The white of the chin, the eye and the nose.
    { d: 'M-14.4 3.2Q-12.4 4.3 -10.2 4.2', stroke: PALE, line: 0.85, width: 0.9 },
    { d: `${circle([-7, -1.9], 0.95)}${circle([-16.7, 1.1], 1.1)}`, fill: DARK, opacity: 0.9 },
  ],
  nearEar: [
    { d: EAR_NEAR.d, fill: COAT, line: 0.7, width: 0.6 },
    { d: EAR_NEAR.inner, line: 0.4, width: 0.45 },
  ],
}

/* ── how a deer moves ──────────────────────────────────────────────────── */

/** Fraction of a stride each hoof is on the ground. */
export const DUTY = 0.62
/** How far a planted hoof passes back under the body in one stride at an easy walk. */
export const TRAVEL = 17.5
/** An easy walk, in units of the drawing a second; strides are timed so the hooves never slide. */
const SPEED = 22

/** Where a deer holds its head (the joint of head and neck, in the body's frame) and how it is tipped. */
const HEAD_POSE = {
  walk: { x: -37.2, y: -60.4, angle: -28 },
  stand: { x: -36, y: -62.6, angle: -22 },
  alert: { x: -33.2, y: -69.2, angle: -10 },
  graze: { x: -38, y: -21, angle: -78 },
}

/** The middle of the body (x in the drawing), which a deer turns about. */
export const MIDDLE = 3
/** How broad a deer still looks end-on as it turns round: its girth, as a share of its length. */
const GIRTH = 0.32
/** How far its head comes round ahead of its body as a deer turns (radians, halfway round). */
const LEAD = 0.6
/** Half the neck's breadth, seen from in front, where it leaves the chest and where it meets the head. */
const NECK_WIDTH = { base: 6.5, head: 3.6 }
/** How far the chest reaches ahead of the body's middle, where the neck leaves it. */
const CHEST = 30

/**
 * The neck's two curves, the crest from the withers to the poll and the
 * throat from the head down to the brisket, in whatever frame the points are
 * given: each leaves the head back along it (`atPoll`, `atThroat`) and the
 * body leaning the way the deer faces (`forward`: 1 toward +x, −1 toward −x).
 */
function neckCurves({ withers, brisket, poll, throat, atPoll, atThroat, forward }) {
  const crestSpan = length(sub(poll, withers))
  const outOfWithers = unit(add(times(unit(sub(poll, withers)), 0.55), [0.45 * forward, -0.05]))
  const throatSpan = length(sub(brisket, throat))
  const outOfBrisket = unit(add(times(unit(sub(throat, brisket)), 0.6), [0.12 * forward, -0.4]))
  return {
    crest: [add(withers, times(outOfWithers, 0.4 * crestSpan)), add(poll, times(atPoll, 0.38 * crestSpan)), poll],
    gullet: [add(throat, times(atThroat, 0.38 * throatSpan)), add(brisket, times(outOfBrisket, 0.4 * throatSpan)), brisket],
  }
}

/** An angle (radians) put between straight up and straight up again by way of left, down and right. */
const upright = (a) => (a <= -Math.PI / 2 ? a + 2 * Math.PI : a)
/** The point a share `t` of the way from `a` to `b`. */
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]

/** Forward and up from the resting hoof. Both rigs solve their joints to this same target. */
export function hoofOffset(leg, p, travel) {
  const u = (((p.phase - leg.footfall) % 1) + 1) % 1
  let ahead
  let lift = 0
  if (u < DUTY) ahead = travel * (0.5 - u / DUTY)
  else {
    const s = (u - DUTY) / (1 - DUTY)
    ahead = travel * (smooth(s) - 0.5)
    lift = leg.lift * Math.min(1, 1.6 * Math.max(0, p.walk)) * Math.sin(Math.PI * s)
  }
  if (p.step && leg.kind === 'fore' && leg.near) {
    ahead -= p.step.back
    lift += p.step.lift
  }
  return [ahead + p.splay * leg.splay, lift]
}

/**
 * The parts' transforms for a pose: `walk` (0 standing … 1 an easy walk),
 * `phase` (how far into its stride), `headX`, `headY`, `headAngle` and `yaw`
 * (1 side-on, smaller turned toward us, below 0 looking back), `pitch` and
 * `splay` (tipped forward to graze), `sway` (weight shifting), small angles
 * for each ear and the tail, and `facing`: 1 facing right, −1 left, and on
 * its way round, the cosine of how far it has turned.
 *
 * Turning round, a deer swings its head and neck round first, looking back
 * the way it came (`yaw` below 0 as it starts), and its body follows: end-on
 * it still has its girth, so it never thins to nothing, and its neck rises
 * from the middle of its chest. Returns the transforms, the neck's outlines,
 * and `face`: how much the page squashes the drawing about the body's middle
 * (negative, mirrored to face left).
 */
export function poseDeer(p) {
  const w = Math.max(0, p.walk)
  const stride = 2 * Math.PI * p.phase
  const facing = clamp(p.facing ?? 1, -1, 1)
  const face = (facing < 0 ? -1 : 1) * Math.max(Math.abs(facing), GIRTH)
  // Twice a stride the body dips as the legs pass under it, and it rocks a little.
  const dip = 0.28 * w * (1 - Math.cos(2 * stride))
  const lean = p.pitch + 0.7 * w * Math.sin(stride)
  const body = compose(translate(p.sway, 1.3 * w + 0.5 * p.splay + dip), rotate(lean, PITCH_PIVOT))
  // End-on, the tail is out of sight behind the body.
  const tuck = smooth(Math.min(1, Math.abs(facing) / GIRTH))
  const transforms = {
    body: matrix(body),
    tail: matrix(compose(body, rotate(p.tail, TAIL.pivot), scale(tuck, tuck, TAIL.pivot))),
  }

  // Each hoof: planted, it passes back under the body as the deer walks on; lifted, it swings forward to land again.
  const travel = (TRAVEL * w) / (0.55 + 0.45 * w)
  LEGS.forEach((leg, index) => {
    const [ahead, lift] = hoofOffset(leg, p, travel)
    const hoof = [leg.hoof[0] - ahead, leg.hoof[1] - lift]
    const posed = reach(leg.rest, apply(body, leg.hip), hoof, leg.bend)
    transforms[`upper${index}`] = matrix(posed.upper)
    transforms[`lower${index}`] = matrix(posed.lower)
  })

  // The head nods with each step.
  const nod = 2 * stride
  const at = [p.headX + 0.8 * w * Math.sin(nod + 0.9), p.headY + 0.6 * w * Math.cos(nod + 0.9)]
  const tip = p.headAngle + p.nibble + 1.6 * w * Math.sin(nod + 0.4)
  transforms.earNear = matrix(rotate(p.earNear, EAR_NEAR.pivot))
  transforms.earFar = matrix(rotate(p.earFar, EAR_FAR.pivot))

  // The neck: the crest from the withers to the poll, the throat from the head down to the brisket, joined
  // smoothly to both. Its ends at the head follow the head as if it never turned past three-quarters.
  let neck
  if (Math.abs(facing) === 1) {
    const head = compose(body, translate(...at), rotate(tip))
    // Blend the gaze once, after projecting the ordinary pose in either view of the body.
    const width = p.focus ? lerp(p.yaw, Math.cos(p.bearing), p.focus) : p.yaw
    transforms.head = matrix(compose(head, scale(width, 1)))
    const nape = compose(head, scale(Math.max(0.45, Math.abs(width)), 1))
    const ends = {
      withers: apply(body, WITHERS),
      brisket: apply(body, BRISKET),
      poll: apply(nape, POLL),
      throat: apply(nape, THROATLATCH),
      atPoll: unit(direct(nape, [1, -0.1])),
      atThroat: unit(direct(nape, [0.7, 0.75])),
      forward: -1,
    }
    neck = { ...ends, ...neckCurves(ends), root: NECK_ROOT.map((q) => apply(body, q)) }
  } else {
    // On its way round. Worked out as it looks on the page (x across from the body's middle, the way it faces
    // drawn toward +x), then put back into the drawing, which the page squashes by `face`. The neck and head go
    // round as they would in the round (their x shrinks with `facing`), not stopping at the body's girth, so
    // they pass smoothly over the middle; the head comes round ahead of the body, pointing home all the way.
    const onPage = ([x, y]) => [facing * (MIDDLE - x), y]
    const inDrawing = ([x, y]) => [MIDDLE - x / face, y]
    const turned = Math.acos(facing)
    const round = (1 - Math.cos(turned + LEAD * Math.sin(turned))) / 2
    const joint = apply(body, at)
    const leading = lerp(clamp(-p.yaw, 0.3, 1), 1, round)
    // During a turn the ears and muzzle can still follow the bird across the page.
    const width = p.focus ? lerp(leading, -Math.cos(turned + p.bearing), p.focus) : leading
    const tilt = (lean + tip) * (2 * round - 1)
    const where = translate((1 - 2 * round) * (MIDDLE - joint[0]), joint[1])
    const head = compose(where, rotate(tilt), scale(width, 1))
    transforms.head = matrix(compose([-1 / face, 0, 0, 1, MIDDLE, 0], head))
    // The neck meets the head on the side the neck comes from, which changes as the head goes past it: the
    // ends where it meets come round with the head, by way of straight down.
    const meet = Math.max(0.45, Math.abs(width))
    const nape = compose(where, rotate(tilt), scale(lerp(-meet, meet, round), 1))
    const along = ([x, y]) => {
      const a = lerp(upright(Math.atan2(y, -meet * x)), upright(Math.atan2(y, meet * x)), round) + (tilt * Math.PI) / 180
      return [Math.cos(a), Math.sin(a)]
    }
    const ends = {
      withers: onPage(apply(body, WITHERS)),
      brisket: onPage(apply(body, BRISKET)),
      poll: apply(nape, POLL),
      throat: apply(nape, THROATLATCH),
      atPoll: along([1, -0.1]),
      atThroat: along([0.7, 0.75]),
      forward: facing,
    }
    const side = { ...ends, ...neckCurves(ends), root: NECK_ROOT.map((q) => onPage(apply(body, q))) }
    // Most of the way round, the neck is seen more from in front than from the side: a tapering column rising
    // from the top of the chest and leaning to the head. Its two sides are drawn alike, so it does not show that
    // which of them is the crest changes as the body goes past end-on.
    const top = apply(where, [0, 0])
    const middle = (ends.withers[0] + ends.brisket[0]) / 2
    // Its foot stays on the chest, inside the front of the body as the page draws it.
    const room = Math.max(0, Math.abs(face) * CHEST - NECK_WIDTH.base)
    const base = [Math.sign(middle) * Math.min(Math.abs(middle), room), (ends.withers[1] + ends.brisket[1]) / 2]
    const axis = unit(sub(top, base))
    const back = facing >= 0 ? [axis[1], -axis[0]] : [-axis[1], axis[0]]
    const rise = 0.35 * length(sub(top, base))
    const withers = add(base, [(facing >= 0 ? -1 : 1) * NECK_WIDTH.base, 0])
    const brisket = add(base, [(facing >= 0 ? 1 : -1) * NECK_WIDTH.base, 0])
    const poll = add(top, times(back, NECK_WIDTH.head))
    const throat = sub(top, times(back, NECK_WIDTH.head))
    const tube = {
      withers,
      brisket,
      poll,
      throat,
      crest: [add(withers, [0, -rise]), sub(poll, times(axis, rise)), poll],
      gullet: [sub(throat, times(axis, rise)), add(brisket, [0, -rise]), brisket],
      root: [mix(brisket, withers, 1 / 3), mix(brisket, withers, 2 / 3)],
    }
    const seen = smooth(clamp(2 * (1 - Math.abs(facing)), 0, 1))
    const blend = (a, b) => inDrawing(mix(a, b, seen))
    neck = Object.fromEntries(
      ['withers', 'brisket', 'poll', 'throat', 'crest', 'gullet', 'root'].map((key) => [
        key,
        Array.isArray(side[key][0]) ? side[key].map((q, index) => blend(q, tube[key][index])) : blend(side[key], tube[key]),
      ]),
    )
  }
  const crestPath = `M${point(neck.withers)}C${neck.crest.map(point).join(' ')}`
  const gulletPath = `M${point(neck.throat)}C${neck.gullet.map(point).join(' ')}`
  const root = neck.root.map(point).join('L')
  return {
    transforms,
    paths: {
      neck: `${crestPath}L${gulletPath.slice(1)}L${root}Z`,
      neckLine: `${crestPath}${gulletPath}`,
    },
    face,
  }
}

/* ── how a deer behaves ────────────────────────────────────────────────── */

/**
 * Where the doe and her yearling graze: on the bank at the left, below the
 * page's buttons (`doe`, `yearling`: where its legs stand, x in the drawing;
 * the doe in front). That is where they first appear; on every visit after,
 * each comes in from the left edge of the view and stops at its place, and
 * goes no further: no part of either deer ever reaches past the doe's nose
 * as she stands there.
 */
export const GRAZING = { doe: 330, yearling: 120 }
/** Moved to stay in view, the furthest right the doe stands: her nose well clear of the bride's train. */
const FURTHEST = COUPLE_AT.x - 160
/** How far apart they stand, at the least, when moved. */
const SPACING = 125

/** The doe and her yearling as drawn when nothing moves: grazing at their places, she with her head down, it looking our way. */
const HERD = [
  { scale: 1, home: GRAZING.doe, still: { headX: HEAD_POSE.graze.x, headY: HEAD_POSE.graze.y, headAngle: HEAD_POSE.graze.angle, pitch: -3.5, splay: 1, earNear: 8, earFar: 6 } },
  { scale: 0.78, home: GRAZING.yearling, still: { headX: HEAD_POSE.alert.x, headY: HEAD_POSE.alert.y, headAngle: HEAD_POSE.alert.angle - 2, yaw: 0.42, earNear: -7, earFar: -5 } },
]
const GROUND = 899
/** How hard a deer slows to a stop, in units of the drawing a second, each second. */
const BRAKE = 8

/** A pose for a deer standing still, as drawn when nothing moves. */
const restful = (overrides) => ({
  walk: 0, phase: 0, sway: 0, pitch: 0, splay: 0, yaw: 1, nibble: 0, earNear: 0, earFar: 0, tail: 0, facing: 1,
  headX: HEAD_POSE.stand.x, headY: HEAD_POSE.stand.y, headAngle: HEAD_POSE.stand.angle,
  ...overrides,
})

/** The doe and her yearling as drawn when nothing moves, as poses (for the 3D scene): each at its place (`x`), with its `scale`. */
export const STILL_HERD = HERD.map(({ scale, home, still }) => ({ ...restful(still), scale, x: home }))

/**
 * Each deer's place on the page: its box (it faces right, so the box is
 * mirrored), its still pose, and `pivot`: where its body's middle sits across
 * the box, which it turns about.
 */
export const HERD_LAYOUT = HERD.map(({ scale: k, home, still }) => ({
  home,
  box: { x: home - 44 * k, y: GROUND - 90 * k, w: 100 * k, h: 93 * k },
  // The box spans -44 … 56 of the mirrored drawing (DEER.view), where the body's middle is at -MIDDLE.
  pivot: (44 - MIDDLE) / 100,
  still: poseDeer(restful(still)),
}))

/**
 * Where each stops in this view: at its place, or, where the drawing's left
 * is cropped (as on phones), moved right just enough that the yearling's rump
 * is inside the view's edge, the doe a little ahead of it.
 */
function placesIn(view) {
  const yearling = Math.max(GRAZING.yearling, view.left + 50)
  const doe = Math.min(FURTHEST, Math.max(GRAZING.doe, yearling + SPACING))
  return { doe, yearling: Math.min(yearling, doe - SPACING) }
}

/**
 * With nothing moving, how far along the bank each deer (in HERD_LAYOUT's
 * order) stands from its home in this view: where it would stop to graze, so
 * that where the drawing's left is cropped it is still in sight.
 */
export function stillShifts(view) {
  const places = placesIn(view)
  return [places.doe - GRAZING.doe, places.yearling - GRAZING.yearling]
}

/** How a deer, looking about, holds its head: turned (`yaw`), tipped (`angle`) and raised (`x`, `y`). */
const LOOK = {
  ahead: { yaw: 1, angle: 0, x: 0, y: 0 },
  scent: { yaw: 1, angle: 8, x: 0.6, y: -0.8 }, // nose up, scenting the air
  toward: { yaw: 0.42, angle: -2, x: 0, y: 0 }, // toward us
  over: { yaw: 0.36, angle: 4, x: 0.4, y: -0.4 },
  back: { yaw: -0.8, angle: 3, x: 1.2, y: -0.6 }, // back the way it came
}

/**
 * A look round: the head sweeping from one side to the other, pausing on
 * each, now and then lifting to scent the air. `last` ends it looking back
 * the way it came, as a deer does before it turns to go.
 */
function sweep(rand, last = false) {
  const outward = rand() < 0.5 ? [LOOK.ahead, rand() < 0.5 ? LOOK.toward : LOOK.over, LOOK.back] : [LOOK.back, LOOK.toward, LOOK.ahead]
  if (rand() < 0.3) outward.splice(1, 0, LOOK.scent)
  const list = last && outward[outward.length - 1] !== LOOK.back ? [...outward, LOOK.toward, LOOK.back] : outward
  return list.map((look) => ({ look, time: between(rand, 0.8, 1.8) }))
}

/**
 * What a deer does at its place: grazing and looking round by turns, two or
 * three times, and a last look round before it turns to go.
 */
function stay(rand) {
  const list = []
  const rounds = rand() < 0.6 ? 2 : 3
  for (let index = 0; index < rounds; index += 1) {
    list.push({ kind: 'graze', time: between(rand, 4, 7) })
    if (index < rounds - 1) list.push({ kind: 'look', glances: sweep(rand) })
  }
  list.push({ kind: 'look', glances: sweep(rand, true) })
  return list
}

function createDeer({ scale: k, home, still }, rand) {
  return {
    scale: k,
    home,
    still,
    rand,
    mode: 'away',
    x: -1e4,
    // How far it has faded in (it fades in only where it first appears, standing at its place).
    shown: 1,
    wait: 0,
    routine: [],
    activity: null,
    timer: 0,
    glances: [],
    glance: LOOK.ahead,
    glanceTimer: 0,
    nibbling: false,
    nibbleTimer: 0,
    chew: 0,
    turnTime: 0,
    turnFrom: null,
    turnLength: 2,
    goIn: null,
    earTimer: between(rand, 1, 4),
    earKick: [0, 0],
    kickTimer: 0,
    tailTimer: between(rand, 2, 6),
    tailKick: 0,
    swayPhase: rand() * 2 * Math.PI,
    // The pose, eased toward what the deer means to do.
    ...restful({ phase: rand(), headX: HEAD_POSE.walk.x, headY: HEAD_POSE.walk.y, headAngle: HEAD_POSE.walk.angle }),
    speed: {},
  }
}

/** On to the next thing at its place: graze or look round. When it has done them all, it is ready to go. */
function nextActivity(d) {
  const step = d.routine.shift()
  if (!step) {
    d.activity = 'ready'
    return
  }
  if (d.activity === 'graze' && step.kind === 'look') d.chew = between(d.rand, 1.4, 2.8)
  d.activity = step.kind
  d.timer = step.time ?? Infinity
  d.glances = step.glances ? [...step.glances] : []
  d.glanceTimer = 0
}

/**
 * One moment in a deer's life: decide what it is doing, ease its pose toward
 * that, and move it along. `place` is where it stops; `lead` is the deer it
 * must keep clear of, if any. Returns false while it is out of sight.
 */
function live(d, dt, time, view, place, lead) {
  if (d.mode === 'away') return false
  d.shown = Math.min(1, d.shown + dt / 1.6)
  const { rand } = d
  const k = d.scale
  let want = 0
  let head = HEAD_POSE.walk
  let glance = null
  let headTime = 0.55

  if (d.mode === 'enter') {
    // In along the bank, slowing in time to stop at its place, and never past it.
    want = 1
    if (lead && lead.mode !== 'away') want = Math.min(want, clamp((lead.x - 38 * lead.scale - (d.x + 54 * k) - 14) / 40, 0, 1))
    const reachable = Math.sqrt(2 * BRAKE * Math.max(0, place - d.x)) / SPEED
    want = Math.min(want, reachable)
    if (d.walk > reachable) {
      d.walk = reachable
      d.speed.walk = 0
    }
    if (place - d.x < 0.4 && d.walk < 0.05) {
      d.x = Math.max(d.x, Math.min(place, d.x + 0.4))
      d.mode = 'stay'
      d.routine = stay(rand)
      d.activity = null
      nextActivity(d)
    }
  }

  if (d.mode === 'stay') {
    d.timer -= dt
    if (d.activity === 'graze') {
      head = HEAD_POSE.graze
      headTime = 0.9
      // Nibbling, in short bursts.
      d.nibbleTimer -= dt
      if (d.nibbleTimer <= 0) {
        d.nibbling = !d.nibbling
        d.nibbleTimer = d.nibbling ? between(rand, 1.2, 3) : between(rand, 0.8, 2.2)
      }
      if (d.timer <= 0) nextActivity(d)
    } else {
      head = HEAD_POSE.alert
      headTime = 0.5
      d.glanceTimer -= dt
      if (d.glanceTimer <= 0 && d.glances.length) {
        const next = d.glances.shift()
        d.glance = next.look
        d.glanceTimer = next.time
      }
      glance = d.glance
      if (d.glanceTimer <= 0 && !d.glances.length && d.activity === 'look') nextActivity(d)
      if (d.activity === 'ready') glance = LOOK.back
    }
  }

  if (d.mode === 'turn') {
    // First the head goes round, looking back the way it came. Once it has, the body turns after it, a step or two
    // on the spot about its middle, so it stays where it stands; the head leads it round (poseDeer draws the turn,
    // from how far round the body is and how far back the head was turned), until it faces home.
    d.turnTime += dt
    head = HEAD_POSE.alert
    glance = LOOK.back
    if (d.turnFrom === null && (d.yaw <= -0.5 || d.turnTime > 2)) {
      d.turnFrom = d.turnTime
      d.yaw = Math.min(d.yaw, -0.5)
      d.speed.yaw = 0
    }
    if (d.turnFrom !== null) {
      const u = smooth(clamp((d.turnTime - d.turnFrom) / d.turnLength, 0, 1))
      d.facing = Math.cos(Math.PI * u)
      want = 0.22 * Math.sin(Math.PI * u)
      head = u > 0.5 ? HEAD_POSE.walk : HEAD_POSE.alert
      glance = null
      if (u >= 1) {
        d.mode = 'leave'
        d.facing = -1
        d.yaw = 1
      }
    }
  }

  if (d.mode === 'leave') {
    // Back the way it came, keeping a few steps behind the one ahead of it.
    want = 1
    if (lead && lead.mode === 'leave') want = Math.min(want, clamp((d.x - 60 * k - (lead.x + 32 * lead.scale) - 14) / 40, 0, 1))
    else if (lead && lead.mode !== 'away') want = 0
    if (d.x + 36 * k < view.left) {
      d.mode = 'away'
      d.x = -1e4
      return false
    }
  }

  const grazing = d.mode === 'stay' && d.activity === 'graze'
  const looking = (d.mode === 'stay' && d.activity !== 'graze') || (d.mode === 'turn' && d.turnFrom === null)
  ease(d, 'walk', want, want > d.walk ? 0.9 : 0.7, dt)
  // Chewing, as it lifts its head from the grass.
  d.chew = Math.max(0, d.chew - dt)
  const chew = d.chew > 0 && looking ? 1.1 * Math.sin(2 * Math.PI * 1.7 * time) * Math.min(1, d.chew) : 0
  ease(d, 'headX', head.x + (glance ? glance.x : 0), headTime, dt)
  ease(d, 'headY', head.y + (glance ? glance.y : 0), headTime, dt)
  ease(d, 'headAngle', head.angle + (glance ? glance.angle : 0) + chew, headTime, dt)
  if (d.mode !== 'turn' || d.turnFrom === null) ease(d, 'yaw', glance ? glance.yaw : 1, 0.4, dt)
  ease(d, 'nibble', grazing && d.nibbling ? 2.6 * Math.sin(2 * Math.PI * 2.3 * time) : 0, 0.1, dt)
  ease(d, 'pitch', grazing ? -3.5 : looking ? 0.6 : 0, 0.9, dt)
  ease(d, 'splay', grazing ? 1 : 0, 0.8, dt)
  ease(d, 'sway', 0.35 * Math.sin(1.05 * time + d.swayPhase) * (1 - Math.min(1, d.walk)), 0.6, dt)

  // An ear twitches now and then, more often on the alert; the tail flicks.
  d.earTimer -= dt
  if (d.earTimer <= 0) {
    d.earKick[rand() < 0.5 ? 0 : 1] = (rand() < 0.5 ? -1 : 1) * between(rand, 9, 15)
    d.kickTimer = 0.16
    d.earTimer = looking ? between(rand, 0.8, 3) : between(rand, 1.4, 5)
  }
  d.kickTimer -= dt
  if (d.kickTimer <= 0) d.earKick = [0, 0]
  const earBase = grazing ? 8 : looking ? -7 : 0
  ease(d, 'earNear', earBase + d.earKick[0], 0.07, dt)
  ease(d, 'earFar', earBase * 0.8 + d.earKick[1], 0.07, dt)
  d.tailTimer -= dt
  if (d.tailTimer <= 0) {
    d.tailKick = 0.3
    d.tailTimer = between(rand, 3, 9)
  }
  d.tailKick -= dt
  ease(d, 'tail', d.tailKick > 0 ? -24 : 0, 0.1, dt)

  // Along the bank, the way it faces, at the pace its legs set.
  const pace = Math.max(0, d.walk)
  d.phase = (d.phase + ((DUTY * SPEED) / (TRAVEL * k)) * (0.55 + 0.45 * pace) * dt) % 1
  if (d.mode === 'enter') d.x = Math.min(place, d.x + SPEED * pace * dt)
  else if (d.mode === 'leave') d.x -= SPEED * pace * dt
  return true
}

/** Start a deer in from the left edge of the view, already walking, out of sight until it steps in. */
function enter(d, view) {
  Object.assign(d, restful({ walk: 1, phase: d.phase, headX: HEAD_POSE.walk.x, headY: HEAD_POSE.walk.y, headAngle: HEAD_POSE.walk.angle }))
  d.speed = {}
  d.mode = 'enter'
  d.shown = 1
  d.x = view.left - 58 * d.scale
}

/**
 * Start a deer already standing at its place, as it is drawn when nothing
 * moves, fading in as the drawing finishes: the doe grazing, the yearling
 * looking our way before it looks round. Then on with its time there.
 */
function settle(d, place, rand, first = []) {
  Object.assign(d, restful({ ...d.still, phase: d.phase }))
  d.speed = {}
  d.mode = 'stay'
  d.shown = 0
  d.x = place
  d.routine = [...first, ...stay(rand)]
  d.activity = null
  nextActivity(d)
}

/** Start a deer turning to go home. */
function turn(d) {
  d.mode = 'turn'
  d.turnTime = 0
  d.turnFrom = null
  d.turnLength = between(d.rand, 2, 2.6)
}

/* The splash, then the rising eagle. Only the successful strike starts a
 * watch. Keep its time on the river clock so pauses and view changes cannot
 * restart it. The two views share this one point in the drawing. */
const WATCH = [
  { delay: 0.12, raise: 0.94, relax: 2.25, settle: 1.35 },
  { delay: 0.31, raise: 0.77, relax: 2.56, settle: 1.18 },
]
const WATCH_END = Math.max(...WATCH.map(({ delay, relax, settle }) => delay + relax + settle))
const ramp = (t, start, duration) => smooth(clamp((t - start) / duration, 0, 1))

export function watchCatch(previous, river, perching) {
  const { time, lastStrike } = river.water
  if (!lastStrike || time - lastStrike.time >= WATCH_END) return null
  const eagle = perching.look()
  if (!eagle?.held) return null
  let watch = previous
  if (watch?.strike !== lastStrike) {
    if (eagle.mode !== 'FISH_CAPTURE') return null
    const { x, y } = lastStrike
    watch = { strike: lastStrike, age: 0, x, y, depth: -onGround([x, y])[2], speed: {} }
  }
  const age = time - lastStrike.time
  if (perching.visible && eagle.feetAt) {
    const [x, y] = river.from(eagle.feetAt)
    // Let the gaze linger on the water, then follow the talons without
    // chasing every wingbeat. Hold the last sightline as the eagle leaves.
    const follow = ramp(age, 0.35, 0.7)
    ease(watch, 'x', lerp(lastStrike.x, x, follow), 0.22, age - watch.age)
    ease(watch, 'y', lerp(lastStrike.y, y, follow), 0.22, age - watch.age)
  }
  watch.age = age
  watch.target = unproject([watch.x, watch.y], watch.depth)
  return watch
}

/** Overlay the response on the live pose. The normal gait, turns, grazing
 * schedule and random stream run untouched underneath it. */
function watching(d, index, watch, brace) {
  const { delay, raise, relax, settle } = WATCH[index]
  const t = watch.age - delay
  if (t <= 0 || t >= relax + settle) return d
  const young = index === 1
  const release = 1 - ramp(t, relax, settle)
  const listen = ramp(t, 0, 0.19) * release
  const lift = ramp(t, 0.09, raise) * release
  const focus = ramp(t, 0.19, raise) * release
  const still = 1 - clamp(d.walk, 0, 1)
  const weight = ramp(t, 0.16, 0.64) * release * still
  const down = clamp((d.headY - HEAD_POSE.stand.y) / (HEAD_POSE.graze.y - HEAD_POSE.stand.y), 0, 1)

  // The bank stands about 40 cm above the river. Read the bird's bearing
  // relative to the shoulders, limiting the turn if walking away from it.
  const [x, y, z] = onGround([d.x, GROUND], 0.4)
  const [tx, ty, tz] = watch.target
  const turned = Math.acos(clamp(d.facing, -1, 1))
  const bearing = clamp(Math.atan2(tz - z, tx - x) - turned, -1.24, 1.24)
  const elevation = Math.atan2(ty - y - 1.1 * d.scale, Math.hypot(tx - x, tz - z)) * 180 / Math.PI
  const tip = clamp(elevation, -11, 13) - (young ? 6 : 8)
  const twitch = (at) => ramp(t, at, 0.09) - ramp(t, at + 0.09, 0.16)
  const flick = ramp(t, 0.48, 0.16) - ramp(t, 0.68, 0.32)
  const pose = {
    ...d,
    focus, bearing,
    look: lerp(Math.acos(clamp(d.yaw, -1, 1)) * (1 - turned / Math.PI), bearing, focus),
    nibble: d.nibble * (1 - listen),
    // Sweep the poll forward on the way up, keeping the neck clear of the chest.
    headX: lerp(d.headX, HEAD_POSE.alert.x + (young ? 0.5 : 0), lift) - 16 * lift * (1 - lift) * down,
    headY: lerp(d.headY, HEAD_POSE.alert.y - 0.7 * Math.sin(2.7 * t) - (young ? 0.9 : 0), lift),
    headAngle: lerp(d.headAngle, tip, lift),
    pitch: lerp(d.pitch, -0.55, weight),
    sway: d.sway + (young ? 0.58 : 1.18) * weight,
    earNear: lerp(d.earNear, -25 - 12 * twitch(young ? 0.19 : 0.08) + 7 * twitch(1.23), listen),
    earFar: lerp(d.earFar, -13 - 15 * twitch(young ? 0.04 : 0.22) - 5 * twitch(1.67), listen),
    tail: lerp(d.tail, (young ? -15 : -8) * flick, listen),
  }
  if (brace) {
    // Take weight off the near foreleg before drawing it back. Plant it
    // through the look, then lift it clear again to return to the stance.
    const back = ramp(t, 0.43, 0.39) - ramp(t, 2.39, 0.48)
    pose.step = { back: 3.1 * back, lift: 1.9 * Math.sin(Math.PI * back) }
  }
  return pose
}

/**
 * The doe and her yearling, living: call `update` every frame with the
 * seconds since the last and the stretch of the drawing in view (`left`,
 * `right`, in its units). Each member then has `visible`, `shift` (how far
 * along the bank from home it is, in the drawing's units), `facing` (how the
 * page squashes its drawing about the body's middle: 1 facing right, −1
 * left; between, it is turning) and `frame`.
 *
 * They start at their places, fading in at TIMING.deer in the drawing's
 * schedule: they graze, lift their heads to look round, graze again. When
 * the doe has had her last look round, back the way they came, the yearling
 * turns for home and the doe after it, and they walk back out of sight on
 * the left. A little later they come again: the doe walks in from the left
 * edge, her yearling a few steps behind, each slows to a stop at its place,
 * and so on, over and over. How long each thing takes varies every time.
 * Each member also has `opacity`, for that first fading in.
 */
export function createHerd(rand = Math.random, { draw = true } = {}) {
  const [doe, yearling] = HERD.map((member) => createDeer(member, rand))
  doe.wait = TIMING.deer * PACE
  let first = true
  let follow = 140
  let time = 0
  let strike = null
  let brace = false
  const members = [doe, yearling].map((d) => ({ deer: d, visible: false, shift: 0, facing: 1, opacity: 1, frame: null }))
  function firstVisit(places) {
    first = false
    doe.wait = 0
    settle(doe, places.doe, rand)
    settle(yearling, places.yearling, rand, [{ kind: 'look', glances: [{ look: LOOK.toward, time: between(rand, 2, 3.5) }, ...sweep(rand)] }])
  }
  return {
    members,
    // The completed drawing already shows both deer. Skip only their initial delay and fade.
    finishEntrance(view) {
      if (first) firstVisit(placesIn(view))
      doe.shown = 1
      yearling.shown = 1
    },
    update(dt, view, watch = null) {
      time += dt
      const places = placesIn(view)
      // A visit: the first time, they are there as the drawing finishes; after, the doe comes in once the last
      // visit is over and she has waited, the yearling once she is well in.
      if (doe.mode === 'away' && yearling.mode === 'away') {
        doe.wait -= dt
        if (doe.wait <= 0 && first) firstVisit(places)
        else if (doe.wait <= 0) {
          enter(doe, view)
          follow = between(rand, 110, 170)
        }
      }
      if (yearling.mode === 'away' && ((doe.mode === 'enter' && doe.x > view.left + follow) || doe.mode === 'stay')) enter(yearling, view)
      const doeReady = doe.mode === 'stay' && doe.activity === 'ready'
      if (yearling.mode === 'stay' && yearling.activity === 'ready' && !doeReady) {
        yearling.routine = [{ kind: 'graze', time: between(rand, 3, 6) }, { kind: 'look', glances: sweep(rand) }]
        nextActivity(yearling)
      }
      // Time to go: the doe has looked round her last; the yearling turns first, being nearer home, and she after it.
      if (doeReady) {
        if (yearling.mode === 'stay') {
          // A moment after her, a little longer if it was grazing; it lifts its head as it looks back to turn.
          yearling.goIn ??= yearling.activity === 'graze' ? between(rand, 0.8, 1.5) : between(rand, 0.3, 0.9)
          yearling.goIn -= dt
          if (yearling.goIn <= 0) {
            yearling.goIn = null
            turn(yearling)
          }
        } else if (yearling.mode !== 'enter' && (yearling.mode !== 'turn' || yearling.turnTime > 1.4)) turn(doe)
      }
      const shown = [
        live(doe, dt, time, view, places.doe, yearling.mode === 'leave' || yearling.mode === 'turn' ? yearling : null),
        live(yearling, dt, time, view, places.yearling, yearling.mode === 'enter' ? doe : null),
      ]
      if (doe.mode === 'away' && yearling.mode === 'away' && doe.wait <= 0) doe.wait = between(rand, 5, 11)
      if (watch && watch.strike !== strike) {
        strike = watch.strike
        // Only the stationary doe steps, and only with time before her last look home.
        brace = doe.mode === 'stay' && doe.walk < 0.01 && (doe.activity === 'graze' || doe.routine.length > 0)
      }
      members.forEach((member, index) => {
        member.visible = shown[index]
        if (!member.visible) return
        member.shift = member.deer.x - member.deer.home
        member.opacity = smooth(member.deer.shown)
        member.pose = watch ? watching(member.deer, index, watch, index === 0 && brace) : member.deer
        if (draw) {
          member.frame = poseDeer(member.pose)
          member.facing = member.frame.face
        }
      })
    },
  }
}
