/**
 * The land in the Weddings scene's 3D view, made from the drawing's own
 * (weddingScene.js): the great peak, the far range and the hill on the left,
 * the forest along the meadow's far side, the meadow, and the tall spruces
 * framing the ceremony.
 *
 * The drawing places the land by eye: a skyline, a line of spires. Every
 * point of it here lies on the line of sight through the drawing's point
 * (weddingSpace.js toWorld), as far off as it would be: so each skyline is
 * exactly the drawing's, and how far back each point lies gives the land its
 * form, its light and its shadows. The peak's face steps back bed by bed as
 * the drawing's strata do, a steep cliff under each snowy ledge.
 */
import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D,
  PlaneGeometry, ShaderMaterial, Uint32BufferAttribute,
} from 'three'
import { spruce } from '../../about/banff3d/plantShapes'
import { clamp, heightTable, lerp, random, smoothstep, valueNoise, VIEW_W } from '../../sketch/pencil'
import { CAMERA, edgeAt, PEAK, SPRUCES, STRATA } from '../weddingScene'
import { peakMaterial } from './peakMaterial'
import { SUNS } from './weddingLight'
import { buildTufts, meadowDetail } from './weddingGrass'
import { spruceMaterials, spruceTree } from './weddingSpruce'
import { toDrawing, toWorld, withAir } from './weddingSpace'

const { focal: FOCAL, horizon: HORIZON } = CAMERA
const MOMENTS = ['celebration', 'golden', 'vows']
const DEG = Math.PI / 180

/**
 * A grid of vertices (columns × rows), triangulated, from flat arrays; facing the camera, or up if `flip` (a grid laid
 * along the ground); only the cells `keep` (column, row) keeps, if it is given.
 */
export function gridGeometry(cols, rows, positions, attributes = {}, flip = false, keep = null) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  for (const [name, [array, size]] of Object.entries(attributes)) geometry.setAttribute(name, new Float32BufferAttribute(array, size))
  const index = new Uint32Array(cols * rows * 6)
  let k = 0
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      if (keep && !keep(c, r)) continue
      const a = c * (rows + 1) + r
      const b = (c + 1) * (rows + 1) + r
      index[k++] = a
      index[k++] = flip ? b : a + 1
      index[k++] = flip ? a + 1 : b
      index[k++] = b
      index[k++] = flip ? b + 1 : a + 1
      index[k++] = flip ? a + 1 : b + 1
    }
  }
  geometry.setIndex(new Uint32BufferAttribute(index.subarray(0, k), 1))
  geometry.computeVertexNormals()
  return geometry
}

/** Columns along a skyline: at each of its points, and between where they lie further apart than `step`. */
function columnsOf(outline, step) {
  const columns = []
  outline.forEach(([x, y], index) => {
    if (index) {
      const [px, py] = outline[index - 1]
      const parts = Math.floor((x - px) / step)
      for (let k = 1; k < parts; k += 1) columns.push([lerp(px, x, k / parts), lerp(py, y, k / parts)])
    }
    columns.push([x, y])
  })
  return columns
}

/* ── the peak ────────────────────────────────────────────────────────────── */

/** How far down the drawing the peak's face is made: below the forest's edge, out of sight. */
const PEAK_FOOT = 778
/** Where its face turns from the west to the east: the spur below the summit block. */
const SPUR = 1938
/** How far up the face (in the drawing's units) a buttress or slab stands out of it: about a third of a bed. */
const OWN_REACH = 18

/**
 * The peak's face, column by column: each column of vertices runs from the
 * skyline down the drawing, and is stood back along the line of sight as the
 * face climbs: steeply up each cliff, gently back over each ledge, as the
 * strata in the drawing lie; its foot nearest where the spur comes down, the
 * west face turning away to the left (from the sun) and the east to the right.
 */
