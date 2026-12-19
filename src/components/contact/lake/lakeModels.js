import {
  BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group,
  InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, Object3D, Plane, SphereGeometry, Vector2, Vector3,
} from 'three'
import { add, BOARD_HULL, KAYAK_HULL, mix } from './paddling'

const DARK = '#222c32'
const HAIR = '#3e2a24'
const STRAP = '#292f32'
const CREAM = '#f2e3cb'
const WOOD = '#c48646'
const VEST = ['#e5a54a', '#cf5031', '#e67945']
const SKIN = ['#ae6d49', '#e6b793', '#cf9165']
const SURFACE = [new Plane(new Vector3(0, 1, 0), 0.008)]

// Join the transverse sections at keel, chines, gunwales and deck. A closed
// rounded hull keeps a readable bow even when viewed straight down its length.
function hull(board) {
  const sections = board ? BOARD_HULL : KAYAK_HULL
  const positions = []
  const colours = []
  const indices = []
  const sides = 20
  const accent = new Color(board ? '#318587' : '#bf4e28')
  const cap = new Color(board ? CREAM : '#f2914d')
  const stripe = new Color(board ? '#e1ab62' : CREAM)
  for (const [i, { x, width, deck, rail, keel }] of sections.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = Math.PI * 2 * j / sides
      const v = Math.cos(a)
      const z = Math.sin(a)
      const height = rail + Math.sign(v) * Math.abs(v) ** (board ? 0.45 : 0.85) * (v > 0 ? deck - rail : rail - keel)
      positions.push(x, height, width * Math.sign(z) * Math.abs(z) ** 0.72)
      const colour = v > 0.4 ? cap : v > 0.2 ? stripe : accent
      colours.push(colour.r, colour.g, colour.b)
      if (i === 0) continue
      const from = (i - 1) * sides
      const p = from + j
      const q = from + (j + 1) % sides
      indices.push(p, q, p + sides, q, q + sides, p + sides)
    }
  }
  if (board) for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i)
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3))
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return new Mesh(shape, new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, clippingPlanes: SURFACE }))
}

function profile(points) {
  return new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 12)
}

