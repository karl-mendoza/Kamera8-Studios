import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, OrthographicCamera, Vector3,
} from 'three'
import { fractalNoise, random, ridgedNoise, smoothstep } from '../../about/banff3d/noise'
import { cards } from '../../about/banff3d/foliage'
import { stone } from '../../about/banff3d/plantShapes'
import { heightTable } from '../../sketch/pencil'
import { spruceForestMaterial, spruceMaterials, spruceModel } from '../../sketch/spruce3d'
import { FRAME, WATERLINE } from '../lake/paddling'
import {
  FACES, FAR_SUMMITS, FOOTHILLS, PARTINGS, SPRUCES, farShoreAt, glacierInside, nearShoreAt, partingX, sceneOutlines, screeTopAt, treelineAt,
} from '../sketch/contactScene'
import { windGain } from '../../weather/wind'
import { rangeMaterial } from './rangeMaterial'

const { scale, slope } = FRAME
export const lakeZ = (y) => (y - FRAME.y) / (slope * scale)
export const meadowZ = (x, y) => lakeZ(y) + (y - nearShoreAt(x)) * 0.03

// Lift a point of the traced skyline to the height at which it falls on
// that same point in the site's long-lens framing.
export const place = (x, y, z) => [(x - FRAME.x) / scale, ((FRAME.y - y) / scale + slope * z) / WATERLINE, z]

/**
 * The camera's frame on a canvas `aspect` wide for its height: the drawing's frame, with as much more above it as the
 * canvas is taller than the drawing (where the sky goes on up), so what the drawing shows stays where it is.
 */
export function fitFrame(camera, aspect = FRAME.width / FRAME.bottom) {
  const { x, y, width, bottom } = FRAME
  const above = Math.max(0, width / aspect - bottom)
  camera.setViewOffset(width, bottom, width / 2 - x, bottom / 2 - y - above, width, bottom + above)
}

/** The 3D view's camera: looking down the lake at the framing's slope and showing the drawing's whole frame, so that place puts every point where the drawing has it. */
export function sceneCamera() {
  const { width, bottom } = FRAME
  // Keep the lake at the drawing’s principal point as the visitor zooms.
  const camera = new OrthographicCamera(-width / (2 * scale), width / (2 * scale), bottom / (2 * scale), -bottom / (2 * scale), 0.1, 210)
  fitFrame(camera)
  camera.manual = true
  camera.position.set(0, slope * 105, WATERLINE * 105)
  camera.lookAt(0, 0, 0)
  return camera
}

