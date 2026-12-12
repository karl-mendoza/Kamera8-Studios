/**
 * The bride and groom on the riverbank in the Banff sketch: how they are
 * drawn, and how they move: turning to look at each other, reaching for each
 * other's hand, shifting their weight, leaning in.
 *
 * She stands on the left and he on the right, both facing us, drawn 50 units
 * tall with their feet at 0 (he is drawn 7% taller). Each is a jointed
 * drawing: the whole figure sways a little from the feet; an upper body leans
 * from the waist; a head tilts and turns (its hair is drawn afresh as it
 * turns); and the arm toward the other, in two segments, reaches, so that
 * their hands meet between them. `poseCouple` turns a pose into transforms
 * for the parts, and `createCouple` decides, moment by moment, what they do.
 */
import { add, apply, band, between, circle, clamp, compose, ease, lerp, limbAtRest, matrix, pick, point, reach, rotate, scale, smooth, translate } from './banffRig'
import { COUPLE_AT, PACE, TIMING } from './banffScene'

const GOWN = '#fffefb'
/** His suit and their hair: near black by day, lifted a little at night so they stand out from the bank. */
const SUIT = 'var(--sk-suit)'
const BLUSH = '#c4877f'
const SAGE = '#7c8c68'
/** Faces and hands, left almost the paper's own colour, as in a fashion sketch. */
const SKIN = '#ecdccb'

/** He stands to her right, drawn 7% taller (from his feet up), and back again. */
const HIS_PLACE = compose(translate(17.3, 0), scale(1.07))
const HIS_PLACE_BACK = compose(scale(1 / 1.07), translate(-17.3, 0))

const outlined = (d, fill, line = 0.62, width) => ({ d, fill, line, width })
const ellipse = ([cx, cy], rx, ry) => `M${point([cx - rx, cy])}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`

/* ── her: white gown with a train, off the shoulder, veil, blush roses ─── */

const HER = {
  waist: [0, -30.4],
  neck: [0, -42.4],
  head: { c: [0, -46.15], rx: 2.95, ry: 4.05 },
  veilPin: [-1.3, -47.2],
  /** The arm toward him, as it hangs at her side: shoulder, elbow, wrist. Reaching, the elbow stays by her side. */
  arm: limbAtRest([3.9, -38.9], [4.9, -32], [5.3, -25.1]),
  bend: 1,
}
const HER_SHAPES = {
  // Her veil hangs behind her, pinned at the crown.
  veil: { d: 'M-1.3 -47.2Q-6.3 -44.4 -9.1 -35.2Q-11.1 -26.4 -14.3 -17.4Q-10.1 -19 -6.9 -24.6Q-3.9 -31.4 -2.9 -40.8Z', fill: GOWN, opacity: 0.8, line: 0.4 },
  // The skirt, flaring from the waist, its train sweeping out on the ground; soft folds and the shade along its far side.
  skirt: [
    outlined('M3.2 -30.4Q5.5 -17.6 9.9 -0.6Q4.9 0.5 -0.3 0.3Q-5.3 0.4 -9.3 -0.2Q-13.9 0.5 -18.3 0.7Q-14.3 -1.1 -10.9 -3Q-6.5 -16.6 -3.1 -30.4Z', GOWN),
    { d: 'M1.1 -29.6Q2.1 -16 4.9 -1.2M-1 -29.6Q-1.4 -15 -2.1 -0.9M-2.5 -29.8Q-4.5 -16 -7.1 -1.1M-5.3 -19.6l-1.4 4M-6.3 -13.4l-1.5 4.2M-7.3 -7.4l-1.6 4.4M-10.3 -1.8l-3.6 1.6', line: 0.32, width: 0.3 },
  ],
  // Bare shoulders above the bodice; the other arm holding the bouquet at her waist.
  upper: [
    outlined('M4.7 -39.2Q3.7 -40.6 1.5 -40.8Q0.9 -41.4 0.9 -42.6L-0.9 -42.6Q-0.9 -41.4 -1.5 -40.8Q-3.7 -40.6 -4.7 -39.2L-4 -38.4L4.1 -38.4Z', SKIN, 0.5, 0.3),
    outlined('M4.1 -39.4Q2.1 -40.3 0.1 -39Q-2 -40.3 -4 -39.4L-3.4 -34.2Q-2.9 -32 -3.2 -30.2L3.3 -30.2Q3 -32 3.5 -34.2Z', GOWN),
    outlined('M-3.7 -38.9Q-5.7 -34 -4.5 -29.4L-3.2 -29.6Q-4 -33.6 -2.7 -36.8Z', SKIN, 0.55, 0.3),
    { d: 'M-1.1 -29.8l1.4 2.4M-4.1 -29.4l-1.6 2.2M-2.5 -28.4l-0.2 3.2', stroke: SAGE, line: 0.7, width: 0.5 },
    { d: `${circle([-0.9, -28.8], 1.4)}${circle([-3.5, -29.1], 1.3)}${circle([-2.3, -27.4], 1.2)}`, fill: BLUSH },
    outlined(circle([-2.3, -30.4], 1), GOWN, 0.3),
  ],
  arm: outlined(band([3.9, -38.9], [4.9, -32], [[-0.08, 0.72, 0.72], [0, 0.68, 0.68], [1, 0.5, 0.5]]), SKIN, 0.55, 0.3),
  forearm: [
    // The elbow, so the arm stays whole as it bends.
    { d: circle([4.9, -32], 0.5), fill: SKIN },
    outlined(band([4.9, -32], [5.3, -25.1], [[0, 0.52, 0.52], [1, 0.4, 0.4]]), SKIN, 0.55, 0.3),
    outlined(ellipse([5.36, -24.3], 0.68, 0.95), SKIN, 0.6, 0.3),
  ],
  face: outlined(ellipse([0, -46.15], 2.95, 4.05), SKIN, 0.6, 0.32),
}

