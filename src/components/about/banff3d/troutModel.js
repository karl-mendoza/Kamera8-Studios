/**
 * The trout of the scene's 3D view, as a model: the drawing's own trout
 * (banffFishModel.js), its body and fins, its skin as the drawing colours it,
 * and how it is posed (in the vertex shader) as the drawing poses its spine.
 * The river's four are seen through the water (Trout.jsx); the one the eagle
 * carries off is out of it, in its talons (createHeldTrout).
 *
 * The model is in lengths of the fish, in three's axes: x forward from where
 * it balances, y up, z to its right. `s` runs along it from the snout (0) to
 * the tips of its tail (1), as in the drawing's model.
 */
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  ShapeUtils,
  SRGBColorSpace,
  Vector2,
} from 'three'
import { TROUT_SHAPE } from '../banffFishModel'
import { LOOK } from '../banffSchool'
import { clamp, smoothstep } from './noise'

const { body: BODY, balance: BALANCE } = TROUT_SHAPE
const BODY_END = BODY[BODY.length - 1][0]
const RAD = Math.PI / 180
/** How its paired fins are held as it hangs in the water (degrees: see the drawing's `scull`). */
const SCULL = 8
/**
 * How far above the water the drawing sees its trout (radians): higher than
 * the lens looks down across the river, so their backs show. Seen from lower
 * than that, a trout is tipped towards us about its middle (troutTipping).
 */
const LOOKING = Math.asin(LOOK)

/** Its colours, as the drawing's in daylight (banffSketch.css); the light of the scene does the rest. */
const COLOURS = {
  back: '#4c5638',
  side: '#b9a878',
  belly: '#efe9d8',
  fin: '#a08a5a',
  flush: '#c9785c',
  spot: '#231f1a',
  iris: '#c9a24a',
}

/* ── its shape ────────────────────────────────────────────────────────── */

/** How the body tapers at s, smoothly through the drawing's rings: half its width, and its reach above the spine and below. */
function girth(s) {
  const n = BODY.length
  let i = 0
  while (i < n - 2 && BODY[i + 1][0] < s) i += 1
  const [p0, p1, p2, p3] = [BODY[Math.max(0, i - 1)], BODY[i], BODY[i + 1], BODY[Math.min(n - 1, i + 2)]]
  const span = p2[0] - p1[0]
  const t = clamp((s - p1[0]) / span, 0, 1)
  const [t2, t3] = [t * t, t * t * t]
  return [1, 2, 3].map((k) => {
    const m1 = ((p2[k] - p0[k]) / (p2[0] - p0[0] || 1)) * span
    const m2 = ((p3[k] - p1[k]) / (p3[0] - p1[0] || 1)) * span
    return Math.max(0.002, (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2)
  })
}

/** A point of its skin at rest: at s, `round` radians from its left side, up over its back. */
function skin(s, round) {
  const [wide, above, under] = girth(s)
  const up = (Math.sin(round) >= 0 ? above : under) * Math.sin(round)
  return [BALANCE - s, up, -wide * Math.cos(round)]
}

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / length, a[1] / length, a[2] / length]
}

/** Which way its skin faces there: square to it along the body and round it. */
const skinNormal = (s, round) => unit(crossed(minus(skin(s + 0.002, round), skin(s - 0.002, round)), minus(skin(s, round + 0.008), skin(s, round - 0.008))))

/** Where the fins are in its skin: past the end of the body. */
const FIN_U = 0.95
const RINGS = 64
const ROUND = 28

/**
 * The trout at rest, all one shape: its body, closed at the snout and at the
 * root of its tail; its tail, dorsal, adipose and anal fins in the plane of
 * the body; and its paired fins, swept back and down from its sides. Each
 * point knows where along the spine it hangs (`along`), to be posed by it.
 */
