/**
 * The ceremony's setting in 3D, as the drawing lays it out in metres
 * (weddingScene.js): the white folding chairs in their rows either side of
 * the aisle, the tulle tied to the two on the aisle with its posy, the
 * runner up the aisle with petals strewn on it, and the wooden arbour at its
 * end, a garland along its beam, flowers at its corners and a trail of
 * greenery down its left post, stirring as the drawing's does.
 */
import { Euler, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from '../../sketch/pencil'
import { aliveAt, poseAt } from '../weddingMotion'
import { AISLE, ARBOUR, ARBOUR_Z, CHAIR, garlandAt, ROWS, RUNNER_FROM, SEATS, trailAt, TULLE } from '../weddingScene'
import { ellipsoid, figure, limb, paint, surface } from './weddingBody'
import { colourOf } from './weddingColours'
import { sheerMaterial, surfaceMaterial } from './weddingMaterials'

const DEG = Math.PI / 180

/** A rounded box, indexed (as every other shape is, so they can be drawn as one), without the texture coordinates nothing here uses. */
function rounded(w, h, d, radius) {
  const geometry = new RoundedBoxGeometry(w, h, d, 2, radius)
  geometry.deleteAttribute('uv')
  return mergeVertices(geometry, 1e-6)
}

/** A block from x0 to x1, y0 to y1, z0 to z1, its edges eased a little, as turned or moulded things' are. */
function block([x0, x1], [y0, y1], [z0, z1], radius = 0.004) {
  const w = x1 - x0
  const h = y1 - y0
  const d = z1 - z0
  const geometry = rounded(w, h, d, Math.min(radius, w / 2.2, h / 2.2, d / 2.2))
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return geometry
}

/** A block along a line from `a` to `b` (a brace), `w` thick in the line's plane and `d` through. */
function strut(a, b, w, d, radius = 0.006) {
  const from = new Vector3(...a)
  const to = new Vector3(...b)
  const length = from.distanceTo(to)
  const geometry = rounded(w, length, d, radius)
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize()))
  geometry.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2)
  return geometry
}

/* ── the chairs ──────────────────────────────────────────────────────────── */

/**
 * One white folding chair, its back to us (towards +z), from CHAIR: the two
 * uprights running down into its back legs, the panel of slats between them,
 * the seat behind, its front legs, and the rail low between the back legs.
 */
export function chairGeometry() {
  const { seat, legs, uprights, panel, slats, rail } = CHAIR
  const white = colourOf('chair', 'none').multiplyScalar(0.86)
  const parts = []
  const add = (geometry, k = 1) => parts.push(paint(geometry, white.clone().multiplyScalar(k), 0.42))
  for (const side of [-1, 1]) {
    const [inner, outer] = uprights.x
    add(block(side < 0 ? [-outer, -inner] : [inner, outer], [0, uprights.h], [-0.03, 0]))
    add(block(side < 0 ? [-legs.x[1], -legs.x[0]] : [legs.x[0], legs.x[1]], [0, seat.h - 0.01], [-legs.dz - 0.012, -legs.dz + 0.012]))
  }
  // The panel: a rail along its top and its foot, and three slats between, parted where the drawing draws them.
  const [low, high] = panel.h
  const [s0, s1] = slats.h
  const halfAt = (h) => panel.half[0] + (panel.half[1] - panel.half[0]) * ((h - low) / (high - low))
  add(block([-halfAt(high), halfAt(high)], [s1, high], [-0.024, -0.006]))
  add(block([-halfAt(s0), halfAt(s0)], [low, s0], [-0.024, -0.006]))
  const gap = 0.004
  const half = halfAt((s0 + s1) / 2)
  for (const [x0, x1] of [[-half, -slats.x - gap], [-slats.x + gap, slats.x - gap], [slats.x + gap, half]]) add(block([x0, x1], [s0, s1], [-0.022, -0.008]), 0.985)
  // The seat, a little wider at its back.
  add(block([-seat.half[0], seat.half[0]], [seat.h - 0.03, seat.h], [-seat.front, -seat.back]))
  add(block([-uprights.x[0], uprights.x[0]], [rail - 0.009, rail + 0.009], [-0.022, -0.008]))
  const geometry = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return geometry
}

