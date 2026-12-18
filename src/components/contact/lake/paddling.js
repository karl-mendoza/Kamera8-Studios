/**
 * One clock and one pose for the pencil and Three.js. Metres, Y up, Z towards
 * the viewer. A boat's local +X points towards its bow, +Z to starboard.
 * The low viewing angle keeps both tracks between the forest and the rocks.
 */
import { VIEW_W } from '../../sketch/pencil'

export const FRAME = { x: 1650, y: 859, scale: 32, slope: 0.118, top: 750, bottom: 1100, width: VIEW_W }
export const WATERLINE = Math.sqrt(1 - FRAME.slope ** 2)
const { sin, cos, PI, hypot } = Math
const TAU = 2 * PI
const STRAIGHT = 18
const SEATS = [-0.82, 0.71]
const SIDES = [-1, 1]
// Open on the two clear reaches between the foreground figures.
const KAYAK = { radius: 5.5, speed: 1.32, start: 6.65, length: 5.25, period: 2.46 }
const SUP = { radius: 3, speed: 0.93, start: STRAIGHT + PI * 3 + 2.35, length: 3.38, period: 2.09 }

// Cross sections from stern to bow. A fine, upswept sea kayak and a
// wider board with a square tail, flat standing area and nose rocker.
function sections(board) {
  const craft = board ? SUP : KAYAK
  return Array.from({ length: 33 }, (_, i) => {
    const s = i / 16 - 1
    const x = s * craft.length / 2
    const up = board ? 0.1 * Math.max(0, s) ** 4 : 0.13 * s ** 4 + 0.035 * s
    const width = board ? 0.41 * Math.sqrt(1 - (s < 0 ? 0.68 : 1) * s ** 4) : 0.39 * (1 - s * s) ** 0.88
    const deck = (board ? 0.105 : 0.205) + up
    const taper = s ** 8
    const rail = deck - (board ? 0.05 : 0.105 - 0.092 * taper)
    const keel = up - (board ? 0.045 : 0.14 - 0.31 * taper)
    return { x, width, deck, rail, keel }
  })
}

export const KAYAK_HULL = sections(false)
export const BOARD_HULL = sections(true)

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const mix = (a, b, t) => add(a, mul(sub(b, a), t))
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a) => mul(a, 1 / (hypot(...a) || 1))
const smooth = (x) => x * x * (3 - 2 * x)
const clamp = (x) => Math.max(0, Math.min(1, x))

// A relaxed cadence. The stern paddler follows the bow with a small, varying lag.
function phaseAt(craft, t, seat = 0) {
  const board = craft === SUP
  const drift = board ? 0.46 * sin(0.47 * t) : 0.23 * sin(0.59 * t)
  const lag = seat === 0 ? 0.39 + 0.16 * sin(0.89 * t) : 0
  return (TAU * t) / craft.period + drift + (board ? 0.8 : -0.6 - lag)
}

// A pair of straight reaches joined by tangent turns. Distance is continuous
// across each lap, with a small surge just after the blade bears on the water.
function course(craft, t) {
  const { radius, speed, start } = craft
  const half = STRAIGHT + PI * radius
  const beat = phaseAt(craft, t) * (craft === SUP ? 1 : 2)
  const distance = start + speed * t + 0.05 * sin(beat - 0.8) + 0.22 * sin(t * 0.35)
  const lap = ((distance % (2 * half)) + 2 * half) % (2 * half)
  const s = lap % half
  const direction = lap < half ? 1 : -1
  const angle = Math.max(0, s - STRAIGHT) / radius
  const x = Math.min(s, STRAIGHT) - STRAIGHT / 2 + radius * sin(angle)
  const yaw = (direction < 0 ? PI : 0) - angle + 0.014 * sin(phaseAt(craft, t))
  const bob = sin(2.8 * t + radius) + 0.48 * sin(4.5 * t - radius)
  return {
    x: direction * x, z: direction * radius * cos(angle), y: 0.012 * bob,
    yaw, pitch: 0.008 * cos(beat - 0.9) + 0.004 * bob,
    roll: 0.022 * sin(beat * 0.5 + radius) + 0.014 * sin(2.8 * t + radius),
  }
}

// Local to lake coordinates, in the same order as the boat's Three.js group.
export function afloat(boat, [x, y, z]) {
  const u = y * cos(boat.roll) - z * sin(boat.roll)
  const v = z * cos(boat.roll) + y * sin(boat.roll)
  const a = x * cos(boat.pitch) - u * sin(boat.pitch)
  return [
    boat.x + cos(boat.yaw) * a - sin(boat.yaw) * v,
    boat.y + sin(boat.pitch) * x + cos(boat.pitch) * u,
    boat.z + sin(boat.yaw) * a + cos(boat.yaw) * v,
  ]
}

