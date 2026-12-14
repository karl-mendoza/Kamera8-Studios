import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { createPaddling, WING, WING_FLEX, WING_FOLD, WING_SHORT } from '../banffDucks'
import { stillState } from '../banffEagle'
import { holdWings, METRE, nearness, project } from '../banffEagleModel'
import { DUCKS, FLOCKS } from '../banffScene'
import { lineWeight } from '../banffSpace'
import { createEagleRig } from './eagleRig'
import { EYE, FOCAL, unproject } from './frame'
import { BIRD_FLOCKS, MALLARDS } from './layout'
import { lerp, random, smoothstep } from './noise'
import { PALETTES } from './palette'
import { afterWater, discMap, pencilRing, RING_OUT, softRound } from './waterMarks'

/**
 * The scene's wildlife besides the deer and the trout: the drawing's small
 * birds, flock by flock, crossing the sky as they do there (beating their
 * wings a few times, then gliding); the bald eagle (eagleRig.js) soaring over
 * the range when the drawing's does, as it does (when it comes down onto the
 * page instead, it is drawn over the page, in 3D too: PageEagle.jsx); and the
 * pair of mallards paddling upstream and back, startled into the air as the
 * eagle strikes the water for its trout, just as the drawing's are
 * (banffDucks.js).
 */

const DEG = Math.PI / 180

const ellipsoid = ([x, y, z], detail = [12, 9]) => new SphereGeometry(1, ...detail).scale(x, y, z)
const material = (hex, roughness = 0.8, extra = {}) => new MeshStandardMaterial({ color: new Color(hex), roughness, metalness: 0, ...extra })

function part(geometry, surface, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const mesh = new Mesh(geometry, surface)
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz)
  return mesh
}

function pivot([x, y, z], ...children) {
  const group = new Group()
  group.position.set(x, y, z)
  if (children.length) group.add(...children)
  return group
}

/** A pair of wings on hinges at the body, the left one the right mirrored (x forward, +z to the right). */
function wings(geometry, surface, [x, y, z]) {
  const right = pivot([x, y, z], part(geometry, surface))
  const left = pivot([x, y, -z], part(geometry, surface))
  left.scale.z = -1
  return { right, left }
}

/** Raise both wings by `up` (radians; below zero, lowered). */
function raise({ right, left }, up) {
  right.rotation.x = -up
  left.rotation.x = up
}

/* ── the small birds ──────────────────────────────────────────────────── */

/** A small bird's wing, swept back, a unit across both wings. */
function birdWing() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from([0.07, 0, 0, -0.09, 0, 0, -0.17, 0, 0.47, -0.09, 0, 0.47]), 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.computeVertexNormals()
  return geometry
}

/**
 * Each flock where the drawing has it, crossing from just past its left edge
 * to just past its right at the pace it crosses the drawing, faded out at
 * either end. Its birds are spread a little in depth, each along its line of
 * sight, so seen from the front the flock is exactly as drawn.
 */
function flocks() {
  const shapes = { wing: birdWing(), body: ellipsoid([0.2, 0.05, 0.06], [8, 6]) }
  const rand = random(808)
  return BIRD_FLOCKS.map((flock, index) => {
    const { y, speed } = FLOCKS[index]
    const depth = -flock.leader[2]
    const from = unproject([-160, y], depth)[0]
    const to = unproject([2660, y], depth)[0]
    const surface = material('#3b3733', 0.9, { side: DoubleSide, transparent: true })
    const birds = flock.members.map(([dx, dy]) => {
      const root = pivot([0, 0, 0], part(shapes.body, surface))
      const pair = wings(shapes.wing, surface, [0, 0, 0.03])
      root.add(pair.right, pair.left)
      const away = 1 + 0.05 * (rand() - 0.5)
      root.scale.setScalar(flock.span * (0.85 + 0.25 * rand()) * away)
      return { root, pair, dx, dy, away, flap: 2.8 + 1.1 * rand(), phase: 4 * rand(), bob: 5.5 + 3 * rand(), bobPhase: 8 * rand() }
    })
    return { leader: flock.leader, from, length: to - from, home: flock.leader[0] - from, speed: (speed * depth) / FOCAL, birds, surface }
  })
}