export function peakFace(land, { detail }) {
  const noise = valueNoise(PEAK.seed)
  const relief = valueNoise(PEAK.seed + 7)
  const [w0, w1] = STRATA.warp
  const ledgeOf = (y) => lerp(STRATA.ledge.low, STRATA.ledge.high, smoothstep(STRATA.ledge.bottom, STRATA.ledge.top, y))
  const bedding = (x, y) => (y - STRATA.dip * x) / STRATA.bed + w0.k * noise(x / w0.scale + w0.shift, y / w0.scale) + w1.k * noise(x / w1.scale + w1.shift, y / w1.scale)
  const rockOf = (x, n) => smoothstep(0.12, 0.7, noise(x / 26 + n * 7.3, n * 1.7)) * (0.7 + 0.3 * noise(x / 7, n * 3.1))
  const drawn = (y) => 1 - smoothstep(PEAK.foot - 240, PEAK.foot - 20, y)

  /**
   * How steep the face is at a point of the drawing (radians): a cliff, a ledge, or snow over broken rock, easing to
   * scree low down. `broad`: as the whole face climbs, each bed's cliff as steep as the peak's cliffs are on the whole
   * there, without its own buttresses and slabs.
   */
  const slopeAt = (x, y, broad = false) => {
    const b = bedding(x, y)
    const n = Math.floor(b)
    const into = b - n
    const share = ledgeOf(y)
    // Under the ledge, the cliff; where the rock has broken away under snow (as the drawing leaves it), a steep snow slope.
    const cliff = smoothstep(share - 0.02, share + 0.08, into)
    let wall = lerp(68, 78, relief(x / 260 + 4.1, 2.3)) * DEG
    let shelf = 34 * DEG
    if (!broad) {
      const rock = rockOf(x, n)
      wall = lerp(52, lerp(66, 84, smoothstep(0.08, 0.6, rock)), smoothstep(0.05, 0.12, rock)) * DEG
      shelf = lerp(31, 37, relief(x / 40, n)) * DEG
    }
    return lerp(38 * DEG, lerp(shelf, wall, cliff), drawn(y))
  }
  /** How far each step up the face takes it back along the line of sight, from `D` metres off, at slope `slope`. */
  const climb = (y, below, D, slope) => ((below - y) * D) / (FOCAL * Math.tan(slope) + (y + below) / 2 - HORIZON)
  /** How far ahead the face's foot lies under each column (metres). */
  const footAt = (x) => {
    const side = x < SPUR ? 2.6 : 1.2
    const run = Math.sqrt((x - SPUR) ** 2 + 80 ** 2) - 80
    return 2280 + side * run + 160 * (relief(x / 190, 3.7) - 0.5)
  }
  /** Gullies cut into the face (the drawing's, full of snow), and ribs and hollows between them. */
  const carve = (x, y) => {
    let cut = 0
    for (const gully of land.gullies) {
      const down = y - gully.y
      if (down <= -6 || down > gully.length + 30) continue
      const across = (x - (gully.x + gully.lean * Math.max(0, down))) / (gully.width * 3.2 + 6)
      cut += 26 * Math.exp(-across * across) * smoothstep(-6, 18, down) * (1 - smoothstep(gully.length - 10, gully.length + 30, down))
    }
    return cut + 24 * (relief(x / 46, y / 210 + 20) - 0.5) * drawn(y)
  }

  const columns = columnsOf(land.peak, detail >= 1 ? 3 : detail >= 0.8 ? 4 : 6)
  const rows = Math.round(lerp(110, 210, clamp((detail - 0.6) / 0.4, 0, 1)))
  const count = columns.length * (rows + 1)
  const sketch = new Float32Array(count * 2)
  const depth = new Float32Array(count)
  // Each column climbs as the face does on the whole there; each bed's own buttresses stand out of it, and its slabs lie
  // back, only within that bed: a buttress's lean is not carried up to the summit, so no column of the face drifts away
  // from its neighbours as it climbs, and the face stands as one, not fluted from foot to summit.
  columns.forEach(([x, top], c) => {
    let D = footAt(x)
    let own = 0
    for (let r = rows; r >= 0; r -= 1) {
      const y = lerp(top, PEAK_FOOT, r / rows)
      const at = c * (rows + 1) + r
      if (r < rows) {
        const below = lerp(top, PEAK_FOOT, (r + 1) / rows)
        const mid = (y + below) / 2
        const whole = climb(y, below, D, slopeAt(x, mid, true))
        own = own * Math.exp(-(below - y) / OWN_REACH) + climb(y, below, D, slopeAt(x, mid)) - whole
        D += whole
      }
      sketch[at * 2] = x
      sketch[at * 2 + 1] = y
      depth[at] = D + own
    }
  })
  // Carved after the climb, so a gully cuts into the face without tilting all above it.
  for (let at = 0; at < count; at += 1) depth[at] += carve(sketch[at * 2], sketch[at * 2 + 1])
  const positions = new Float32Array(count * 3)
  const point = [0, 0, 0]
  for (let at = 0; at < count; at += 1) {
    toWorld(sketch[at * 2], sketch[at * 2 + 1], depth[at], point)
    positions.set(point, at * 3)
  }
  return { columns, rows, sketch, depth, positions }
}

