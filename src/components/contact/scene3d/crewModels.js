import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, LatheGeometry,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector2, Vector3,
} from 'three'
import { FRAME } from '../lake/paddling'
import { PEOPLE } from '../sketch/contactScene'
import { drawCrew } from '../sketch/contactCrew'
import { PROFILES } from '../sketch/drawCrew'
import { meadowZ, place } from './contactWorld'

const COLOURS = {
  'bride-skin': '#f5d7c7', 'bride-hair': '#bf9663', 'groom-skin': '#ebc3ac', 'groom-hair': '#765037',
  'photographer-skin': '#be896b', 'photographer-hair': '#201e1d', eye: '#38261b',
  'jacket-light': '#54626a', jacket: '#354148', suit: '#2c3038',
  trousers: '#4f453d', gear: '#151b20', 'gear-light': '#535e63',
  glass: '#8bd6e9', glint: '#ffffff', gown: '#fff9ed', strap: '#a74637', fireweed: '#da778c',
}

function tailored(kind) {
  const section = PROFILES[kind]
  const profile = [[section[0][0], 0], ...section, [section.at(-1)[0], 0]]
  const shape = new LatheGeometry(profile.map(([along, width]) => new Vector2(width, along)), 24)
  if (kind === 'gown') {
    const vertices = shape.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i)
      const z = vertices.getZ(i)
      const pleat = 1 + 0.075 * Math.sin(Math.atan2(x, z) * 9) * (1 - vertices.getY(i))
      vertices.setXYZ(i, x * pleat, vertices.getY(i), z * pleat)
    }
    shape.computeVertexNormals()
  }
  return shape
}

export function createCrew() {
  const group = new Group()
  const batches = {}
  const model = new Object3D()
  const axis = new Vector3()
  const up = new Vector3(0, 1, 0)
  const colour = new Color()
  const add = (name, shape, count, options) => {
    const material = new MeshStandardMaterial({ roughness: 0.68, ...options })
    const mesh = new InstancedMesh(shape, material, count)
    // Coloured from the start, so the shaders compiled before the first frame (Contact3D) are the ones it draws with.
    mesh.setColorAt(0, colour.set('#ffffff'))
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    batches[name] = mesh
  }
  add('oval', new SphereGeometry(1, 12, 9).scale(1, 0.5, 1).translate(0, 0.5, 0), 64)
  add('bar', new CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), 48)
  add('box', new BoxGeometry(2, 1, 2).translate(0, 0.5, 0), 12)
  add('cloth', tailored('cloth'), 36)
  add('coat', tailored('coat'), 4)
  add('gown', tailored('gown'), 1)
  add('veil', tailored('veil'), 1, { transparent: true, opacity: 0.59, depthWrite: false })

  const centres = Object.fromEntries(Object.entries(PEOPLE).map(([name, { x, y }]) => [name, meadowZ(x, y) + 0.23]))
  function part(kind, a, b, width, depth, token, name) {
    const mesh = batches[kind]
    const world = ([x, y, z]) => place(x, y, centres[name] + z / FRAME.scale)
    model.position.fromArray(world(a))
    axis.fromArray(world(b)).sub(model.position)
    model.scale.set(width / FRAME.scale, axis.length(), depth / FRAME.scale)
    model.quaternion.setFromUnitVectors(up, axis.normalize())
    model.updateMatrix()
    mesh.setMatrixAt(mesh.count, model.matrix)
    mesh.setColorAt(mesh.count++, colour.set(COLOURS[token]))
  }
  return {
    group,
    pose(t, direction) {
      for (const mesh of group.children) mesh.count = 0
      drawCrew(t, part, direction)
      for (const mesh of group.children) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    },
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
    },
  }
}