/** How far a small bird's wings are raised at `time`: three quick beats, then a glide with them a little raised. */
function beat(time, { flap, phase }) {
  const t = (time + phase) % flap
  return 0.14 + (1 - smoothstep(0.75, 1.05, t)) * 0.6 * Math.sin(2 * Math.PI * 3.3 * t)
}

/* ── the eagle ────────────────────────────────────────────────────────── */

/**
 * Where a point of the drawing's eagle over the range (banffEagle.js, in its
 * own world: see banffEagleModel.js) is in this one, seen from the front:
 * where it is drawn, as far off as a metre of the eagle is drawn large there.
 */
function soaringAt(point) {
  const [x, y] = project(point)
  return unproject([x, y], FOCAL / (METRE * nearness(point[2])))
}

/** The drawing's eagle when nothing moves: soaring over the peaks on the right. */
const STILL_SOARING = stillState()

/**
 * Where the depth buffer can no longer tell two surfaces apart, so far off (metres): for the eagle's feathers, laid
 * one over another a millimetre or so apart, to be spread a little farther apart when it is far off.
 */
const where = new Vector3()
function depthStep(camera, at) {
  const far = camera.position.distanceTo(where.set(...at))
  return (far * far) / (camera.near * 2 ** 24)
}

/**
 * Pose the eagle (eagleRig.js) as the drawing's is (`state`, in its world):
 * where it is, heading the way it goes there as seen here, banked into its
 * turns, climbing and pitched, its wings, tail and head as they are; and
 * `opacity` as it is drawn.
 */
function soar(rig, state, opacity, camera) {
  const here = soaringAt(state.at)
  const ahead = soaringAt([state.at[0] + Math.cos(state.heading) * METRE, state.at[1], state.at[2] + Math.sin(state.heading) * METRE])
  const heading = Math.atan2(here[2] - ahead[2], ahead[0] - here[0])
  const wings = state.wings ?? holdWings(state, state.time)
  rig.pose({ ...state, at: [0, 0, 0], heading, wings }, { metre: 1, close: false, spread: Math.max(1, (2.5 * depthStep(camera, here)) / 0.0008) })
  rig.root.position.set(...here)
  rig.setOpacity(opacity)
}

/* ── the mallards ─────────────────────────────────────────────────────── */

const MALLARD = {
  flank: '#a9a69e',
  wing: '#8a8073',
  breast: '#6b3f2a',
  stern: '#1f1f1f',
  head: '#2c5a3c',
  bill: '#d8b84a',
  collar: '#f2f0ea',
  eye: '#0c0c0c',
  hen: '#8a6a4c',
  henDark: '#6f5640',
  henHead: '#7d6248',
  henBill: '#c9822f',
  feet: '#e07b2a',
}

/** A mallard's spread wings, each side as it is seen: the drake's and the hen's upper sides and darker primaries, the pale underside, and the blue speculum. */
const WING_SIDES = {
  drakeUpper: ['#8a8073', FrontSide],
  drakePrimaries: ['#5e5850', FrontSide],
  henUpper: ['#6f5640', FrontSide],
  henPrimaries: ['#4f3d2e', FrontSide],
  under: ['#d8d5cc', BackSide],
  speculum: ['#2f4d96', FrontSide],
}

/** Where its neck stands, and its collar sits, at rest; and how far its head moves as it stretches its neck out to fly (forward and down), as the drawing's does. */
const NECK = [-0.3, 0.25]
const COLLAR = [-0.3, 0.2]
const STRETCH = [-5 / 48, -3.5 / 48]
/** How high over the water the middle of its body is, which it pitches about, as the drawing's does. */
const PITCHED_ABOUT = 7 / 48

/** A flat piece of a wing (banffDucks.js), its points `x` back and `s` out, from where it turns: a fan, facing up. */
function wingPiece(points, [ox, os] = [0, 0]) {
  const facing = points.slice(1, -1).reduce((sum, [bx, bs], i) => {
    const [ax, as] = points[0]
    const [cx, cs] = points[i + 2]
    return sum + (bs - as) * (cx - ax) - (bx - ax) * (cs - as)
  }, 0)
  const fan = facing < 0 ? [...points].reverse() : points
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(fan.flatMap(([x, s]) => [x - ox, 0, s - os])), 3))
  const index = []
  for (let i = 1; i < fan.length - 1; i += 1) index.push(0, i, i + 1)
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * One of its wings (`side`: 1 the one toward us as it faces upstream, −1 the
 * other, mirrored), hinged at the shoulder, its hand turning at the wrist; the
 * upper side coloured, the underside pale. Folded away until it flies.
 */