/**
 * How much of the sun reaches each point of the face at each moment, past the
 * peak's own ridges and ledges: from each point, step towards the sun and see
 * whether the step passes behind the face as the camera sees it (inside the
 * rock). Softened over its neighbours.
 */
export async function peakSunlight(face, pause = async () => {}) {
  const { columns, rows, depth, positions } = face
  const count = depth.length
  const xs = columns.map(([x]) => x)
  const first = xs[0]
  const last = xs[xs.length - 1]
  // Which column a point of the drawing falls in: a lookup by whole units.
  const lookup = new Int32Array(Math.ceil(last - first) + 2)
  for (let c = 0, x = 0; x < lookup.length; x += 1) {
    while (c < xs.length - 2 && xs[c + 1] <= first + x) c += 1
    lookup[x] = c
  }
  const surface = (x, y) => {
    if (x <= first || x >= last) return null
    const c = lookup[Math.floor(x - first)]
    const t = (x - xs[c]) / (xs[c + 1] - xs[c] || 1)
    const top = lerp(columns[c][1], columns[c + 1][1], t)
    if (y < top) return null
    const v = ((y - top) / (PEAK_FOOT - top)) * rows
    if (v >= rows) return null
    const r = Math.floor(v)
    const s = v - r
    const at = (column, row) => depth[column * (rows + 1) + row]
    const left = lerp(at(c, r), at(c, r + 1), s)
    const right = lerp(at(c + 1, r), at(c + 1, r + 1), s)
    return lerp(left, right, t)
  }
  const STEPS = [12, 28, 52, 90, 150, 240, 380, 600, 900, 1350]
  const sun = new Float32Array(count * 3)
  const seen = [0, 0, 0]
  for (const [m, moment] of MOMENTS.entries()) {
    await pause()
    const toSun = SUNS[moment]
    for (let at = 0; at < count; at += 1) {
      let light = 1
      const px = positions[at * 3]
      const py = positions[at * 3 + 1]
      const pz = positions[at * 3 + 2]
      for (const step of STEPS) {
        toDrawing(px + toSun.x * step, py + toSun.y * step, pz + toSun.z * step, seen)
        const behind = surface(seen[0], seen[1])
        if (behind === null) continue
        // Behind the face (and not beyond the mountain's far side): in its shadow, softly at its edge.
        const inside = seen[2] - behind
        if (inside > 4 + step * 0.012 && inside < 650) {
          light = Math.min(light, 1 - smoothstep(4 + step * 0.012, 18 + step * 0.03, inside))
          if (light <= 0) break
        }
      }
      sun[at * 3 + m] = light
    }
  }
  // Soften: each point the mean of itself and its neighbours along and across.
  const soft = new Float32Array(sun.length)
  const width = rows + 1
  for (let at = 0; at < count; at += 1) {
    const c = Math.floor(at / width)
    const r = at % width
    for (let m = 0; m < 3; m += 1) {
      let sum = 0
      let n = 0
      for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const cc = c + dc
        const rr = r + dr
        if (cc < 0 || cc >= columns.length || rr < 0 || rr > rows) continue
        sum += sun[(cc * width + rr) * 3 + m]
        n += 1
      }
      soft[at * 3 + m] = sum / n
    }
  }
  return soft
}

