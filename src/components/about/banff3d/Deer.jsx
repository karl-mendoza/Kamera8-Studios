import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three'
import { BODY, BRISKET, createHerd, DUTY, HEAD, LEGS, MIDDLE, PITCH_PIVOT, STILL_HERD, TAIL, TRAVEL, WITHERS } from '../banffDeer'
import { deerAt, metresAt } from './layout'
import { clamp, lerp, smoothstep } from './noise'

/**
 * The doe and her yearling in 3D, on the bank where the drawing has them,
 * living as they do there (banffDeer.js decides what each is doing, moment by
 * moment): grazing, lifting their heads to look round, turning for home and
 * walking back the way they came, and coming again. Each is built from the
 * drawing's own outlines of the body and the head, in its units, and moves as
 * it does there: the body dipping and rocking with the stride, each leg
 * stepping in its turn of the four-beat walk, the head nodding.
 *
 * Seen from the front everything is the drawing's (its side-on deer face
 * right, so x here is the drawing's mirrored, and y is up). In the round,
 * they come out of a willow thicket past the drawing's left edge, and go back
 * into it, fading as they pass into it.
 */

const DEG = Math.PI / 180
/**
 * A mule deer's summer coat, as it looks in daylight: a warm brown, darker
 * along the back and down the legs, with the pale belly, throat and rump that
 * show its shape against the straw of the meadow. (The drawing's tan, COAT in
 * banffDeer.js, is a pencil tint, too light for a lit hide in that grass.)
 */
const HIDE = { coat: '#86634a', back: '#5f4635', pale: '#ece5d8', leg: '#6b4f3b', dark: '#1b1714' }
/**
 * By moonlight its colours are lifted, as the drawing keeps its deer pale on
 * the dark page (banffSketch.css), so that they still show on the dark bank:
 * so many times, and its darkest parts (eyes, nose, hooves) less.
 */
const NIGHT_LIFT = { hide: 4.5, dark: 2 }
const mirror = ([x, y]) => [-x, -y]
/** The stretch of the drawing they walk in and out of: out past its left edge, to the thicket there (world.js). */
const VIEW = { left: -330, right: 2600 }
/** Where they fade, going into the thicket or coming out (x in the drawing). */
const FADE = [-380, -250]
/** The body tips about its hips; the neck leaves it between the withers and the brisket. */
const PIVOT = mirror(PITCH_PIVOT)
const NECK_BASE = (() => {
  const [wx, wy] = mirror(WITHERS)
  const [bx, by] = mirror(BRISKET)
  return [(wx + bx) / 2 - 1, (wy + by) / 2 - 1.5]
})()
const TAIL_AT = mirror(TAIL.pivot)
/** The legs: each from its hip to its hoof, the near ones on our side (+z); knees bend forward, hocks back. */
const LIMBS = LEGS.map((leg) => {
  const hip = mirror(leg.hip)
  const knee = mirror(leg.knee)
  const hoof = mirror(leg.hoof)
  return {
    hip,
    foot: hoof,
    fore: leg.kind === 'fore',
    side: leg.near ? 1 : -1,
    footfall: leg.footfall,
    splay: leg.splay,
    lift: leg.lift,
    bend: leg.kind === 'fore' ? 1 : -1,
    l1: Math.hypot(knee[0] - hip[0], knee[1] - hip[1]),
    l2: Math.hypot(hoof[0] - knee[0], hoof[1] - knee[1]),
  }
})

/* ── shapes ───────────────────────────────────────────────────────────── */

/** An outline's two sides between its ends, the upper and the lower, each from its left end to its right. */
function sides(outline) {
  let lo = 0
  let hi = 0
  outline.forEach(([x], index) => {
    if (x < outline[lo][0]) lo = index
    if (x > outline[hi][0]) hi = index
  })
  const walk = (step) => {
    const list = [outline[lo]]
    for (let index = lo; index !== hi; ) {
      index = (index + step + outline.length) % outline.length
      list.push(outline[index])
    }
    return list
  }
  const [one, other] = [walk(1), walk(-1)]
  const mean = (list) => list.reduce((sum, [, y]) => sum + y, 0) / list.length
  return mean(one) > mean(other) ? { top: one, bottom: other } : { top: other, bottom: one }
}