// One instanced batch per profile. Round the joints and sculpt the limbs,
// blades and buoyancy aids with different cross sections along their axes.
function buildBoat(board, pedal = false) {
  const group = new Group()
  const shell = hull(board)
  shell.castShadow = shell.receiveShadow = true
  group.add(shell)
  if (pedal) {
    shell.scale.set(0.91, 2.1, 0.54)
    shell.position.z = -0.55
    const pontoon = shell.clone()
    pontoon.position.z = 0.55
    group.add(pontoon)
  }
  const cloth = new MeshStandardMaterial({ roughness: 0.75, clippingPlanes: SURFACE })
  const batches = []
  const transform = new Object3D()
  const colour = new Color()
  const up = new Vector3(0, 1, 0)
  const axis = new Vector3()
  const temp = new Vector3()
  const batch = (shape, capacity) => {
    const mesh = new InstancedMesh(shape, cloth, capacity)
    // Coloured from the start, so the shaders compiled before the first frame (Contact3D) are the ones it draws with.
    mesh.setColorAt(0, colour.set('#ffffff'))
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    batches.push(mesh)
    group.add(mesh)
    return (color) => {
      transform.updateMatrix()
      mesh.setMatrixAt(mesh.count, transform.matrix)
      mesh.setColorAt(mesh.count++, colour.set(color))
    }
  }
  const rounded = batch(new SphereGeometry(1, 12, 9), 64)
  const shaft = batch(new CylinderGeometry(1, 1, 1, 9).translate(0, 0.5, 0), pedal ? 24 : 20)
  const limb = batch(profile([[0,-0.13],[0.72,-0.09],[1,0.12],[0.97,0.38],[0.7,0.8],[0.66,1],[0,1.1]]), 18)
  const jacket = batch(profile([[0,0],[0.78,0],[0.94,0.18],[1,0.69],[0.91,0.93],[0.56,1.04],[0,1.05]]), 4)
  const blade = batch(profile([[0,0],[0.22,0.03],[0.83,0.4],[1,0.76],[0.93,0.94],[0.64,1],[0,1.015]]), 4)

  function oval(at, rx, ry, rz, color, turn = 0) {
    transform.position.fromArray(at)
    transform.scale.set(rx, ry, rz)
    transform.rotation.set(0, -turn, 0)
    rounded(color)
  }
  function span(draw, a, b, radius, color, breadth = radius, turn = 0) {
    axis.fromArray(b).sub(temp.fromArray(a))
    transform.position.fromArray(a)
    transform.scale.set(radius, axis.length(), breadth)
    transform.quaternion.setFromUnitVectors(up, axis.normalize())
    if (turn) transform.rotateY(turn)
    draw(color)
  }
  function person({ hips, chest, head, look, twist, legs, arms, ends, index }) {
    const skin = SKIN[board ? 2 : index]
    const vest = VEST[board ? 2 : index]
    const facing = (x, y, z = 0) => add(head, [x * Math.cos(look) - z * Math.sin(look), y, x * Math.sin(look) + z * Math.cos(look)])
    for (const { hip, knee, ankle } of legs) {
      span(limb, hip, knee, 0.088, DARK)
      span(limb, knee, ankle, 0.062, DARK)
      oval(add(ankle, [0.063, -0.017, 0]), 0.134, 0.051, 0.057, STRAP)
    }
    oval(hips, 0.128, 0.13, 0.176, DARK)
    span(jacket, hips, chest, 0.117, DARK, 0.183, twist)
    span(jacket, mix(hips, chest, 0.23), chest, 0.145, vest, 0.202, twist)
    for (const f of [0.33, 0.55]) {
      span(shaft, mix(hips, chest, f), mix(hips, chest, f + 0.054), 0.149, STRAP, 0.204, twist)
    }
    span(shaft, chest, head, 0.062, skin)
    oval(head, 0.099, 0.128, 0.086, skin, look)
    oval(facing(-0.039, 0.025), 0.087, 0.116, 0.096, HAIR, look)
    oval(facing(0.093, -0.008), 0.026, 0.029, 0.021, skin, look)
    if (board || index === 1) oval(facing(-0.132, 0.002), 0.069, 0.077, 0.066, HAIR)
    oval(facing(0, 0.076), 0.115, 0.071, 0.103, index ? DARK : CREAM, look)
    oval(facing(0.086, 0.042), 0.098, 0.011, 0.092, index ? DARK : CREAM, look)
    for (const side of [-1, 1]) {
      oval(facing(0.084, 0.011, side * 0.04), 0.012, 0.009, 0.009, HAIR)
      oval(facing(0, -0.011, side * 0.084), 0.019, 0.026, 0.017, skin)
    }
    for (const { shoulder, elbow, hand } of arms) {
      span(limb, shoulder, elbow, 0.066, DARK)
      span(limb, elbow, hand, 0.047, skin)
      oval(shoulder, 0.073, 0.073, 0.074, DARK)
      oval(hand, 0.051, 0.047, 0.043, skin)
    }
    if (!ends) return
    span(shaft, ends[0], ends[1], 0.018, DARK)
    for (const i of board ? [0] : [0, 1]) {
      span(blade, mix(ends[i], ends[1 - i], 0.21), ends[i], 0.022, WOOD, board ? 0.103 : 0.086, 0.4)
    }
    if (board) span(shaft, add(ends[1], [0, 0, -0.065]), add(ends[1], [0, 0, 0.065]), 0.022, DARK)
  }

  function pose(boat) {
    group.position.set(boat.x, boat.y, boat.z)
    group.rotation.set(boat.roll, -boat.yaw, boat.pitch, 'YZX')
    for (const mesh of batches) mesh.count = 0
    if (pedal) {
      oval([0, 0.21, 0], 1.28, 0.09, 0.6, CREAM)
      oval([-0.4, 0.34, 0], 0.33, 0.09, 0.29, DARK)
      span(jacket, [-0.65, 0.29, 0], [-0.75, 0.78, 0], 0.07, '#318587', 0.29)
      for (const side of [-1, 1]) {
        const z = side * 0.55
        span(shaft, [0.12, 0.32, side * 0.21], [-0.02, 0.7, side * 0.21], 0.023, DARK)
        for (let i = 0; i < 4; i++) {
          const a = boat.pedalPhase + i * Math.PI / 2
          const tip = [-0.98 + 0.27 * Math.cos(a), 0.22 + 0.27 * Math.sin(a), z]
          span(shaft, [-0.98, 0.22, z], tip, 0.019, DARK)
          span(shaft, add(tip, [0, 0, -0.1]), add(tip, [0, 0, 0.1]), 0.049, '#48656a')
        }
        oval([-0.98, 0.35, z], 0.31, 0.17, 0.15, '#318587')
      }
    } else if (board) {
      oval([-0.24, 0.106, 0], 0.97, 0.014, 0.352, DARK)
      for (const x of [0.92, 1.05]) span(shaft, [x, 0.119, -0.27], [x, 0.119, 0.27], 0.013, STRAP)
    } else {
      for (const { hips } of boat.people) {
        const x = hips[0] + 0.12
        oval([x, 0.21, 0], 0.46, 0.044, 0.267, DARK)
        oval([x, 0.246, 0], 0.426, 0.024, 0.233, STRAP)
        oval([x - 0.33, 0.286, 0], 0.065, 0.115, 0.199, DARK)
      }
      for (const x of [-1.66, 1.81]) oval([x, 0.211 + x * 0.014, 0], 0.174, 0.038, 0.142, DARK)
    }
    boat.people.forEach(person)
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  return { group, pose }
}

export function createFleet(pedal = false) {
  const group = new Group()
  const craft = [buildBoat(false), buildBoat(true, pedal)]
  group.add(...craft.map((model) => model.group))
  return {
    group,
    frame: null,
    pose(frame) {
      this.frame = frame
      craft.forEach((model, i) => model.pose(frame.boats[i]))
    },
    dispose() {
      const materials = new Set()
      group.traverse((object) => {
        if (!object.isMesh) return
        object.geometry.dispose()
        if (object.isInstancedMesh) object.dispose()
        materials.add(object.material)
      })
      materials.forEach((material) => material.dispose())
    },
  }
}