function buildChairs(air) {
  const places = ROWS.flatMap((Z) => [...SEATS.left, ...SEATS.right].map((X) => [X, Z]))
  const mesh = new InstancedMesh(chairGeometry(), surfaceMaterial(air, { blended: false }), places.length)
  const model = new Object3D()
  const rand = random(733)
  places.forEach(([X, Z], index) => {
    // Each set down by hand: a few millimetres out, a degree or so askew.
    model.position.set(X + (rand() - 0.5) * 0.012, 0, -Z + (rand() - 0.5) * 0.012)
    model.rotation.set(0, (rand() - 0.5) * 1.6 * DEG, 0)
    model.updateMatrix()
    mesh.setMatrixAt(index, model.matrix)
  })
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.name = 'chairs'
  return mesh
}

/* ── flowers and greenery ────────────────────────────────────────────────── */

/** A leaf, `length` long, `width` across, cupped a little: its base at the origin, pointing up +y. */
function leafShape(length, width) {
  return surface(4, 6, (u, v) => {
    const across = (u - 0.5) * 2
    const swell = Math.sin(Math.PI * Math.min(1, v * 1.08)) * (1 - v * 0.15)
    return [across * width * 0.5 * swell, v * length, -0.25 * width * across * across + 0.06 * length * Math.sin(v * Math.PI)]
  }, { both: true, thickness: 0.0012 })
}

/** A bloom: a rose, its petals round and full, `r` across, a little flattened towards its face (+z). */
function bloomShape(r, rand) {
  const geometry = ellipsoid([0, 0, 0], [r, r * 0.94, r * 0.82], { detail: [10, 7] })
  const position = geometry.getAttribute('position')
  // Its petals in rings: a soft scallop round it and a hollow at its heart.
  for (let k = 0; k < position.count; k += 1) {
    const x = position.getX(k)
    const y = position.getY(k)
    const z = position.getZ(k)
    const a = Math.atan2(y, x)
    const ripple = 1 + 0.07 * Math.sin(a * 5 + rand() * 0.6)
    const heart = z > 0 ? 1 - 0.28 * Math.exp(-((x * x + y * y) / (r * r)) * 5) : 1
    position.setXYZ(k, x * ripple, y * ripple, z * heart)
  }
  geometry.computeVertexNormals()
  return geometry
}

/**
 * A posy, as the drawing makes one (weddingFigures.js posy): greenery fanning
 * out behind a cluster of blooms, a few of them blush among the white, `r`
 * across, its face towards `facing` (+1 towards us).
 */
export function posy(shape, [cx, cy, cz], r, { blooms = 7, leaves = 9, tint = 0.35, seed = 1, facing = 1 } = {}) {
  const rand = random(seed)
  const green = colourOf('green')
  const white = colourOf('gown', 'none')
  const blush = colourOf('blush')
  const turn = new Matrix4()
  for (let index = 0; index < leaves; index += 1) {
    const a = ((index + 0.1 + 0.8 * rand()) / leaves) * Math.PI * 2
    const leaf = leafShape(r * (0.75 + 0.3 * rand()), r * 0.36)
    leaf.applyMatrix4(turn.makeRotationFromEuler(new Euler(-0.5 * facing + (rand() - 0.5) * 0.4, 0, a - Math.PI / 2)))
    leaf.translate(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3, cz - 0.2 * r * facing)
    shape.add(leaf, green.clone().multiplyScalar(0.85 + 0.25 * rand()), 0.7)
  }
  for (let index = 0; index < blooms; index += 1) {
    const a = (index / blooms) * Math.PI * 2 + (rand() - 0.5) * 0.6
    const d = index === 0 ? 0 : r * (0.42 + 0.2 * rand())
    const fr = r * (0.3 + 0.1 * rand())
    const bloom = bloomShape(fr, rand)
    if (facing < 0) bloom.rotateY(Math.PI)
    bloom.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d, cz + facing * (r * 0.35 - (d / r) * r * 0.25))
    shape.add(bloom, (rand() < tint ? blush : white).clone().multiplyScalar(0.94 + 0.06 * rand()), 0.62)
  }
}