/** How high a side is at `x`. */
function along(side, x) {
  for (let index = 1; index < side.length; index += 1) {
    const [x0, y0] = side[index - 1]
    const [x1, y1] = side[index]
    if (x <= x1) return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return side[side.length - 1][1]
}

/**
 * A rounded body along x whose side view is an outline: at each station an
 * ellipse, as high as the outline there and `width(x, half-height)` wide
 * (half). `paint(x, under)` colours it, `under` running from 0 along its top
 * to 1 beneath.
 */
function loft(outline, { stations = 28, around = 18, width, paint }) {
  const { top, bottom } = sides(outline)
  const from = top[0][0]
  const to = top[top.length - 1][0]
  const positions = []
  const colors = []
  for (let i = 0; i <= stations; i += 1) {
    // Closer together toward the ends, which round off.
    const x = from + ((to - from) * (1 - Math.cos((Math.PI * i) / stations))) / 2
    const high = along(top, x)
    const low = along(bottom, x)
    const middle = (high + low) / 2
    const half = Math.max(0, (high - low) / 2)
    const across = width(x, half)
    for (let j = 0; j < around; j += 1) {
      const angle = (2 * Math.PI * j) / around
      positions.push(x, middle + half * Math.cos(angle), across * Math.sin(angle))
      const color = paint(x, (1 - Math.cos(angle)) / 2)
      colors.push(color.r, color.g, color.b)
    }
  }
  const indices = []
  for (let i = 0; i < stations; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const a = i * around + j
      const b = (i + 1) * around + j
      const c = (i + 1) * around + ((j + 1) % around)
      const d = i * around + ((j + 1) % around)
      indices.push(a, d, b, b, d, c)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const ellipsoid = ([rx, ry, rz], detail = [14, 10]) => new SphereGeometry(1, ...detail).scale(rx, ry, rz)
/** A tapering tube hanging down from 0 to −1, open at both ends (they are inside other parts). */
const taper = (top, bottom, sides = 12) => new CylinderGeometry(top, bottom, 1, sides, 1, true).translate(0, -0.5, 0)

/** The shapes both deer share: the body, the head, and the parts of the neck, the ears, the tail and the legs. */
function shapes() {
  const coat = new Color(HIDE.coat)
  const dark = new Color(HIDE.back)
  const pale = new Color(HIDE.pale)
  const shade = new Color()
  return {
    body: loft(BODY.map(mirror), {
      width: (x, half) => half * lerp(0.7, 0.6, smoothstep(8, 29, x)),
      // Darker along the back, pale beneath, and the white rump of a mule deer.
      paint: (x, under) =>
        shade
          .copy(coat)
          .lerp(dark, 1 - smoothstep(0, 0.22, under))
          .lerp(pale, Math.max(smoothstep(0.66, 0.92, under), smoothstep(-29.5, -33.5, x) * smoothstep(0.1, 0.35, under))),
    }),
    head: loft(HEAD.map(mirror), {
      stations: 16,
      around: 14,
      width: (x, half) => Math.min(half * 0.85, lerp(3.1, 1.35, smoothstep(4, 16.5, x))),
      // A dark brow, the muzzle and the throat pale.
      paint: (x, under) =>
        shade
          .copy(coat)
          .lerp(dark, (1 - smoothstep(0.1, 0.3, under)) * (1 - smoothstep(6, 10, x)))
          .lerp(pale, Math.max(0.7 * smoothstep(13, 15.5, x), 0.6 * smoothstep(0.7, 0.9, under))),
    }),
    neck: new CylinderGeometry(0.52, 1, 1, 16, 1, true),
    ear: ellipsoid([2.7, 5, 0.45], [12, 8]).translate(0, 4.6, 0),
    eye: ellipsoid([0.75, 0.75, 0.75], [10, 8]),
    nose: ellipsoid([0.9, 0.9, 1.05], [10, 8]),
    tail: ellipsoid([1.4, 4.4, 1], [12, 8]).translate(0, -4, 0),
    tip: ellipsoid([0.95, 1.2, 0.9], [10, 8]).translate(0, -8, 0),
    foreUpper: taper(3, 1.2),
    hindUpper: taper(4, 1.3),
    cannon: taper(1.1, 0.8, 10),
    joint: ellipsoid([1.25, 1.25, 1], [10, 8]),
    hoof: new CylinderGeometry(0.7, 1, 1.6, 10).translate(0, 0.8, 0),
  }
}

/** Each deer's own materials, so each can fade by itself (dithered, so it needs no sorting). Each keeps its colour by day, to be lifted from at night. */
function materials() {
  const make = (options) => new MeshStandardMaterial({ roughness: 0.88, metalness: 0, alphaHash: true, ...options })
  const m = {
    coat: make({ vertexColors: true }),
    plain: make({ color: new Color(HIDE.coat) }),
    pale: make({ color: new Color(HIDE.pale) }),
    leg: make({ color: new Color(HIDE.leg) }),
    dark: make({ color: new Color(HIDE.dark), roughness: 0.35 }),
  }
  for (const material of Object.values(m)) material.userData.day = material.color.clone()
  return m
}

/** A deer's colours, `night` (0 … 1) of the way to their moonlit lift. */
function light(d, night) {
  for (const [key, material] of Object.entries(d.m)) {
    material.color.copy(material.userData.day).multiplyScalar(lerp(1, key === 'dark' ? NIGHT_LIFT.dark : NIGHT_LIFT.hide, night))
  }
}

function part(geometry, material, [x, y, z] = [0, 0, 0]) {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function pivot([x, y, z = 0], ...children) {
  const group = new Group()
  group.position.set(x, y, z)
  if (children.length) group.add(...children)
  return group
}

/** A leg: the upper leg from the hip, the cannon from the knee or hock, the hoof kept level on the ground. */
function limb(spec, s, m) {
  const thigh = part(spec.fore ? s.foreUpper : s.hindUpper, m.leg)
  thigh.scale.set(1, spec.l1, 0.72)
  const cannon = part(s.cannon, m.leg)
  cannon.scale.set(1, spec.l2, 0.72)
  const hoof = part(s.hoof, m.dark, [0, -spec.l2, 0])
  const lower = pivot([0, -spec.l1, 0], part(s.joint, m.leg), cannon, hoof)
  const upper = pivot([0, 0, spec.side * 3.4], thigh, lower)
  return { ...spec, upper, lower, hoof }
}

/** A deer, on its feet at its origin, facing +x: built in the drawing's units for it. */
function deer(s) {
  const m = materials()
  const ears = [1, -1].map((side) => {
    const ear = pivot([1, 4.4, side * 2.1], part(s.ear, m.plain))
    ear.rotation.order = 'ZXY'
    ear.userData.side = side
    return ear
  })
  const head = pivot(
    [0, 0, 0],
    part(s.head, m.coat),
    part(s.eye, m.dark, [6.6, 1.4, 2.5]),
    part(s.eye, m.dark, [6.6, 1.4, -2.5]),
    part(s.nose, m.dark, [17, -0.9, 0]),
    ...ears,
  )
  head.rotation.order = 'YXZ'
  const neck = part(s.neck, m.plain)
  const tail = pivot([...TAIL_AT, 0], part(s.tail, m.pale), part(s.tip, m.dark))
  const inner = pivot([-PIVOT[0], -PIVOT[1], 0], part(s.body, m.coat), neck, head, tail)
  const body = pivot(PIVOT, inner)
  const legs = LIMBS.map((spec) => limb(spec, s, m))
  // It turns about the middle of its body.
  const model = pivot([MIDDLE, 0, 0], body, ...legs.map((leg) => leg.upper))
  const root = pivot([0, 0, 0], model)
  return { root, body, neck, head, ears, tail, legs, m }
}

/* ── moving ───────────────────────────────────────────────────────────── */

const basis = { x: new Vector3(), y: new Vector3(), z: new Vector3(), base: new Vector3(...NECK_BASE, 0), matrix: new Matrix4() }

/** Bend a leg so its hoof is at `foot` from its hip at `hip` (both [x, y], in the deer's frame). */
function stepTo(leg, [hx, hy], [fx, fy]) {
  const { l1, l2 } = leg
  const distance = clamp(Math.hypot(fx - hx, fy - hy), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3)
  const spread = Math.acos(clamp((l1 * l1 + distance * distance - l2 * l2) / (2 * l1 * distance), -1, 1))
  const a1 = Math.atan2(fy - hy, fx - hx) + leg.bend * spread
  const kx = hx + l1 * Math.cos(a1)
  const ky = hy + l1 * Math.sin(a1)
  const a2 = Math.atan2(fy - ky, fx - kx)
  leg.upper.position.x = hx
  leg.upper.position.y = hy
  leg.upper.rotation.z = a1 + Math.PI / 2
  leg.lower.rotation.z = a2 - a1
  leg.hoof.rotation.z = -(a2 + Math.PI / 2)
}

/**
 * Pose a deer as the drawing poses it (poseDeer in banffDeer.js), in the
 * round: walking, the body dips twice a stride and rocks; each hoof, planted,
 * passes back under the body, then lifts and swings forward to land again;
 * the head nods with each step. Turned toward us (`yaw`), the neck swings
 * round and the head turns further; turning for home, the body goes round
 * toward us, its head leading.
 */
function pose(d, p) {
  const k = p.scale
  const at = deerAt(p.x - MIDDLE * k)
  d.root.position.set(...at)
  d.root.scale.setScalar(metresAt(k, -at[2]))
  const facing = clamp(p.facing ?? 1, -1, 1)
  const turned = Math.acos(facing)
  d.root.rotation.y = -turned

  const w = Math.max(0, p.walk)
  const stride = 2 * Math.PI * p.phase
  const dip = 0.28 * w * (1 - Math.cos(2 * stride))
  const lean = (p.pitch + 0.7 * w * Math.sin(stride)) * DEG
  const drop = 1.3 * w + 0.5 * p.splay + dip
  d.body.position.set(PIVOT[0] - p.sway, PIVOT[1] - drop, 0)
  d.body.rotation.z = lean
  d.tail.rotation.z = -0.2 + p.tail * DEG

  const cos = Math.cos(lean)
  const sin = Math.sin(lean)
  const travel = (TRAVEL * w) / (0.55 + 0.45 * w)
  for (const leg of d.legs) {
    const rx = leg.hip[0] - PIVOT[0]
    const ry = leg.hip[1] - PIVOT[1]
    const hip = [PIVOT[0] - p.sway + rx * cos - ry * sin, PIVOT[1] - drop + rx * sin + ry * cos]
    const u = (((p.phase - leg.footfall) % 1) + 1) % 1
    let ahead
    let lift = 0
    if (u < DUTY) ahead = travel * (0.5 - u / DUTY)
    else {
      const s = (u - DUTY) / (1 - DUTY)
      ahead = travel * (s * s * (3 - 2 * s) - 0.5)
      lift = leg.lift * Math.min(1, 1.6 * w) * Math.sin(Math.PI * s)
    }
    stepTo(leg, hip, [leg.foot[0] + ahead + p.splay * leg.splay, lift])
  }

  // The head, nodding with each step; turned toward us, the neck swings round with it.
  const nod = 2 * stride
  const jx = -(p.headX + 0.8 * w * Math.sin(nod + 0.9))
  const jy = -(p.headY + 0.6 * w * Math.cos(nod + 0.9))
  const tip = (p.headAngle + p.nibble + 1.6 * w * Math.sin(nod + 0.4)) * DEG
  const look = Math.acos(clamp(p.yaw, -1, 1)) * (1 - turned / Math.PI)
  const swing = 0.55 * look
  const reach = jx - NECK_BASE[0]
  d.head.position.set(NECK_BASE[0] + reach * Math.cos(swing), jy, reach * Math.sin(swing))
  d.head.rotation.set(0, -look, tip)
  for (const ear of d.ears) {
    const side = ear.userData.side
    ear.rotation.set(side * 0.55, side * 0.6, 0.45 + (side > 0 ? p.earNear : p.earFar) * DEG)
  }

  // The neck: a tapering column from between the withers and the brisket to the head, deep and flattened side to side.
  const { x, y, z, base, matrix } = basis
  y.subVectors(d.head.position, base)
  const length = y.length()
  y.divideScalar(length)
  z.set(0, 0, 1).addScaledVector(y, -y.z).normalize()
  x.crossVectors(y, z)
  d.neck.quaternion.setFromRotationMatrix(matrix.makeBasis(x, y, z))
  d.neck.position.copy(base).addScaledVector(y, length / 2 + 0.6)
  d.neck.scale.set(7.2, length + 1.6, 5)
}

/**
 * The doe and her yearling, living as they do in the drawing; `still`, they
 * stand at their places as drawn when nothing moves. In the light of the
 * scene's `atmosphere` (palette.js): lifted at night.
 */
export function Deer({ still, atmosphere }) {
  const herd = useMemo(() => {
    const s = shapes()
    const members = STILL_HERD.map(() => deer(s))
    const group = new Group()
    group.add(...members.map((member) => member.root))
    const life = createHerd()
    // On, to where they first stand at their places, grazing and looking round, as the drawing has them by now.
    for (let time = 0; time < 30 && !life.members.every((member) => member.visible && member.opacity > 0.99); time += 0.1) life.update(0.1, VIEW)
    // `night`: how far into the night their colours are lifted now (null until first lit).
    return { s, members, group, life, night: null }
  }, [])

  useEffect(
    () => () => {
      for (const shape of Object.values(herd.s)) shape.dispose()
      for (const member of herd.members) for (const material of Object.values(member.m)) material.dispose()
    },
    [herd],
  )

  useFrame((_, dt) => {
    if (!still) herd.life.update(Math.min(dt, 0.05), VIEW)
    const night = atmosphere?.live.night ?? 0
    if (night !== herd.night) {
      herd.night = night
      for (const d of herd.members) light(d, night)
    }
    herd.members.forEach((d, index) => {
      const member = herd.life.members[index]
      const p = still ? STILL_HERD[index] : member.deer
      const opacity = (still ? 1 : member.visible ? member.opacity : 0) * smoothstep(FADE[0], FADE[1], p.x)
      d.root.visible = opacity > 0.01
      if (!d.root.visible) return
      for (const material of Object.values(d.m)) material.opacity = opacity
      pose(d, p)
    })
  })

  return <primitive object={herd.group} />
}
