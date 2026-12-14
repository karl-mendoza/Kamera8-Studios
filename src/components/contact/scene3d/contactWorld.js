import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, ConeGeometry,
} from 'three'
import { fractalNoise, random, ridgedNoise, smoothstep } from '../../about/banff3d/noise'
import { spire, spruce, stone } from '../../about/banff3d/plantShapes'
import { heightTable } from '../../sketch/pencil'
import { FRAME, WATERLINE } from '../lake/paddling'
import { FAR_RIDGE, FOOTHILLS, RIDGE, SPRUCES, farShoreAt, nearShoreAt, glacierAt, treelineAt } from '../sketch/contactScene'

const { scale, slope } = FRAME
export const lakeZ = (y) => (y - FRAME.y) / (slope * scale)
export const meadowZ = (x, y) => lakeZ(y) + (y - nearShoreAt(x)) * 0.03

// Lift a point of the traced skyline to the height at which it falls on
// that same point in the site's long-lens framing.
export const place = (x, y, z) => [(x - FRAME.x) / scale, ((FRAME.y - y) / scale + slope * z) / WATERLINE, z]

function grid(cols, rows, sample) {
  const vertices = []
  const colours = []
  const indices = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const [point, tint] = sample(i / cols, j / rows)
      vertices.push(...point)
      colours.push(tint.r, tint.g, tint.b)
      if (!i || !j) continue
      const k = j * (cols + 1) + i
      indices.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.94 }))
  mesh.receiveShadow = true
  return mesh
}

// The ridges taper down to the same far bank. Fold the faces along the
// fall line, keeping the silhouette independent of the amount of detail.
function mountain(ridge, far, detail) {
  const height = heightTable(ridge)
  const noise = fractalNoise(far ? 28 : 102)
  const ribs = ridgedNoise(51)
  const rock = new Color(far ? '#9aa8b4' : '#827f7d')
  const snow = new Color('#eef3f6')
  const ice = new Color('#a1c9d8')
  const glow = new Color('#ffe1cc')
  const forest = new Color('#455b4a')
  const mist = new Color('#bac7c8')
  const tint = new Color()
  return grid(Math.round((far ? 190 : 410) * detail), Math.round((far ? 46 : 150) * detail), (u, v) => {
    const x = ridge[0][0] + u * (ridge.at(-1)[0] - ridge[0][0])
    const top = height(x) + 7 * noise(x / 21, 35)
    const y = top + (farShoreAt(x) + 1 - top) * v
    const ridgeLine = ribs((x + y * 0.19) / 85, y / 216)
    const grain = noise(x / 22, y / 11)
    const shelf = noise(x / 98, (y + x * 0.16 + 8 * grain) / 12)
    const relief = (ridgeLine - 0.43) * 3.6 + grain * 0.61 + shelf * 0.25
    const z = lakeZ(farShoreAt(x)) - (far ? 5 + 48 * (1 - v) : (farShoreAt(x) - y) * 0.046) + relief * Math.sin(v * Math.PI)
    const cover = 1 - smoothstep(355, 488, y + 84 * shelf + 146 * (ridgeLine - 0.5) + 55 * grain)
    tint.copy(rock).lerp(snow, cover).lerp(glow, 0.35 * (1 - smoothstep(230, 395, y)))
    if (!far && glacierAt(x, y)) tint.copy(ice).lerp(snow, 0.54 + 0.3 * shelf)
    tint.lerp(forest, smoothstep(treelineAt(x) - 9, treelineAt(x) + 7, y + 14 * grain))
    tint.multiplyScalar(0.96 + grain * 0.27 + shelf * 0.1)
    tint.lerp(mist, far ? 0.54 : 0.04 + 0.09 * smoothstep(500, 700, y))
    return [place(x, y, z), tint]
  })
}