/* ── him: black tuxedo, white shirt, bow tie, blush boutonnière ─────────── */

const HIM = {
  hips: [0, -21.5],
  neck: [0, -42.1],
  head: { c: [0, -45.85], rx: 3.1, ry: 3.75 },
  /** The arm toward her, as it hangs at his side. Reaching, the elbow stays by his side. */
  arm: limbAtRest([-5.5, -39.4], [-6.6, -31.7], [-7, -24.1]),
  bend: -1,
}
const HIM_SHAPES = {
  legs: [
    { d: 'M-6.3 -21.6L-0.9 -21.6L-1.5 -0.6L-4.5 -0.6ZM0.9 -21.6L6.3 -21.6L4.7 -0.6L1.7 -0.6Z', fill: SUIT, opacity: 0.92 },
    { d: 'M-5.3 -0.9h3.7v1.2h-3.7ZM1.6 -0.9h3.7v1.2h-3.7Z', fill: SUIT },
  ],
  // His other arm at his side, the jacket, shirt, bow tie and boutonnière.
  upper: [
    { d: 'M5.8 -39.5Q8 -32 7.8 -24L6.2 -24Q6.4 -32 4.4 -38.6Z', fill: SUIT, opacity: 0.92 },
    outlined(circle([7, -23.1], 0.9), SKIN, 0.6, 0.3),
    { d: 'M-5.6 -40.4Q-4 -41.7 0 -41.6Q4 -41.7 5.6 -40.4L6.5 -30L6.9 -21.5L-6.9 -21.5L-6.5 -30Z', fill: SUIT, opacity: 0.92 },
    { d: 'M-1.7 -41.3L0 -32.6L1.7 -41.3Z', fill: GOWN },
    { d: 'M-1.6 -40.5L0 -39.8L1.6 -40.5L1.6 -39L0 -39.8L-1.6 -39Z', fill: SUIT },
    { d: circle([3.4, -36.8], 0.8), fill: BLUSH },
  ],
  arm: { d: band([-5.5, -39.4], [-6.6, -31.7], [[-0.1, 1.25, 1.25], [0, 1.2, 1.2], [1, 1, 1]]), fill: SUIT, opacity: 0.92 },
  forearm: [
    { d: circle([-6.6, -31.7], 1), fill: SUIT, opacity: 0.92 },
    { d: band([-6.6, -31.7], [-7, -24.1], [[0, 1, 1], [0.88, 0.86, 0.86], [1, 0.82, 0.82]]), fill: SUIT, opacity: 0.92 },
    // The white of his shirt cuff, and his hand.
    { d: band([-6.95, -25], [-7, -24.1], [[0, 0.88, 0.88], [1, 0.84, 0.84]]), fill: GOWN },
    outlined(ellipse([-7.04, -23.25], 0.78, 1), SKIN, 0.6, 0.3),
  ],
  face: outlined(ellipse([0, -45.85], 3.1, 3.75), SKIN, 0.6, 0.32),
}

