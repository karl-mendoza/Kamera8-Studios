/**
 * The bald eagle in three dimensions: the drawing's own bird (banffEagleModel.js), built with real depth and
 * volume, and posed every frame exactly as the drawing poses its own, from the same joints and frames.
 *
 * Its body is lofted from the drawing's rings. Its head is the drawing's too: the white of the face one round
 * shape from the skull down to the hood at the base of the neck (the hull of the drawing's rings, as its outline
 * is), the short deep wedge of its gold bill, its dark eyes under heavy dark brows and the line of its mouth, each
 * where the drawing puts it, and the hood coming down over the body in the drawing's ragged points. Each wing
 * is a thick, cambered arm and hand covered in single feathers laid row over row, as on a bird: three rows of
 * small coverts, the median and greater coverts, and the long flight feathers (the secondaries along the arm,
 * the inner primaries, and the six fingered outer primaries of the hand, which spread and close as the
 * drawing's do). The tail is twelve white feathers that fan and close under their coverts. Its legs are
 * feathered trousers over scaled yellow feet with curved black talons. Every feather lies on the drawing's
 * jointed wing surface, so the wings beat, soar and fold away just as they do there.
 *
 * It is posed in the drawing's world (X across, Y up, Z away, see banffEagleModel.js) about where it is (`at`),
 * which is the middle of `root`: whoever shows it places, turns and sizes that in its own world.
 */
import { ConvexHull } from 'three/addons/math/ConvexHull.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ClampToEdgeWrapping,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Ray,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three'
import { bodyFrame, EAGLE_SHAPE, feathersStacked, fingerAngles, headFrame, holdWings, legJoints, mouthAt, swingJaw, tailFrame, toesOf, wingFrames } from '../banffEagleModel'
import { clamp, lerp, smooth } from '../banffRig'
import { add, cross, DEG, dot, place, sub, times, unit } from '../banffSpace'
import { random, smoothstep } from './noise'

const {
  wrist: WRIST,
  leading: LEADING,
  trailing: TRAILING,
  fingers: FINGERS,
  coverts: COVERTS,
  body: BODY,
  neck: NECK,
  skull: SKULL,
  bill: BILL,
  hood: HOOD,
  tail: TAIL,
  leg: LEG,
} = EAGLE_SHAPE

/* ── the wing laid flat ──────────────────────────────────────────────────── */

/** A line of the flat wing (`[u, v]` points), as `v` at any `u` along it. */
function piecewise(points) {
  const list = [...points].sort((a, b) => a[0] - b[0])
  return (u) => {
    if (u <= list[0][0]) return list[0][1]
    for (let i = 1; i < list.length; i += 1) {
      if (u <= list[i][0]) {
        const [u0, v0] = list[i - 1]
        const [u1, v1] = list[i]
        return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0)
      }
    }
    return list[list.length - 1][1]
  }
}
const leadingAt = piecewise(LEADING)
const trailingAt = piecewise(TRAILING)
const covertsAt = piecewise(COVERTS)

/**
 * The wing's own thickness: the arm and hand under the feathers, from the leading edge back to where the
 * greater coverts end. Thickest at the body, thin at the wrist, nothing past it; its section an airfoil, round
 * at the front and fine behind, the underside flatter than the top.
 */
const slabThickness = (u) => (0.02 * (1 - 0.7 * u) + 0.004) * (1 - 0.85 * smoothstep(0.52, 0.62, u))
const airfoil = (x) => 2.8 * Math.sqrt(x) * (1 - x) ** 1.2
const slabFront = (u) => leadingAt(u) + 0.004
const slabBack = (u) => covertsAt(u) + 0.012
/** How high the top of the wing's thickness is at `[u, v]`: the coverts lie on it. */
function slabTop(u, v) {
  const front = slabFront(u)
  const x = (front - v) / (front - slabBack(u))
  return x > 0 && x < 1 ? slabThickness(u) * airfoil(x) : 0
}

/* ── feathers ────────────────────────────────────────────────────────────── */

/** Rows along a feather, base (0) to tip (1), and how wide it is there (of its widest). */
const FLIGHT = [[0, 0.5], [0.1, 0.85], [0.3, 1], [0.55, 1], [0.78, 0.97], [0.92, 0.8], [1, 0.38]]
const COVERT = [[0, 0.55], [0.28, 1], [0.6, 0.97], [0.85, 0.7], [1, 0.22]]
const RECTRIX = [[0, 0.45], [0.12, 0.8], [0.35, 1], [0.7, 1], [0.88, 0.95], [0.97, 0.7], [1, 0.4]]

/** Its browns, darker toward the tips of the flight feathers; its white head and tail; its feet; its dark eyes. */
const COLOURS = {
  secondary: ['#3b2a1d', '#21170f'],
  primary: ['#35261a', '#1a120c'],
  greater: ['#4b3626', '#3b2a1d'],
  primaryCovert: ['#45311f', '#382819'],
  median: ['#553d2a', '#46321f'],
  lesser: ['#5c432e', '#4d3724'],
  rectrix: ['#e4dfd4', '#f6f3ec'],
  tailCovert: ['#43301f', '#38281b'],
  body: '#4a3526',
  white: '#f7f5ef',
  feet: '#e1b032',
  dark: '#15110d',
  eye: '#1c1713',
}

/**
 * How much brighter its white is made (red, green, blue), by day and by night, and its bill's gold (linear), by
 * day and night: so that, lit by the scene's sun and sky (palette.js) and toned as the scene is (AgX), they are
 * near the drawing's white (#f7f5ef) and gold (#d4a536) where the light falls on them, as the drawing's are by
 * night as by day. (Through AgX the gold can come no nearer than about #d1a464.)
 */
const WHITE_GAIN = [
  [3.6, 3.6, 3.6],
  [34, 26, 17],
]
const BILL_GOLD = [
  [1, 0.4, 0],
  [9, 3.5, 0],
]

/** How far the edges of a feather's vane turn down from its shaft, as its light falls on it. */
const BEVEL = 0.35

/**
 * A feather: a strip three vertices across and `rows` along, from its base `[bu, bv]` to its tip `[tu, tv]` on
 * the flat wing (or tail), `half` its half width at each row. `layer` sets it over or under the feathers it
 * overlaps; `follow` lays it over the wing's thickness; `flutter` how far its tip gives in the air. Where it is
 * may change as the wing opens and closes (`aim`).
 */
function feather(rows, width, colours, options) {
  return {
    rows: rows.length,
    along: Float32Array.from(rows, ([a]) => a),
    half: Float32Array.from(rows, ([, w]) => w * width),
    colours,
    bu: 0,
    bv: 0,
    tu: 0,
    tv: 0,
    layer: 0,
    ridge: 0.0004,
    follow: 0,
    flutter: 0,
    rate: 0,
    phase: 0,
    aim: null,
    start: 0,
    ...options,
  }
}

/** One wing's feathers, row over row (see the top of this file). */
function wingFeathers(rand) {
  const list = []
  const shake = (amount) => ({ flutter: amount, rate: 15 + rand() * 9, phase: rand() * Math.PI * 2 })
  // The secondaries, along the arm: their tips make the trailing edge, a little scalloped.
  for (let i = 0; i < 12; i += 1) {
    const u = 0.025 + 0.0375 * i
    list.push(
      feather(FLIGHT, 0.026, COLOURS.secondary, {
        bu: u,
        bv: covertsAt(u) + 0.035,
        tu: u + 0.01,
        tv: trailingAt(u + 0.01) - 0.004,
        layer: i % 2 ? -0.0014 : -0.0006,
        ...shake(0.0008),
      }),
    )
  }
  // The inner primaries: from the wrist, fanned between the secondaries and the fingers, stacked as it folds.
  for (let k = 0; k < 4; k += 1) {
    const length = 0.205 + 0.01 * k
    list.push(
      feather(FLIGHT, 0.024, COLOURS.primary, {
        layer: k % 2 ? -0.0063 : -0.0055,
        ...shake(0.0015),
        aim(f, fingers, stacked) {
          const last = fingers[5]
          const angle = lerp(lerp(-78, last, (k + 1) / 5), last - 3 * (4 - k), stacked) * DEG
          f.bu = 0.43 + 0.018 * k
          f.bv = covertsAt(f.bu) + 0.03
          f.tu = f.bu + Math.cos(angle) * length
          f.tv = f.bv + Math.sin(angle) * length
        },
      }),
    )
  }
  // The six fingers: broad to their notch, narrow past it, spread as it soars and drawn in as it glides.
  FINGERS.reach.forEach((reach, i) => {
    const notch = (FINGERS.notch[i] - 0.05) / (reach - 0.05)
    const rows = [[0, 0.016], [0.25, 0.024], [notch - 0.1, 0.024], [notch, 0.0175], [notch + 0.08, 0.0135], [lerp(notch, 1, 0.6), 0.013], [0.93, 0.0105], [1, 0.004]]
    list.push(
      feather(rows, 1, COLOURS.primary, {
        layer: -0.001 - 0.0008 * i,
        ...shake(0.0035),
        aim(f, fingers) {
          const angle = fingers[i] * DEG
          const [ou, ov] = FINGERS.from
          f.bu = ou + Math.cos(angle) * 0.05
          f.bv = ov + Math.sin(angle) * 0.05
          f.tu = ou + Math.cos(angle) * reach
          f.tv = ov + Math.sin(angle) * reach
        },
      }),
    )
  })
  // The greater coverts, over the bases of the flight feathers.
  for (let i = 0; i < 14; i += 1) {
    const u = 0.02 + 0.042 * i
    list.push(
      feather(COVERT, 0.026, COLOURS.greater, { bu: u, bv: covertsAt(u) + 0.055, tu: u + 0.006, tv: covertsAt(u + 0.006) - 0.014, layer: i % 2 ? 0.0017 : 0.0012, follow: 1 }),
    )
  }
  // The primary coverts, over the bases of the fingers, turning with them.
  for (let k = 0; k < 5; k += 1) {
    list.push(
      feather(COVERT, 0.022, COLOURS.primaryCovert, {
        layer: k % 2 ? 0.003 : 0.0025,
        follow: 1,
        aim(f, fingers) {
          const angle = (fingers[k + 1] - 25) * DEG
          f.bu = 0.47 + 0.03 * k
          f.bv = covertsAt(f.bu) + 0.05
          f.tu = f.bu + Math.cos(angle) * 0.09
          f.tv = f.bv + Math.sin(angle) * 0.09
        },
      }),
    )
  }
  // The median coverts.
  for (let i = 0; i < 12; i += 1) {
    const u = 0.03 + 0.048 * i
    list.push(feather(COVERT, 0.028, COLOURS.median, { bu: u, bv: covertsAt(u) + 0.1, tu: u + 0.004, tv: covertsAt(u) + 0.028, layer: i % 2 ? 0.0042 : 0.0037, follow: 1 }))
  }
  // Three rows of lesser coverts, small and rounded, behind the leading edge.
  for (let row = 0; row < 3; row += 1) {
    for (let j = 0; j < 11; j += 1) {
      const u = 0.025 + 0.05 * j + 0.025 * (row % 2)
      const bv = leadingAt(u) - 0.006 - 0.03 * row
      list.push(feather(COVERT, 0.024, COLOURS.lesser, { bu: u, bv, tu: u + 0.003, tv: bv - 0.05, layer: 0.0075 - 0.0012 * row + (j % 2 ? 0.0005 : 0), follow: 1 }))
    }
  }
  return list
}

