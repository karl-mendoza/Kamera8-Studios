/**
 * Shapes for the Weddings scene's people in 3D (weddingCast.js): smooth
 * solids made in metres about a person standing on their own origin, x across
 * (as the drawing has it, to our right), y up, z towards us; each painted
 * with its own colour and finish (how rough), so a whole person can be drawn
 * at once. A person is built in pieces (`figure`): their body, and each part
 * that moves on its own (an arm waving a bouquet, a veil lifting), about the
 * point it turns on, as the drawing has them.
 */
import { BufferGeometry, Color, Euler, Float32BufferAttribute, LatheGeometry, Matrix4, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const UP = new Vector3(0, 1, 0)

/** Only where each vertex is, its seams closed (so it shades smoothly all round): the rest is worked out or painted on (`paint`). */
function bare(geometry) {
  for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name)
  return mergeVertices(geometry, 1e-6)
}

/** Each vertex of `geometry` painted `colour` (linear), with a finish: `rough` (0 … 1). */
export function paint(geometry, colour, rough = 0.8, shade = null) {
  const count = geometry.getAttribute('position').count
  const colours = new Float32Array(count * 3)
  const finish = new Float32Array(count).fill(rough)
  const position = geometry.getAttribute('position')
  for (let index = 0; index < count; index += 1) {
    // `shade` darkens or lightens a vertex by where it is (folds, the underside of a brim).
    const k = shade ? shade(position.getX(index), position.getY(index), position.getZ(index)) : 1
    colours[index * 3] = colour.r * k
    colours[index * 3 + 1] = colour.g * k
    colours[index * 3 + 2] = colour.b * k
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3))
  geometry.setAttribute('rough', new Float32BufferAttribute(finish, 1))
  return geometry
}

/** An ellipsoid about `centre`, `radii` across, up and through, turned by `turn` (radians about x, y, z). */
export function ellipsoid(centre, radii, { detail = [18, 12], turn = null, cut = null } = {}) {
  const geometry = bare(new SphereGeometry(1, detail[0], detail[1]))
  geometry.scale(...radii)
  if (cut !== null) {
    // Flattened below `cut` (as a shoe's sole is), in its own frame.
    const position = geometry.getAttribute('position')
    for (let index = 0; index < position.count; index += 1) position.setY(index, Math.max(cut, position.getY(index)))
  }
  if (turn) geometry.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...turn)))
  geometry.translate(...centre)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * A limb from `a` to `b` (points), `ra` thick at `a` and `rb` at `b`, its ends
 * rounded, so limbs meeting at a joint stay whole as it bends. `flat` squashes
 * it across its bend (a hand, a sleeve's cuff).
 */
export function limb(a, b, ra, rb, { sides = 12, flat = 1 } = {}) {
  const from = new Vector3(...a)
  const to = new Vector3(...b)
  const length = from.distanceTo(to)
  const profile = []
  const rings = 5
  // The rounded end at the start, the taper, the rounded end at the end.
  for (let k = 0; k <= rings; k += 1) {
    const t = (k / rings) * (Math.PI / 2)
    profile.push(new Vector2(Math.sin(t) * ra, -Math.cos(t) * ra))
  }
  for (let k = 0; k <= rings; k += 1) {
    const t = (k / rings) * (Math.PI / 2)
    profile.push(new Vector2(Math.cos(t) * rb, length + Math.sin(t) * rb))
  }
  profile[0].x = 0
  profile[profile.length - 1].x = 0
  const geometry = bare(new LatheGeometry(profile, sides))
  geometry.scale(1, 1, flat)
  const direction = to.clone().sub(from).normalize()
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction))
  geometry.translate(from.x, from.y, from.z)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * A surface `cols` × `rows` from `at(u, v)` (each 0 … 1) to a point; closed
 * round in u if `round`; seen from both sides if `both` (a veil, a ribbon of
 * tulle), its other side a hair's breadth behind.
 */