export function troutGeometry() {
  const positions = []
  const normals = []
  const uvs = []
  const along = []
  const indices = []
  const vertex = (p, n, u, v, s) => {
    positions.push(...p)
    normals.push(...n)
    uvs.push(u, v)
    along.push(s)
    return along.length - 1
  }

  // The body: rings from the snout to the root of the tail, from the middle of the belly round by its left side.
  const first = along.length
  for (let i = 0; i <= RINGS; i += 1) {
    const s = (BODY_END * i) / RINGS
    for (let j = 0; j <= ROUND; j += 1) {
      const round = -Math.PI / 2 + (j / ROUND) * Math.PI * 2
      vertex(skin(s, round), skinNormal(s, round), s, j / ROUND, s)
    }
  }
  const at = (i, j) => first + i * (ROUND + 1) + j
  for (let i = 0; i < RINGS; i += 1) {
    for (let j = 0; j < ROUND; j += 1) indices.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1))
  }
  for (let j = 0; j < ROUND; j += 1) {
    const v = (j + 0.5) / ROUND
    const snout = vertex([BALANCE + 0.006, 0, 0], [1, 0, 0], 0, v, 0)
    indices.push(snout, at(0, j), at(0, j + 1))
    const end = vertex([BALANCE - BODY_END - 0.004, 0, 0], [-1, 0, 0], BODY_END, v, BODY_END)
    indices.push(end, at(RINGS, j + 1), at(RINGS, j))
  }

  /** A flat fin, seen from either side: each face twice, the right way round for each. `tip` says how far out a point is (0 … 1), to be painted darker. */
  const flat = (outline, place, normal, tip, s) => {
    const contour = outline.map(([a, b]) => new Vector2(a, b))
    const front = outline.map((point, k) => vertex(place(point), normal, FIN_U, tip(point), s(point, k)))
    const back = outline.map((point, k) => vertex(place(point), normal.map((value) => -value), FIN_U, tip(point), s(point, k)))
    for (const [a, b, c] of ShapeUtils.triangulateShape(contour, [])) {
      const [pa, pb, pc] = [contour[a], contour[b], contour[c]]
      const ccw = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x) > 0
      if (ccw) indices.push(front[a], front[b], front[c], back[a], back[c], back[b])
      else indices.push(front[a], front[c], front[b], back[a], back[b], back[c])
    }
  }
  // The fins in the plane of the body: `[s, above or below the spine]`, seen as x and y.
  const inPlane = (points, tip) =>
    flat(
      points.map(([s, z]) => [BALANCE - s, z]),
      ([x, y]) => [x, y, 0],
      [0, 0, 1],
      ([x, y]) => clamp(tip(BALANCE - x, y), 0, 1),
      ([x]) => BALANCE - x,
    )
  const reach = (points) => {
    const heights = points.map(([, z]) => Math.abs(z))
    const [low, high] = [Math.min(...heights), Math.max(...heights)]
    return (s, z) => (Math.abs(z) - low) / (high - low || 1)
  }
  inPlane(TROUT_SHAPE.tail, (s) => (s - 0.845) / 0.155)
  inPlane(TROUT_SHAPE.dorsal, reach(TROUT_SHAPE.dorsal))
  inPlane(TROUT_SHAPE.adipose, reach(TROUT_SHAPE.adipose))
  inPlane(TROUT_SHAPE.anal, reach(TROUT_SHAPE.anal))

  // The paired fins, on either side, as the drawing holds them (its `paddle`), in its axes (x forward, y to its left, z up).
  const OUTLINE = [[-0.06, 0.3], [0.45, 0.62], [0.9, 0.56], [1, 0.1], [0.86, -0.5], [0.4, -0.45], [-0.06, -0.3]]
  for (const fin of [TROUT_SHAPE.pectoral, TROUT_SHAPE.pelvic]) {
    for (const side of [1, -1]) {
      const round = (side > 0 ? fin.at : 180 - fin.at) * RAD
      const [wide, above, under] = girth(fin.s)
      const root = [BALANCE - fin.s, wide * Math.cos(round) * 0.94, (Math.sin(round) >= 0 ? above : under) * Math.sin(round) * 0.94]
      const b = (fin.back - SCULL) * RAD
      const d = (fin.down - SCULL * 0.35) * RAD
      const way = [-Math.sin(b), side * Math.cos(b) * Math.cos(d), -Math.cos(b) * Math.sin(d)]
      const across = [Math.cos(b) * 0.8, side * Math.sin(b) * 0.35, -0.5 * Math.sin(b)]
      const toThree = ([x, y, z]) => [x, z, -y]
      flat(
        OUTLINE,
        ([t, w]) => toThree([0, 1, 2].map((k) => root[k] + way[k] * fin.long * t + across[k] * fin.broad * w)),
        toThree(unit(crossed(way, across))),
        ([t]) => clamp(t, 0, 1),
        () => fin.s,
      )
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(along), 1))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  // Bent and swimming, it reaches a little past where it lies at rest.
  geometry.boundingSphere.radius *= 1.3
  return geometry
}