/** The tail's feathers: twelve white ones fanned from inside the rump, the middle pair on top; brown coverts over and under their bases. */
function tailFeathers(rand) {
  const list = []
  for (let j = 0; j < 12; j += 1) {
    list.push(
      feather(RECTRIX, 0.029, COLOURS.rectrix, {
        layer: -0.0035 * (Math.abs(j - 5.5) / 5.5) - (j > 5.5 ? 0.0003 : 0),
        flutter: 0.001,
        rate: 11 + rand() * 6,
        phase: rand() * Math.PI * 2,
        aim(f, half) {
          const angle = lerp(half, -half, j / 11)
          const reach = TAIL.length * (1 - 0.07 * (half ? (angle / half) ** 2 : 0))
          f.bu = TAIL.apex + 0.085 * Math.cos(angle)
          f.bv = 0.085 * Math.sin(angle)
          f.tu = TAIL.apex + reach * Math.cos(angle)
          f.tv = reach * Math.sin(angle)
        },
      }),
    )
  }
  for (const [under, layer, from, to] of [
    [false, 0.006, -0.035, 0.085],
    [true, -0.008, -0.02, 0.07],
  ]) {
    for (let k = 0; k < 4; k += 1) {
      const across = (k - 1.5) * 0.025
      list.push(
        feather(COVERT, under ? 0.026 : 0.03, COLOURS.tailCovert, {
          layer: layer + (k % 2 ? 0.0006 : 0),
          aim(f, half) {
            f.bu = from
            f.bv = across * 0.5
            f.tu = to
            f.tv = across * (1 + half)
          },
        }),
      )
    }
  }
  return list
}

/** Lay a feather out on the flat wing (or tail) as it is now: `[u, v, lift]` at each of its vertices. */
function layFeather(f, params, curl, wave, spread) {
  const du = f.tu - f.bu
  const dv = f.tv - f.bv
  const length = Math.sqrt(du * du + dv * dv) || 1
  const pu = -dv / length
  const pv = du / length
  let i = f.start * 3
  for (let r = 0; r < f.rows; r += 1) {
    const a = f.along[r]
    const h = f.half[r]
    const cu = f.bu + du * a
    const cv = f.bv + dv * a
    const rise = f.flutter * wave * a * a + f.layer * spread
    for (let k = -1; k <= 1; k += 1) {
      const u = cu + pu * k * h
      const v = cv + pv * k * h
      let w = rise + (k === 0 ? f.ridge * (1 - 0.5 * a) : 0)
      if (f.follow) w += f.follow * slabTop(u, v)
      if (curl && u > 0.55) w += curl * (u - 0.55) ** 2
      params[i] = u
      params[i + 1] = v
      params[i + 2] = w
      i += 3
    }
  }
}

/* ── grids ───────────────────────────────────────────────────────────────── */

/** Triangles over a grid of `cols` by `rows` vertices from `start`, facing the way `sign` says (see gridNormals). */
function gridIndex(index, start, cols, rows, sign) {
  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = start + r * cols + c
      const b = a + 1
      const d = a + cols
      const e = d + 1
      if (sign > 0) index.push(a, b, d, b, e, d)
      else index.push(a, d, b, b, d, e)
    }
  }
}

/** Vertices where no normal could be found (a ring drawn to a point), to take the next row's. */
const pointed = []
/**
 * The normals of a grid of vertices: across its columns, crossed with along its rows, turned by `sign`. Where
 * its columns close round on themselves (`seam`: the last the first again), they are found across that too.
 */
function gridNormals(pos, nrm, start, cols, rows, sign, seam) {
  for (let r = 0; r < rows; r += 1) {
    const row = start + r * cols
    const below = start + Math.max(0, r - 1) * cols
    const above = start + Math.min(rows - 1, r + 1) * cols
    for (let c = 0; c < cols; c += 1) {
      let left = c - 1
      let right = c + 1
      if (seam) {
        if (left < 0) left = cols - 2
        if (right >= cols) right = 1
      } else {
        if (left < 0) left = 0
        if (right >= cols) right = cols - 1
      }
      const a = 3 * (row + left)
      const b = 3 * (row + right)
      const d = 3 * (below + c)
      const e = 3 * (above + c)
      const ux = pos[b] - pos[a]
      const uy = pos[b + 1] - pos[a + 1]
      const uz = pos[b + 2] - pos[a + 2]
      const vx = pos[e] - pos[d]
      const vy = pos[e + 1] - pos[d + 1]
      const vz = pos[e + 2] - pos[d + 2]
      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz)
      const o = 3 * (row + c)
      if (length > 1e-14) {
        const k = sign / length
        nrm[o] = nx * k
        nrm[o + 1] = ny * k
        nrm[o + 2] = nz * k
      } else if (r > 0) {
        nrm[o] = nrm[o - 3 * cols]
        nrm[o + 1] = nrm[o - 3 * cols + 1]
        nrm[o + 2] = nrm[o - 3 * cols + 2]
      } else pointed.push(o)
    }
  }
  for (const o of pointed) {
    nrm[o] = nrm[o + 3 * cols]
    nrm[o + 1] = nrm[o + 3 * cols + 1]
    nrm[o + 2] = nrm[o + 3 * cols + 2]
  }
  pointed.length = 0
}

/** A feather's normals, the edges of its vane turned down from its shaft so the light models it. */
function featherNormals(pos, nrm, f, sign) {
  gridNormals(pos, nrm, f.start, 3, f.rows, sign, false)
  for (let r = 0; r < f.rows; r += 1) {
    const o = 3 * (f.start + r * 3)
    const ux = pos[o + 6] - pos[o]
    const uy = pos[o + 7] - pos[o + 1]
    const uz = pos[o + 8] - pos[o + 2]
    const length = Math.sqrt(ux * ux + uy * uy + uz * uz)
    if (length < 1e-12) continue
    for (let k = -1; k <= 1; k += 2) {
      const p = o + 3 * (k + 1)
      const s = (k * BEVEL) / length
      const nx = nrm[p] + ux * s
      const ny = nrm[p + 1] + uy * s
      const nz = nrm[p + 2] + uz * s
      const n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
      nrm[p] = nx / n
      nrm[p + 1] = ny / n
      nrm[p + 2] = nz / n
    }
  }
}

/** A geometry over a position array (and normals) written each frame. */
function liveGeometry(count, index, uv, color = null) {
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(count * 3), 3)
  const normal = new BufferAttribute(new Float32Array(count * 3), 3)
  position.setUsage(DynamicDrawUsage)
  normal.setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', normal)
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  if (color) geometry.setAttribute('color', new BufferAttribute(color, 3))
  geometry.setIndex(index)
  return geometry
}

/** Catmull-Rom through a list of points (or of rings: any equal arrays of numbers), `steps` to each span. */
function resample(list, steps) {
  const out = []
  const at = (i) => list[clamp(i, 0, list.length - 1)]
  for (let i = 0; i < list.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)))
    }
  }
  out.push([...list[list.length - 1]])
  return out
}

/**
 * A closed loft in the model's own space: `count` rings, each `around` points and one more (the first again,
 * where the texture meets itself), `point(ring, angle)` placing each; its rings run from below, round its left,
 * over the top. `[su, sv]` is how often its texture repeats round and along it.
 */
function loft(count, around, point, [su, sv] = [1, 1]) {
  const cols = around + 1
  const position = new Float32Array(count * cols * 3)
  const uv = new Float32Array(count * cols * 2)
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * (c % around)) / around
      position.set(point(r, angle), 3 * (r * cols + c))
      uv[2 * (r * cols + c)] = (c / around) * su
      uv[2 * (r * cols + c) + 1] = (r / (count - 1)) * sv
    }
  }
  const index = []
  gridIndex(index, 0, cols, count, 1)
  const normal = new Float32Array(position.length)
  gridNormals(position, normal, 0, cols, count, 1, true)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

/* ── textures ────────────────────────────────────────────────────────────── */

function canvas(size, height = size) {
  if (typeof document === 'undefined') return null
  const element = document.createElement('canvas')
  element.width = size
  element.height = height
  return element
}