/** Everything the page needs to draw them, part by part, in a box of the drawing around them. */
export const COUPLE = {
  box: { x: COUPLE_AT.x - 44, y: COUPLE_AT.y - 116, w: 104, h: 122 },
  place: matrix(compose(translate(COUPLE_AT.x, COUPLE_AT.y), scale(COUPLE_AT.scale))),
  her: HER_SHAPES,
  him: HIM_SHAPES,
  hair: { fill: SUIT, opacity: 0.9 },
}

/* ── how they move ─────────────────────────────────────────────────────── */

/**
 * Hair over a head that turns: `look` from −1 (turned to our left) through 0
 * (facing us) to 1 (to our right). Facing us it frames the face; turned, it
 * covers the back of the head down toward the nape and draws back from the
 * temple on the side the face turns to. `style` gives, facing us and turned,
 * where its edge ends round the head (degrees clockwise from the right: the
 * back end, then the front) and the hairline's two control points (in the
 * head's half-widths and half-heights from its middle; the front one first).
 */
function hair({ c: [cx, cy], rx, ry }, look, style) {
  const a = Math.min(1, Math.abs(look))
  const side = look < 0 ? -1 : 1
  const at = ([x, y]) => [cx + side * x * rx, cy + y * ry]
  const mix = ([p, q]) => at([lerp(p[0], q[0], a), lerp(p[1], q[1], a)])
  const from = lerp(style.back[0], style.back[1], a)
  const to = lerp(style.front[0], style.front[1], a)
  const rim = Array.from({ length: 15 }, (_, index) => {
    const t = (lerp(from, to, index / 14) * Math.PI) / 180
    return at([1.06 * Math.cos(t), 1.06 * Math.sin(t)])
  })
  return `M${rim.map(point).join('L')}C${point(mix(style.frontLine))} ${point(mix(style.backLine))} ${point(rim[0])}Z`
}
/* Hers covers her ears, swept up; his is short, to the top of the ears. */
const HER_HAIR = { back: [160, 128], front: [380, 300], frontLine: [[0.62, -0.74], [0.15, -0.55]], backLine: [[-0.62, -0.74], [-0.38, 0.05]] }
const HIS_HAIR = { back: [170, 140], front: [370, 298], frontLine: [[0.6, -0.72], [0.15, -0.62]], backLine: [[-0.6, -0.72], [-0.35, -0.1]] }

/** Her hair is up: a knot that peeks over her crown, and shows behind her head as she turns. */
function bun({ c: [cx, cy], rx, ry }, look) {
  const a = Math.min(1, Math.abs(look))
  const t = ((270 - (look < 0 ? -1 : 1) * 70 * a) * Math.PI) / 180
  const out = -0.6 + 1.5 * a
  return circle([cx + (rx + out) * Math.cos(t), cy + (ry + out) * Math.sin(t)], 1.45)
}

/** On its way to the other's hand, or back, a hand rises a little, as hands do. */
function carry(rest, target, hold) {
  const t = clamp(hold, 0, 1)
  return [lerp(rest[0], target[0], t), lerp(rest[1], target[1], t) - 1.4 * Math.sin(Math.PI * t)]
}

/**
 * The parts' transforms for a pose. For each of `her` and `him`: `look` (−1
 * … 1, as for `hair`); `sway` (the whole figure, from the feet), `lean` (the
 * upper body, from the waist) and `tilt` (the head), in degrees clockwise, so
 * she leans toward him with positive values and he toward her with negative;
 * and `hold`, from 0 (hand at the side) to 1 (holding hands). For her, `veil`
 * (degrees it lifts); for both, `swing`: how far their joined hands sway.
 */