function grid(cols, rows, sample, material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.94 })) {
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
  const mesh = new Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

/** Where the sun stands (Contact3D's light): low in the west, behind the left shoulder of the range. */
export const SUN = [-38, 47, 36]
const toSun = new Vector3(...SUN).normalize()

/** A grid's values (cols + 1 by rows + 1) averaged over a square `radius` cells about each. */
function blur(values, cols, rows, radius) {
  const width = cols + 1
  const pass = (source, across) => {
    const out = new Float32Array(source.length)
    const length = across ? width : rows + 1
    const lines = across ? rows + 1 : width
    for (let line = 0; line < lines; line++) {
      const at = (k) => (across ? line * width + k : k * width + line)
      let sum = 0
      let count = 0
      for (let k = 0; k <= Math.min(radius, length - 1); k++) {
        sum += source[at(k)]
        count++
      }
      for (let k = 0; k < length; k++) {
        out[at(k)] = sum / count
        const enter = k + radius + 1
        const leave = k - radius
        if (enter < length) {
          sum += source[at(enter)]
          count++
        }
        if (leave >= 0) {
          sum -= source[at(leave)]
          count--
        }
      }
    }
    return out
  }
  return pass(pass(values, true), false)
}

/**
 * The near range in depth. Its skyline is the drawing's, and every point of
 * it lies where the drawing has it (place); how far back each lies is free,
 * and gives it its form. It leans back as it rises (LEAN for each unit up,
 * from BACK behind the far shore, so the forest on its lower slopes stands in
 * front of it); and its faces turn to the sun and from it as the drawing's
 * do, the spurs running down from its summits standing out and the gullies
 * from its cols sinking in: RISES gives how far, in FACET world units, at its
 * west end, at each of the drawing's partings (PARTINGS) and at its east end.
 * Lower down the faces give way to the even slopes at its foot, as the
 * drawing's do. The couloir cuts down from the col between the summits, the
 * glacier fills the cirque beyond the horn, and the scree lies smooth below.
 */
const BACK = 6
const LEAN = 0.3
const FACET = 5
const RISES = [-0.7, 1, 0.2, -0.9, 0.1, 1.25, -1, 0.9, -0.2]

function nearRange(outline, detail, material) {
  const ridge = heightTable(outline)
  const x0 = outline[0][0]
  const x1 = outline.at(-1)[0]
  const cols = Math.round(520 * detail)
  const rows = Math.round(200 * detail)
  const width = cols + 1
  const count = width * (rows + 1)
  const ribs = ridgedNoise(51)
  const noise = fractalNoise(102)
  // Where each parting crosses each level, looked up rather than worked out at every point.
  const partings = new Float32Array(720 * PARTINGS.length)
  for (let level = 0; level < 720; level++) {
    for (let index = 0; index < PARTINGS.length; index++) partings[level * PARTINGS.length + index] = partingX(index, 150 + level)
  }
  const partingAtLevel = (index, y) => {
    const at = Math.min(718, Math.max(0, y - 150))
    const level = Math.floor(at)
    const t = at - level
    const k = level * PARTINGS.length + index
    return partings[k] + (partings[k + PARTINGS.length] - partings[k]) * t
  }
  const tops = new Float32Array(width)
  const shores = new Float32Array(width)
  const screes = new Float32Array(width)
  const sketch = new Float32Array(count * 2)
  const range = new Float32Array(count * 4)
  const shade = new Float32Array(count * 4)
  const depth = new Float32Array(count)
  const ice = new Float32Array(count)
  const smooth = new Float32Array(count)
  for (let i = 0; i <= cols; i++) {
    const x = x0 + ((x1 - x0) * i) / cols
    tops[i] = ridge(x)
    shores[i] = farShoreAt(x) + 1
    screes[i] = screeTopAt(x, Math.max(treelineAt(x), tops[i] + 4))
  }
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const k = j * width + i
      const x = x0 + ((x1 - x0) * i) / cols
      const y = tops[i] + (shores[i] - tops[i]) * (j / rows)
      const below = y - tops[i]
      // The face the point is on (FACES): how many partings lie to its left; and how far across it.
      let face = 0
      while (face < PARTINGS.length && partingAtLevel(face, y) <= x) face++
      const left = face === 0 ? x0 : partingAtLevel(face - 1, y)
      const right = face === PARTINGS.length ? x1 : partingAtLevel(face, y)
      const across = Math.min(1, Math.max(0, (x - left) / (right - left || 1)))
      const form = 1 - 0.6 * Math.max(smoothstep(200, 420, below), smoothstep(540, 700, y))
      const couloir = x - partingAtLevel(2, y)
      smooth[k] = smoothstep(-6, 18, y - screes[i])
      const groove = (1 - smoothstep(0, 34 + 0.07 * below, Math.abs(couloir))) * smoothstep(0, 30, below) * (1 - 0.8 * smooth[k])
      const rough = (ribs((x + y * 0.19) / 110, y / 240) - 0.45) * 0.5 + (noise(x / 70, y / 40) - 0.5) * 0.3
      depth[k] =
        lakeZ(farShoreAt(x)) - BACK - (LEAN * (shores[i] - y)) / scale +
        FACET * form * (RISES[face] + (RISES[face + 1] - RISES[face]) * across) -
        1.1 * groove + rough * form
      // How far inside the glacier's edge (its material draws the edge where this crosses 0); well off it, far outside.
      const edge = x > 1930 && x < 2290 ? glacierInside(x, y) : -100
      ice[k] = below > 5 && edge > 0 ? 1 : 0
      shade[4 * k + 3] = edge
      sketch[2 * k] = x
      sketch[2 * k + 1] = y
      range.set([below, couloir, y - screes[i], FACES[face].fall], 4 * k)
      shade[4 * k] = FACES[face].lit ? 1 : 0
    }
  }
  // The glacier lies smooth in its cirque, and the scree in its fans.
  const level = blur(depth, cols, rows, 7)
  const glacier = blur(ice, cols, rows, 3)
  for (let k = 0; k < count; k++) depth[k] += (level[k] - depth[k]) * Math.max(glacier[k], 0.6 * smooth[k])
  // Open to less of the sky the further a point lies in from what is about it.
  const around = blur(depth, cols, rows, 9)
  const positions = new Float32Array(count * 3)
  for (let k = 0; k < count; k++) {
    shade[4 * k + 1] = Math.min(1, Math.max(0.62, 1 - 0.3 * (around[k] - depth[k])))
    positions.set(place(sketch[2 * k], sketch[2 * k + 1], depth[k]), 3 * k)
  }

  // The peaks' own shadows: from a point every few cells, look toward the sun, across the range's
  // face (in the drawing, the way runs up and to the west), for any rock standing out in front of the way.
  const stepX = toSun.x * scale
  const stepY = -scale * (toSun.y * WATERLINE - slope * toSun.z)
  const surface = (x, y) => {
    const column = ((x - x0) / (x1 - x0)) * cols
    const i = Math.floor(column)
    if (i < 0 || i >= cols) return -Infinity
    let z = 0
    for (const [c, weight] of [[i, 1 - (column - i)], [i + 1, column - i]]) {
      const v = (y - tops[c]) / (shores[c] - tops[c])
      if (v < 0 || v > 1) return -Infinity
      const row = Math.min(rows - 1, Math.floor(v * rows))
      const t = v * rows - row
      z += weight * (depth[row * width + c] + (depth[(row + 1) * width + c] - depth[row * width + c]) * t)
    }
    return z
  }
  const every = 3
  const coarseCols = Math.ceil(cols / every)
  const coarseRows = Math.ceil(rows / every)
  const coarse = new Float32Array((coarseCols + 1) * (coarseRows + 1)).fill(1)
  for (let b = 0; b <= coarseRows; b++) {
    for (let a = 0; a <= coarseCols; a++) {
      const k = Math.min(rows, b * every) * width + Math.min(cols, a * every)
      let lit = 1
      for (let t = 0.35; t < 40; t += 0.35) {
        const x = sketch[2 * k] + stepX * t
        const y = sketch[2 * k + 1] + stepY * t
        if (x < x0 || y < 190) break
        const z = surface(x, y)
        lit = Math.min(lit, 1 - smoothstep(0, 0.6, z - depth[k] - toSun.z * t))
        if (!lit) break
      }
      coarse[b * (coarseCols + 1) + a] = lit
    }
  }
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const a = Math.min(coarseCols - 1, Math.floor(i / every))
      const b = Math.min(coarseRows - 1, Math.floor(j / every))
      const u = Math.min(1, i / every - a)
      const v = Math.min(1, j / every - b)
      const at = (p, q) => coarse[(b + q) * (coarseCols + 1) + a + p]
      shade[4 * (j * width + i) + 2] = (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v
    }
  }

  const indices = new Uint32Array(cols * rows * 6)
  let n = 0
  for (let j = 1; j <= rows; j++) {
    for (let i = 1; i <= cols; i++) {
      const k = j * width + i
      indices.set([k - width - 1, k - 1, k, k, k - width, k - width - 1], n)
      n += 6
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('sketch', new BufferAttribute(sketch, 2))
  geometry.setAttribute('range', new BufferAttribute(range, 4))
  geometry.setAttribute('shade', new BufferAttribute(shade, 4))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, material)
  mesh.name = 'near range'
  mesh.receiveShadow = true
  return mesh
}