async function buildPeak(land, quality, air, pause) {
  const face = peakFace(land, quality)
  const sun = await peakSunlight(face, pause)
  const geometry = gridGeometry(face.columns.length - 1, face.rows, face.positions, { sketch: [face.sketch, 2], sun: [sun, 3] })
  const { material, uniforms } = peakMaterial(air, land.gullies, land.summit)
  const mesh = new Mesh(geometry, material)
  mesh.name = 'peak'
  mesh.receiveShadow = false
  return { mesh, uniforms, face }
}

/* ── the far range and the hill ──────────────────────────────────────────── */

/**
 * A range beyond the meadow under its skyline from the drawing: its foot
 * `near` metres ahead, leaning back as it climbs (`lean`, degrees), its rock,
 * forest and snow in vertex colours.
 */
function buildRange(outline, { near, lean, seed, foot = 790, step, rows, tint, air, boost, name }) {
  const noise = valueNoise(seed)
  const columns = columnsOf(outline, step)
  const count = columns.length * (rows + 1)
  const positions = new Float32Array(count * 3)
  const colours = new Float32Array(count * 3)
  const sketch = new Float32Array(count * 2)
  const point = [0, 0, 0]
  const colour = new Color()
  columns.forEach(([x, top], c) => {
    let D = near + 260 * (noise(x / 140, 2.5) - 0.5) * (near / 2000)
    for (let r = rows; r >= 0; r -= 1) {
      const y = lerp(top, foot, r / rows)
      if (r < rows) {
        const below = lerp(top, foot, (r + 1) / rows)
        const mid = (y + below) / 2
        const steep = (lean + 14 * (noise(x / 60, mid / 40) - 0.5)) * DEG
        D += ((below - y) * D) / (FOCAL * Math.tan(steep) + mid - HORIZON)
      }
      const at = c * (rows + 1) + r
      toWorld(x, y, D, point)
      positions.set(point, at * 3)
      sketch.set([x, y], at * 2)
      tint(colour, x, y, y - top, noise)
      colours.set([colour.r, colour.g, colour.b], at * 3)
    }
  })
  const geometry = gridGeometry(columns.length - 1, rows, positions, { color: [colours, 3], sketch: [sketch, 2] })
  const material = withAir(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), air, boost)
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  return mesh
}

/**
 * A range's skyline carried on past the drawing's left edge (`reach` more of its units), falling away to `low` with
 * a few rises on the way: so the camera, turned left, finds the range going down into the distance, not cut off.
 */
function leftward(outline, { reach, low, seed }) {
  const noise = valueNoise(seed)
  const [x0, y0] = outline[0]
  const more = []
  for (let k = Math.ceil(reach / 8); k >= 1; k -= 1) {
    const x = x0 - k * 8
    const t = (k * 8) / reach
    const rise = 26 * (noise(x / 90, 1.3) - 0.5) + 9 * (noise(x / 23, 4.1) - 0.5)
    more.push([x, lerp(y0, low, smoothstep(0, 1, t)) + rise * Math.sin(Math.PI * Math.min(1, t * 1.4))])
  }
  return [...more, ...outline]
}

/* ── the forest ──────────────────────────────────────────────────────────── */

/** How far ahead the forest's front stands under a point across the drawing (metres). */
const forestAt = (x) => 540 + 70 * Math.sin(x / 330 + 0.8) + 30 * Math.sin(x / 97)