export function poseCouple({ her, him, swing = 0 }) {
  const herAll = rotate(her.sway)
  const herUpper = rotate(her.lean, HER.waist)
  const herHead = compose(herUpper, rotate(her.tilt, HER.neck))
  const himAll = rotate(him.sway)
  const himUpper = rotate(him.lean, HIM.hips)
  const himHead = compose(himUpper, rotate(him.tilt, HIM.neck))

  // Their hands meet between them, a little higher as they lean in. Each reaches for it from where they stand.
  const inward = clamp((her.lean - him.lean) / 5, 0, 1)
  const clasp = [7.6 + swing, -25.4 - 0.6 * inward]
  const herTarget = apply(rotate(-her.sway), add(clasp, [-0.9, -0.8]))
  const himTarget = apply(compose(rotate(-him.sway), HIS_PLACE_BACK), add(clasp, [0.9, -0.8]))
  const herWrist = carry(apply(herUpper, [5.3, -25.1]), herTarget, her.hold)
  const himWrist = carry(apply(himUpper, [-7, -24.1]), himTarget, him.hold)
  const herArm = reach(HER.arm, apply(herUpper, HER.arm.root), herWrist, HER.bend)
  const himArm = reach(HIM.arm, apply(himUpper, HIM.arm.root), himWrist, HIM.bend)

  return {
    transforms: {
      her: matrix(herAll),
      herVeil: matrix(compose(herHead, rotate(her.veil, HER.veilPin))),
      herUpper: matrix(herUpper),
      herArm: matrix(herArm.upper),
      herForearm: matrix(herArm.lower),
      herHead: matrix(herHead),
      him: matrix(compose(HIS_PLACE, himAll)),
      himUpper: matrix(himUpper),
      himArm: matrix(himArm.upper),
      himForearm: matrix(himArm.lower),
      himHead: matrix(himHead),
    },
    paths: {
      herBun: bun(HER.head, her.look),
      herHair: hair(HER.head, her.look, HER_HAIR),
      himHair: hair(HIM.head, him.look, HIS_HAIR),
    },
  }
}

/* ── what they do ──────────────────────────────────────────────────────── */

const STILL = { look: 0, tilt: 0, lean: 0, sway: 0, hold: 0, veil: 0 }
/** As they appear: side by side, facing us, their hands at their sides. */
export const COUPLE_START = poseCouple({ her: STILL, him: STILL })
/** Holding hands, turned to each other: how they stand when nothing moves. */
export const FOND = { her: { look: 0.8, tilt: 3.5, lean: 0.5 }, him: { look: -0.75, tilt: -2.5, lean: -0.4 } }
export const COUPLE_STILL = poseCouple({
  her: { ...STILL, ...FOND.her, hold: 1, veil: 1.5 },
  him: { ...STILL, ...FOND.him, hold: 1 },
})

/** How long a turn of the head, a tilt and a lean take to settle: slow and gentle. */
const SETTLE = { look: 1.1, tilt: 1.4, lean: 1.9 }
/** How long reaching for the other's hand takes, and letting go. */
const REACH = { take: 2.1, release: 1.6 }

function person(rand) {
  return {
    look: 0,
    tilt: 0,
    lean: 0,
    hold: 0,
    target: { look: 0, tilt: 0, lean: 0 },
    speed: {},
    hand: { from: 0, to: 0, start: 0, length: 1 },
    // Each shifts their weight, and holds their head, on their own slow rhythms.
    sway: { period: between(rand, 6, 9), phase: rand() * 2 * Math.PI },
    shift: { period: between(rand, 4.5, 6.5), phase: rand() * 2 * Math.PI },
    nod: { period: between(rand, 4.5, 6.5), phase: rand() * 2 * Math.PI },
  }
}

/**
 * The bride and groom, living: call `update` every frame with the seconds
 * since the last; `frame` is then their pose. They appear side by side,
 * facing us; she turns to him, he to her; he reaches for her hand and she
 * for his. From then on they share quiet moments: looking out at the view
 * together, leaning in close, one glancing away while the other keeps
 * looking, their joined hands swaying, and now and then letting go, only to
 * turn back and reach for each other again. Who moves first, and how long
 * the other takes to follow, varies every time. `pose` is the same pose as
 * numbers (see poseCouple).
 */