function tiled(element) {
  if (!element) return null
  const texture = new CanvasTexture(element)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** A feather, tip at the top: its vane in fine barbs angled toward the tip, a pale shaft, darker edges. */
function featherTexture() {
  const element = canvas(64, 256)
  if (!element) return null
  const g = element.getContext('2d')
  const rand = random(41)
  g.fillStyle = 'rgb(218,218,218)'
  g.fillRect(0, 0, 64, 256)
  g.lineWidth = 1
  for (let y = -30; y < 290; y += 2.5) {
    for (const side of [-1, 1]) {
      g.strokeStyle = `rgba(0,0,0,${(0.04 + rand() * 0.07).toFixed(3)})`
      g.beginPath()
      g.moveTo(32, y)
      g.lineTo(32 + side * 34, y - 20 - rand() * 4)
      g.stroke()
    }
  }
  // Now and then the barbs part.
  for (let k = 0; k < 7; k += 1) {
    const side = rand() < 0.5 ? -1 : 1
    const y = 40 + rand() * 200
    g.strokeStyle = 'rgba(0,0,0,0.22)'
    g.beginPath()
    g.moveTo(32 + side * (6 + rand() * 6), y)
    g.lineTo(32 + side * 34, y - 18)
    g.stroke()
  }
  const edge = g.createLinearGradient(0, 0, 64, 0)
  edge.addColorStop(0, 'rgba(0,0,0,0.28)')
  edge.addColorStop(0.18, 'rgba(0,0,0,0)')
  edge.addColorStop(0.82, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,0.28)')
  g.fillStyle = edge
  g.fillRect(0, 0, 64, 256)
  const shaft = g.createLinearGradient(0, 0, 0, 256)
  shaft.addColorStop(0, 'rgba(255,255,255,0.15)')
  shaft.addColorStop(1, 'rgba(255,255,255,0.95)')
  g.fillStyle = shaft
  g.beginPath()
  g.moveTo(31.6, 0)
  g.lineTo(32.4, 0)
  g.lineTo(33.4, 256)
  g.lineTo(30.6, 256)
  g.fill()
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** Plumage: rows of small rounded feathers, each over the next, their tips toward the bottom; tiling. */
function plumageTexture() {
  const element = canvas(256)
  if (!element) return null
  const g = element.getContext('2d')
  const rand = random(17)
  g.fillStyle = 'rgb(170,170,170)'
  g.fillRect(0, 0, 256, 256)
  for (let row = 0; row < 18; row += 1) {
    const y = row * 16
    for (let col = 0; col < 13; col += 1) {
      const x = col * 20 + (row % 2) * 10 + (rand() - 0.5) * 4
      const tone = 200 + Math.round(rand() * 45)
      for (const dx of [-256, 0, 256]) {
        for (const dy of [-256, 0]) {
          const cx = x + dx
          const cy = y + dy
          g.fillStyle = `rgb(${tone},${tone},${tone})`
          g.beginPath()
          g.ellipse(cx, cy, 11, 14, 0, 0, Math.PI)
          g.fill()
          g.strokeStyle = 'rgba(0,0,0,0.35)'
          g.lineWidth = 1.4
          g.beginPath()
          g.ellipse(cx, cy, 11, 14, 0, 0.15, Math.PI - 0.15)
          g.stroke()
          g.strokeStyle = 'rgba(255,255,255,0.25)'
          g.lineWidth = 1
          g.beginPath()
          g.moveTo(cx, cy - 2)
          g.lineTo(cx, cy + 10)
          g.stroke()
        }
      }
    }
  }
  return tiled(element)
}

/** The fine streaks of a white head's small feathers; tiling. */
function streakTexture() {
  const element = canvas(128)
  if (!element) return null
  const g = element.getContext('2d')
  const rand = random(5)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 128, 128)
  for (let k = 0; k < 420; k += 1) {
    const x = rand() * 128
    const y = rand() * 128
    g.strokeStyle = `rgba(60,50,40,${(0.03 + rand() * 0.07).toFixed(3)})`
    g.lineWidth = 0.8
    for (const dx of [-128, 0, 128]) {
      g.beginPath()
      g.moveTo(x + dx, y)
      g.lineTo(x + dx + (rand() - 0.5) * 2, y + 5 + rand() * 6)
      g.stroke()
    }
  }
  return tiled(element)
}

/**
 * The white hood where it comes down over the body, once round the neck (`u`, from beneath, round its left and
 * over the top) and along the body (`v`, over HOOD_SPAN): the brown of the body's plumage, and over it the white,
 * whole from the hood's ring and below that coming down in the drawing's eleven points, long and short by turns,
 * each lying over the brown and shading it; streaked as the head is. It tiles round, not along.
 */
function hoodTexture() {
  const size = 512
  const element = canvas(size)
  if (!element) return null
  const g = element.getContext('2d')
  const rand = random(23)
  const brown = (tone) => `rgb(${Math.round(0x4a * tone)},${Math.round(0x35 * tone)},${Math.round(0x26 * tone)})`
  const white = '#f7f5ef'
  const [hx] = HOOD.ring
  // Where a point is on the texture: `x` along the body from the base of the neck, `angle` round it from its left.
  const down = (x) => (1 - (x - HOOD_SPAN[0]) / (HOOD_SPAN[1] - HOOD_SPAN[0])) * size
  const across = (angle) => (angle / (Math.PI * 2) + 0.25) * size
  const whole = down(hx)
  g.fillStyle = brown(0.67)
  g.fillRect(0, 0, size, size)
  for (let row = 0; row < 22; row += 1) {
    const y = whole - 24 + row * 13
    for (let col = 0; col < 28; col += 1) {
      const x = col * 19 + (row % 2) * 9.5 + (rand() - 0.5) * 4
      const tone = (200 + rand() * 45) / 255
      for (const dx of [-size, 0, size]) {
        g.fillStyle = brown(tone)
        g.beginPath()
        g.ellipse(x + dx, y, 10, 12, 0, 0, Math.PI)
        g.fill()
        g.strokeStyle = 'rgba(0,0,0,0.3)'
        g.lineWidth = 1.2
        g.beginPath()
        g.ellipse(x + dx, y, 10, 12, 0, 0.15, Math.PI - 0.15)
        g.stroke()
      }
    }
  }
  // The points, as the drawing makes them: from the ring a little ahead, out over the brown to a tip.
  const shapes = []
  for (let k = 0; k < HOOD.points; k += 1) {
    const t = ((k + 0.5) / HOOD.points) * Math.PI * 2
    const long = HOOD.length * (k % 2 ? 1 : 0.72)
    const at = (dx, dt) => [across(t + dt), down(hx + dx)]
    shapes.push([at(0.03, -0.36), at(-long * 0.6, -0.13), at(-long, 0), at(-long * 0.6, 0.13), at(0.03, 0.36)])
  }
  // Each traced the way round the white above is (rect's), so where they overlap it they add to it; smoothed as
  // the drawing's outlines are, through the middle of each side.
  const trace = (shape, dx) => {
    const area = shape.reduce((sum, [x, y], i) => {
      const [nx, ny] = shape[(i + 1) % shape.length]
      return sum + x * ny - nx * y
    }, 0)
    const list = area > 0 ? shape : [...shape].reverse()
    const mid = (i) => {
      const [ax, ay] = list[i % list.length]
      const [bx, by] = list[(i + 1) % list.length]
      return [(ax + bx) / 2 + dx, (ay + by) / 2]
    }
    const start = mid(list.length - 1)
    g.moveTo(start[0], start[1])
    list.forEach(([x, y], i) => {
      const [mx, my] = mid(i)
      g.quadraticCurveTo(x + dx, y, mx, my)
    })
    g.closePath()
  }
  g.save()
  g.shadowColor = 'rgba(20,12,6,0.55)'
  g.shadowBlur = 6
  g.shadowOffsetY = 3
  g.fillStyle = white
  g.beginPath()
  g.rect(-size, 0, size * 3, whole)
  for (const shape of shapes) for (const dx of [-size, 0, size]) trace(shape, dx)
  g.fill()
  g.restore()
  // Fine streaks over the white, and along each point its feathers' lie.
  for (let k = 0; k < 3000; k += 1) {
    const x = rand() * size
    const y = rand() * (whole + 10)
    g.strokeStyle = `rgba(60,50,40,${(0.03 + rand() * 0.07).toFixed(3)})`
    g.lineWidth = 0.8
    for (const dx of [-size, 0, size]) {
      g.beginPath()
      g.moveTo(x + dx, y)
      g.lineTo(x + dx + (rand() - 0.5) * 2, y + 5 + rand() * 6)
      g.stroke()
    }
  }
  for (const shape of shapes) {
    const [x, y] = shape[2]
    for (const dx of [-size, 0, size]) {
      g.strokeStyle = 'rgba(60,50,40,0.12)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(x + dx, whole - 18)
      g.lineTo(x + dx, y - 4)
      g.stroke()
    }
  }
  const texture = tiled(element)
  texture.wrapT = ClampToEdgeWrapping
  return texture
}

/** The scales of a bare yellow foot; tiling. */
function scalesTexture() {
  const element = canvas(128)
  if (!element) return null
  const g = element.getContext('2d')
  const rand = random(9)
  g.fillStyle = 'rgb(150,150,150)'
  g.fillRect(0, 0, 128, 128)
  for (let row = 0; row < 11; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      const x = col * 16 + (row % 2) * 8
      const y = row * 12
      const tone = 210 + Math.round(rand() * 40)
      for (const dx of [-128, 0, 128]) {
        g.fillStyle = `rgb(${tone},${tone},${tone})`
        g.beginPath()
        g.roundRect(x + dx - 6.5, y - 4.5, 13, 9.5, 3.5)
        g.fill()
      }
    }
  }
  return tiled(element)
}

/* ── the bird ────────────────────────────────────────────────────────────── */

/** The body's rings, as it is lofted: the drawing's, smoothed, drawn in to a point at each end. */
const BODY_RINGS = [[-0.236, 0, 0, 0.004], ...resample(BODY, 4), [0.216, 0, 0, 0.008]]
/** The body where it is `x` along: half its width, half its depth, and how far its middle lies above its line. */
function bodyAt(x) {
  if (x <= BODY_RINGS[0][0] || x >= BODY_RINGS[BODY_RINGS.length - 1][0]) return [0, 0, 0]
  const i = clamp(BODY_RINGS.findIndex((ring) => ring[0] >= x), 1, BODY_RINGS.length - 1)
  const [a, b] = [BODY_RINGS[i - 1], BODY_RINGS[i]]
  const t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1)
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]
}

/**
 * The head, as the drawing draws it close to (banffEagleModel.js, drawEagle), each ring `[x, half its width, half
 * its depth, how far its middle lies above]`. Its face is the drawing's skull, its rings smoothed, but drawn in at
 * the front to a last ring inside the bill, so that the gold shows from where the drawing's does; over the root of
 * the bill the white of its brow reaches on, as far as the drawing's last ring (`FOREHEAD`, the top of that ring,
 * `from` … `to` round it). With the hood round the base of the neck it is one smooth white shape, the hull of them
 * all, as the drawing's outline is.
 */
const FACE_RINGS = resample([...SKULL.slice(0, -1), [0.2, 0.0195, 0.0245, -0.003]], 3)
const FOREHEAD = { ring: SKULL[SKULL.length - 1], from: 55 * DEG, to: 125 * DEG, count: 5 }
const FACE_AROUND = 24
/** The bill: the drawing's rings, from a point inside the face out to its tip, hooked down and rounded off. */
const BILL_RINGS = [[0.186, 0, 0, -0.002], ...resample(BILL, 3), [0.2775, 0.0027, 0.0056, -0.0272], [0.2792, 0, 0, -0.0286]]
/** The eye, dark, as round as the drawing's, standing a little from the face (`deep`, half its depth). */
const EYE = { at: [0.165, 0.048, 0.02], radius: 0.0088, deep: 0.0042 }
/** The heavy brow over each eye, slanting down to the bill, and the line of the mouth: the drawing's. */
const BROW = [[0.146, 0.05, 0.034], [0.168, 0.0505, 0.036], [0.197, 0.034, 0.02], [0.196, 0.034, 0.0165], [0.168, 0.0505, 0.0285], [0.148, 0.05, 0.03]]
const GAPE = { line: [[0.186, 0.036, -0.015], [0.212, 0.021, -0.0135], [0.248, 0.011, -0.021]], radius: 0.0016 }
/**
 * Where the white of the hood comes down over the body, along it from the base of the neck: its texture's bottom
 * (`v` 0) and top (`v` 1). The white is whole from the hood's ring, and below that comes down in points.
 */
