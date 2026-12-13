import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCouple, FOND } from '../banffCouple'
import { COUPLE_AT } from '../banffScene'
import { COUPLE, metresAt } from './layout'
import { clamp } from './noise'

/**
 * The bride and groom in 3D, where the drawing has them: on the point at the
 * water's edge, she on the left in her ivory gown and veil, he to her right
 * in his tuxedo, holding hands. They are built in the drawing's own units for
 * them (banffCouple.js: her crown 50 units up, his 7% higher) and so stand,
 * seen from the front, exactly as tall and as far apart as drawn; and they
 * live as they do there, from the same pose: turning to each other, reaching
 * for each other's hand, leaning close, looking out at the view, her veil
 * lifting in the breeze.
 */

const DEG = Math.PI / 180
/** Metres to one of the figures' units, where they stand. */
const UNIT = metresAt(COUPLE_AT.scale, -COUPLE.her[2])
/** Turned to face us, where we stand. */
const FACING = Math.atan2(-COUPLE.her[0], -COUPLE.her[2])
/** Holding hands and turned to each other, when nothing moves. */
const STILL = {
  her: { ...FOND.her, sway: 0, hold: 1, veil: 1.5 },
  him: { ...FOND.him, sway: 0, hold: 1 },
  swing: 0,
}

/* ── materials ────────────────────────────────────────────────────────── */

const standard = (hex, roughness, extra = {}) => new MeshStandardMaterial({ color: new Color(hex), roughness, metalness: 0, ...extra })

/**
 * By moonlight his suit and their hair are lifted to a dark blue-grey, as the
 * drawing lifts his suit at night (banffSketch.css), so that they stand out
 * from the dark bank; her gown and his shirt are pale enough as they are.
 */
const NIGHT = { suit: new Color('#4a5366'), jacket: new Color('#4a5366'), hair: new Color('#4d4744') }

/**
 * His jacket, with his shirt front painted on it: a white V from his collar
 * to the jacket's button, satin lapels along its edges, and a black bow tie
 * at its top. Painted per pixel, it stays crisp however near we come.
 */