// Two bone IK. Project the preferred bend onto the plane perpendicular to
// the reach. The hands stay on the shaft and the feet stay on the deck.
export function joint(root, end, pole, upper, lower) {
  const line = sub(end, root)
  const axis = unit(line)
  const distance = Math.min(upper + lower, Math.max(0.001, hypot(...line)))
  const along = (distance ** 2 + upper ** 2 - lower ** 2) / (2 * distance)
  const bend = unit(sub(pole, mul(axis, dot(pole, axis))))
  return add(add(root, mul(axis, along)), mul(bend, Math.sqrt(Math.max(0, upper ** 2 - along ** 2))))
}

function paddle(board, phase, seat) {
  const drive = sin(phase)
  const dip = cos(phase)
  if (!board) {
    // The alternating ends make a figure eight. The lower blade travels
    // sternward as the upper hand pushes forward, then feathers clear.
    const mid = [seat + 0.31 - 0.055 * sin(2 * phase), 0.63 + 0.036 * cos(2 * phase), 0.08 * dip]
    const axis = [-0.61 * drive, -0.76 * dip, Math.sqrt(1 - (0.61 * drive) ** 2 - (0.76 * dip) ** 2)]
    return {
      ends: SIDES.map((side) => add(mid, mul(axis, 1.15 * side))),
      hands: SIDES.map((side) => add(mid, mul(axis, 0.35 * side))),
    }
  }

  // Change hands every fifth recovery. At the crossover the blade is above
  // the deck, ahead of both knees. The upper hand cups the T grip.
  const stroke = phase / TAU
  const switchAt = Math.floor(stroke / 5)
  const into = stroke - switchAt * 5
  const side = (switchAt % 2 ? -1 : 1) * (1 - 2 * smooth(clamp((into - 4.28) / 0.44)))
  const crossing = 1 - side * side
  const tip = [0.33 - 0.69 * drive + 0.62 * crossing, -0.06 - 0.22 * dip + 0.065 * crossing, 0.58 * side]
  const topX = 0.32 + 0.1 * drive
  const topZ = 0.15 * side
  const rise = Math.sqrt(1.91 ** 2 - (topX - tip[0]) ** 2 - (topZ - tip[2]) ** 2)
  const top = [topX, tip[1] + rise, topZ]
  return { ends: [tip, top], hands: SIDES.map((arm) => mix(top, tip, 0.16 + 0.16 * side * arm)) }
}

function paddler(craft, t, index, glance) {
  const board = craft === SUP
  const seat = board ? 0 : SEATS[index]
  const phase = phaseAt(craft, t, index)
  const shaft = paddle(board, phase, seat)
  const sway = 0.037 * sin(1.71 * t) + 0.012 * sin(t * 2.7)
  const effort = cos(phase)
  const twist = board ? (0.08 + 0.22 * effort) * shaft.ends[0][2] : -0.48 * sin(phase)
  const hips = board
    ? [-0.05 + 0.038 * effort, 1.01 - 0.035 * effort + 0.012 * sin(phase), sway]
    : [seat - 0.045, 0.16, 0]
  const lean = board ? 0.22 + 0.16 * effort - 0.12 * sin(phase) : 0.13 + 0.11 * cos(2 * phase + 0.8)
  const chest = add(hips, [0.525 * sin(lean), 0.525 * cos(lean), board ? -sway * 0.65 + 0.13 * shaft.ends[0][2] : 0.031 * effort])
  const head = add(chest, [0.035 + 0.06 * lean, 0.205 + 0.008 * sin(phase + index), 0])
  const look = glance + 0.12 * sin(t * 0.57 + index) + twist * 0.36
  const arms = SIDES.map((side, i) => {
    const hand = shaft.hands[i]
    const shoulder = add(chest, [side * 0.19 * sin(twist), 0.12 * (hand[1] - chest[1]), side * 0.19 * cos(twist)])
    const elbow = joint(shoulder, hand, [-0.65, -1, side * 0.64], 0.31, 0.34)
    return { shoulder, elbow, hand }
  })
  const legs = SIDES.map((side) => {
    const hip = add(hips, [0, 0, side * 0.105])
    const ankle = board ? [side * 0.1 - 0.02, 0.17, side * 0.19] : [seat + 0.825, 0.1, 0.11 * side]
    const knee = joint(hip, ankle, board ? [1, 0, side * 0.15] : [0, 1, side * 0.13], 0.45, 0.44)
    return { hip, knee, ankle }
  })
  return { hips, chest, head, twist, look, legs, arms, ends: shaft.ends, index }
}