/**
 * The range beyond, on the drawing's skyline: its faces turned to the sun
 * and from it about each of its summits, as the drawing shades them, its
 * snow ending in a clean line, and paling with distance (its material puts
 * it in the near range's light, further into the haze).
 */
const FAR_BACK = 12
const FAR_FACET = 3

function farRange(outline, detail, material) {
  const height = heightTable(outline)
  // Its summits stand out and the cols between them sink in.
  const marks = [[outline[0][0], -0.4]]
  for (const [index, summit] of FAR_SUMMITS.entries()) {
    if (index) {
      let col = FAR_SUMMITS[index - 1]
      for (let x = col; x <= summit; x++) if (height(x) > height(col)) col = x
      marks.push([col, -1])
    }
    marks.push([summit, 1])
  }
  marks.push([outline.at(-1)[0], -0.4])
  const facet = (x) => {
    let index = 1
    while (index < marks.length - 1 && marks[index][0] < x) index++
    const [xa, ha] = marks[index - 1]
    const [xb, hb] = marks[index]
    return ha + (hb - ha) * Math.min(1, Math.max(0, (x - xa) / (xb - xa || 1)))
  }
  const noise = fractalNoise(28)
  const rock = new Color('#a2aebb')
  const snow = new Color('#eef3f6')
  const glow = new Color('#ffe1cc')
  const mist = new Color('#bac7c8')
  const tint = new Color()
  const mesh = grid(Math.round(480 * detail), Math.round(90 * detail), (u, v) => {
    const x = outline[0][0] + u * (outline.at(-1)[0] - outline[0][0])
    const top = height(x)
    const y = top + (farShoreAt(x) + 1 - top) * v
    const grain = noise(x / 22, y / 11)
    const z = lakeZ(farShoreAt(x)) - FAR_BACK - 44 * (1 - v) + FAR_FACET * facet(x) * Math.sqrt(1 - v) + (grain - 0.5) * 0.8
    const cover = 1 - smoothstep(436, 452, y + 90 * (noise(x / 98, y / 30) - 0.5) + 40 * grain)
    tint.copy(rock).lerp(snow, cover * 0.8).lerp(glow, 0.3 * (1 - smoothstep(380, 480, y)))
    tint.multiplyScalar(0.94 + grain * 0.18)
    tint.lerp(mist, 0.2)
    return [place(x, y, z), tint]
  }, material)
  mesh.name = 'far range'
  return mesh
}