export function surface(cols, rows, at, { round = false, both = false, thickness = 0.002 } = {}) {
  const across = round ? cols : cols + 1
  const positions = []
  for (let c = 0; c < across; c += 1) {
    for (let r = 0; r <= rows; r += 1) positions.push(...at(c / cols, r / rows))
  }
  const index = []
  for (let c = 0; c < cols; c += 1) {
    const next = round ? (c + 1) % cols : c + 1
    for (let r = 0; r < rows; r += 1) {
      const a = c * (rows + 1) + r
      const b = next * (rows + 1) + r
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  let geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  if (both) {
    const back = geometry.clone()
    const normal = back.getAttribute('normal')
    const position = back.getAttribute('position')
    for (let k = 0; k < position.count; k += 1) {
      position.setXYZ(k, position.getX(k) - normal.getX(k) * thickness, position.getY(k) - normal.getY(k) * thickness, position.getZ(k) - normal.getZ(k) * thickness)
      normal.setXYZ(k, -normal.getX(k), -normal.getY(k), -normal.getZ(k))
    }
    const flipped = []
    const order = back.getIndex().array
    for (let k = 0; k < order.length; k += 3) flipped.push(order[k], order[k + 2], order[k + 1])
    back.setIndex(flipped)
    geometry = mergeGeometries([geometry, back])
  }
  return geometry
}

/**
 * A body of rings up its height (a torso, a skirt, a leg): each ring at `y`,
 * centred at `x`, `z`, `rx` across and `rz` through; `shape(angle, ring)`
 * swells or narrows it round about (folds, a bust); closed at the ends.
 */
export function loft(rings, { sides = 24, shape = null, caps = [true, true] } = {}) {
  const at = (u, v) => {
    const ring = rings[Math.round(v * (rings.length - 1))]
    const angle = u * Math.PI * 2
    const k = shape ? shape(angle, ring, v) : 1
    return [(ring.x ?? 0) + Math.sin(angle) * ring.rx * k, ring.y, (ring.z ?? 0) + Math.cos(angle) * ring.rz * k]
  }
  let geometry = surface(sides, rings.length - 1, at, { round: true })
  // Caps: a fan to the middle of each end ring.
  const ends = []
  for (const [end, closed] of [[0, caps[0]], [rings.length - 1, caps[1]]]) {
    if (!closed) continue
    const ring = rings[end]
    const points = []
    for (let k = 0; k < sides; k += 1) points.push(at(k / sides, end / (rings.length - 1)))
    const positions = [(ring.x ?? 0), ring.y, (ring.z ?? 0), ...points.flat()]
    const index = []
    for (let k = 0; k < sides; k += 1) {
      const a = 1 + k
      const b = 1 + ((k + 1) % sides)
      if (end === 0) index.push(0, b, a)
      else index.push(0, a, b)
    }
    const cap = new BufferGeometry()
    cap.setAttribute('position', new Float32BufferAttribute(positions, 3))
    cap.setIndex(index)
    cap.computeVertexNormals()
    ends.push(cap)
  }
  if (ends.length) geometry = mergeGeometries([geometry, ...ends])
  return geometry
}

/** A turned shape (a hat's crown, a lantern's roof) from a profile of [radius, height], squashed through by `depth`. */
export function turned(profile, { sides = 24, depth = 1, at = [0, 0, 0] } = {}) {
  const geometry = bare(new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides))
  geometry.scale(1, 1, depth)
  geometry.translate(...at)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * One person, or one thing, in pieces: what is added goes to its body, or,
 * inside `part(id, pivot, draw)`, to a part that turns on its own about
 * `pivot`. `finish()` gives each piece as one geometry, the parts' about their
 * pivots.
 */
export function figure() {
  const pieces = new Map([['body', { pivot: [0, 0, 0], list: [] }]])
  let current = pieces.get('body')
  const api = {
    add(geometry, colour, rough = 0.8, shade = null) {
      current.list.push(paint(geometry, colour, rough, shade))
      return api
    },
    part(id, pivot, draw, extra = {}) {
      const outer = current
      current = { pivot, list: [], parent: outer === pieces.get('body') ? null : [...pieces.entries()].find(([, value]) => value === outer)?.[0], ...extra }
      pieces.set(id, current)
      draw()
      current = outer
      return api
    },
    finish() {
      const out = new Map()
      for (const [id, piece] of pieces) {
        if (!piece.list.length) continue
        const geometry = mergeGeometries(piece.list)
        for (const item of piece.list) item.dispose()
        if (id !== 'body') geometry.translate(-piece.pivot[0], -piece.pivot[1], -piece.pivot[2])
        geometry.computeBoundingSphere()
        out.set(id, { ...piece, list: undefined, geometry })
      }
      return out
    },
  }
  return api
}

export const colour = (hex) => new Color(hex)