function wing(drake, s, side) {
  const arm = wingPiece(WING.arm)
  const hand = wingPiece(WING.hand, WING.wrist)
  const wrist = pivot([WING.wrist[0], 0, WING.wrist[1]], part(hand, drake ? s.drakePrimaries : s.henPrimaries), part(hand, s.under))
  const root = pivot(
    [WING.shoulder[0], WING.shoulder[1], side * WING.shoulder[2]],
    part(arm, drake ? s.drakeUpper : s.henUpper),
    part(arm, s.under),
    part(wingPiece(WING.speculum), s.speculum, [0, 0.003, 0]),
    wrist,
  )
  root.visible = false
  return { root, wrist, side }
}

/** Its legs and webbed feet, hung under its body: out of sight, until it throws them forward to land. */
function legs(s) {
  const leg = ellipsoid([0.012, 0.07, 0.012], [6, 4])
  const web = ellipsoid([0.045, 0.006, 0.03], [8, 4])
  const feet = pivot([0.06, -0.03, 0], ...[0.04, -0.04].flatMap((z) => [part(leg, s.feet, [0, -0.07, z]), part(web, s.feet, [-0.03, -0.145, z])]))
  feet.visible = false
  return feet
}

/**
 * A mallard, about a unit long from bill to tail, facing −x, the waterline at
 * 0: the drake with his bottle-green head, white collar, chestnut breast, grey
 * flanks and black stern; the hen in mottled brown. Its head and neck stretch
 * out as it flies; its wings and its orange feet are out of sight until then.
 */
function mallard(drake, s) {
  const neck = part(ellipsoid([0.07, 0.12, 0.07]), drake ? s.head : s.hen, [...NECK, 0])
  const head = pivot(
    [0, 0, 0],
    part(ellipsoid([0.1, 0.085, 0.08]), drake ? s.head : s.henHead, [-0.36, 0.34, 0]),
    part(ellipsoid([0.075, 0.022, 0.035]), drake ? s.bill : s.henBill, [-0.48, 0.32, 0], [0, 0, 0.12]),
    part(ellipsoid([0.014, 0.014, 0.014], [6, 4]), s.eye, [-0.4, 0.36, 0.068]),
    part(ellipsoid([0.014, 0.014, 0.014], [6, 4]), s.eye, [-0.4, 0.36, -0.068]),
  )
  const collar = drake ? part(new TorusGeometry(0.068, 0.012, 6, 16), s.collar, [...COLLAR, 0], [Math.PI / 2, 0, 0.35]) : null
  const wings = [1, -1].map((side) => wing(drake, s, side))
  const feet = legs(s)
  const body = pivot(
    [0, 0, 0],
    part(ellipsoid([0.42, 0.17, 0.2]), drake ? s.flank : s.hen, [0.04, 0.07, 0]),
    part(ellipsoid([0.3, 0.08, 0.205]), drake ? s.wing : s.henDark, [0.08, 0.14, 0]),
    part(ellipsoid([0.18, 0.14, 0.17]), drake ? s.breast : s.hen, [-0.24, 0.1, 0]),
    part(ellipsoid([0.14, 0.12, 0.14]), drake ? s.stern : s.henDark, [0.36, 0.11, 0]),
    neck,
    head,
    ...(collar ? [collar] : []),
    ...wings.map(({ root }) => root),
    feet,
  )
  return { body, neck, head, collar, wings, feet }
}

