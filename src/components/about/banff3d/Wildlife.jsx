import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { stillState } from '../banffEagle'
import { holdWings, METRE, nearness, project } from '../banffEagleModel'
import { DUCKS, FLOCKS } from '../banffScene'
import { createEagleRig } from './eagleRig'
import { EYE, FOCAL, unproject } from './frame'
import { BIRD_FLOCKS, MALLARDS } from './layout'
import { random, smoothstep } from './noise'

/**
 * The scene's wildlife besides the deer and the trout: the drawing's small
 * birds, flock by flock, crossing the sky as they do there (beating their
 * wings a few times, then gliding); the bald eagle (eagleRig.js) soaring over
 * the range when the drawing's does, as it does (when it comes down onto the
 * page instead, it is drawn over the page, in 3D too: PageEagle.jsx); and the
 * pair of mallards paddling upstream and back.
 */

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
}

/**
 * A mallard, about a unit long from bill to tail, facing −x, the waterline at
 * 0: the drake with his bottle-green head, white collar, chestnut breast, grey
 * flanks and black stern; the hen in mottled brown.
 */
function mallard(drake, s) {
  const parts = [
    part(ellipsoid([0.42, 0.17, 0.2]), drake ? s.flank : s.hen, [0.04, 0.07, 0]),
    part(ellipsoid([0.3, 0.08, 0.205]), drake ? s.wing : s.henDark, [0.08, 0.14, 0]),
    part(ellipsoid([0.18, 0.14, 0.17]), drake ? s.breast : s.hen, [-0.24, 0.1, 0]),
    part(ellipsoid([0.14, 0.12, 0.14]), drake ? s.stern : s.henDark, [0.36, 0.11, 0]),
    part(ellipsoid([0.07, 0.12, 0.07]), drake ? s.head : s.hen, [-0.3, 0.25, 0]),
    part(ellipsoid([0.1, 0.085, 0.08]), drake ? s.head : s.henHead, [-0.36, 0.34, 0]),
    part(ellipsoid([0.075, 0.022, 0.035]), drake ? s.bill : s.henBill, [-0.48, 0.32, 0], [0, 0, 0.12]),
    part(ellipsoid([0.014, 0.014, 0.014], [6, 4]), s.eye, [-0.4, 0.36, 0.068]),
    part(ellipsoid([0.014, 0.014, 0.014], [6, 4]), s.eye, [-0.4, 0.36, -0.068]),
  ]
  if (drake) parts.push(part(new TorusGeometry(0.068, 0.012, 6, 16), s.collar, [-0.3, 0.2, 0], [Math.PI / 2, 0, 0.35]))
  return pivot([0, 0, 0], ...parts)
}

/** The pair where the drawing has them, the drake first, each its drawn size (the drawing's duck is 48 units bill to tail). */
function mallards() {
  const surfaces = Object.fromEntries(Object.entries(MALLARD).map(([name, hex]) => [name, material(hex, name === 'head' ? 0.32 : 0.8)]))
  return MALLARDS.pair.map(({ at, scale }, index) => {
    const body = mallard(index === 0, surfaces)
    body.scale.setScalar(((48 * scale) / FOCAL) * -at[2])
    return { root: pivot(at, body), body, home: at[0], rock: DUCKS.pair[index].rock, phase: index * 1.3 }
  })
}

/**
 * Where the pair are on their way upstream and back (metres from where they
 * are drawn) and which way they face (0 upstream, 1 down), at `time`: easing
 * in and out of each leg as the drawing's do, turning round at either end.
 */
function paddle(time) {
  const { swim, speed } = MALLARDS
  const leg = swim / speed
  const turn = 2.4
  const t = time % (2 * (leg + turn))
  if (t < leg) return { along: -swim * smoothstep(0, leg, t), facing: 0 }
  if (t < leg + turn) return { along: -swim, facing: smoothstep(0, turn, t - leg) }
  if (t < 2 * leg + turn) return { along: -swim * (1 - smoothstep(0, leg, t - leg - turn)), facing: 1 }
  return { along: 0, facing: 1 - smoothstep(0, turn, t - 2 * leg - turn) }
}

/* ── together ─────────────────────────────────────────────────────────── */

/**
 * The birds, the eagle and the mallards; still, each stays where the drawing
 * has it. The eagle keeps to the drawing's life (`link`, see BanffSketch):
 * shown while it soars over the range there; still, over the range unless it
 * stands on the page's title.
 */
export function Wildlife({ still, link }) {
  const parts = useMemo(() => {
    const group = new Group()
    const birds = flocks()
    for (const flock of birds) for (const each of flock.birds) group.add(each.root)
    const soaring = createEagleRig()
    const ducks = mallards()
    group.add(soaring.root, ...ducks.map((duck) => duck.root))
    return { group, birds, soaring, ducks }
  }, [])

  useEffect(
    () => () => {
      const geometries = new Set()
      const surfaces = new Set()
      parts.group.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry)
        if (object.material) surfaces.add(object.material)
      })
      for (const each of [...geometries, ...surfaces]) each.dispose()
      parts.soaring.dispose()
    },
    [parts],
  )

  useFrame((state) => {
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

    const { along, facing } = paddle(time)
    for (const duck of ducks) {
      duck.root.position.x = duck.home + along
      duck.body.rotation.y = Math.PI * facing
      duck.body.position.y = 0.006 * Math.sin((2 * Math.PI * time) / 1.7 + duck.phase)
      duck.body.rotation.z = 0.035 * Math.sin((2 * Math.PI * time) / duck.rock + duck.phase)
    }
  })

  return <primitive object={parts.group} />
}