/* ── its skin ─────────────────────────────────────────────────────────── */

const SKIN = { width: 256, height: 128 }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/**
 * Its skin, laid out flat as the drawing colours it: along it (`u`, its s; the
 * fins past the end of the body) and round it (`v`, from the middle of its
 * belly up its left side, over its back and down its right). Pale tan along
 * its sides, cream beneath, the rose flush along its middle, dark olive over
 * its back; its spots and specks, the lines of its gill cover and mouth, the
 * lateral line, and its golden eye; each on both sides.
 */
export function troutSkin() {
  const { width, height } = SKIN
  const data = new Uint8Array(width * height * 4)
  const colour = Object.fromEntries(Object.entries(COLOURS).map(([key, hex]) => [key, rgb(hex)]))
  /** Lay a colour over a texel, so strongly. */
  const over = (i, j, c, strength) => {
    if (strength <= 0.002 || i < 0 || i >= width) return
    const at = ((((j % height) + height) % height) * width + i) * 4
    const k = Math.min(1, strength)
    for (let n = 0; n < 3; n += 1) data[at + n] = Math.round(data[at + n] + (c[n] - data[at + n]) * k)
  }

  // Its bands: by how far above its side each point is (degrees: up its back, down its belly).
  for (let j = 0; j < height; j += 1) {
    const rise = Math.asin(Math.sin(-Math.PI / 2 + ((j + 0.5) / height) * Math.PI * 2)) / RAD
    for (let i = 0; i < width; i += 1) {
      const s = (i + 0.5) / width
      const at = (j * width + i) * 4
      data[at + 3] = 255
      if (s >= 0.9) {
        // The fins: darker out to their edges.
        const shade = 1 - 0.28 * smoothstep(0.35, 1, j / (height - 1))
        for (let n = 0; n < 3; n += 1) data[at + n] = Math.round(colour.fin[n] * shade)
        continue
      }
      data.set(colour.side, at)
      over(i, j, colour.belly, 0.85 * (1 - smoothstep(-38, -26, rise)))
      over(i, j, colour.flush, 0.42 * smoothstep(-14, -4, rise) * (1 - smoothstep(8, 18, rise)) * smoothstep(0.165, 0.205, s) * (1 - smoothstep(0.79, 0.83, s)))
      over(i, j, colour.back, 0.6 * smoothstep(19, 29, rise))
      over(i, j, colour.back, 0.6 * smoothstep(51, 61, rise) * smoothstep(0.04, 0.08, s))
    }
  }

  // Lengths of the fish a texel spans, along it and round it (round it, by its girth there).
  const alongTexel = 1 / width
  const roundTexel = (s) => {
    const [wide, above, under] = girth(s)
    return (Math.PI * 2 * ((wide + (above + under) / 2) / 2)) / height
  }
  const texelOf = (s, round) => [s * width - 0.5, ((round + Math.PI / 2) / (Math.PI * 2)) * height - 0.5]
  const sides = (degrees) => [degrees * RAD, (180 - degrees) * RAD]

  /** A round dot on both sides, `radius` in lengths of the fish. */
  const dot = (s, degrees, radius, c, strength) => {
    const across = roundTexel(s)
    for (const round of sides(degrees)) {
      const [ci, cj] = texelOf(s, round)
      const [ri, rj] = [Math.ceil(radius / alongTexel) + 1, Math.ceil(radius / across) + 1]
      for (let i = Math.floor(ci - ri); i <= Math.ceil(ci + ri); i += 1) {
        for (let j = Math.floor(cj - rj); j <= Math.ceil(cj + rj); j += 1) {
          const d = Math.hypot((i - ci) * alongTexel, (j - cj) * across)
          over(i, j, c, strength * (1 - smoothstep(radius - 0.6 * alongTexel, radius + 0.6 * alongTexel, d)))
        }
      }
    }
  }

  /** A line through points `[s, degrees]` on both sides, `half` its width in lengths. */
  const line = (points, half, c, strength) => {
    for (const side of [0, 1]) {
      const path = points.map(([s, degrees]) => [s, sides(degrees)[side]])
      for (let k = 0; k < path.length - 1; k += 1) {
        const [[s0, r0], [s1, r1]] = [path[k], path[k + 1]]
        const across = roundTexel((s0 + s1) / 2)
        const [i0, j0] = texelOf(s0, r0)
        const [i1, j1] = texelOf(s1, r1)
        const margin = Math.ceil(half / Math.min(alongTexel, across)) + 2
        // In lengths, from the segment's start.
        const [dx, dy] = [(i1 - i0) * alongTexel, (j1 - j0) * across]
        const long = dx * dx + dy * dy || 1
        for (let i = Math.floor(Math.min(i0, i1)) - margin; i <= Math.ceil(Math.max(i0, i1)) + margin; i += 1) {
          for (let j = Math.floor(Math.min(j0, j1)) - margin; j <= Math.ceil(Math.max(j0, j1)) + margin; j += 1) {
            const [px, py] = [(i - i0) * alongTexel, (j - j0) * across]
            const t = clamp((px * dx + py * dy) / long, 0, 1)
            const d = Math.hypot(px - t * dx, py - t * dy)
            over(i, j, c, strength * (1 - smoothstep(half - 0.6 * alongTexel, half + 0.6 * alongTexel, d)))
          }
        }
      }
    }
  }

  // Its spots, then its specks (the drawing's dots, by their stroke: 0.0165 and 0.0105 of its length across).
  for (const [s, degrees, size] of TROUT_SHAPE.spots) dot(s, degrees, size === 1 ? 0.00825 : 0.00525, colour.spot, size === 1 ? 0.8 : 0.75)
  line(TROUT_SHAPE.gill, 0.0035, colour.spot, 0.6)
  line(TROUT_SHAPE.mouth, 0.0035, colour.spot, 0.6)
  line(TROUT_SHAPE.lateral, 0.0025, colour.spot, 0.25)
  // Its eye: golden, ringed dark, its pupil black.
  const [eyeS, eyeDegrees] = TROUT_SHAPE.eye
  dot(eyeS, eyeDegrees, 0.0178, colour.spot, 0.7)
  dot(eyeS, eyeDegrees, 0.0155, colour.iris, 1)
  dot(eyeS, eyeDegrees, 0.009, colour.spot, 1)

  const texture = new DataTexture(data, width, height)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/* ── how it is seen ───────────────────────────────────────────────────── */

/** Posing it: the drawing's spine (poseSpine in banffFishModel.js), bent to its left by `troutBend` from snout to tail and swung by the wave down it. */
export const POSED = /* glsl */ `
attribute float along;
uniform float troutBend;
uniform float troutPhase;
uniform float troutAmp;
uniform float troutSway;
uniform float troutTime;
uniform float troutSag;
varying vec3 vTroutWorld;
const float TROUT_BALANCE = ${BALANCE.toFixed(4)};
const float TROUT_WAVE = ${TROUT_SHAPE.wavelength.toFixed(4)};
const float TROUT_LOOKING = ${LOOKING.toFixed(4)};
// Seen from lower over the water than the drawing sees its trout, the turn that tips it towards us about its middle
// (about the level line across our sight) so that it is seen as the drawing sees it; seen from higher, none. Out of
// the water (in the eagle's talons), never.
mat3 troutTipping() {
#ifndef TROUT_TIPPED
  return mat3(1.0);
#else
  vec3 sight = modelMatrix[3].xyz - cameraPosition;
  float level = max(length(sight.xz), 1e-4);
  float tip = max(0.0, TROUT_LOOKING - atan(-sight.y, level));
  vec3 k = normalize(transpose(mat3(modelMatrix)) * vec3(-sight.z, 0.0, sight.x));
  float c = cos(tip);
  float n = sin(tip);
  float t = 1.0 - c;
  return mat3(
    t * k.x * k.x + c, t * k.x * k.y + n * k.z, t * k.x * k.z - n * k.y,
    t * k.x * k.y - n * k.z, t * k.y * k.y + c, t * k.y * k.z + n * k.x,
    t * k.x * k.z + n * k.y, t * k.y * k.z - n * k.x, t * k.z * k.z + c
  );
#endif
}
// How far the wave swings the body at s, as the drawing's \`swing\`.
float troutSwing(float s) { return 0.02 - 0.0825 * s + 0.1625 * s * s; }
// The spine at s: where it is (forward and to its left, from where it balances) and which way it heads there.
vec3 troutSpine(float s) {
  float t = TROUT_BALANCE - s;
  float angle = troutBend * t;
  vec2 at = abs(troutBend) < 1e-3 ? vec2(t, 0.5 * troutBend * t * t) : vec2(sin(angle), 1.0 - cos(angle)) / troutBend;
  float aside = troutAmp * troutSwing(s) * sin(6.2831853 * (s / TROUT_WAVE - troutPhase));
  return vec3(at + vec2(-sin(angle), cos(angle)) * aside, angle);
}
vec3 troutBent(vec3 p, float s) {
  vec3 spine = troutSpine(s);
  float c = cos(spine.z);
  float n = sin(spine.z);
  vec3 offset = p - vec3(TROUT_BALANCE - s, 0.0, 0.0);
  vec2 level = spine.xy + vec2(c, n) * offset.x + vec2(-n, c) * -offset.z;
  vec3 bent = vec3(level.x, offset.y, -level.y);
  // Held out of the water, its ends hang below its middle.
  bent.y -= troutSag * (s - TROUT_BALANCE) * (s - TROUT_BALANCE);
  // Seen through the rippling water, it wavers a little: the more, the deeper it is.
  bent.xz += troutSway * vec2(sin(bent.z * 9.0 + troutTime * 2.3), sin(bent.x * 7.0 + troutTime * 1.7));
  return bent;
}
vec3 troutTurned(vec3 v, float s) {
  float angle = troutBend * (TROUT_BALANCE - s);
  float c = cos(angle);
  float n = sin(angle);
  vec2 level = vec2(c * v.x + n * v.z, n * v.x - c * v.z);
  return vec3(level.x, v.y, -level.y);
}
`

/* ── the one it catches ───────────────────────────────────────────────── */

/**
 * The trout in the eagle's talons, out of the water: wet and glossy, posed as
 * the drawing poses the one its eagle carries (drawCatch in banffHunt.js:
 * its frame, its bend and sag, the beat of its tail). In the drawing's world
 * (X across, Y up, Z away, as the eagle's rig is: see eagleRig.js), from
 * `centre`, where the eagle is.
 */
export function createHeldTrout() {
  const geometry = troutGeometry()
  const skinMap = troutSkin()
  const uniforms = {
    troutBend: { value: 0 },
    troutPhase: { value: 0 },
    troutAmp: { value: 0.8 },
    troutSway: { value: 0 },
    troutTime: { value: 0 },
    troutSag: { value: 0 },
  }
  const material = new MeshStandardMaterial({ map: skinMap, roughness: 0.3, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${POSED}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = troutTurned(normal, along);\n#ifdef USE_TANGENT\n  vec3 objectTangent = vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = troutBent(position, along);')
  }
  material.customProgramCacheKey = () => 'banff-trout-held'
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  const root = new Group()
  root.matrixAutoUpdate = false
  root.add(mesh)
  return {
    root,
    mesh,
    /** Pose it as the drawing has it (`pose` from drawCatch). Its model's x is forward, y up and z to its right. */
    pose({ frame, bend, sag, phase, amp }, centre) {
      const { at, f, l, u } = frame
      root.matrix.set(
        f[0], u[0], -l[0], at[0] - centre[0],
        f[1], u[1], -l[1], at[1] - centre[1],
        f[2], u[2], -l[2], at[2] - centre[2],
        0, 0, 0, 1,
      )
      root.matrixWorldNeedsUpdate = true
      uniforms.troutBend.value = bend
      uniforms.troutSag.value = sag
      uniforms.troutPhase.value = phase
      uniforms.troutAmp.value = amp
    },
    dispose() {
      geometry.dispose()
      skinMap.dispose()
      material.dispose()
    },
  }
}