/**
 * The forest along the meadow's far side: a spruce for every spire of the
 * drawing's (its tip where the drawing's is, its flanks as steep), and rows
 * of them behind, rising with the ground, that show only between them.
 */
function buildForest(land, quality, air) {
  const geometry = spruce({ tiers: quality.tier === 'low' ? 6 : 8, sides: 7, seed: 31, trunk: false })
  const material = withAir(new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), air, 2.1)
  const tips = land.forest
  const behind = quality.tier === 'low' ? 2 : 3
  const mesh = new InstancedMesh(geometry, material, tips.length * (1 + behind))
  mesh.name = 'forest'
  const rand = random(4021)
  const model = new Object3D()
  const tint = new Color()
  const base = [0, 0, 0]
  const tip = [0, 0, 0]
  const treeline = heightTable(tips.map(([x, y]) => [x, y]))
  let index = 0
  const place = (x, yTip, D, k, shade) => {
    toWorld(x, edgeAt(x) + 22, D, base)
    toWorld(x, yTip, D, tip)
    const height = tip[1] - base[1]
    if (height <= 0.5) return
    // The model's crown spreads half as wide as it is tall: so its flanks are as steep as the drawing's spire.
    const spread = (2.05 * height) / k
    model.position.set(base[0], base[1], base[2])
    model.scale.set(spread, height, spread * (0.9 + 0.2 * rand()))
    model.rotation.set(0, rand() * Math.PI * 2, 0)
    model.updateMatrix()
    mesh.setMatrixAt(index, model.matrix)
    mesh.setColorAt(index, tint.setRGB(shade, shade * (0.98 + 0.06 * rand()), shade * (0.95 + 0.05 * rand())))
    index += 1
  }
  for (const [x, y, k] of tips) place(x, y, forestAt(x), k, 0.92 + 0.16 * rand())
  for (let row = 1; row <= behind; row += 1) {
    for (let x = -40; x < VIEW_W + 40; x += lerp(6, 9.5, rand())) {
      const D = forestAt(x) + row * (26 + 10 * rand())
      // Each stands a little higher up the slope, and no taller than to show between the trees in front.
      const front = treeline(x)
      const ground = edgeAt(x) + 22 - row * 1.6
      const height = lerp(24, 50, rand()) * (forestAt(x) / D)
      const yTip = Math.max(ground - height, front + 1.5 + 4 * rand())
      if (index < mesh.count) place(x, yTip, D, 2.3 + rand(), (0.8 + 0.16 * rand()) * (1 - row * 0.05))
    }
  }
  mesh.count = index
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  return mesh
}

/* ── the meadow ──────────────────────────────────────────────────────────── */

/** How high the meadow lies (metres) `X` across and `Z` ahead: flat about the ceremony, rising gently to the forest. */
export function groundAt(X, Z) {
  if (Z < 26) return 0
  const x = CAMERA.x + (FOCAL * X) / Z
  const D = forestAt(x)
  // At the forest's front, the meadow's edge falls where the drawing's does (just under the forest's foot).
  const edge = CAMERA.eye - ((edgeAt(x) + 14 - HORIZON) * D) / FOCAL
  const rise = smoothstep(26, D, Z) ** 1.6
  return edge * rise + 0.35 * Math.sin(X / 23 + Z / 41) * smoothstep(26, 90, Z) * (1 - rise)
}

/** The meadow's spread before the camera: the drawing's width and a margin, from just under the drawing's foot out past the forest. */
const MEADOW = { left: -260, right: VIEW_W + 260, near: 3.2, far: 820 }
/** Where the forest stands across the drawing (buildForest): the meadow darkens under it there, and nowhere else. */
const FOREST_SPAN = [-40, VIEW_W + 40]

