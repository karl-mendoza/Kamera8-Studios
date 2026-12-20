/**
 * The studio's sporty mid-size SUV for the Contact map, with a roof rack and a cargo box, built here as tiny
 * glTF models so the site ships no model file.
 *
 * The sprung body, reflective glass and four wheels share one glTF scene. Its colours are a deep petrol-blue
 * body and roof with the site's warm ivory on the cargo box, so it
 * always has a dark part and a light part to stand out on light ground and dark ground alike, and sits apart
 * from the amber of the routes it drives. Its soft round shadow is a model of its own, so an outline drawn
 * around the SUV leaves the shadow out. Axes follow glTF: +Y up, +Z forward (Cesium turns +Z into the
 * direction of travel), lengths in metres.
 */

import { Vector3 } from 'three'

const toLinear = (channel) => {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const rgb = (hex) => [0, 2, 4].map((at) => toLinear(parseInt(hex.slice(1 + at, 3 + at), 16)))

/** The paint, as CSS colours: the body, the roof, and the ivory cargo box. */
export const VAN_COLOURS = { body: '#1c4350', roof: '#15343e', ivory: '#f4efe6' }
const BODY = rgb(VAN_COLOURS.body)
const ROOF = rgb(VAN_COLOURS.roof)
const CREAM = rgb(VAN_COLOURS.ivory)
const GLASS = rgb('#445861')
const TYRE = rgb('#1b1a19')
const TRIM = rgb('#3b3a38')
const LAMP = rgb('#fff1b8')
const TAIL = rgb('#e2462f')
const ALLOY = rgb('#bac3c7')
export const WHEEL_RADIUS = 0.37
export const WHEELS = [
  { name: 'frontLeft', x: -0.94, front: true },
  { name: 'frontRight', x: 0.94, front: true },
  { name: 'rearLeft', x: -0.94, front: false },
  { name: 'rearRight', x: 0.94, front: false },
]

// Light falls from above: tops are brightest, then the ends, then the sides; slopes in between.
const shadeOf = ([nx, ny, nz]) => {
  if (Math.abs(nx) > 0.9) return 0.76
  if (ny < -0.5) return 0.5
  const end = nz > 0 ? 0.9 : 0.84
  return end + (1 - end) * Math.max(0, ny)
}

function mesh() {
  const positions = []
  const normals = []
  const colors = []
  const indices = []
  const face = (normal, corners, colour) => {
    const first = positions.length / 3
    for (const corner of corners) {
      positions.push(...corner)
      normals.push(...normal)
      colors.push(...colour.map((c) => c * shadeOf(normal)))
    }
    for (let i = 1; i < corners.length - 1; i++) indices.push(first, first + i, first + i + 1)
  }
  /**
   * A solid from a side view: `profile` is a convex outline of [z, y] points, anticlockwise with forward to the
   * right, stretched across the width from x0 to x1.
   */
  const extrude = (profile, [x0, x1], colour) => {
    face([-1, 0, 0], profile.map(([z, y]) => [x0, y, z]), colour)
    face([1, 0, 0], [...profile].reverse().map(([z, y]) => [x1, y, z]), colour)
    profile.forEach(([za, ya], i) => {
      const [zb, yb] = profile[(i + 1) % profile.length]
      const length = Math.hypot(zb - za, yb - ya)
      face([0, -(zb - za) / length, (yb - ya) / length], [[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], colour)
    })
  }
  const box = ([x0, x1], [y0, y1], [z0, z1], colour) =>
    extrude(
      [
        [z0, y0],
        [z1, y0],
        [z1, y1],
        [z0, y1],
      ],
      [x0, x1],
      colour,
    )
  // Join transverse sections to give the bonnet, shoulders and roof box a changing width
  // and bevel. Each face has a geometric normal so highlights follow the panel contours.
  const shell = (sections, colour) => {
    const rings = sections.map(([z, w, bottom, top]) => {
      const depth = top - bottom
      const sill = bottom + 0.2 * depth
      const shoulder = top - 0.28 * depth
      return [
        [-0.92 * w, bottom], [0.92 * w, bottom], [w, sill], [w, shoulder],
        [0.84 * w, top], [-0.84 * w, top], [-w, shoulder], [-w, sill],
      ].map(([x, y]) => [x, y, z])
    })
    face([0, 0, -1], [...rings[0]].reverse(), colour)
    face([0, 0, 1], rings.at(-1), colour)
    const a = new Vector3()
    const b = new Vector3()
    const c = new Vector3()
    for (let i = 1; i < rings.length; i++) {
      const back = rings[i - 1]
      const front = rings[i]
      for (let j = 0; j < back.length; j++) {
        const k = (j + 1) % back.length
        a.fromArray(back[j])
        b.fromArray(back[k]).sub(a)
        c.fromArray(front[k]).sub(a)
        face(b.cross(c).normalize().toArray(), [back[j], back[k], front[k], front[j]], colour)
      }
    }
  }
  return { positions, normals, colors, colorSize: 3, indices, extrude, box, shell }
}

function bodywork() {
  const body = mesh()
  const glass = mesh()
  const { box, extrude } = body
  const W = 0.95
  // The body: a low nose, a long hood and a fast, sloping roofline, petrol all over.
  body.shell([
    [-2.36, 0.85, 0.36, 1.01], [-2.11, W, 0.34, 1.1], [-1.45, 0.98, 0.34, 1.12],
    [0.62, W, 0.34, 1.13], [1.45, 0.98, 0.34, 1.08], [2.08, 0.91, 0.35, 1.0],
    [2.35, 0.84, 0.4, 0.82],
  ], BODY)
  // The glasshouse, raked front and back, a little narrower than the body; the roof over it, and a spoiler.
  glass.extrude(
    [
      [-2.26, 1.1],
      [1.08, 1.1],
      [0.18, 1.6],
      [-1.56, 1.6],
    ],
    [-0.86, 0.86],
    GLASS,
  )
  extrude(
    [
      [-1.62, 1.58],
      [0.24, 1.58],
      [0.12, 1.68],
      [-1.52, 1.68],
    ],
    [-0.85, 0.85],
    ROOF,
  )
  box([-0.8, 0.8], [1.6, 1.65], [-1.8, -1.56], ROOF)
  // Pillars between the windows, and the mirrors.
  for (const z of [-0.42, 0.55]) box([-0.875, 0.875], [1.1, 1.6], [z - 0.07, z + 0.07], BODY)
  for (const side of [-1, 1]) box([side * 0.95, side * 1.08].sort((a, b) => a - b), [1.1, 1.22], [0.92, 1.08], BODY)
  // The roof rack: two rails along the roof, two bars across them, and a streamlined cargo box on the bars.
  for (const side of [-1, 1]) box([side * 0.66, side * 0.74].sort((a, b) => a - b), [1.68, 1.75], [-1.42, 0.02], TRIM)
  for (const z of [-1.08, -0.18]) box([-0.8, 0.8], [1.75, 1.8], [z - 0.04, z + 0.04], TRIM)
  body.shell([
    [-1.43, 0.38, 1.84, 1.98], [-1.24, 0.5, 1.8, 2.1], [-0.6, 0.52, 1.8, 2.12],
    [0.12, 0.44, 1.8, 2.08], [0.44, 0.27, 1.85, 1.92],
  ], CREAM)
  // Wheels on black arches, a grille, slim lamps and a light bar across the tail.
  for (const side of [-1, 1]) {
    for (const z of [-1.45, 1.45]) {
      box([side * 0.9, side * 1.0].sort((a, b) => a - b), [0.72, 0.86], [z - 0.5, z + 0.5], TRIM)
    }
  }
  box([-0.5, 0.5], [0.46, 0.72], [2.35, 2.38], TRIM)
  box([-W, W], [0.34, 0.44], [2.35, 2.4], TRIM)
  box([-W, W], [0.34, 0.44], [-2.4, -2.35], TRIM)
  for (const side of [-1, 1]) box([side * 0.56, side * 0.9].sort((a, b) => a - b), [0.72, 0.79], [2.35, 2.39], LAMP)
  box([-0.88, 0.88], [0.9, 0.97], [-2.4, -2.35], TAIL)
  return [body, glass]
}

// All four wheels share this mesh. Its origin is the centre of the axle.
function wheelMesh() {
  const part = mesh()
  const disc = (radius, width, colour) => {
    const outline = Array.from({ length: 24 }, (_, i) => {
      const angle = i * Math.PI / 12
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    })
    part.extrude(outline, [-width, width], colour)
  }
  disc(WHEEL_RADIUS, 0.14, TYRE)
  disc(0.245, 0.145, TRIM)
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5
    const spoke = [[0.045, -0.031], [0.225, -0.023], [0.225, 0.023], [0.045, 0.031]]
    part.extrude(spoke.map(([r, w]) => [r * Math.cos(angle) - w * Math.sin(angle), r * Math.sin(angle) + w * Math.cos(angle)]), [-0.15, 0.15], ALLOY)
  }
  disc(0.065, 0.155, ALLOY)
  return part
}

/** A soft round shadow on the ground: dark in the middle, fading to nothing at the rim. */
function shadow() {
  const positions = [0, 0.03, 0]
  const normals = [0, 1, 0]
  const colors = [0, 0, 0, 0.32]
  const indices = []
  const rim = 24
  for (let i = 0; i < rim; i++) {
    const angle = (i / rim) * Math.PI * 2
    positions.push(Math.cos(angle) * 1.3, 0.03, Math.sin(angle) * 2.75)
    normals.push(0, 1, 0)
    colors.push(0, 0, 0, 0)
    // Anticlockwise seen from above.
    indices.push(0, 1 + ((i + 1) % rim), 1 + i)
  }
  return { positions, normals, colors, colorSize: 4, indices }
}

function bytesToBase64(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

/** Packs a part into a glTF 2.0 document with an embedded buffer. */
function gltfOf(parts, nodes, meshes, materials) {
  const chunks = []
  const bufferViews = []
  const accessors = []
  let length = 0
  const add = (typed, target, accessor) => {
    const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength)
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target })
    chunks.push([length, bytes])
    length += bytes.length
    length += (4 - (length % 4)) % 4
    accessors.push({ bufferView: bufferViews.length - 1, ...accessor })
    return accessors.length - 1
  }
  const primitives = parts.map((part, material) => {
    const count = part.positions.length / 3
    const min = [0, 1, 2].map((axis) => Math.min(...part.positions.filter((_, i) => i % 3 === axis)))
    const max = [0, 1, 2].map((axis) => Math.max(...part.positions.filter((_, i) => i % 3 === axis)))
    const indices = add(new Uint16Array(part.indices), 34963, { componentType: 5123, count: part.indices.length, type: 'SCALAR' })
    const position = add(new Float32Array(part.positions), 34962, { componentType: 5126, count, type: 'VEC3', min, max })
    const normal = add(new Float32Array(part.normals), 34962, { componentType: 5126, count, type: 'VEC3' })
    const color = add(new Float32Array(part.colors), 34962, { componentType: 5126, count, type: part.colorSize === 4 ? 'VEC4' : 'VEC3' })
    return { attributes: { POSITION: position, NORMAL: normal, COLOR_0: color }, indices, material }
  })
  const buffer = new Uint8Array(length)
  for (const [offset, bytes] of chunks) buffer.set(bytes, offset)
  return {
    asset: { version: '2.0' },
    ...(materials.some((material) => material.extensions) ? { extensionsUsed: ['KHR_materials_unlit'] } : {}),
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes: meshes.map((indices) => ({ primitives: indices.map((i) => primitives[i]) })),
    materials,
    buffers: [{ byteLength: length, uri: `data:application/octet-stream;base64,${bytesToBase64(buffer)}` }],
    bufferViews,
    accessors,
  }
}