const HOOD_SPAN = [-0.08, 0.01]
/** How far over the body the face's hood ring lies, of the body there; a little over the neck there (1.04). */
const HOOD_OVER = 1.05

/** Of rings in order along x, the one at `x`, between two of them: `[half width, half depth, middle]`; none beyond them. */
function ringAt(list, x) {
  if (x < list[0][0] || x > list[list.length - 1][0]) return null
  const i = clamp(list.findIndex((ring) => ring[0] >= x), 1, list.length - 1)
  const [a, b] = [list[i - 1], list[i]]
  const t = clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1)
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]
}
/** How far out the side of a lofted shape is (its rings `list`), `x` along it and `z` up (0 above or below it). */
function sideAt(list, x, z) {
  const ring = ringAt(list, x)
  if (!ring) return 0
  const q = (z - ring[2]) / ring[1]
  return Math.abs(q) < 1 ? ring[0] * Math.sqrt(1 - q * q) : 0
}
/**
 * The bill open as it calls (banffVoice.js), as the drawing opens its own (openBill in banffEagleModel.js): split
 * along the line of its mouth (`MOUTH`), the upper half keeping its shape and its hook, the lower swung down beneath
 * it about the corner of the mouth, and the dark of the mouth between them. Shut, it is the whole bill, as ever.
 * The halves are lofted on the bill's own rings, with one more where the hook comes down over the mandible (`jaw`)
 * and one at the mandible's tip; the mouth's sides are found at each of the mandible's rings.
 */
const MOUTH = EAGLE_SHAPE.mouth
const BILL_AROUND = 24
const SPLIT_RINGS = [...new Set([...BILL_RINGS.map(([x]) => x), MOUTH.jaw, MOUTH.tip])].sort((a, b) => a - b).map((x) => [x, ...ringAt(BILL_RINGS, x)])
const JAW_RINGS = SPLIT_RINGS.filter(([x]) => x <= MOUTH.tip)
/** How far the mandible is narrowed and made shallower, `x` along the head: not at all back from the hook, wholly at its tip. */
const jawTaper = (x) => (x <= MOUTH.jaw ? 1 : clamp((MOUTH.tip - x) / (MOUTH.tip - MOUTH.jaw), 0, 1))
/** Where the line of the mouth crosses the side of a bill ring (`[x, half width, half depth, middle]`): its angle round the ring, as loft has them; null if it misses it. */
function mouthAngle([x, , h, z]) {
  const q = h > 0 ? (mouthAt(x) - z) / h : 2
  return Math.abs(q) < 1 ? Math.asin(q) : null
}
/** A loft's angle round a ring, moved onto the line of the mouth (`at`, on its left; mirrored on its right) if it is the nearest to it. */
function onMouth(angle, at) {
  const half = Math.PI / BILL_AROUND
  if (Math.abs(angle - at) < half) return at
  if (Math.abs(angle - (Math.PI - at)) < half) return Math.PI - at
  return angle
}
/**
 * How much of the mouth's roof and floor is dark, of its width: the middle, between the gold edges of the upper half
 * and of the mandible, as the drawing darkens it (only along its middle).
 */
const MOUTH_INSIDE = 0.5
/** The mouth's edge on its left, back to the mandible's tip: at each of the mandible's rings, `[x, how far out, z]`, on the line of the mouth. */
const MOUTH_EDGE = JAW_RINGS.map((ring) => {
  const [x, w] = ring
  const at = mouthAngle(ring)
  return [x, at === null ? 0 : w * Math.cos(at) * Math.sqrt(jawTaper(x)), mouthAt(x)]
})
/** A talon from the tip of its toe, along it (ahead) and up: `[x, y, radius]`, curving down to its point. */
const TALON_SPINE = [
  [-0.004, 0.0015, 0.0052],
  [0.004, 0.0028, 0.0048],
  [0.011, 0.0015, 0.0042],
  [0.016, -0.004, 0.0034],
  [0.0192, -0.0125, 0.0024],
  [0.0205, -0.024, 0],
]
/**
 * The neck where it comes down over the body, carrying the ragged edge of the white hood there: a curve from
 * behind the points of the hood (`from`, along the body from the base of the neck), leaving it along the body, to
 * inside the head (`into`, in the head's frame). Its rings, square to the curve, are each how far along it (`t`)
 * and half its width there; near the body, never narrower than the body under them. Above the body it is within
 * the white of the face (FACE_RINGS), which is the neck we see.
 */
const NECK_PATH = { from: -0.085, into: [0.08, 0, -0.012] }
const NECK_RINGS = [[0, 0.07], [0.05, 0.068], [0.13, 0.066], [0.25, 0.06], [0.4, 0.05], [0.56, 0.045], [0.72, 0.043], [0.86, 0.04], [1, 0.025]]
const NECK_AROUND = 20
const NECK_ROWS = NECK_RINGS.length
/** The wing's thickness, as a grid: round its section (`SLAB_AROUND`), and out along it (`SLAB_SPAN`). */
const SLAB_AROUND = 15
const SLAB_SPAN = 13
/** A leg's parts, as grids: rings round each, and how many along. */
const TROUSERS = { around: 12, rows: 8 }
const TARSUS = { around: 10, rows: 5 }
const TOE = { around: 8, rows: 6 }
const TALON = { around: 6, rows: TALON_SPINE.length }
const SIDES = [1, -1]

/** A frame's way into a group's matrix: its directions (scaled across and up by `wide` and `deep`) and where it is, from `centre`. */
function setFrame(group, { at, f, l, u }, centre, wide = 1, deep = 1) {
  group.matrix.set(
    f[0], l[0] * wide, u[0] * deep, at[0] - centre[0],
    f[1], l[1] * wide, u[1] * deep, at[1] - centre[1],
    f[2], l[2] * wide, u[2] * deep, at[2] - centre[2],
    0, 0, 0, 1,
  )
  group.matrixWorldNeedsUpdate = true
}

/**
 * A tube along `spine` (points in the drawing's world) with a radius at each, from `centre`, into `pos` from
 * vertex `start`: rings of `around` (and one more, the first again), beginning on the side `side` points to.
 * `shape(ring, k)` scales each point's radius, if given.
 */
function layTube(pos, start, around, spine, radii, side, centre, shape = null) {
  const cols = around + 1
  const n = spine.length
  for (let r = 0; r < n; r += 1) {
    const p = spine[r]
    const a = spine[Math.max(0, r - 1)]
    const b = spine[Math.min(n - 1, r + 1)]
    let tx = b[0] - a[0]
    let ty = b[1] - a[1]
    let tz = b[2] - a[2]
    const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1
    tx /= tl
    ty /= tl
    tz /= tl
    const d = side[0] * tx + side[1] * ty + side[2] * tz
    let nx = side[0] - tx * d
    let ny = side[1] - ty * d
    let nz = side[2] - tz * d
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
    nx /= nl
    ny /= nl
    nz /= nl
    const bx = ty * nz - tz * ny
    const by = tz * nx - tx * nz
    const bz = tx * ny - ty * nx
    for (let k = 0; k < cols; k += 1) {
      const angle = (Math.PI * 2 * (k % around)) / around
      const radius = radii[r] * (shape ? shape(r, k % around) : 1)
      const cs = Math.cos(angle) * radius
      const sn = Math.sin(angle) * radius
      const o = 3 * (start + r * cols + k)
      pos[o] = p[0] - centre[0] + nx * cs + bx * sn
      pos[o + 1] = p[1] - centre[1] + ny * cs + by * sn
      pos[o + 2] = p[2] - centre[2] + nz * cs + bz * sn
    }
  }
}

/** Texture coordinates for a tube's grid: round it (`su` times) and along it. */
function tubeUv(uv, start, around, rows, su, sv) {
  const cols = around + 1
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      uv[2 * (start + r * cols + c)] = (c / around) * su
      uv[2 * (start + r * cols + c) + 1] = (r / (rows - 1)) * sv
    }
  }
}

/**
 * A pose to show it in before it is first seen, with every part out (legs down, wings half open), so all of
 * it can be readied at once: `metre` long to the metre, close to.
 */
export function readyPose(metre) {
  return {
    state: {
      at: [0, 0, 0],
      heading: 0,
      climb: 0,
      bank: 0,
      pitch: 0,
      bob: 0,
      wings: { ...holdWings({ soar: 0.5, flap: { amp: 0, phase: 0 }, seed: 0 }, 0), tuck: 0.4 },
      tailSpread: 30,
      tailPitch: 0,
      tailTwist: 0,
      headTurn: 10,
      headTip: 0,
      neck: 1,
      fluff: 0,
      legs: 1,
      grip: 0.5,
      feet: [0, -0.3 * metre, 0],
      ahead: [1, 0, 0],
      time: 0,
    },
    seen: { metre, close: true },
  }
}

/**
 * The eagle, ready to pose (`pose(state, seen)`, as the drawing's drawEagle takes them; `seen.spread` sets its
 * feathers that much farther apart, where it is so far off that the depth buffer cannot tell them apart). Its
 * `root` is where it is; `carried` holds what it has caught (in the drawing's world, from where it is), and
 * `feet` its bare feet and talons; `bill`, its bill, `shut` or open (`upper`, `jaw`, `mouth`) as it calls (the
 * state's `gape`). `setOpacity` fades it, the nearest of it only; `setShadows` sets whether it casts and takes
 * shadows.
 */