/** The meadow's colour `X` across and `Z` ahead (`x` where that falls across the drawing): patches of dry and deep grass, dark under the forest. */
function meadowColour(noise) {
  const meadow = new Color('#93a063')
  const dry = new Color('#b3aa72')
  const deep = new Color('#5f7a45')
  const forest = new Color('#3b4a33')
  return (colour, X, Z, x) => {
    const patch = noise(X / 7, Z / 7)
    colour.copy(meadow).lerp(dry, smoothstep(0.55, 0.85, patch) * 0.55).lerp(deep, smoothstep(0.5, 0.1, noise(X / 19 + 40, Z / 23)) * 0.35)
    const under = smoothstep(FOREST_SPAN[0] - 60, FOREST_SPAN[0], x) * smoothstep(FOREST_SPAN[1] + 60, FOREST_SPAN[1], x)
    colour.lerp(forest, smoothstep(forestAt(x) - 30, forestAt(x) + 10, Z) * under)
    return colour
  }
}

/** The meadow, out to the forest and under it: a grid that is finest near us, spread across what the camera sees at each distance. */
function buildGround(quality, air, extra) {
  const cols = quality.tier === 'low' ? 90 : 160
  const rows = quality.tier === 'low' ? 110 : 190
  const { near, far } = MEADOW
  const positions = new Float32Array((cols + 1) * (rows + 1) * 3)
  const colours = new Float32Array((cols + 1) * (rows + 1) * 3)
  const paint = meadowColour(valueNoise(907))
  const colour = new Color()
  for (let c = 0; c <= cols; c += 1) {
    const across = c / cols
    for (let r = 0; r <= rows; r += 1) {
      const Z = near * (far / near) ** (r / rows)
      // Wider than the view, so its edges never show.
      const x = lerp(MEADOW.left, MEADOW.right, across)
      const X = ((x - CAMERA.x) * Z) / FOCAL
      const h = groundAt(X, Z)
      const at = (c * (rows + 1) + r) * 3
      positions.set([X, h, -Z], at)
      paint(colour, X, Z, x)
      colours.set([colour.r, colour.g, colour.b], at)
    }
  }
  const geometry = gridGeometry(cols, rows, positions, { color: [colours, 3] }, true)
  const material = withAir(new MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }), air, 1, extra)
  const mesh = new Mesh(geometry, material)
  mesh.name = 'meadow'
  mesh.receiveShadow = true
  return mesh
}

/**
 * The meadow all about, where the drawing does not see: so the camera, turned
 * or raised, finds the meadow going on to the horizon (the air hides how far)
 * rather than an edge. A grid of rings about where the drawing is seen from,
 * finer near; it leaves out what the meadow before the camera covers (so the
 * drawing's view is that meadow's alone) and lies a hair under it where they
 * meet, the same grass, coloured alike.
 */
function buildApron(quality, material) {
  const cols = quality.tier === 'low' ? 96 : 144
  const rows = quality.tier === 'low' ? 64 : 96
  const inner = 0.6
  const outer = 3000
  const positions = new Float32Array((cols + 1) * (rows + 1) * 3)
  const colours = new Float32Array((cols + 1) * (rows + 1) * 3)
  const inside = new Uint8Array((cols + 1) * (rows + 1))
  const paint = meadowColour(valueNoise(907))
  const colour = new Color()
  for (let c = 0; c <= cols; c += 1) {
    const turn = lerp(-Math.PI, Math.PI, c / cols)
    for (let r = 0; r <= rows; r += 1) {
      // The innermost ring closed to a point, so there is no hole where the drawing is seen from.
      const reach = r === 0 ? 0 : inner * (outer / inner) ** ((r - 1) / (rows - 1))
      const X = reach * Math.sin(turn)
      const Z = reach * Math.cos(turn)
      // Where it falls across the drawing (past either side, behind us).
      const x = Z > 0.01 ? CAMERA.x + (FOCAL * X) / Z : CAMERA.x + Math.sign(X || 1) * 1e6
      const i = c * (rows + 1) + r
      positions.set([X, groundAt(X, Z) - 0.03 - reach * 2e-5, -Z], i * 3)
      paint(colour, X, Z, x)
      colours.set([colour.r, colour.g, colour.b], i * 3)
      inside[i] = Z >= MEADOW.near && x >= MEADOW.left && x <= MEADOW.right ? 1 : 0
    }
  }
  const at = (c, r) => inside[c * (rows + 1) + r]
  const keep = (c, r) => !(at(c, r) && at(c + 1, r) && at(c, r + 1) && at(c + 1, r + 1))
  const mesh = new Mesh(gridGeometry(cols, rows, positions, { color: [colours, 3] }, true, keep), material)
  mesh.name = 'meadow about'
  mesh.receiveShadow = true
  // Drawn after the meadow it meets, so what that hides costs nothing.
  mesh.renderOrder = 1
  return mesh
}