/** Leaves along a line (a garland), thick with them, lying every way, some catching the light. */
function garland(shape, points, { count, size, seed, depth = 0.06 }) {
  const rand = random(seed)
  const green = colourOf('green')
  const sage = colourOf('sage')
  const turn = new Matrix4()
  for (let index = 0; index < count; index += 1) {
    const t = (index + rand()) / count
    const [x, y, z] = points(t)
    const length = size * (0.7 + 0.5 * rand())
    const leaf = leafShape(length, length * 0.52)
    leaf.applyMatrix4(turn.makeRotationFromEuler(new Euler((rand() - 0.5) * 1.6, (rand() - 0.5) * 1.2, rand() * Math.PI * 2)))
    leaf.translate(x + (rand() - 0.5) * size * 0.5, y + (rand() - 0.5) * size * 0.5, z + (rand() - 0.3) * depth)
    shape.add(leaf, (rand() < 0.3 ? sage : green).clone().multiplyScalar(0.72 + 0.4 * rand()), 0.68)
  }
}

/* ── the tulle on the aisle ──────────────────────────────────────────────── */

/**
 * The tulle tied at the top of an aisle chair's upright (TULLE): a bow, two
 * long tails hanging to the grass over the back of the chair, towards us, and
 * a posy at the knot on the nearer rows.
 */
function tulleOn(X, Z, side, seed) {
  const sheer = figure()
  const solid = figure()
  const white = colourOf('veil', 'none').multiplyScalar(0.95)
  const edge = (points, h) => {
    for (let k = 1; k < points.length; k += 1) {
      const [x0, h0] = points[k - 1]
      const [x1, h1] = points[k]
      if ((h <= h0 && h >= h1) || (h >= h0 && h <= h1)) return x0 + ((h - h0) / (h1 - h0 || 1)) * (x1 - x0)
    }
    return points[points.length - 1][0]
  }
  const tails = TULLE.tails
  const a = [[0, TULLE.top], ...tails.slice(0, 3)].map(([x, h]) => [-x * side, h])
  const b = [[0, TULLE.top], ...tails.slice(3).reverse()].map(([x, h]) => [-x * side, h])
  const bottom = Math.min(...tails.map(([, h]) => h))
  sheer.add(
    surface(6, 14, (u, v) => {
      const h = TULLE.top - v * (TULLE.top - bottom)
      const x = edge(a, h) + (edge(b, h) - edge(a, h)) * u
      // Hanging in soft folds over the upright's back, towards us.
      return [X + x, h, -Z + 0.03 + 0.012 * Math.sin(u * Math.PI * 3 + v * 2) + 0.03 * v * (1 - v)]
    }),
    white,
    0.95,
  )
  for (const dir of [-1, 1]) {
    const { out, rx, ry, turn } = TULLE.loop
    sheer.add(
      surface(12, 3, (u, v) => {
        const angle = u * Math.PI * 2
        const r = 1 - v * 0.55
        const lx = Math.cos(angle) * rx * r
        const ly = Math.sin(angle) * ry * r
        return [X + dir * out + lx * Math.cos(dir * turn) - ly * Math.sin(dir * turn), TULLE.knot + lx * Math.sin(dir * turn) + ly * Math.cos(dir * turn), -Z + 0.035 + v * 0.02]
      }),
      white,
      0.95,
    )
  }
  solid.add(ellipsoid([X, TULLE.knot, -Z + 0.035], [0.022, 0.018, 0.016]), white, 0.9)
  if (Z < TULLE.posyWithin) {
    const { h, r, blooms, leaves, tint } = TULLE.posy
    posy(solid, [X, h, -Z + 0.05], r, { blooms, leaves, tint, seed })
  }
  return { sheer, solid }
}