/** The pair where the drawing has them, the drake first, each its drawn size (the drawing's duck is 48 units bill to tail): `length`, in metres. */
function mallards() {
  const surfaces = {
    ...Object.fromEntries(Object.entries(MALLARD).map(([name, hex]) => [name, material(hex, name === 'head' ? 0.32 : 0.8)])),
    ...Object.fromEntries(Object.entries(WING_SIDES).map(([name, [hex, side]]) => [name, material(hex, name === 'speculum' ? 0.35 : 0.85, { side, metalness: name === 'speculum' ? 0.25 : 0 })])),
  }
  return MALLARDS.pair.map(({ at, scale }, index) => {
    const duck = mallard(index === 0, surfaces)
    const length = ((48 * scale) / FOCAL) * -at[2]
    duck.body.scale.setScalar(length)
    return { ...duck, root: pivot(at, duck.body), home: at[0], length, rock: DUCKS.pair[index].rock, phase: index * 1.3 }
  })
}

/**
 * Where the pair are on their way upstream and back (metres from where they
 * are drawn) and which way they face (0 upstream, 1 down), at `time`: easing
 * in and out of each leg as the drawing's do, turning round at either end;
 * and whether they are turning, and when the leg or turn began and ends (for
 * createPaddling, banffDucks.js).
 */
function paddle(time) {
  const { swim, speed } = MALLARDS
  const leg = swim / speed
  const turn = 2.4
  const start = Math.floor(time / (2 * (leg + turn))) * 2 * (leg + turn)
  const t = time - start
  if (t < leg) return { along: -swim * smoothstep(0, leg, t), facing: 0, turning: false, from: start, until: start + leg }
  if (t < leg + turn) return { along: -swim, facing: smoothstep(0, turn, t - leg), turning: true, from: start + leg, until: start + leg + turn }
  if (t < 2 * leg + turn) return { along: -swim * (1 - smoothstep(0, leg, t - leg - turn)), facing: 1, turning: false, from: start + leg + turn, until: start + 2 * leg + turn }
  return { along: 0, facing: 1 - smoothstep(0, turn, t - 2 * leg - turn), turning: true, from: start + 2 * leg + turn, until: start + 2 * (leg + turn) }
}

/**
 * Pose a mallard as it is now (`now`, from the pair's paddling: banffDucks.js):
 * along the river, facing its way, rocking gently on the water (`time`) while
 * it is on it; startled, up off it, pitched about the middle of its body, its
 * neck stretched out, its wings spread and beating, and its feet thrown
 * forward to land, as the drawing's is.
 */
function poseMallard(duck, now, time) {
  const { pose } = now
  const turn = Math.PI * now.facing
  const pitch = pose.pitch * DEG
  const afloat = pose.afloat
  duck.root.position.x = duck.home + now.along
  duck.body.rotation.set(0, turn, 0.035 * Math.sin((2 * Math.PI * time) / duck.rock + duck.phase) * afloat - pitch)
  const about = PITCHED_ABOUT * duck.length
  duck.body.position.set(
    -about * Math.sin(pitch) * Math.cos(turn),
    pose.up * duck.length + about * (1 - Math.cos(pitch)) + 0.006 * Math.sin((2 * Math.PI * time) / 1.7 + duck.phase) * afloat,
    about * Math.sin(pitch) * Math.sin(turn),
  )
  const { neck } = pose
  duck.head.position.set(STRETCH[0] * neck, STRETCH[1] * neck, 0)
  duck.neck.position.set(NECK[0] + 0.5 * STRETCH[0] * neck, NECK[1] + 0.5 * STRETCH[1] * neck, 0)
  duck.neck.rotation.z = 0.5 * neck
  duck.collar?.position.set(COLLAR[0] + 0.3 * STRETCH[0] * neck, COLLAR[1] + 0.3 * STRETCH[1] * neck, 0)
  const open = pose.spread > 0.02
  for (const { root, wrist, side } of duck.wings) {
    root.visible = open
    if (!open) continue
    root.rotation.set(-side * pose.raise * DEG, side * (1 - pose.spread) * WING_FOLD, 0)
    root.scale.set(1, 1, side * lerp(WING_SHORT, 1, pose.spread))
    wrist.rotation.y = pose.flex * WING_FLEX
  }
  duck.feet.visible = pose.feet > 0.01
  duck.feet.rotation.z = -(10 + 50 * pose.feet) * DEG
}

/** How many rings, and drops of each weight, the pair's water has to show them in. */
const DUCK_RINGS = 8
const DUCK_DROPS = 64
/**
 * The drawing's pencil for the pair's water, in its units (a duck is 48 long): the weight of each drop, heavy and
 * fine, and how much heavier its darker edge; of a ring's line, and of the light inside it; and how far a drop
 * moves while a shutter is open (seconds), which it is drawn along, as a streak of points `STREAK` of the way.
 */