export function contactWorld({ detail, plants, tier }, forestTexture = null) {
  const group = new Group()
  const rand = random(177)
  const noise = fractalNoise(17, 3)
  const grass = new Color('#9c9a68')
  const shingle = new Color('#928475')
  const hill = new Color('#3c5244')
  const tint = new Color()
  const foothill = heightTable(FOOTHILLS)
  const outlines = sceneOutlines()
  const rock = rangeMaterial()
  rock.material.side = DoubleSide
  rock.far.side = DoubleSide
  group.add(farRange(outlines.far, detail, rock.far), nearRange(outlines.range, detail, rock.material))
  // A continuous wooded slope under the individual treetops.
  const forestHeight = (x) => farShoreAt(x) - (x < 990 ? foothill(x) : treelineAt(x))
  const woods = grid(310, 16, (u, v) => {
    const x = -60 + 2530 * u
    const base = farShoreAt(x)
    const rise = (forestHeight(x) + 8 * noise(x / 33, 0)) * (1 - v)
    tint.copy(hill).multiplyScalar(1.2 - 0.52 * v + noise(x / 12, rise / 27) * 0.55)
    return [place(x, base - rise, lakeZ(base) - 0.034 * rise), tint]
  })
  woods.name = 'forest slope'
  group.add(woods)
  group.add(grid(160, 32, (u, v) => {
    const x = 1150 + u * 1320
    const bank = nearShoreAt(x)
    const y = bank + (1160 - bank) * v
    const grain = noise(x / 24, y / 15)
    tint.copy(shingle).lerp(grass, smoothstep(1, 14, y - bank + grain * 6)).multiplyScalar(0.89 + 0.24 * grain)
    return [place(x, y, meadowZ(x, y) + grain * 0.17 * v), tint]
  }))

  const model = new Object3D()
  function plant(geometry, material, count, at) {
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
  const pine = spruceMaterials()
  plant(cards(3), spruceForestMaterial(forestTexture), Math.round(3200 * plants), () => {
    const x = rand() * 2480 - 40
    const base = farShoreAt(x)
    const rise = Math.max(0, forestHeight(x) - 14) * rand() ** 1.6
    const h = 9 + rand() * 20
    return [x, base - rise, lakeZ(base) - rise * 0.025, h * 0.43, h, h * 0.43]
  })
  const trees = SPRUCES.map(({ x, base, width, height }) => {
    const tree = spruceModel({ width: width / scale, height: height / scale, seed: Math.floor(rand() * 65536), low: tier === 'low' }, pine)
    tree.position.set(...place(x, base, meadowZ(x, base)))
    tree.rotation.y = rand() * Math.PI * 2
    group.add(tree)
    return tree
  })
  const rocks = [[1906, 910, 158, 43], [2012, 910, 50, 22], [1804, 912, 41, 16], [1386, 958, 52, 34], [2320, 920, 63, 34]]
  plant(stone(), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 1 }), rocks.length, (i) => {
    const [x, y, w, h] = rocks[i]
    return [x, y, meadowZ(x, y), w, h, w]
  })
  plant(new ConeGeometry(0.5, 1, 4).translate(0, 0.5, 0), new MeshStandardMaterial({ side: DoubleSide, roughness: 1 }), Math.round(2400 * plants), (i) => {
    const x = 1210 + rand() * 1250
    const bank = nearShoreAt(x)
    const y = bank + (1130 - bank) * rand()
    const h = 2 + rand() ** 2 * 12
    const flower = ['#bd678d', '#e8a961', '#8589c5'][i % 3]
    return [x, y, meadowZ(x, y), 1.65, h, 1.65, i % 13 ? '#74753f' : flower]
  })

  return {
    group,
    /** How far into the night it is (0 … 1), and how warmly the last light lies on the summits. */
    light: rock.light,
    sway(t) {
      pine.time.value = t
      trees.forEach((tree, i) => {
        tree.rotation.z = 0.009 * windGain.value * Math.sin(t * 2 * Math.PI / (5.5 + i * 0.8) + i)
      })
    },
    dispose() {
      const materials = new Set()
      group.traverse((mesh) => {
        mesh.geometry?.dispose()
        if (mesh.material) materials.add(mesh.material)
        if (mesh.isInstancedMesh) mesh.dispose()
      })
      for (const material of materials) material.dispose()
      pine.dispose()
    },
  }
}