function buildTulle(air) {
  const sheers = []
  const solids = []
  ROWS.forEach((Z, index) => {
    for (const [X, side, seed] of [[SEATS.left[0] + TULLE.inset, -1, 11 + index * 2], [SEATS.right[0] - TULLE.inset, 1, 12 + index * 2]]) {
      const { sheer, solid } = tulleOn(X, Z, side, seed)
      sheers.push(sheer.finish().get('body').geometry)
      solids.push(solid.finish().get('body').geometry)
    }
  })
  const group = new Group()
  const veil = new Mesh(mergeGeometries(sheers), sheerMaterial(air, 0.72))
  veil.renderOrder = 1
  const knots = new Mesh(mergeGeometries(solids), surfaceMaterial(air, { blended: false, both: true }))
  knots.castShadow = true
  group.add(knots, veil)
  for (const geometry of [...sheers, ...solids]) geometry.dispose()
  return group
}

/* ── the arbour ──────────────────────────────────────────────────────────── */

/**
 * The arbour at the end of the aisle (ARBOUR): two posts of rough timber and
 * a beam, braced in the corners, the rafters' ends standing on the beam and
 * running back over it, the garland along its front with the flowers at its
 * corners, and the trail of greenery down its left post, which turns about
 * where it hangs (a part, as the drawing's is).
 */
function buildArbour(air) {
  const shape = figure()
  const wood = colourOf('wood')
  const timber = (geometry, k = 1) => shape.add(geometry, wood.clone().multiplyScalar(k), 0.82)
  const [inner, outer] = ARBOUR.posts
  const depth = 0.13
  for (const side of [-1, 1]) {
    timber(block(side < 0 ? [-outer, -inner] : [inner, outer], [0, ARBOUR.height], [-depth / 2, depth / 2], 0.008), side < 0 ? 0.95 : 1)
    const [[, h0], [, h1], [x2], [x3]] = ARBOUR.brace
    timber(strut([side * inner, (h0 + h1) / 2, 0], [side * ((x2 + x3) / 2), ARBOUR.beam[0][1] + 0.01, 0], 0.075, 0.08), 0.92)
  }
  const [[bx0, by0], [bx1], [, by1]] = ARBOUR.beam
  timber(block([bx0 - 0.01, bx1 + 0.01], [by0, by1], [-0.08, 0.08], 0.01))
  const { at: rafters, half, from, to } = ARBOUR.rafters
  for (const rx of rafters) timber(block([rx - half, rx + half], [from, to], [-0.5, 0.5], 0.008), 0.9)
  // The garland along the beam's front, heaviest at the left corner, and the flowers gathered at its corners.
  const { garland: g } = ARBOUR
  garland(shape, (t) => {
    const gx = g.from + (g.to - g.from) * t
    return [gx, garlandAt(gx), 0.1]
  }, { count: g.count * 3, size: g.size, seed: 5 })
  garland(shape, (t) => [g.from + 0.4 * t, garlandAt(g.from) - 0.02 + 0.03 * Math.sin(t * 9), 0.13], { count: 26, size: g.size * 1.1, seed: 6 })
  ARBOUR.posies.forEach(({ at: [px, py], r, blooms, leaves, tint }, index) => posy(shape, [px, py, 0.16], r, { blooms: blooms + 3, leaves: leaves + 4, tint, seed: 20 + index }))
  // The trail down the left post, turning about where it hangs.
  const { trail } = ARBOUR
  shape.part('trail', [trail.pivot[0], trail.pivot[1], 0.1], () => {
    garland(shape, (t) => {
      const [x, y] = trailAt(t)
      return [x, y, 0.1 + 0.03 * Math.sin(t * 7)]
    }, { count: trail.count * 2, size: trail.size, seed: 7, depth: 0.05 })
  })
  const pieces = shape.finish()
  const group = new Group()
  group.position.set(AISLE.x, 0, -ARBOUR_Z)
  const material = surfaceMaterial(air, { blended: false, both: true })
  const body = new Mesh(pieces.get('body').geometry, material)
  body.castShadow = true
  body.receiveShadow = true
  group.add(body)
  const trailPiece = pieces.get('trail')
  const pivot = new Group()
  pivot.position.set(...trailPiece.pivot)
  const hanging = new Mesh(trailPiece.geometry, material)
  hanging.castShadow = true
  pivot.add(hanging)
  group.add(pivot)
  return { group, trail: pivot }
}