function jacket() {
  const material = standard('#1c1b1e', 0.58)
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFigure;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFigure = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFigure;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float front = smoothstep(0.0, 0.4, vFigure.z);
        float across = abs(vFigure.x);
        float edge = 1.75 * clamp((vFigure.y - 32.6) / 8.7, 0.0, 1.0);
        float soft = fwidth(across) + 0.03;
        float shirt = front * (1.0 - smoothstep(edge - soft, edge + soft, across)) * step(32.6, vFigure.y);
        float lapel = front * (1.0 - shirt) * (1.0 - smoothstep(edge + 1.1, edge + 1.1 + soft, across)) * step(31.6, vFigure.y);
        float bow = front * (1.0 - smoothstep(0.22 + 0.36 * across - soft, 0.22 + 0.36 * across + soft, abs(vFigure.y - 39.75))) * (1.0 - smoothstep(1.6 - soft, 1.6 + soft, across));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.82), shirt * (1.0 - bow));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008), bow);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.32, lapel);
        roughnessFactor = mix(roughnessFactor, 0.8, shirt);`,
      )
  }
  material.customProgramCacheKey = () => 'banff-jacket'
  return material
}

function materials() {
  const m = {
    gown: standard('#fffefb', 0.62),
    veil: standard('#ffffff', 0.75, { transparent: true, opacity: 0.42, side: DoubleSide, depthWrite: false }),
    skin: standard('#e4c6b0', 0.55),
    hair: standard('#2a2320', 0.42),
    suit: standard('#1c1b1e', 0.58),
    jacket: jacket(),
    shirt: standard('#f7f6f2', 0.78),
    shoe: standard('#0f0e10', 0.28),
    blush: standard('#c4877f', 0.72),
    sage: standard('#7c8c68', 0.78),
    stem: standard('#68684a', 0.8),
  }
  for (const key of Object.keys(NIGHT)) m[key].userData.day = m[key].color.clone()
  return m
}

/** Their colours, `night` (0 … 1) of the way to their moonlit lift. */
function light(m, night) {
  for (const [key, colour] of Object.entries(NIGHT)) m[key].color.lerpColors(m[key].userData.day, colour, night)
}

/* ── shapes ───────────────────────────────────────────────────────────── */

/**
 * A shape turned about its upright from a profile of [radius, height],
 * squashed front to back by `depth`, reshaped by `shape` (given each point's
 * x, y and z, it gives them back moved), its seam welded so it shades
 * smoothly all round.
 */
function turned(profile, { depth = 1, segments = 40, shape } = {}) {
  let geometry = new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  )
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  geometry.scale(1, 1, depth)
  if (shape) {
    const position = geometry.getAttribute('position')
    for (let index = 0; index < position.count; index += 1) {
      position.setXYZ(index, ...shape(position.getX(index), position.getY(index), position.getZ(index)))
    }
  }
  geometry = mergeVertices(geometry)
  geometry.computeVertexNormals()
  return geometry
}

function ellipsoid(radii, detail = [28, 20]) {
  const geometry = new SphereGeometry(1, ...detail)
  geometry.scale(...radii)
  return geometry
}

/** A mesh, placed, casting and taking shadows. */
function part(geometry, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function pivot([x, y, z], ...children) {
  const group = new Group()
  group.position.set(x, y, z)
  if (children.length) group.add(...children)
  return group
}

/**
 * An arm, hanging from its shoulder: the upper arm to the elbow, the forearm
 * to the wrist, and the hand. Its joints meet in rounded ends, so it stays
 * whole as it bends. A shirt cuff shows below a sleeve, if it has one.
 */
function arm({ shoulder, upper, lower, radius: [r1, r2], hand, sleeve, skin, cuff }) {
  const top = pivot(shoulder, part(new CapsuleGeometry(r1, upper, 6, 16), sleeve, [0, -upper / 2, 0]))
  const reach = cuff ? lower - 1.2 : lower
  const elbow = pivot([0, -upper, 0], part(new CapsuleGeometry(r2, reach, 6, 16), sleeve, [0, -reach / 2, 0]))
  if (cuff) elbow.add(part(new CylinderGeometry(r2 * 0.9, r2 * 0.92, 0.75, 16), cuff, [0, -lower + 0.25, 0]))
  elbow.add(part(ellipsoid(hand, [14, 10]), skin, [0, -lower - hand[1] * 0.72, 0]))
  top.add(elbow)
  return { shoulder: top, elbow, upper, lower }
}

const DOWN = new Vector3(0, -1, 0)
const scratch = { toward: new Vector3(), side: new Vector3(), bone: new Vector3(), end: new Vector3(), turn: new Quaternion() }

/**
 * Bend an arm so its wrist is at `target` (in the frame its shoulder hangs
 * in), or as near as it reaches, the elbow bending out toward `pole`.
 */
function reachTo(limb, target, pole) {
  const { shoulder, elbow, upper, lower } = limb
  const { toward, side, bone, end, turn } = scratch
  toward.subVectors(target, shoulder.position)
  const distance = clamp(toward.length(), Math.abs(upper - lower) + 1e-3, upper + lower - 1e-3)
  toward.normalize()
  // How far the upper arm opens from the line to the wrist, by the triangle the arm makes.
  const spread = Math.acos(clamp((upper * upper + distance * distance - lower * lower) / (2 * upper * distance), -1, 1))
  side.copy(pole).addScaledVector(toward, -pole.dot(toward))
  if (side.lengthSq() < 1e-8) side.set(0, 0, -1)
  side.normalize()
  bone.copy(toward).multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread))
  shoulder.quaternion.setFromUnitVectors(DOWN, bone)
  // The forearm runs from the elbow to the wrist: turned into the upper arm's own frame.
  end.copy(toward).multiplyScalar(distance).addScaledVector(bone, -upper).normalize()
  end.applyQuaternion(turn.copy(shoulder.quaternion).invert())
  elbow.quaternion.setFromUnitVectors(DOWN, end)
}

/* ── her ──────────────────────────────────────────────────────────────── */

/** Toward her train: behind her and out to her right (our left), where the drawing sweeps it. */
const TRAIN = Math.atan2(-1, -0.8)

/**
 * The veil: from the pin at her crown it falls behind her to her hips,
 * widening, sweeping out to her right (our left) as drawn, curving round her
 * a little, with soft ripples along it.
 */
function veil() {
  const geometry = new PlaneGeometry(1, 1, 10, 18)
  const position = geometry.getAttribute('position')
  for (let index = 0; index < position.count; index += 1) {
    const v = 0.5 - position.getY(index)
    const across = position.getX(index) * (2.2 + 9 * v)
    position.setXYZ(
      index,
      -0.4 - 8.6 * v ** 1.5 + 0.85 * across,
      -27 * v,
      -0.6 - 3.4 * v + 0.05 * across * across + 0.28 * v * Math.sin(1.7 * across + 3 * v),
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Blush roses and ivory ones, sage trailing below, the stems gathered in her hand. */
function bouquet(m) {
  const group = new Group()
  const roses = [
    [0, 0.6, 0.3, 1.25, m.blush],
    [1.35, 0.2, -0.2, 1.1, m.blush],
    [-1.3, 0.1, 0.1, 1.15, m.blush],
    [0.3, -0.35, 1.25, 1.0, m.gown],
    [-0.6, 1.25, -0.7, 1.0, m.blush],
    [0.95, 1.05, 0.6, 0.9, m.gown],
    [-0.95, -0.2, 1.05, 0.95, m.blush],
  ]
  for (const [x, y, z, r, material] of roses) group.add(part(ellipsoid([r, r * 0.82, r], [12, 9]), material, [x, y, z]))
  for (const [x, z, lean] of [
    [-1.5, 0.4, -0.5],
    [1.45, 0.6, 0.55],
    [0.1, 1.15, 0.05],
    [-0.4, -0.6, -0.15],
  ]) {
    group.add(part(ellipsoid([0.42, 1.9, 0.18], [8, 6]), m.sage, [x, -1.5, z], [0, 0, lean]))
  }
  group.add(part(new CylinderGeometry(0.36, 0.46, 3.2, 8), m.stem, [0, -2.1, -0.3], [0.3, 0, 0]))
  return group
}

/**
 * The bride, standing on her origin and facing us (+z): the ivory gown,
 * fitted through the bodice and flaring from the waist to the ground with its
 * train behind; off the shoulder, her arms bare; her hair up in a knot under
 * a long veil; the bouquet held at her waist in her right hand.
 */
function bride(m) {
  const skirt = turned(
    [
      [0.01, 30.6],
      [3.2, 30.6],
      [3.6, 28],
      [4.48, 23.74],
      [5.2, 20.1],
      [6.03, 16.55],
      [6.9, 12.7],
      [7.83, 8.84],
      [8.85, 4.7],
      [9.6, 1.6],
      [9.85, 0.45],
      [9.6, 0],
      [0.01, 0],
    ],
    {
      segments: 56,
      shape: (x, y, z) => {
        const angle = Math.atan2(x, z)
        const low = clamp(1 - y / 30.6, 0, 1)
        // Soft folds falling from the waist, deeper toward the hem; and the train, sweeping out behind.
        const folds = low * (0.045 * Math.sin(9 * angle + 0.6) + 0.025 * Math.sin(14 * angle + 2))
        const train = 1.45 * Math.max(0, Math.cos(angle - TRAIN)) ** 4 * low ** 2.4
        const scale = 1 + folds + train
        return [x * scale, y, z * scale]
      },
    },
  )
  const torso = turned(
    [
      [0.01, 29.5],
      [2.9, 29.5],
      [3.05, 31],
      [3.2, 33.5],
      [3.5, 36],
      [3.75, 38],
      [4.25, 38.7],
      [4.6, 39.25],
      [4.4, 39.9],
      [3.7, 40.4],
      [2.5, 40.8],
      [1.6, 41.1],
      [0.01, 41.2],
    ],
    { depth: 0.62 },
  )
  const bodice = turned(
    [
      [0.01, 29.8],
      [3.3, 29.8],
      [3.32, 31],
      [3.45, 33],
      [3.6, 35],
      [3.85, 37],
      [4.1, 38.7],
      [4.05, 39.35],
      [3.4, 39.55],
      [0.01, 39.6],
    ],
    { depth: 0.68 },
  )
  const limbs = { upper: 6.97, lower: 6.91, radius: [0.72, 0.5], hand: [0.62, 0.95, 0.36], sleeve: m.skin, skin: m.skin }
  const near = arm({ shoulder: [3.9, 38.9, -0.25], ...limbs })
  const far = arm({ shoulder: [-3.8, 38.9, -0.25], ...limbs })
  const flowers = bouquet(m)
  flowers.position.set(-2.3, 28.9, 3.5)
  const sheer = part(veil(), m.veil)
  sheer.castShadow = false
  sheer.renderOrder = 2
  const veilPin = pivot([-1, 48.6, -3], sheer)
  veilPin.rotation.order = 'YXZ'
  const head = pivot(
    [0, -42.4, 0],
    part(ellipsoid([2.85, 3.9, 3.3], [32, 24]), m.skin, [0, 46.15, 0.3]),
    part(ellipsoid([0.4, 0.75, 0.5], [10, 8]), m.skin, [0, 45.5, 3.5]),
    // Her hair, swept up over her ears, and the knot at her crown.
    part(ellipsoid([3.05, 3.9, 3.5], [32, 24]), m.hair, [0, 46.9, -0.25]),
    part(ellipsoid([1.5, 1.4, 1.5], [16, 12]), m.hair, [0, 49.9, -2.4]),
    veilPin,
  )
  const neck = pivot([0, 42.4, 0], head)
  neck.rotation.order = 'YXZ'
  const upper = pivot(
    [0, -30.4, 0],
    part(torso, m.skin),
    part(bodice, m.gown),
    part(new CylinderGeometry(1.32, 1.45, 3.2, 16), m.skin, [0, 41.9, -0.1]),
    near.shoulder,
    far.shoulder,
    flowers,
    neck,
  )
  const waist = pivot([0, 30.4, 0], upper)
  const root = pivot([0, 0, 0], part(skirt, m.gown), waist)
  // Her right hand holds the bouquet's stems at her waist.
  reachTo(far, new Vector3(-2.9, 29.8, 2.7), new Vector3(-0.7, -0.3, -0.65))
  return {
    root,
    waist,
    upper,
    neck,
    veil: veilPin,
    near,
    rest: new Vector3(5.3, 25.1, 0.35),
    pole: new Vector3(0.25, -0.35, -1),
  }
}

/* ── him ──────────────────────────────────────────────────────────────── */

/**
 * The groom, standing on his origin and facing us (+z): black tuxedo, its
 * jacket long to the hips, white shirt and bow tie, a blush boutonnière on
 * his lapel, short dark hair.
 */
function groom(m) {
  const legs = [-1, 1].map((side) => part(new CylinderGeometry(2.1, 1.5, 21.4, 18), m.suit, [side * 3.25, 11.3, 0]))
  const shoes = [-1, 1].map((side) => {
    const shoe = part(new CapsuleGeometry(1.35, 4.6, 4, 12), m.shoe, [side * 3.3, 0.74, 1.1], [Math.PI / 2, 0, 0])
    shoe.scale.set(1, 1, 0.55)
    return shoe
  })
  const body = turned(
    [
      [0.01, 21],
      [6.75, 21],
      [6.9, 21.6],
      [6.8, 24],
      [6.6, 27],
      [6.45, 30],
      [6.25, 33],
      [6.1, 36],
      [5.95, 38.6],
      [5.6, 40],
      [4.6, 40.8],
      [3, 41.4],
      [1.75, 41.7],
      [0.01, 41.8],
    ],
    { depth: 0.6 },
  )
  const limbs = { upper: 7.78, lower: 7.61, radius: [1.2, 1], hand: [0.75, 1, 0.42], sleeve: m.suit, skin: m.skin, cuff: m.shirt }
  const near = arm({ shoulder: [-5.5, 39.4, -0.1], ...limbs })
  const far = arm({ shoulder: [5.6, 39.4, -0.1], ...limbs })
  const head = pivot(
    [0, -42.1, 0],
    part(ellipsoid([3, 3.7, 3.45], [32, 24]), m.skin, [0, 45.85, 0.25]),
    part(ellipsoid([0.48, 0.85, 0.58], [10, 8]), m.skin, [0, 45.2, 3.6]),
    part(ellipsoid([0.4, 0.95, 0.65], [10, 8]), m.skin, [-2.95, 45.7, 0]),
    part(ellipsoid([0.4, 0.95, 0.65], [10, 8]), m.skin, [2.95, 45.7, 0]),
    // Short hair, to the tops of his ears.
    part(ellipsoid([3.2, 3, 3.55], [32, 24]), m.hair, [0, 47.3, -0.4]),
  )
  const neck = pivot([0, 42.1, 0], head)
  neck.rotation.order = 'YXZ'
  const upper = pivot(
    [0, -21.5, 0],
    part(body, m.jacket),
    part(new CylinderGeometry(1.5, 1.6, 3.4, 16), m.skin, [0, 42.3, -0.1]),
    part(new CylinderGeometry(1.66, 1.72, 1.2, 16, 1, true), m.shirt, [0, 41.4, -0.05]),
    part(ellipsoid([0.8, 0.8, 0.6], [10, 8]), m.blush, [3.4, 36.8, 3.05]),
    near.shoulder,
    far.shoulder,
    neck,
  )
  const waist = pivot([0, 21.5, 0], upper)
  const root = pivot([0, 0, 0], ...legs, ...shoes, waist)
  // His other arm hangs easy at his side.
  reachTo(far, new Vector3(6.9, 24.3, 0.5), new Vector3(0.2, -0.3, -1))
  return {
    root,
    waist,
    upper,
    neck,
    near,
    rest: new Vector3(-7, 24.1, 0.35),
    pole: new Vector3(-0.25, -0.35, -1),
  }
}

/* ── together ─────────────────────────────────────────────────────────── */

function build() {
  const m = materials()
  const her = bride(m)
  const him = groom(m)
  const group = new Group()
  group.position.set(...COUPLE.her)
  group.scale.setScalar(UNIT)
  // He stands to her right, 7% taller, on his own ground.
  him.root.position.set(...COUPLE.his.map((value, index) => (value - COUPLE.her[index]) / UNIT))
  him.root.scale.setScalar(1.07)
  group.add(her.root, him.root)
  // `night`: how far into the night their colours are lifted now (null until first lit).
  return { group, her, him, m, life: createCouple(), night: null }
}

const at = { her: new Vector3(), him: new Vector3(), clasp: new Vector3(), hand: new Vector3(), target: new Vector3() }

/** Turned to each other as they look at each other; leaning from the waist, swaying from the feet, the head turning and tilting. */
function stand(figure, { look = 0, tilt = 0, lean = 0, sway = 0 }) {
  figure.root.rotation.set(0, FACING + look * 14 * DEG, -sway * DEG)
  figure.waist.rotation.set(0, look * 10 * DEG, -lean * DEG)
  figure.neck.rotation.set(0.05, look * 48 * DEG, -tilt * DEG)
}

/** A hand on its way from where it hangs at rest to the other's, rising a little on the way, as hands do. */
function reachForHand(figure, hold, offset, group) {
  const t = clamp(hold, 0, 1)
  const { hand, target, clasp } = at
  group.worldToLocal(figure.upper.localToWorld(hand.copy(figure.rest)))
  target.set(clasp.x + offset, clasp.y + 0.8, clasp.z)
  hand.lerp(target, t)
  hand.y += 1.4 * Math.sin(Math.PI * t)
  figure.upper.worldToLocal(group.localToWorld(hand))
  reachTo(figure.near, hand, figure.pole)
}

function pose(scene, { her, him, swing = 0 }) {
  const { group } = scene
  const lift = (her.veil ?? 0) * 1.8 * DEG
  stand(scene.her, her)
  stand(scene.him, him)
  // The veil lifts back and out in the breeze, and hangs rather than turning all the way with her head.
  scene.her.veil.rotation.set(0.55 * lift, -0.6 * (her.look ?? 0) * 48 * DEG, -lift)
  group.updateMatrixWorld(true)
  // Their hands meet between them at her hips, a little in front, a little higher as they lean in, swaying together.
  group.worldToLocal(scene.her.near.shoulder.getWorldPosition(at.her))
  group.worldToLocal(scene.him.near.shoulder.getWorldPosition(at.him))
  const inward = clamp(((her.lean ?? 0) - (him.lean ?? 0)) / 5, 0, 1)
  at.clasp.set((at.her.x + at.him.x) / 2 + 0.45 * swing, 25.4 + 0.6 * inward, (at.her.z + at.him.z) / 2 + 1.6 + 2.6 * swing)
  reachForHand(scene.her, her.hold ?? 0, -0.9, group)
  reachForHand(scene.him, him.hold ?? 0, 0.9, group)
}

/**
 * The bride and groom, living as they do in the drawing; `still`, they stand
 * holding hands, turned to each other. In the light of the scene's
 * `atmosphere` (palette.js): his suit and their hair lifted at night.
 */
export function Couple({ still, atmosphere }) {
  const scene = useMemo(() => build(), [])

  useEffect(
    () => () => {
      scene.group.traverse((object) => object.geometry?.dispose())
      for (const material of Object.values(scene.m)) material.dispose()
    },
    [scene],
  )

  useFrame((_, dt) => {
    if (!still) scene.life.update(Math.min(dt, 0.05))
    const night = atmosphere?.live.night ?? 0
    if (night !== scene.night) {
      scene.night = night
      light(scene.m, night)
    }
    pose(scene, still ? STILL : scene.life.pose)
  })

  return <primitive object={scene.group} />
}