export function createCouple(rand = Math.random) {
  const her = person(rand)
  const him = person(rand)
  const fond = (who) => (who === her ? FOND.her : FOND.him)
  let time = 0
  const swinging = { value: 0, target: 0, speed: {} }
  let lastRelease = -Infinity
  const plan = []
  const at = (when, run) => plan.push({ when, run })
  const later = (delay, run) => at(time + delay, run)
  const turn = (who, values) => Object.assign(who.target, values)
  const hands = (who, to) => {
    who.hand = { from: who.hold, to, start: time, length: to > who.hold ? REACH.take : REACH.release }
  }

  function moment() {
    const kind = pick(rand, [[3, 'gaze'], [3, 'lean'], [2, 'glance'], [2, 'swing'], ...(time - lastRelease > 40 ? [[1.4, 'release']] : [])])
    // Who moves first, and how long until the other follows.
    const [first, second] = rand() < 0.5 ? [her, him] : [him, her]
    const lag = between(rand, 0.3, 1.1)
    let length = 0
    if (kind === 'gaze') {
      // Both look out at the view a while, then back to each other.
      length = between(rand, 4, 7.5)
      turn(first, { look: between(rand, -0.2, 0.2), tilt: 0 })
      later(lag, () => turn(second, { look: between(rand, -0.2, 0.2), tilt: 0 }))
      later(length, () => turn(second, fond(second)))
      later(length + lag, () => turn(first, fond(first)))
    } else if (kind === 'lean') {
      // They lean in close, heads inclined together, then ease apart.
      length = between(rand, 3.5, 6)
      const close = (who) => (who === her ? { lean: 2.4, tilt: 7 } : { lean: -2, tilt: -5.5 })
      turn(first, close(first))
      later(lag * 0.6, () => turn(second, close(second)))
      later(length, () => {
        turn(her, { lean: FOND.her.lean, tilt: FOND.her.tilt })
        turn(him, { lean: FOND.him.lean, tilt: FOND.him.tilt })
      })
    } else if (kind === 'glance') {
      // One looks away a moment, while the other keeps looking at them.
      length = between(rand, 1.8, 3.2)
      turn(first, { look: first === her ? between(rand, -0.3, 0.1) : between(rand, -0.1, 0.3), tilt: 0 })
      later(length, () => turn(first, fond(first)))
    } else if (kind === 'swing') {
      // Their joined hands sway a little between them.
      length = between(rand, 4, 6.5)
      swinging.target = 1
      later(length, () => {
        swinging.target = 0
      })
    } else {
      // They let go, and she looks out at the view; then they turn back to each other and reach for each other again.
      lastRelease = time
      length = between(rand, 6.5, 9)
      hands(first, 0)
      later(lag * 0.5, () => hands(second, 0))
      later(1.2, () => turn(her, { look: between(rand, -0.2, 0.15), tilt: 0 }))
      later(length - 3.4, () => turn(her, FOND.her))
      later(length - 3, () => turn(him, FOND.him))
      later(length - 2.6, () => hands(first, 1))
      later(length - 2.6 + lag * 0.5, () => hands(second, 1))
    }
    later(length + between(rand, 3, 7), moment)
  }

  // Their first moment, once they are drawn: she turns to him, he to her; he reaches for her hand, and she for his.
  const start = TIMING.couple * PACE + 1.3
  at(start, () => turn(her, { look: FOND.her.look }))
  at(start + 0.35, () => turn(her, { tilt: FOND.her.tilt, lean: FOND.her.lean }))
  at(start + 0.6, () => turn(him, { look: FOND.him.look }))
  at(start + 1, () => turn(him, { tilt: FOND.him.tilt, lean: FOND.him.lean }))
  at(start + 1.5, () => hands(him, 1))
  at(start + 1.9, () => hands(her, 1))
  at(start + 7.5, moment)

  const couple = {
    frame: COUPLE_START,
    /** The pose itself, as poseCouple takes it (for the 3D scene, which poses them in its own way). */
    pose: { her: STILL, him: STILL, swing: 0 },
    update(dt) {
      time += dt
      for (let index = plan.length - 1; index >= 0; index -= 1) {
        if (plan[index].when <= time) plan.splice(index, 1)[0].run()
      }
      for (const who of [her, him]) {
        for (const key of ['look', 'tilt', 'lean']) ease(who, key, who.target[key], SETTLE[key], dt)
        const { from, to, start: begun, length } = who.hand
        who.hold = lerp(from, to, smooth(clamp((time - begun) / length, 0, 1)))
      }
      ease(swinging, 'value', swinging.target, 1.2, dt)
      // Weight shifting from foot to foot, the head never quite still, the veil lifting in the breeze.
      const wave = (rhythm) => Math.sin((2 * Math.PI * time) / rhythm.period + rhythm.phase)
      const living = (who, k) => ({
        look: who.look,
        tilt: who.tilt + 0.6 * k * wave(who.nod),
        lean: who.lean + 0.3 * k * wave(who.shift),
        sway: 0.35 * k * wave(who.sway),
        hold: who.hold,
      })
      couple.pose = {
        her: { ...living(her, 1), veil: 1.5 + 2.6 * Math.sin((2 * Math.PI * time) / 4.6) + 1.2 * Math.sin((2 * Math.PI * time) / 2.9 + 1) },
        him: living(him, 0.85),
        swing: 0.45 * swinging.value * Math.sin((2 * Math.PI * time) / 2.8),
      }
      couple.frame = poseCouple(couple.pose)
    },
  }
  return couple
}