/* ── the runner and its petals ───────────────────────────────────────────── */

/** The runner up the aisle, lying on the grass in soft wrinkles, and the petals strewn on it (where the drawing strews them). */
function buildRunner(strewn, air) {
  const x0 = AISLE.x - AISLE.half
  const x1 = AISLE.x + AISLE.half
  const z0 = RUNNER_FROM
  const z1 = ARBOUR_Z - 0.4
  const cloth = colourOf('runner', 'none').multiplyScalar(0.9)
  const shape = figure()
  shape.add(
    surface(12, 90, (u, v) => {
      const x = x0 + (x1 - x0) * u
      const Z = z0 + (z1 - z0) * v
      // Laid out by hand: a ripple here and there, its edges settling into the grass.
      const ripple = 0.004 * Math.sin(Z * 3.1 + u * 2) * Math.sin(Z * 0.7) + 0.003 * Math.sin(x * 9 + Z)
      return [x, 0.006 + Math.max(0, ripple) - 0.004 * (Math.abs(u - 0.5) * 2) ** 6, -Z]
    }),
    cloth,
    0.9,
  )
  const rand = random(97)
  const blush = colourOf('petal')
  const white = colourOf('petal-white', 'none').multiplyScalar(0.92)
  for (const [X, Z] of strewn) {
    const s = 0.016 + 0.01 * rand()
    const petal = surface(4, 4, (u, v) => {
      const a = (u - 0.5) * 2
      const b = (v - 0.5) * 2
      return [a * s, 0.0015 + 0.004 * (a * a + b * b), b * s * 0.72]
    }, { both: true, thickness: 0.0008 })
    petal.rotateY(rand() * Math.PI)
    petal.translate(X, 0.006, -Z)
    shape.add(petal, (rand() < 0.3 ? white : blush).clone().multiplyScalar(0.9 + 0.1 * rand()), 0.6)
  }
  const mesh = new Mesh(shape.finish().get('body').geometry, surfaceMaterial(air, { blended: false, both: true }))
  mesh.receiveShadow = true
  mesh.name = 'runner'
  return mesh
}

/* ── the setting, together ───────────────────────────────────────────────── */

export function weddingSet(scene, air) {
  const group = new Group()
  const chairs = buildChairs(air)
  const tulle = buildTulle(air)
  const arbour = buildArbour(air)
  const runner = buildRunner(scene.land.strewn, air)
  group.add(runner, chairs, tulle, arbour.group)
  const trail = scene.arbour.parts.find((part) => part.id === 'trail')
  const pose = { turn: 0, sx: 1, sy: 1 }
  return {
    group,
    /** The trail on the arbour stirs as the drawing's does, from when the arbour is drawn (the drawing's own clock, `t`). */
    update(t, still) {
      if (still || !trail) {
        arbour.trail.rotation.z = 0
        return
      }
      poseAt(trail, aliveAt(scene.arbour, 0), t, pose)
      arbour.trail.rotation.z = -pose.turn * DEG
    },
    dispose() {
      group.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose?.()
      })
    },
  }
}

export { block, garland, leafShape, limb, strut }