/** The van itself. */
export const vanGltf = () => gltfOf([...bodywork(), wheelMesh()], [
  { name: 'chassis', mesh: 0 },
  ...WHEELS.map(({ name, x, front }) => ({
    name, mesh: 1, translation: [x, WHEEL_RADIUS, (front ? 1 : -1) * VAN_WHEELBASE / 2],
  })),
], [[0, 1], [2]], [
  { pbrMetallicRoughness: { metallicFactor: 0.42, roughnessFactor: 0.32 } },
  { pbrMetallicRoughness: { metallicFactor: 0.62, roughnessFactor: 0.12 } },
  { pbrMetallicRoughness: { metallicFactor: 0.15, roughnessFactor: 0.65 } },
])
/** The soft shadow that goes under it. */
export const vanShadowGltf = () => gltfOf([shadow()], [{ mesh: 0 }], [[0]], [
  { alphaMode: 'BLEND', extensions: { KHR_materials_unlit: {} } },
])

const dataUri = (gltf) => `data:model/gltf+json;base64,${btoa(JSON.stringify(gltf))}`
/** The van, and its shadow, as data URIs that Cesium can load like any model file. */
export const vanUri = () => dataUri(vanGltf())
export const vanShadowUri = () => dataUri(vanShadowGltf())
/**
 * The diameter of the sphere round the van and its shadow (metres): the map sizes the van on screen by it, as
 * it did when they were one model.
 */
export const VAN_DIAMETER = 2 * Math.hypot(1.3, 1.06, 2.75)
/** From the rear wheels to the front ones (metres). */
export const VAN_WHEELBASE = 2.9