/* ── the tall spruces ────────────────────────────────────────────────────── */

/**
 * The three tall spruces framing the ceremony, each where the drawing stands
 * it (its foot on the meadow, so its distance follows from how low in the
 * drawing it stands), as tall and as wide as it is drawn (weddingSpruce.js),
 * swaying a little, their boughs stirring.
 */
function buildSpruces(air, quality) {
  const group = new Group()
  const materials = spruceMaterials(air)
  const low = quality.tier === 'low'
  const trees = SPRUCES.map((tree, index) => {
    const Z = (FOCAL * CAMERA.eye) / (tree.base - HORIZON)
    const X = ((tree.x - CAMERA.x) * Z) / FOCAL
    const height = (tree.height * Z) / FOCAL
    const { body, boughs } = spruceTree({ seed: 71 + index * 13, aspect: tree.width / tree.height, whorls: low ? 28 : 40, around: low ? 5 : 6 })
    const stem = new Mesh(body, materials.body)
    const sprays = new Mesh(boughs, materials.boughs)
    stem.castShadow = true
    stem.receiveShadow = true
    sprays.castShadow = true
    const pivot = new Group()
    pivot.position.set(X, 0, -Z)
    pivot.scale.setScalar(height)
    pivot.add(stem, sprays)
    pivot.name = `spruce-${index}`
    group.add(pivot)
    return pivot
  })
  return { group, trees, materials }
}

/* ── mist ────────────────────────────────────────────────────────────────── */