export function createEagleRig() {
  const rand = random(1782)

  /* Materials. */
  const featherMap = featherTexture()
  const plumageMap = plumageTexture()
  const streakMap = streakTexture()
  const hoodMap = hoodTexture()
  const scalesMap = scalesTexture()
  const standard = (hex, roughness, extra = {}) => new MeshStandardMaterial({ color: new Color(hex), roughness, metalness: 0, ...extra })
  // At night its browns are lighter, as the drawing's are (banffSketch.css), so that it still reads on a dark page:
  // only its darkest colours are lifted (by `lift`). Its white is the drawing's paper-bright white, day and night
  // (`whiten`, on its lightest colours only), as the tone of the scene would otherwise grey it.
  const lift = { value: 1 }
  const whiten = { value: new Vector3(...WHITE_GAIN[0]) }
  const lifted = (surface, key, more = '') => {
    surface.onBeforeCompile = (shader) => {
      shader.uniforms.eagleLift = lift
      shader.uniforms.eagleWhite = whiten
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float eagleLift;\nuniform vec3 eagleWhite;\nvoid main() {')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${more}\tfloat eagleTone = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));\n\tdiffuseColor.rgb *= mix(eagleLift, 1.0, smoothstep(0.06, 0.35, eagleTone)) * mix(vec3(1.0), eagleWhite, smoothstep(0.45, 0.8, eagleTone));`,
        )
    }
    surface.customProgramCacheKey = () => key
    return surface
  }
  // Seen from beneath, a feather is paler and duller than above.
  const feathersSurface = lifted(
    standard('#ffffff', 0.78, { vertexColors: true, map: featherMap, side: DoubleSide }),
    'eagle-feathers',
    '\tif (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.9, 0.88, 0.86);\n',
  )
  const plumage = lifted(standard(COLOURS.body, 0.88, { map: plumageMap, bumpMap: plumageMap, bumpScale: 1.6 }), 'eagle-lifted')
  const white = lifted(standard(COLOURS.white, 0.82, { map: streakMap }), 'eagle-lifted')
  const hood = lifted(standard('#ffffff', 0.84, { map: hoodMap, side: DoubleSide }), 'eagle-lifted')
  const bill = standard(COLOURS.white, 0.4)
  bill.color.setRGB(...BILL_GOLD[0])
  const feetSurface = standard(COLOURS.feet, 0.58, { map: scalesMap, bumpMap: scalesMap, bumpScale: 1.2 })
  const dark = standard(COLOURS.dark, 0.22)
  const eye = standard(COLOURS.eye, 0.12)
  // The inside of the mouth, seen only from within; where it meets the bill along the line of the mouth, it shows.
  const mouthSurface = standard(COLOURS.dark, 0.5, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const surfaces = [feathersSurface, plumage, white, hood, bill, feetSurface, dark, eye, mouthSurface]
  const hidden = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide })
  const hiddenInside = new MeshBasicMaterial({ colorWrite: false })

  /* The body and head: lofted once, in the model's own space, and moved with their frames. */
  const bodyShape = loft(
    BODY_RINGS.length,
    22,
    (r, angle) => {
      const [x, w, h, z] = BODY_RINGS[r]
      const s = Math.sin(angle)
      return [x, w * Math.cos(angle), z + h * s * (s > 0 ? 0.96 : 1.05)]
    },
    [3, 6],
  )
  /*
   * The face: the white of the head and neck as one smooth round shape, from the skull down to the hood's ring
   * at the base of the neck, the hull of the drawing's own rings (so that, seen from anywhere, its outline is the
   * drawing's). The skull's rings move with the head, the hood's with the body, so the hull is found again as the
   * head turns; every point stays where it is in its frame, with its own place on the texture (and a second,
   * one round further, for the faces that cross where the texture meets itself, under the chin).
   */
  const faceLocal = []
  const faceOn = []
  const faceRing = []
  const faceRound = []
  const faceAlong = []
  const facePoint = (on, ring, [x, y, z], angle, along) => {
    faceLocal.push(x, y, z)
    faceOn.push(on)
    faceRing.push(ring)
    faceRound.push((((angle + Math.PI / 2) / (Math.PI * 2)) % 1 + 1) % 1)
    faceAlong.push(along)
  }
  const roundOf = (count, k) => -Math.PI / 2 + (Math.PI * 2 * k) / count
  FACE_RINGS.forEach(([x, w, h, z], r) => {
    for (let k = 0; k < FACE_AROUND; k += 1) {
      const angle = roundOf(FACE_AROUND, k)
      facePoint(0, r, [x, w * Math.cos(angle), z + h * Math.sin(angle)], angle, (x - 0.03) / 0.09)
    }
  })
  {
    const [x, w, h, z] = FOREHEAD.ring
    for (let k = 0; k < FOREHEAD.count; k += 1) {
      const angle = lerp(FOREHEAD.from, FOREHEAD.to, k / (FOREHEAD.count - 1))
      facePoint(0, FACE_RINGS.length, [x, w * Math.cos(angle), z + h * Math.sin(angle)], angle, (x - 0.03) / 0.09)
    }
  }
  {
    const [x, w, h, z] = HOOD.ring
    for (let k = 0; k < FACE_AROUND; k += 1) {
      const angle = roundOf(FACE_AROUND, k)
      facePoint(1, FACE_RINGS.length + 1, [x, w * Math.cos(angle), z + h * Math.sin(angle)], angle, -0.9)
    }
  }
  const faceCount = faceOn.length
  const facePoints = Array.from({ length: faceCount }, () => new Vector3())
  const faceIndexOf = new Map(facePoints.map((point, i) => [point, i]))
  const faceHull = new ConvexHull()
  const faceTriangles = []
  const faceUv = new Float32Array(faceCount * 4)
  for (let i = 0; i < faceCount; i += 1) {
    faceUv[2 * i] = faceRound[i] * 2
    faceUv[2 * i + 1] = faceAlong[i]
    faceUv[2 * (faceCount + i)] = (faceRound[i] + 1) * 2
    faceUv[2 * (faceCount + i) + 1] = faceAlong[i]
  }
  const faceShape = liveGeometry(faceCount * 2, [], faceUv)
  faceShape.setIndex(new BufferAttribute(new Uint16Array(faceCount * 6), 1).setUsage(DynamicDrawUsage))
  faceShape.setDrawRange(0, 0)

  /* The bill: the drawing's wedge of gold, narrower to its ridge than at its edges, as a bill is. */
  const billShape = loft(BILL_RINGS.length, BILL_AROUND, (r, angle) => {
    const [x, w, h, z] = BILL_RINGS[r]
    const s = Math.sin(angle)
    return [x, w * Math.cos(angle) * (1 - 0.22 * Math.max(0, s) ** 2), z + h * s]
  })
  /*
   * The bill open (see MOUTH): its upper half, the whole bill but for what lies under the line of the mouth back
   * from the hook; the mandible, what lies under it, narrowing inside the hook to its tip, its top flat along the
   * mouth, and swung down about the corner of the mouth as it opens; and the dark of the mouth between them, its
   * sides from the upper half's edge down to the mandible's.
   */
  const upperShape = loft(SPLIT_RINGS.length, BILL_AROUND, (r, angle) => {
    const [x, w, h, z] = SPLIT_RINGS[r]
    const at = x <= MOUTH.jaw ? mouthAngle(SPLIT_RINGS[r]) : null
    const a = at === null ? angle : onMouth(angle, at)
    const s = Math.sin(a)
    const point = [x, w * Math.cos(a) * (1 - 0.22 * Math.max(0, s) ** 2), z + h * s]
    if (at !== null) point[2] = Math.max(point[2], mouthAt(x))
    return point
  })
  const jawShape = loft(JAW_RINGS.length, BILL_AROUND, (r, angle) => {
    const [x, w, h, z] = JAW_RINGS[r]
    const cut = mouthAt(x)
    const at = mouthAngle(JAW_RINGS[r])
    if (at === null) return [x, 0, cut]
    const taper = jawTaper(x)
    const a = onMouth(angle, at)
    const s = Math.sin(a)
    // Over the line of the mouth, its flat top, from its left edge to its right; under it, the bill's own round.
    if (a >= at && a <= Math.PI - at) return [x, w * Math.cos(at) * (1 - (2 * (a - at)) / (Math.PI - 2 * at)) * Math.sqrt(taper), cut]
    return [x, w * Math.cos(a) * Math.sqrt(taper), cut - (cut - (z + h * s)) * taper]
  })
  const jawRest = { position: jawShape.attributes.position.array.slice(), normal: jawShape.attributes.normal.array.slice() }
  jawShape.attributes.position.setUsage(DynamicDrawUsage)
  jawShape.attributes.normal.setUsage(DynamicDrawUsage)
  // The mouth: four strips along it, each a pair of edges at each of its rings (the left side, the right, the roof and
  // the floor), each facing into it. Only its inside is seen, so its nearer side never hides what is beyond it.
  const edges = MOUTH_EDGE.length
  const mouthIndex = []
  const inward = [1, -1, -1, 1]
  for (let strip = 0; strip < 4; strip += 1) gridIndex(mouthIndex, strip * edges * 2, 2, edges, inward[strip])
  const mouthShape = liveGeometry(edges * 8, mouthIndex, new Float32Array(edges * 16))
  /*
   * The eyes, each dark and round, set into the face; over each its heavy brow, and the line of the mouth below:
   * each where the drawing has it, seen from the side, and laid on the face (on its left; the right as in a mirror).
   */
  const skull = new ConvexHull().setFromPoints(
    faceOn.flatMap((on, i) => (on === 0 ? [new Vector3(faceLocal[3 * i], faceLocal[3 * i + 1], faceLocal[3 * i + 2])] : [])),
  )
  const ray = new Ray()
  const hit = new Vector3()
  /** How far out the side of the face is, `x` along the head and `z` up. */
  const faceSide = (x, z) => (skull.intersectRay(ray.set(hit.set(x, 1, z), new Vector3(0, -1, 0)), hit) ? hit.y : 0)
  const step = 0.003
  const faceOut = (x, z) => unit([-(faceSide(x + step, z) - faceSide(x - step, z)) / (2 * step), 1, -(faceSide(x, z + step) - faceSide(x, z - step)) / (2 * step)])
  const eyes = mergeGeometries(
    SIDES.map((side) => {
      const [x, , z] = EYE.at
      const [ox, oy, oz] = faceOut(x, z)
      const out = [ox, oy * side, oz]
      const across = unit(cross([0, 0, 1], out))
      const basis = new Matrix4().makeBasis(new Vector3(...across), new Vector3(...cross(out, across)), new Vector3(...out))
      const middle = sub([x, faceSide(x, z) * side, z], times(out, 0.001))
      return new SphereGeometry(1, 24, 16).scale(EYE.radius, EYE.radius, EYE.deep).applyMatrix4(basis).translate(...middle)
    }),
  )
  const browUpper = resample(BROW.slice(0, 3), 4)
  const browLower = resample(BROW.slice(3).reverse(), 4)
  const browAcross = 5
  const marks = mergeGeometries(
    SIDES.flatMap((side) => {
      // The brow: a band over the face from its lower edge to its upper, standing out a little along its middle.
      const position = []
      browUpper.forEach(([ux, , uz], s) => {
        const [lx, , lz] = browLower[s]
        const along = s / (browUpper.length - 1)
        for (let a = 0; a < browAcross; a += 1) {
          const t = a / (browAcross - 1)
          const x = lerp(lx, ux, t)
          const z = lerp(lz, uz, t)
          position.push(x, (faceSide(x, z) + 0.0018 * Math.sin(Math.PI * t) * Math.sin(Math.PI * along) ** 0.5 - 0.0003) * side, z)
        }
      })
      const index = []
      gridIndex(index, 0, browAcross, browUpper.length, side)
      const brow = new BufferGeometry()
      brow.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
      brow.setIndex(index)
      brow.computeVertexNormals()
      // The line of the mouth, on the face and then along the bill, whichever is the farther out.
      const line = resample(GAPE.line, 5).map(([x, , z]) => new Vector3(x, (Math.max(faceSide(x, z), sideAt(BILL_RINGS, x, z)) + GAPE.radius * 0.35) * side, z))
      const mouth = new TubeGeometry(new CatmullRomCurve3(line), 24, GAPE.radius, 6, false)
      mouth.deleteAttribute('uv')
      return [brow.toNonIndexed(), mouth.toNonIndexed()]
    }),
  )

  /* The feathers of both wings and the tail, as one surface, laid out and moved each frame. */
  const wingsOf = SIDES.map((side) => ({ side, feathers: wingFeathers(rand), from: 0, to: 0 }))
  const tail = { side: 1, feathers: tailFeathers(rand), from: 0, to: 0 }
  const sections = [...wingsOf, tail]
  let count = 0
  for (const section of sections) {
    section.from = count
    for (const f of section.feathers) {
      f.start = count
      count += 3 * f.rows
    }
    section.to = count
  }
  const featherIndex = []
  const featherUv = new Float32Array(count * 2)
  const featherColour = new Float32Array(count * 3)
  const base = new Color()
  const tip = new Color()
  for (const section of sections) {
    for (const f of section.feathers) {
      gridIndex(featherIndex, f.start, 3, f.rows, section.side)
      base.set(f.colours[0])
      tip.set(f.colours[1])
      const jitter = 0.9 + rand() * 0.2
      for (let r = 0; r < f.rows; r += 1) {
        const a = f.along[r]
        for (let k = 0; k < 3; k += 1) {
          const i = f.start + r * 3 + k
          featherUv[2 * i] = k / 2
          featherUv[2 * i + 1] = a
          const t = a ** 1.5
          const edge = k === 1 ? 1 : 0.96
          featherColour[3 * i] = lerp(base.r, tip.r, t) * jitter * edge
          featherColour[3 * i + 1] = lerp(base.g, tip.g, t) * jitter * edge
          featherColour[3 * i + 2] = lerp(base.b, tip.b, t) * jitter * edge
        }
      }
    }
  }
  const featherShape = liveGeometry(count, featherIndex, featherUv, featherColour)
  const featherParams = new Float32Array(count * 3)

  /* The wings' thickness: an airfoil round, out along the arm and hand; where it lies on the flat wing never changes. */
  const slabCount = SLAB_AROUND * SLAB_SPAN
  const slabIndex = []
  const slabUv = new Float32Array(slabCount * 2 * 2)
  const slabParams = new Float32Array(slabCount * 3)
  for (let r = 0; r < SLAB_SPAN; r += 1) {
    const u = (0.6 * r) / (SLAB_SPAN - 1)
    const front = slabFront(u)
    const back = slabBack(u)
    const thick = slabThickness(u)
    for (let c = 0; c < SLAB_AROUND; c += 1) {
      // Round it from its back edge over the top to the leading edge, then back beneath; closer together round the front.
      const s = c / (SLAB_AROUND - 1)
      const top = s <= 0.5
      const x = (top ? 1 - 2 * s : 2 * s - 1) ** 2
      const i = r * SLAB_AROUND + c
      slabParams[3 * i] = u
      slabParams[3 * i + 1] = lerp(front, back, x)
      slabParams[3 * i + 2] = thick * airfoil(x) * (top ? 1 : -0.35)
      slabUv[2 * i] = s
      slabUv[2 * i + 1] = u * 5
    }
  }
  slabUv.copyWithin(slabCount * 2, 0, slabCount * 2)
  SIDES.forEach((side, k) => gridIndex(slabIndex, k * slabCount, SLAB_AROUND, SLAB_SPAN, side))
  const slabShape = liveGeometry(slabCount * 2, slabIndex, slabUv)

  /*
   * The neck over the body, its white hood ending there in ragged points (its texture's, laid on it by where each
   * point of it is along the body, as it is posed).
   */
  const neckCols = NECK_AROUND + 1
  const neckIndex = []
  gridIndex(neckIndex, 0, neckCols, NECK_ROWS, 1)
  const neckUv = new Float32Array(neckCols * NECK_ROWS * 2)
  tubeUv(neckUv, 0, NECK_AROUND, NECK_ROWS, 1, 1)
  const neckShape = liveGeometry(neckCols * NECK_ROWS, neckIndex, neckUv)
  neckShape.attributes.uv.setUsage(DynamicDrawUsage)

  /* The legs: trousers, bare feet, talons, each a set of tubes for the two legs. */
  const legParts = (list) => {
    let total = 0
    const starts = list.map(({ around, rows }) => {
      const start = total
      total += (around + 1) * rows
      return start
    })
    const index = []
    const uv = new Float32Array(total * 2)
    list.forEach(({ around, rows, su = 1, sv = 1 }, k) => {
      gridIndex(index, starts[k], around + 1, rows, 1)
      tubeUv(uv, starts[k], around, rows, su, sv)
    })
    return { geometry: liveGeometry(total, index, uv), starts }
  }
  const trousers = legParts([0, 1].map(() => ({ ...TROUSERS, su: 2, sv: 1.5 })))
  const footParts = [0, 1].flatMap(() => [{ ...TARSUS, su: 1, sv: 1.5 }, ...[0, 1, 2, 3].map(() => ({ ...TOE, su: 1, sv: 1 }))])
  const feet = legParts(footParts)
  const talons = legParts([0, 1].flatMap(() => [0, 1, 2, 3].map(() => TALON)))
  // The trousers' feathers stand out unevenly, longest at their ragged hem.
  const fluff = Float32Array.from({ length: TROUSERS.rows * TROUSERS.around }, () => 0.92 + rand() * 0.18)
  const trouserShape = (r, k) => fluff[r * TROUSERS.around + k] * (r === TROUSERS.rows - 2 ? (k % 2 ? 1.2 : 0.96) : 1)

  /* Put together: everything within `flip`, which turns the drawing's world (Z away) into ours (z toward us). */
  const root = new Group()
  const flip = new Group()
  flip.scale.set(1, 1, -1)
  root.add(flip)
  const bodyGroup = new Group()
  const headGroup = new Group()
  bodyGroup.matrixAutoUpdate = false
  headGroup.matrixAutoUpdate = false
  const carried = new Group()
  flip.add(bodyGroup, headGroup, carried)
  const meshes = []
  const twins = []
  const twinOf = new Map()
  const mesh = (geometry, surface, parent) => {
    const each = new Mesh(geometry, surface)
    const twin = new Mesh(geometry, hidden)
    each.frustumCulled = false
    twin.frustumCulled = false
    twin.visible = false
    twin.renderOrder = -1
    parent.add(twin, each)
    meshes.push(each)
    twins.push(twin)
    twinOf.set(each, twin)
    return each
  }
  mesh(bodyShape, plumage, bodyGroup)
  mesh(faceShape, white, flip)
  const shutBill = mesh(billShape, bill, headGroup)
  const openBill = [mesh(upperShape, bill, headGroup), mesh(jawShape, bill, headGroup), mesh(mouthShape, mouthSurface, headGroup)]
  for (const each of openBill) each.visible = false
  // As it fades, the mouth hides only what its inside does.
  twinOf.get(openBill[2]).material = hiddenInside
  mesh(eyes, eye, headGroup)
  mesh(marks, dark, headGroup)
  mesh(featherShape, feathersSurface, flip)
  mesh(slabShape, plumage, flip)
  mesh(neckShape, hood, flip)
  const legMeshes = [mesh(trousers.geometry, plumage, flip), mesh(feet.geometry, feetSurface, flip), mesh(talons.geometry, dark, flip)]
  const bare = legMeshes.slice(1)
  /** The parts shown only at times (the bill shut or open, the legs down): as it fades, each one's twin with it. */
  const shownAtTimes = [shutBill, ...openBill, ...legMeshes]
  const live = [faceShape, featherShape, slabShape, neckShape, trousers.geometry, feet.geometry, talons.geometry]

  /* Posing. */
  const arm = new Float64Array(12)
  const hand = new Float64Array(12)
  const load = (out, { at, span, chord, normal }, centre) => {
    for (let k = 0; k < 3; k += 1) {
      out[k] = at[k] - centre[k]
      out[3 + k] = span[k]
      out[6 + k] = chord[k]
      out[9 + k] = normal[k]
    }
  }
  /** Points of the flat wing (`[u, v, lift]`) where the posed arm and hand carry them, blended over the wrist. */
  const onWing = (params, pos, from, to, offset = 0) => {
    for (let i = from; i < to; i += 1) {
      const p = 3 * i
      const o = 3 * (i + offset)
      const u = params[p]
      const v = params[p + 1]
      const w = params[p + 2]
      const t = smooth(clamp((u - WRIST + 0.06) / 0.12, 0, 1))
      const h = u - WRIST
      for (let k = 0; k < 3; k += 1) {
        const onArm = arm[k] + arm[3 + k] * u + arm[6 + k] * v + arm[9 + k] * w
        const onHand = hand[k] + hand[3 + k] * h + hand[6 + k] * v + hand[9 + k] * w
        pos[o + k] = onArm + (onHand - onArm) * t
      }
    }
  }
  /** Points of the flat tail (`[back, left, up]`) where the posed tail has them. */
  const onTail = (params, pos, from, to, { root: hinge, back, lateral, up }, centre) => {
    for (let i = from; i < to; i += 1) {
      const p = 3 * i
      const t = params[p]
      const s = params[p + 1]
      const w = params[p + 2]
      for (let k = 0; k < 3; k += 1) pos[p + k] = hinge[k] - centre[k] + back[k] * t + lateral[k] * s + up[k] * w
    }
  }

  function pose(drawn, seen) {
    const { metre, close } = seen
    const spread = seen.spread ?? 1
    const centre = drawn.at
    const time = drawn.time ?? 0
    const body = bodyFrame(drawn, metre)

    // The body, its feathers filled out as it stands (as the drawing's), and breathing.
    const full = close ? (drawn.neck ?? 0) + (drawn.fluff ?? 0) * 0.9 : 0
    const breath = close ? 1 + 0.012 * (drawn.standing ?? 0) * Math.sin(1.9 * time) : 1
    const wide = (1 + 0.1 * full) * breath
    const deep = (1 + 0.16 * full) * breath
    setFrame(bodyGroup, body, centre, wide, deep)

    // The head, turned and tipped to look about; its face down to the hood; and the neck over the body.
    const { head, neck } = headFrame(drawn, body, metre, close)
    const throat = neck ?? { ...body, at: place(body, NECK) }
    setFrame(headGroup, head, centre)
    poseBill(drawn.gape ?? 0)
    poseFace(head, throat, centre, wide, deep)
    poseNeck(throat, head, body, metre, wide, deep, centre)

    // The wings: each feather laid on the flat wing as it is held now, then carried by the posed arm and hand.
    const { wings } = drawn
    const tuck = wings.tuck ?? 0
    const fingers = fingerAngles(wings.splay, tuck)
    const stacked = feathersStacked(tuck)
    const flying = 1 - stacked
    const curl = wings.curl ?? 0
    const pos = featherShape.attributes.position.array
    const nrm = featherShape.attributes.normal.array
    const slabPos = slabShape.attributes.position.array
    wingsOf.forEach((section, k) => {
      const frames = wingFrames(body, section.side, wings)
      load(arm, frames.arm, centre)
      load(hand, frames.hand, centre)
      for (const f of section.feathers) {
        f.aim?.(f, fingers, stacked)
        layFeather(f, featherParams, curl, f.flutter ? Math.sin(time * f.rate + f.phase) * flying : 0, spread)
      }
      onWing(featherParams, pos, section.from, section.to)
      for (const f of section.feathers) featherNormals(pos, nrm, f, section.side)
      onWing(slabParams, slabPos, 0, slabCount, k * slabCount)
      gridNormals(slabPos, slabShape.attributes.normal.array, k * slabCount, SLAB_AROUND, SLAB_SPAN, section.side, false)
    })

    // The tail, fanned, tipped and twisted.
    const tailAt = tailFrame(drawn, body)
    for (const f of tail.feathers) {
      f.aim(f, tailAt.half)
      layFeather(f, featherParams, 0, f.flutter ? Math.sin(time * f.rate + f.phase) * flying : 0, spread)
    }
    onTail(featherParams, pos, tail.from, tail.to, tailAt, centre)
    for (const f of tail.feathers) featherNormals(pos, nrm, f, 1)

    // The legs, when they are down: close to, as the drawing draws them.
    const legs = close && drawn.legs > 0.05
    for (const each of legMeshes) each.visible = legs
    if (legs) poseLegs(drawn, body, metre * drawn.legs, centre)

    for (const geometry of live) {
      geometry.attributes.position.needsUpdate = true
      geometry.attributes.normal.needsUpdate = true
    }
  }

  /**
   * The bill as open as it is now (`gape`, 0 … 1, as it calls; see banffVoice.js), as the drawing opens its own:
   * shut, the whole bill; open (past the drawing's least), the upper half, the mandible swung down about the corner
   * of the mouth (swingJaw in banffEagleModel.js), and the mouth between them. Found again only as it moves.
   */
  let opened = 0
  function poseBill(gape) {
    const open = gape > 0.01 ? gape : 0
    if (open === opened) return
    const toggled = (open === 0) !== (opened === 0)
    opened = open
    if (toggled) {
      shutBill.visible = open === 0
      for (const each of openBill) each.visible = open > 0
      if (faded) for (const each of shownAtTimes) twinOf.get(each).visible = each.visible
    }
    if (open === 0) return
    const angle = open * MOUTH.open
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const [hx, hz] = MOUTH.hinge
    const { position, normal } = jawShape.attributes
    const [p, n] = [position.array, normal.array]
    for (let i = 0; i < p.length; i += 3) {
      const x = jawRest.position[i] - hx
      const z = jawRest.position[i + 2] - hz
      p[i] = hx + x * c + z * s
      p[i + 1] = jawRest.position[i + 1]
      p[i + 2] = hz - x * s + z * c
      const [nx, nz] = [jawRest.normal[i], jawRest.normal[i + 2]]
      n[i] = nx * c + nz * s
      n[i + 1] = jawRest.normal[i + 1]
      n[i + 2] = -nx * s + nz * c
    }
    position.needsUpdate = true
    normal.needsUpdate = true
    // The mouth: on each side, from the upper half's edge to the mandible's; its roof along the one and its floor the
    // other, between their gold edges.
    const corners = mouthShape.attributes.position.array
    MOUTH_EDGE.forEach(([x, out, z], i) => {
      const [upperLeft, upperRight] = [[x, out, z], [x, -out, z]]
      const [lowerLeft, lowerRight] = [swingJaw(upperLeft, angle), swingJaw(upperRight, angle)]
      const [roofLeft, roofRight] = [[x, out * MOUTH_INSIDE, z], [x, -out * MOUTH_INSIDE, z]]
      const strips = [[upperLeft, lowerLeft], [upperRight, lowerRight], [roofLeft, roofRight], [swingJaw(roofLeft, angle), swingJaw(roofRight, angle)]]
      strips.forEach(([from, to], k) => {
        const at = 3 * (k * edges * 2 + 2 * i)
        corners.set(from, at)
        corners.set(to, at + 3)
      })
    })
    mouthShape.attributes.position.needsUpdate = true
    mouthShape.computeVertexNormals()
  }

  /**
   * Where the face was last found from, as the head lay in the throat's frame and the body was filled out: while
   * that holds, so does its hull.
   */
  const faceFound = new Float64Array(14).fill(NaN)
  const faceHeld = new Float64Array(14)
  /** The plane of each of the face's faces, as it is posed now: the way out of it, and how far out it lies. */
  const facePlanes = new Float64Array(faceCount * 8)
  let facePlaneCount = 0
  /**
   * Of a point `[x, y, z]` (from the middle of where it is posed), how far toward it from a point within the face
   * (`from`) it may go and stay within the face, by `margin`: 1 if all the way.
   */
  function withinFace(from, x, y, z, margin) {
    let reach = 1
    for (let p = 0; p < 4 * facePlaneCount; p += 4) {
      const out = facePlanes[p] * (x - from[0]) + facePlanes[p + 1] * (y - from[1]) + facePlanes[p + 2] * (z - from[2])
      if (out <= 0) continue
      const room = facePlanes[p + 3] - margin - (facePlanes[p] * from[0] + facePlanes[p + 1] * from[1] + facePlanes[p + 2] * from[2])
      if (room <= 0) return 1
      reach = Math.min(reach, room / out)
    }
    return reach
  }
  /**
   * The face as the head and throat are now: each point where its frame has it, and its hull, if they have moved.
   * The hood's ring lies just over the body there (as it is filled out, `wide` and `deep`), over the neck where it
   * comes down on the body, so that the white comes up out of it smoothly.
   */
  function poseFace(head, throat, centre, wide, deep) {
    const [hx] = HOOD.ring
    const [bw, bh, lies] = bodyAt(NECK[0] + hx)
    for (let i = 0; i < faceCount; i += 1) {
      if (faceOn[i] !== 1) continue
      const angle = faceRound[i] * Math.PI * 2 - Math.PI / 2
      const s = Math.sin(angle)
      faceLocal[3 * i + 1] = HOOD_OVER * bw * wide * Math.cos(angle)
      faceLocal[3 * i + 2] = (lies + HOOD_OVER * bh * (s > 0 ? 0.96 : 1.05) * s) * deep - NECK[2]
    }
    const pos = faceShape.attributes.position.array
    const frames = [head, throat]
    for (let i = 0; i < faceCount; i += 1) {
      const { at, f, l, u } = frames[faceOn[i]]
      const x = faceLocal[3 * i]
      const y = faceLocal[3 * i + 1]
      const z = faceLocal[3 * i + 2]
      const px = at[0] - centre[0] + f[0] * x + l[0] * y + u[0] * z
      const py = at[1] - centre[1] + f[1] * x + l[1] * y + u[1] * z
      const pz = at[2] - centre[2] + f[2] * x + l[2] * y + u[2] * z
      facePoints[i].set(px, py, pz)
      pos[3 * i] = pos[3 * (faceCount + i)] = px
      pos[3 * i + 1] = pos[3 * (faceCount + i) + 1] = py
      pos[3 * i + 2] = pos[3 * (faceCount + i) + 2] = pz
    }
    // How the head lies in the throat's frame (in the model's own measure).
    const scale = dot(throat.f, throat.f)
    const offset = sub(head.at, throat.at)
    ;[offset, head.f, head.l, head.u].forEach((v, k) => {
      for (const [j, axis] of [throat.f, throat.l, throat.u].entries()) faceHeld[3 * k + j] = dot(v, axis) / scale
    })
    faceHeld[12] = wide
    faceHeld[13] = deep
    const moved = faceHeld.some((value, k) => !(Math.abs(value - faceFound[k]) < 1e-6))
    if (moved) {
      faceFound.set(faceHeld)
      faceHull.setFromPoints(facePoints)
      faceTriangles.length = 0
      const index = faceShape.index.array
      let n = 0
      for (const face of faceHull.faces) {
        const a = faceIndexOf.get(face.edge.tail().point)
        const b = faceIndexOf.get(face.edge.head().point)
        const c = faceIndexOf.get(face.edge.next.head().point)
        faceTriangles.push(a, b, c)
        // Across where the texture meets itself, the points near its start are taken one round further on.
        const across = Math.max(faceRound[a], faceRound[b], faceRound[c]) - Math.min(faceRound[a], faceRound[b], faceRound[c]) > 0.5
        for (const i of [a, b, c]) index[n++] = across && faceRound[i] < 0.5 ? faceCount + i : i
      }
      faceShape.index.needsUpdate = true
      faceShape.setDrawRange(0, n)
    }
    // Smooth, each point turned as the faces round it are, but for the flat ends of its rings (out of sight); and
    // the plane of each face (from `centre`), to keep the neck within it.
    const nrm = faceShape.attributes.normal.array
    nrm.fill(0, 0, 3 * faceCount)
    for (let t = 0; t < faceTriangles.length; t += 3) {
      const a = faceTriangles[t]
      const b = faceTriangles[t + 1]
      const c = faceTriangles[t + 2]
      const weight = faceRing[a] === faceRing[b] && faceRing[b] === faceRing[c] ? 1e-3 : 1
      const ux = pos[3 * b] - pos[3 * a]
      const uy = pos[3 * b + 1] - pos[3 * a + 1]
      const uz = pos[3 * b + 2] - pos[3 * a + 2]
      const vx = pos[3 * c] - pos[3 * a]
      const vy = pos[3 * c + 1] - pos[3 * a + 1]
      const vz = pos[3 * c + 2] - pos[3 * a + 2]
      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      for (const i of [a, b, c]) {
        nrm[3 * i] += nx * weight
        nrm[3 * i + 1] += ny * weight
        nrm[3 * i + 2] += nz * weight
      }
      const length = Math.hypot(nx, ny, nz) || 1
      const p = (4 * t) / 3
      facePlanes[p] = nx / length
      facePlanes[p + 1] = ny / length
      facePlanes[p + 2] = nz / length
      facePlanes[p + 3] = (nx * pos[3 * a] + ny * pos[3 * a + 1] + nz * pos[3 * a + 2]) / length
    }
    facePlaneCount = faceTriangles.length / 3
    for (let i = 0; i < faceCount; i += 1) {
      const length = Math.hypot(nrm[3 * i], nrm[3 * i + 1], nrm[3 * i + 2]) || 1
      for (let k = 0; k < 3; k += 1) nrm[3 * (faceCount + i) + k] = nrm[3 * i + k] /= length
    }
  }

  /**
   * The neck, from `throat` (the frame at its base) up into `head`: rings along a curve that leaves the body along
   * it and comes up into the head, each ring square to the curve and turning with the head as it turns. Its
   * texture lies on it by how far along the body each point is.
   */
  function poseNeck(throat, head, body, metre, wide, deep, centre) {
    const from = place(throat, [NECK_PATH.from, 0, bodyAt(NECK[0] + NECK_PATH.from)[2] - NECK[2]])
    const into = place(head, NECK_PATH.into)
    const chord = sub(into, from)
    const reach = Math.sqrt(dot(chord, chord))
    const leave = times(unit(throat.f), reach)
    const enter = times(unit(add(unit(chord), times(unit(head.f), 0.4))), reach)
    const sideFrom = unit(throat.l)
    const sideTo = unit(head.l)
    const along = unit(body.f)
    const aside = unit(body.l)
    const above = unit(body.u)
    const throatAlong = times(throat.f, 1 / dot(throat.f, throat.f))
    const point = [0, 0, 0]
    const middle = [0, 0, 0]
    const pos = neckShape.attributes.position.array
    const uv = neckShape.attributes.uv.array
    for (let r = 0; r < NECK_ROWS; r += 1) {
      const [t, half] = NECK_RINGS[r]
      const t2 = t * t
      const t3 = t2 * t
      const at = [0, 0, 0]
      const tangent = [0, 0, 0]
      for (let k = 0; k < 3; k += 1) {
        at[k] = (2 * t3 - 3 * t2 + 1) * from[k] + (t3 - 2 * t2 + t) * leave[k] + (3 * t2 - 2 * t3) * into[k] + (t3 - t2) * enter[k]
        tangent[k] = (6 * t2 - 6 * t) * from[k] + (3 * t2 - 4 * t + 1) * leave[k] + (6 * t - 6 * t2) * into[k] + (3 * t2 - 2 * t) * enter[k]
      }
      const ahead = unit(tangent)
      const side = add(times(sideFrom, 1 - t), times(sideTo, t))
      const n = unit(sub(side, times(ahead, dot(side, ahead))))
      const b = cross(ahead, n)
      const radius = half * metre
      const margin = r === 0 ? 1.03 : 1.04
      for (let k = 0; k < 3; k += 1) middle[k] = at[k] - centre[k]
      for (let c = 0; c < neckCols; c += 1) {
        const angle = -Math.PI / 2 + (Math.PI * 2 * (c % NECK_AROUND)) / NECK_AROUND
        const cs = Math.cos(angle) * radius
        const sn = Math.sin(angle) * radius
        const o = 3 * (r * neckCols + c)
        for (let k = 0; k < 3; k += 1) point[k] = at[k] + n[k] * cs + b[k] * sn
        // On the body it lies over it; well off it, within the face, which is the neck there.
        if (onBody(point, margin) > margin * 1.2) {
          const reach = withinFace(middle, point[0] - centre[0], point[1] - centre[1], point[2] - centre[2], 0.0015 * metre)
          for (let k = 0; k < 3; k += 1) point[k] = at[k] + (point[k] - at[k]) * reach
        }
        for (let k = 0; k < 3; k += 1) pos[o + k] = point[k] - centre[k]
        const x = dot(sub(point, throat.at), throatAlong)
        uv[2 * (r * neckCols + c) + 1] = (x - HOOD_SPAN[0]) / (HOOD_SPAN[1] - HOOD_SPAN[0])
      }
    }
    neckShape.attributes.uv.needsUpdate = true
    gridNormals(pos, neckShape.attributes.normal.array, 0, neckCols, NECK_ROWS, 1, true)

    /**
     * Where `p` lies within the body (as it is filled out, `wide` and `deep`), out to `margin` of its surface,
     * square to it. Where the body draws in to its front, out as far as it is a little behind, so that the neck
     * between its rings clears the body too. Gives how far out it was, of the body's surface there.
     */
    function onBody(p, margin) {
      const rel = sub(p, body.at)
      const x = dot(rel, along) / metre
      const [bw0, bh0, lies] = bodyAt(x)
      const [bw1, bh1] = bodyAt(x - 0.008)
      const [bw2, bh2] = bodyAt(x - 0.016)
      const bw = Math.max(bw0, bw1, bw2)
      const bh = Math.max(bh0, bh1, bh2)
      if (bw < 1e-4) return Infinity
      const y = dot(rel, aside) / (metre * wide)
      const z = dot(rel, above) / (metre * deep)
      const dy = y / bw
      const dz = (z - lies) / (bh * (z > lies ? 0.96 : 1.05))
      const q = Math.sqrt(dy * dy + dz * dz)
      if (q >= margin || q < 1e-6) return q
      const out = margin / q
      const y2 = y * out * metre * wide
      const z2 = (lies + (z - lies) * out) * metre * deep
      for (let k = 0; k < 3; k += 1) p[k] = body.at[k] + along[k] * x * metre + aside[k] * y2 + above[k] * z2
      return q
    }
  }

  function poseLegs(drawn, body, m, centre) {
    const trouserPos = trousers.geometry.attributes.position.array
    const footPos = feet.geometry.attributes.position.array
    const talonPos = talons.geometry.attributes.position.array
    SIDES.forEach((side, leg) => {
      const { hip, hock, ball: sole, out } = legJoints(body, side, drawn, m)
      const down = (t) => add(hock, times(sub(sole, hock), t))
      // The trousers: feathered from the hip to below the hock, closed at their hem.
      const hem = down(LEG.bare)
      const thigh = resample([hip, add(hip, times(sub(hock, hip), 0.55)), hock, hem], 2)
      const radii = resample([[0.056], [0.052], [0.036], [0.021]], 2).map(([r]) => r * m)
      const ending = add(hem, times(unit(sub(hem, hock)), 0.006 * m))
      layTube(trouserPos, trousers.starts[leg], TROUSERS.around, [...thigh, ending], [...radii, 0], out, centre, trouserShape)
      gridNormals(trouserPos, trousers.geometry.attributes.normal.array, trousers.starts[leg], TROUSERS.around + 1, TROUSERS.rows, 1, true)
      // The bare shank, from inside the trousers down to the ball of the foot.
      const first = leg * 5
      const shank = [down(LEG.bare - 0.08), down(0.52), down(0.76), sole, add(sole, times(unit(sub(sole, hock)), 0.008 * m))]
      layTube(footPos, feet.starts[first], TARSUS.around, shank, [0.013 * m, 0.0129 * m, 0.0127 * m, 0.0125 * m, 0], out, centre)
      gridNormals(footPos, feet.geometry.attributes.normal.array, feet.starts[first], TARSUS.around + 1, TARSUS.rows, 1, true)
      // The toes, each from the ball of the foot to its tip, and its talon.
      toesOf(sole, drawn.ahead, out, drawn, m).forEach(({ knuckle, tip, end, over }, k) => {
        const across = unit(cross(end, over))
        const toward = (from, to, t) => add(from, times(sub(to, from), t))
        const toe = [toward(sole, knuckle, 0.08), toward(sole, knuckle, 0.55), knuckle, toward(knuckle, tip, 0.5), tip, add(tip, times(end, 0.006 * m))]
        const start = feet.starts[first + 1 + k]
        layTube(footPos, start, TOE.around, toe, [0.0112 * m, 0.0108 * m, 0.0104 * m, 0.0092 * m, 0.0074 * m, 0], across, centre)
        gridNormals(footPos, feet.geometry.attributes.normal.array, start, TOE.around + 1, TOE.rows, 1, true)
        const claw = TALON_SPINE.map(([x, y]) => add(tip, add(times(end, x * m), times(over, y * m))))
        const clawStart = talons.starts[leg * 4 + k]
        layTube(talonPos, clawStart, TALON.around, claw, TALON_SPINE.map(([, , r]) => r * m), across, centre)
        gridNormals(talonPos, talons.geometry.attributes.normal.array, clawStart, TALON.around + 1, TALON.rows, 1, true)
      })
    })
  }

  let faded = false
  function setOpacity(opacity) {
    const fading = opacity < 0.999
    root.visible = opacity > 0.005
    if (fading !== faded) {
      faded = fading
      for (const twin of twins) twin.visible = fading
      for (const surface of surfaces) {
        surface.transparent = fading
        surface.depthWrite = !fading
      }
    }
    for (const surface of surfaces) surface.opacity = fading ? opacity : 1
    // The twins of the parts shown only at times, only while they are.
    if (fading) for (const each of shownAtTimes) twinOf.get(each).visible = each.visible
  }

  /** How far into the night it is shown (0 … 1): its browns that much lighter, its white and gold as bright as by day. */
  function setNight(amount) {
    const night = clamp(amount, 0, 1)
    lift.value = 1 + 4 * night
    whiten.value.set(...WHITE_GAIN[0].map((day, k) => lerp(day, WHITE_GAIN[1][k], night)))
    bill.color.setRGB(...BILL_GOLD[0].map((day, k) => lerp(day, BILL_GOLD[1][k], night)))
  }

  function setShadows(cast, receive) {
    for (const each of meshes) {
      each.castShadow = cast
      each.receiveShadow = receive
    }
  }

  function dispose() {
    for (const geometry of new Set(meshes.map((each) => each.geometry))) geometry.dispose()
    for (const surface of [...surfaces, hidden, hiddenInside]) surface.dispose()
    for (const texture of [featherMap, plumageMap, streakMap, hoodMap, scalesMap]) texture?.dispose()
  }

  const [upper, jaw, mouth] = openBill
  return { root, carried, feet: bare, bill: { shut: shutBill, upper, jaw, mouth }, meshes, pose, setOpacity, setShadows, setNight, dispose }
}