export function contactWorld({ detail, plants }) {
  const group = new Group()
  const rand = random(177)
  const noise = fractalNoise(17, 3)
  const grass = new Color('#9c9a68')
  const shingle = new Color('#928475')
  const hill = new Color('#3c5244')
  const tint = new Color()
  const foothill = heightTable(FOOTHILLS)
  group.add(mountain(FAR_RIDGE, true, detail), mountain(RIDGE, false, detail))
  // A continuous wooded slope under the individual treetops.
  const forestHeight = (x) => farShoreAt(x) - (x < 990 ? foothill(x) : treelineAt(x))
  group.add(grid(310, 16, (u, v) => {
    const x = -60 + 2530 * u
    const base = farShoreAt(x)
    const rise = (forestHeight(x) + 8 * noise(x / 33, 0)) * (1 - v)
    tint.copy(hill).multiplyScalar(1.2 - 0.52 * v + noise(x / 12, rise / 27) * 0.55)
    return [place(x, base - rise, lakeZ(base) - 0.034 * rise), tint]
  }))
  group.add(grid(160, 32, (u, v) => {
    const x = 1150 + u * 1320
    const bank = nearShoreAt(x)
    const y = bank + (1160 - bank) * v
    const grain = noise(x / 24, y / 15)
    tint.copy(shingle).lerp(grass, smoothstep(1, 14, y - bank + grain * 6)).multiplyScalar(0.89 + 0.24 * grain)
    return [place(x, y, meadowZ(x, y) + grain * 0.17 * v), tint]
  }))

  // The spires and spruces are the same instanced models as the About valley.
  const model = new Object3D()
  function plant(geometry, count, at, coloured = true) {
    const material = new MeshStandardMaterial({ vertexColors: coloured, side: DoubleSide, roughness: 1 })
    const mesh = new InstancedMesh(geometry, material, count)
    for (let i = 0; i < count; i++) {
      const [x, y, z, w, h, d, color] = at(i)
      model.position.set(...place(x, y, z))
      model.scale.set(w / scale, h / scale, d / scale)
      model.rotation.y = rand() * 6.28
      model.updateMatrix()
      mesh.setMatrixAt(i, model.matrix)
      mesh.setColorAt(i, tint.set(color ?? '#ffffff').multiplyScalar(0.76 + rand() * 0.48))
    }
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  plant(spire(), Math.round(3200 * plants), () => {
    const x = rand() * 2480 - 40
    const base = farShoreAt(x)
    const rise = Math.max(0, forestHeight(x) - 14) * rand() ** 1.6
    const h = 9 + rand() * 20
    return [x, base - rise, lakeZ(base) - rise * 0.025, h * 0.43, h, h * 0.43]
  })
  const trees = plant(spruce({ tiers: 21, sides: 14 }), SPRUCES.length, (i) => {
    const { x, height, width, base } = SPRUCES[i]
    return [x, base, meadowZ(x, base), width, height, width]
  })
  const trunks = SPRUCES.map((_, i) => {
    const trunk = new Object3D()
    trees.getMatrixAt(i, trunk.matrix)
    trunk.matrix.decompose(trunk.position, trunk.quaternion, trunk.scale)
    return trunk
  })
  const rocks = [[1906, 910, 158, 43], [2012, 910, 50, 22], [1804, 912, 41, 16], [1386, 958, 52, 34], [2320, 920, 63, 34]]
  plant(stone(), rocks.length, (i) => {
    const [x, y, w, h] = rocks[i]
    return [x, y, meadowZ(x, y), w, h, w]
  })
  plant(new ConeGeometry(0.5, 1, 4).translate(0, 0.5, 0), Math.round(2400 * plants), (i) => {
    const x = 1210 + rand() * 1250
    const bank = nearShoreAt(x)
    const y = bank + (1130 - bank) * rand()
    const h = 2 + rand() ** 2 * 12
    const flower = ['#bd678d', '#e8a961', '#8589c5'][i % 3]
    return [x, y, meadowZ(x, y), 1.65, h, 1.65, i % 13 ? '#74753f' : flower]
  }, false)

  return {
    group,
    sway(t) {
      for (const [i, trunk] of trunks.entries()) {
        trunk.rotation.z = 0.009 * Math.sin(t * 2 * Math.PI / (5.5 + i * 0.8) + i)
        trunk.updateMatrix()
        trees.setMatrixAt(i, trunk.matrix)
      }
      trees.instanceMatrix.needsUpdate = true
    },
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        if (mesh.isInstancedMesh) mesh.dispose()
      }
    },
  }
}