// Sample the stern's past positions, so even in a turn the wake stays in
// the water where it formed. The two crests diverge and gently break up.
function wake(craft, t) {
  const lines = [[], []]
  for (let i = 0; i <= 16; i++) {
    const age = i * 0.21
    const place = course(craft, t - age)
    const spread = 0.23 + age * 0.41 + 0.045 * sin(i * 1.8 - t * 4)
    for (const side of SIDES) {
      const [x, , z] = afloat(place, [-craft.length * 0.37, 0, side * spread])
      lines[side > 0 ? 1 : 0].push([x, 0.012, z])
    }
  }
  return lines
}

// Solve each catch and release once. A three-stroke window per person
// keeps rings anchored to the lake without histories that grow over time.
function contacts(craft, index, n) {
  const board = craft === SUP
  const seat = board ? 0 : SEATS[index]
  const target = n * (board ? TAU : PI)
  const blade = (t) => {
    const { ends } = paddle(board, phaseAt(craft, t, index), seat)
    return afloat(course(craft, t), ends[board || n % 2 ? 0 : 1])
  }
  let middle = target * craft.period / TAU
  for (let i = 0; i < 4; i++) middle += (target - phaseAt(craft, middle, index)) * craft.period / TAU
  return SIDES.map((sign) => {
    let submerged = middle
    let clear = middle + sign * (board ? 0.93 : 0.5)
    for (let i = 0; i < 9; i++) {
      const trial = (submerged + clear) * 0.5
      if (blade(trial)[1] < 0) submerged = trial
      else clear = trial
    }
    const [x, , z] = blade(submerged)
    return { at: submerged, x, z, yaw: course(craft, submerged).yaw, sign }
  })
}

function disturbances(craft, t, index, rings, spray, history) {
  const board = craft === SUP
  const next = Math.floor(phaseAt(craft, t, index) / (board ? TAU : PI) + 0.5)
  for (let n = next - 2; n <= next; n++) {
    const slot = (board ? 6 : index * 3) + ((n % 3) + 3) % 3
    if (history[slot]?.n !== n) history[slot] = { n, hits: contacts(craft, index, n) }
    for (const { at, x, z, yaw, sign } of history[slot].hits) {
      const age = t - at
      if (age <= 0 || age >= 1.85) continue
      const strength = (1 - age / 1.85) ** 1.6
      rings.push({ x, z, radius: 0.085 + age * 0.52, strength })
      if (age >= 0.4) continue
      for (let j = 0; j < 6; j++) {
        const speed = (sign > 0 ? 1.8 : 1.1) * (0.63 + 0.35 * sin(j * 2.5 + n))
        const height = age * (speed - 4.905 * age)
        if (height <= 0) continue
        const angle = yaw + PI + 1.1 * cos(4 * j + n)
        const travel = age * (0.48 + 0.14 * j)
        spray.push([x + travel * cos(angle), height, z + travel * sin(angle)])
      }
    }
  }
}

function pedalRider(phase) {
  const hips = [-0.38, 0.46, 0]
  const chest = [-0.44 + 0.018 * cos(phase), 0.99, 0]
  const legs = SIDES.map(side => {
    const hip = add(hips, [0, 0, side * 0.13])
    const ankle = [0.27 + side * 0.13 * cos(phase), 0.36 + side * 0.13 * sin(phase), hip[2]]
    return { hip, knee: joint(hip, ankle, [0.3, 1, 0], 0.43, 0.42), ankle }
  })
  const arms = SIDES.map(side => ({
    shoulder: add(chest, [0, 0, side * 0.15]),
    elbow: [-0.36, 0.72, side * 0.15],
    hand: [-0.02, 0.7, side * 0.21],
  }))
  return { hips, chest, head: add(chest, [0.02, 0.17, 0]), legs, arms, index: 0, look: 0, twist: 0 }
}

export function lakeAt(t, history = [], pedalBoat = false) {
  const boats = [course(KAYAK, t), course(SUP, t)]
  const rings = []
  const spray = []
  for (const [i, craft] of [KAYAK, SUP].entries()) {
    const boat = boats[i]
    const other = boats[1 - i]
    const dx = other.x - boat.x
    const dz = other.z - boat.z
    const across = cos(boat.yaw) * dz - sin(boat.yaw) * dx
    const meeting = smooth(clamp((13 - hypot(dx, dz)) / 5))
    boat.board = craft === SUP
    boat.length = craft.length
    boat.wake = wake(craft, t)
    if (pedalBoat && boat.board) {
      boat.pedalPhase = TAU * t / 2.8 + 0.17 * sin(t * 0.54)
      boat.people = [pedalRider(boat.pedalPhase)]
      continue
    }
    boat.people = (boat.board ? [0] : SEATS).map((_, index) => {
      const glance = meeting * Math.tanh(across * 0.7) * (0.69 + 0.23 * cos(1.5 * t - index))
      disturbances(craft, t, index, rings, spray, history)
      return paddler(craft, t, index, glance)
    })
  }
  return { boats, rings, spray, t }
}