const DROP_WEIGHTS = [1.3, 0.8]
const DROP_EDGE = 0.6
const RING_LINE = 1.1
const RING_LIGHT = 1.2
const SHUTTER = 0.024
const STREAK = [0, 0.5, 1]

/**
 * The water the pair throw up as they are startled, as the drawing's pencil draws it (banffDucks.js `drawnDuck`):
 * rings spreading, drops each with its darker edge, and foam, in the theme's colours.
 */
function duckWater(atmosphere) {
  const colour = (key) => atmosphere?.live[key] ?? new Color(PALETTES.light[key])
  const spray = softRound()
  const disc = discMap()
  const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const rings = Array.from({ length: DUCK_RINGS }, () => afterWater(new Mesh(flat, pencilRing(colour('ripple'), colour('gleam')))))
  const foam = [0, 1].map(() => afterWater(new Mesh(flat, new MeshBasicMaterial({ map: spray, color: colour('spray'), transparent: true, depthWrite: false, fog: true }))))
  for (const each of [...rings, ...foam]) each.visible = false
  const drops = DROP_WEIGHTS.map((weight) => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(DUCK_DROPS * STREAK.length * 3), 3))
    geometry.setDrawRange(0, 0)
    // The drops of a weight, their edge under them (sized in CSS pixels, each frame: showWater).
    const dots = (key, opacity, order) => {
      const points = afterWater(new Points(geometry, new PointsMaterial({ map: disc, color: colour(key), opacity, transparent: true, depthWrite: false, sizeAttenuation: false })))
      points.frustumCulled = false
      points.renderOrder += order
      return points
    }
    return { weight, geometry, edge: dots('sprayEdge', 0.6, 0), core: dots('spray', 1, 1) }
  })
  const group = new Group()
  group.add(...rings, ...foam, ...drops.flatMap(({ edge, core }) => [edge, core]))
  return { group, rings, foam, drops, maps: [spray, disc] }
}

const seen = new Vector3()

/** How long a unit of the drawing's is on screen where `duck` is (a 48th of its length, CSS pixels), its pencil's weight on this screen with it. */
function pencilAt(duck, { camera, size }) {
  duck.root.getWorldPosition(seen).applyMatrix4(camera.matrixWorldInverse)
  const metre = (size.height / 2) * (camera.projectionMatrix.elements[5] / Math.max(0.1, -seen.z))
  return ((metre * duck.length) / 48) * lineWeight(size.width)
}

/**
 * Show the water the pair throw up (`nows`, as each is now), each on the way it flies from where it rose, as the
 * drawing has it, its pencil as fine on screen (`state`, the view's).
 */
function showWater(water, ducks, nows, state) {
  let ring = 0
  const counts = [0, 0]
  const pixels = state.gl.getPixelRatio()
  let pencil = 0
  ducks.forEach((duck, index) => {
    const now = nows[index]
    const foam = water.foam[index]
    foam.visible = false
    if (!now.water) return
    const unit = pencilAt(duck, state)
    pencil = Math.max(pencil, unit)
    const across = (at) => duck.home + now.base + now.dir * duck.length * (at - now.reach)
    const z = duck.root.position.z
    for (const one of now.water.rings) {
      const mesh = water.rings[ring]
      if (!mesh) break
      ring += 1
      const radius = one.radius * 48
      const { uniforms } = mesh.material
      mesh.visible = true
      mesh.position.set(across(one.at), 0.004, z)
      mesh.scale.setScalar((one.radius * duck.length) / RING_OUT)
      uniforms.inner.value = (RING_OUT * Math.max(1, radius - 5)) / Math.max(radius, 1e-3)
      uniforms.dark.value = RING_LINE * unit * pixels
      uniforms.light.value = RING_LIGHT * unit * pixels
      uniforms.opacity.value = one.opacity
    }
    for (const drop of now.water.drops) {
      const which = drop.heavy ? 0 : 1
      if (counts[which] >= DUCK_DROPS * STREAK.length) continue
      const [x, y, side] = [across(drop.at), drop.high * duck.length, z + drop.side * duck.length]
      const [vx, vy] = [now.dir * drop.way[0] * duck.length * SHUTTER, drop.way[1] * duck.length * SHUTTER]
      for (const back of STREAK) {
        water.drops[which].geometry.attributes.position.array.set([x - vx * back, y - vy * back, side], counts[which] * 3)
        counts[which] += 1
      }
    }
    if (now.water.foam) {
      const { from, to, opacity } = now.water.foam
      const [a, b] = [across(from), across(to)]
      foam.visible = true
      foam.position.set((a + b) / 2, 0.005, z)
      foam.scale.set(Math.abs(b - a) / 2 + 0.08 * duck.length, 1, 0.1 * duck.length)
      foam.material.opacity = opacity
    }
  })
  for (; ring < water.rings.length; ring += 1) water.rings[ring].visible = false
  water.drops.forEach(({ weight, geometry, edge, core }, which) => {
    geometry.setDrawRange(0, counts[which])
    geometry.attributes.position.needsUpdate = true
    edge.material.size = (weight + DROP_EDGE) * pencil
    core.material.size = weight * pencil
  })
}