const MIST = /* glsl */ `
uniform vec3 mistColor;
uniform float mistStrength;
uniform float mistTime;
uniform float mistDrift;
varying vec2 vUv;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n21(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vUv;
  float across = smoothstep(0.0, 0.22, p.x) * smoothstep(1.0, 0.78, p.x);
  float down = exp(-pow((p.y - 0.5) / 0.26, 2.0));
  float wisps = 0.55 + 0.45 * n21(vec2(p.x * 7.0 + mistTime * mistDrift, p.y * 2.5)) * n21(vec2(p.x * 3.0 - mistTime * mistDrift * 0.6 + 9.0, p.y * 4.0));
  gl_FragColor = vec4(mistColor, mistStrength * across * down * wisps);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/**
 * The drawing's bands of mist (scene.mist): one along the forest's foot, one
 * across the peak's lower face, each a soft band of light where the drawing
 * lays it, standing just in front of what it veils, drifting.
 */
function buildMist(bands) {
  return bands.map((band, index) => {
    // Mist low along the forest stands in front of it; the band over the peak's face stands in front of the face.
    const D = band.y > 700 ? 470 : 2050
    const left = toWorld(band.x - band.w / 2, band.y, D)
    const right = toWorld(band.x + band.w / 2, band.y, D)
    const top = toWorld(band.x, band.y - band.h / 2, D)
    const bottom = toWorld(band.x, band.y + band.h / 2, D)
    const geometry = new PlaneGeometry(right[0] - left[0], top[1] - bottom[1])
    const material = new ShaderMaterial({
      uniforms: { mistColor: { value: new Color('#ffffff') }, mistStrength: { value: band.opacity }, mistTime: { value: 0 }, mistDrift: { value: band.drift / band.w / band.period } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: MIST,
      transparent: true,
      depthWrite: false,
    })
    const mesh = new Mesh(geometry, material)
    mesh.position.set((left[0] + right[0]) / 2, (top[1] + bottom[1]) / 2, -D)
    mesh.renderOrder = 2
    mesh.name = `mist-${index}`
    mesh.userData.band = band
    return mesh
  })
}

/* ── the land, together ──────────────────────────────────────────────────── */

/** The ranges' colours: the far one blue with distance and snow on its tops, the hill forested low down, rock and a little snow above. */
const farTint = (colour, x, y, down, noise) => {
  colour.set('#8f9cab').lerp(new Color('#eef1f4'), smoothstep(0.62, 0.8, noise(x / 30, y / 12)) * (1 - smoothstep(10, 60, down)))
}
const hillTint = (colour, x, y, down, noise) => {
  const trees = smoothstep(20, 70, down + 25 * (noise(x / 40, 3) - 0.5))
  colour.set('#7f857c').lerp(new Color('#3f4d3a'), trees)
  const snow = 0.3 * smoothstep(0.66, 0.8, noise((x - y / 1.8) / 9 + 20, y / 50)) * smoothstep(8, 30, down) * (1 - trees)
  colour.lerp(new Color('#f2f4f5'), snow * 2.4)
}

/**
 * The whole land, built a piece at a time (`pause` lets the page go on between them): the peak, the far range and
 * the hill, the forest, the meadow and its tufts of grass, the tall spruces and the mist.
 */
export async function weddingLand(scene, quality, air, pause = async () => {}) {
  const group = new Group()
  const peak = await buildPeak(scene.land, quality, air, pause)
  await pause()
  const far = buildRange(leftward(scene.land.far, { reach: 1700, low: 728, seed: 67 }), { near: 8200, lean: 24, seed: 63, step: 9, rows: 26, tint: farTint, air, boost: 1, name: 'far range' })
  const hill = buildRange(leftward(scene.land.hill, { reach: 900, low: 742, seed: 69 }), { near: 2150, lean: 19, seed: 65, step: 6, rows: 40, tint: hillTint, air, boost: 1.05, name: 'hill' })
  await pause()
  const forest = buildForest(scene.land, quality, air)
  await pause()
  const ground = buildGround(quality, air, meadowDetail)
  const apron = buildApron(quality, ground.material)
  const tufts = buildTufts(scene, air, groundAt)
  const spruces = buildSpruces(air, quality)
  const mist = buildMist(scene.mist)
  group.add(far, peak.mesh, hill, forest, ground, apron, spruces.group, ...mist)
  if (tufts) group.add(tufts.mesh)
  return {
    group,
    peak,
    spruces,
    mist,
    /** The meadow's own shade at each moment comes from the scene's light; the peak's alpenglow, morning veil and valley haze from the mood. */
    light(mood) {
      const u = peak.uniforms
      u.peakMoment.value.copy(mood.weights)
      u.peakGlow.value.set(mood.glow.color.r, mood.glow.color.g, mood.glow.color.b, mood.glow.strength)
      u.peakMorning.value.set(mood.morning.color.r, mood.morning.color.g, mood.morning.color.b, mood.morning.strength)
      u.peakHaze.value.set(mood.haze.color.r, mood.haze.color.g, mood.haze.color.b, mood.haze.strength)
      for (const band of mist) band.material.uniforms.mistColor.value.copy(mood.air)
    },
    sway(t, swayAt) {
      spruces.trees.forEach((tree, index) => {
        tree.rotation.z = -swayAt(index, t) * DEG
      })
      spruces.materials.time.value = t
      if (tufts) tufts.time.value = t
      for (const band of mist) band.material.uniforms.mistTime.value = t
    },
    dispose() {
      group.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose?.()
      })
      spruces.materials.dispose()
      tufts?.dispose()
    },
  }
}