/* ── together ─────────────────────────────────────────────────────────── */

/**
 * The birds, the eagle and the mallards; still, each stays where the drawing
 * has it. The eagle keeps to the drawing's life (`link`, see BanffSketch):
 * shown while it soars over the range there; still, over the range unless it
 * stands on the page's title. The mallards are startled as it strikes the
 * water there, as the drawing's are; the water they throw up is white in the
 * theme's light (`atmosphere`).
 */
export function Wildlife({ still, link, atmosphere }) {
  const parts = useMemo(() => {
    const group = new Group()
    const birds = flocks()
    for (const flock of birds) for (const each of flock.birds) group.add(each.root)
    const soaring = createEagleRig()
    const ducks = mallards()
    const water = duckWater(atmosphere)
    group.add(soaring.root, ...ducks.map((duck) => duck.root), water.group)
    // The pair paddle as they always have; a duck of the drawing's size is so long, where they are.
    const paddling = createPaddling(paddle, (48 / FOCAL) * -MALLARDS.pair[0].at[2])
    return { group, birds, soaring, ducks, water, paddling }
  }, [atmosphere])

  useEffect(
    () => () => {
      const geometries = new Set()
      const surfaces = new Set()
      parts.group.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry)
        if (object.material) surfaces.add(object.material)
      })
      for (const each of [...geometries, ...surfaces, ...parts.water.maps]) each.dispose()
      parts.soaring.dispose()
    },
    [parts],
  )

  useFrame((state, delta) => {
    const time = still ? 0 : state.clock.elapsedTime
    const { birds, soaring, ducks } = parts

    for (const flock of birds) {
      const along = (flock.home + flock.speed * time) % flock.length
      const x = flock.from + along
      const [, y, z] = flock.leader
      flock.surface.opacity = smoothstep(0, 0.06, along / flock.length) * (1 - smoothstep(0.92, 1, along / flock.length))
      for (const each of flock.birds) {
        const bob = 0.5 * Math.sin((2 * Math.PI * (time + each.bobPhase)) / each.bob)
        each.root.position.set((x + each.dx) * each.away, EYE + (y + each.dy + bob - EYE) * each.away, z * each.away)
        raise(each.pair, beat(time, each))
      }
    }

    // The eagle, as the drawing's: over the range while it soars there, else away (or on the page, over this view).
    const life = link?.current.life
    const visit = life?.eagle.soaring
    if (visit?.visible) soar(soaring, visit.pose ?? visit.state, visit.opacity, state.camera)
    else if (!life && still && !link?.current.perched) soar(soaring, STILL_SOARING, 1, state.camera)
    else soaring.root.visible = false

    // The mallards paddling, and startled as the eagle strikes the water, as the drawing's are (banffDucks.js).
    const { paddling, water } = parts
    if (!still) paddling.step(delta, life?.ducks?.startle ?? null)
    const nows = ducks.map((duck, index) => paddling.duck(index, duck.length))
    ducks.forEach((duck, index) => poseMallard(duck, nows[index], paddling.time))
    showWater(water, ducks, nows, state)
  })

  return <primitive object={parts.group} />
}
