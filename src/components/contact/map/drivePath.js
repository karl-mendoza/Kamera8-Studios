import { Cartesian3 } from 'cesium'

/**
 * The van's way along the roads on the Contact map: smooth bends instead of the recorded road's corners, and a
 * steady speed with a gentle pull-away and arrival.
 *
 * The roads are stored simplified to within 30 m (see scripts/map-roads.js), so each is a chain of straight
 * pieces. Each corner is cut by a curve that leaves one piece and joins the next along their own direction, as
 * wide as the pieces allow while staying within that same 30 m of the corner. Where the road doubles back, the
 * van drives to the corner itself, stops and turns round there (see driveDistance).
 */

const V = Cartesian3
const point = () => new Cartesian3()
// How far a bend may be off its curve before it is split into more points (metres): smooth even close up.
const FLATNESS = 0.5
// How far the curve may stray from the recorded road at a corner (metres): the roads' own tolerance.
const TOLERANCE = 30
// A corner sharper than 130°, where the road doubles back (as where a trip turns round at a place), is taken
// as a vehicle takes it: slowing to a stop, turning, and pulling away. Such turns closer than STOP_GAP metres
// to each other or to the trip's ends make no extra stop.
const HAIRPIN = Math.cos((130 * Math.PI) / 180)
const STOP_GAP = 60

/** A path: its points with the distance to each from the start, in metres. */
export function measured(points) {
  const cum = [0]
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + V.distance(points[i - 1], points[i]))
  return { points, cum, length: cum[cum.length - 1] }
}

/** The index of the piece of `distances` that holds `distance`. */
function segmentAt(distances, distance) {
  let low = 0
  let high = distances.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (distances[middle] <= distance) low = middle
    else high = middle
  }
  return low
}

/** The point `distance` metres along a path (its ends beyond them). */
export function pointAt(path, distance, result = point()) {
  if (distance <= 0 || path.points.length < 2) return V.clone(path.points[0], result)
  if (distance >= path.length) return V.clone(path.points[path.points.length - 1], result)
  const i = segmentAt(path.cum, distance)
  const span = path.cum[i + 1] - path.cum[i]
  return V.lerp(path.points[i], path.points[i + 1], span > 0 ? (distance - path.cum[i]) / span : 0, result)
}

// Sample the same Cartesian position that the SUV renders. Include vertices passed between
// frames in the odometer, so a slow frame spanning a bend never measures a shortcut.
export function createDriveSession(path) {
  const position = V.clone(path.points[0])
  let nextVertex = 1
  const session = {
    position, elapsed: 0, metres: 0, progress: 0,
    /** Place the van at a distance along the route and sync its clock to the same simulated speed. */
    moveTo(distance) {
      const target = Math.max(0, Math.min(path.length, Number.isFinite(distance) ? distance : session.progress))
      let low = 0
      let high = path.duration
      for (let i = 0; i < 32; i++) {
        const middle = (low + high) / 2
        if (driveDistance(path, middle) < target) low = middle
        else high = middle
      }
      session.elapsed = target >= path.length ? path.duration : target <= 0 ? 0 : (low + high) / 2
      session.progress = target
      session.metres = target
      nextVertex = 1
      while (nextVertex < path.points.length && path.cum[nextVertex] <= target) nextVertex++
      pointAt(path, target, position)
      return { elapsed: session.elapsed, metres: session.metres, progress: session.progress }
    },
    advance(seconds) {
      session.elapsed = Math.min(path.duration, session.elapsed + Math.max(0, seconds))
      session.progress = driveDistance(path, session.elapsed)
      let step = 0
      while (nextVertex < path.points.length && path.cum[nextVertex] <= session.progress) {
        const next = path.points[nextVertex++]
        step += V.distance(position, next)
        V.clone(next, position)
      }
      pointAt(path, session.progress, sample)
      step += V.distance(position, sample)
      V.clone(sample, position)
      session.metres += step
      return step
    },
  }
  const sample = point()
  return session
}

/** Adds points along a cubic curve to `out`, only as many as its bend needs: a straight one adds just its end. */
function flatten(a, b, c, d, out, depth = 0) {
  const chord = V.subtract(d, a, point())
  const length = V.magnitude(chord)
  if (length > 0.001) V.divideByScalar(chord, length, chord)
  const offset = (p) => V.magnitude(V.cross(V.subtract(p, a, point()), chord, point()))
  if (depth === 9 || length < 0.001 || Math.max(offset(b), offset(c)) <= FLATNESS) {
    out.push(d)
    return
  }
  const ab = V.midpoint(a, b, point())
  const bc = V.midpoint(b, c, point())
  const cd = V.midpoint(c, d, point())
  const left = V.midpoint(ab, bc, point())
  const right = V.midpoint(bc, cd, point())
  const middle = V.midpoint(left, right, point())
  flatten(a, ab, left, middle, out, depth + 1)
  flatten(middle, right, cd, d, out, depth + 1)
}

/**
 * A smooth path along the road's points, starting from `start` (where the van stands, if it is already on the
 * way), and the distances along it where the van stops to turn round (`stops`). Besides the path, it keeps how
 * far along the recorded road each corner is, so a distance on the curve can be turned back into one on the
 * road (see roadDistanceAt).
 */
export function drivePath(roadPoints, start = roadPoints[0]) {
  const knots = roadPoints.filter((p, i) => !i || V.distance(p, roadPoints[i - 1]) > 0.001)
  const road = measured(knots)
  knots[0] = start
  const edges = []
  for (let i = 1; i < knots.length; i++) {
    const direction = V.subtract(knots[i], knots[i - 1], point())
    const length = V.magnitude(direction)
    edges.push({ length, direction: V.divideByScalar(direction, Math.max(length, 0.001), direction) })
  }
  const points = [knots[0]]
  // The index of the point standing for each corner: the middle of its curve, or the corner itself.
  const corners = [0]
  const stopsAt = []
  for (let i = 1; i < knots.length - 1; i++) {
    const before = edges[i - 1]
    const after = edges[i]
    const turn = V.dot(before.direction, after.direction)
    const corner = knots[i]
    if (turn <= HAIRPIN) stopsAt.push(i)
    // Half the gap between the two directions: the curve's middle is half that times its reach from the corner.
    const half = V.distance(before.direction, after.direction) / 4
    const reach = turn <= HAIRPIN || half < 1e-6 ? 0 : Math.min(before.length / 2, after.length / 2, TOLERANCE / half)
    if (reach < 0.01) {
      points.push(corner)
      corners.push(points.length - 1)
      continue
    }
    // A parabola from `reach` before the corner to `reach` after it, aimed at the corner: tangent to both
    // pieces, so the van turns in and out of the bend without a kink. Drawn in two halves, to mark its middle.
    const enter = V.subtract(corner, V.multiplyByScalar(before.direction, reach, point()), point())
    const leave = V.add(corner, V.multiplyByScalar(after.direction, reach, point()), point())
    const towardEnter = V.midpoint(enter, corner, point())
    const towardLeave = V.midpoint(corner, leave, point())
    const middle = V.midpoint(towardEnter, towardLeave, point())
    points.push(enter)
    const cubic = (a, control, d) => flatten(a, V.lerp(a, control, 2 / 3, point()), V.lerp(d, control, 2 / 3, point()), d, points)
    cubic(enter, towardEnter, middle)
    corners.push(points.length - 1)
    cubic(middle, towardLeave, leave)
  }
  if (knots.length > 1) points.push(knots[knots.length - 1])
  corners.push(points.length - 1)
  const path = measured(points)
  const stops = []
  for (const i of stopsAt) {
    const at = path.cum[corners[i]]
    if (at > STOP_GAP && at < path.length - STOP_GAP && !(at - stops[stops.length - 1] <= STOP_GAP)) stops.push(at)
  }
  return { ...path, knotDistances: corners.map((i) => path.cum[i]), roadDistances: road.cum, stops }
}

/** How far along the recorded road a point `distance` metres along the smooth path is. */
export function roadDistanceAt(path, distance) {
  const { knotDistances, roadDistances } = path
  if (distance <= 0 || knotDistances.length < 2) return 0
  if (distance >= path.length) return roadDistances[roadDistances.length - 1]
  const i = segmentAt(knotDistances, distance)
  const span = knotDistances[i + 1] - knotDistances[i]
  const t = span > 0 ? (distance - knotDistances[i]) / span : 0
  return roadDistances[i] + t * (roadDistances[i + 1] - roadDistances[i])
}

/** Seconds the van takes to reach cruising speed, and to slow to a stop, on a trip lasting `duration`. */
export const rampSeconds = (duration) => Math.min(1.1, Math.max(0.45, duration * 0.22), duration / 2)

/** Metres into a stretch of `length` driven in `duration` seconds, `ramp` seconds to pull away and to stop. */
function glide(length, duration, ramp, t) {
  if (!(duration > 0)) return length
  const at = Math.max(0, Math.min(duration, t))
  const ramped = (s) => (s - (ramp / Math.PI) * Math.sin((Math.PI * s) / ramp)) / 2
  const speed = length / (duration - ramp)
  if (at < ramp) return speed * ramped(at)
  if (duration - at < ramp) return length - speed * ramped(duration - at)
  return speed * (at - ramp / 2)
}

/**
 * How far the van has driven `elapsed` seconds into a trip of `path.length` metres lasting `path.duration`:
 * a steady cruising speed, reached and shed smoothly (half a cosine) at each end, so it never lurches. Where
 * the road doubles back (`path.stops`), it slows to a stop and pulls away again the same way.
 */
export function driveDistance(path, elapsed) {
  const { duration, length } = path
  if (!(duration > 0) || !length || elapsed >= duration) return length
  const stops = path.stops ?? []
  const stretches = stops.length + 1
  const ramp = Math.min(rampSeconds(duration), duration / (2 * stretches))
  // Every stretch takes its length at the cruising speed, plus one ramp's time: together, the whole trip.
  const cruise = length / (duration - stretches * ramp)
  let from = 0
  let start = 0
  for (let i = 0; i < stretches; i++) {
    const to = i < stops.length ? stops[i] : length
    const time = (to - from) / cruise + ramp
    if (elapsed < start + time || i === stops.length) return from + glide(to - from, time, Math.min(ramp, time / 2), elapsed - start)
    from = to
    start += time
  }
  return length
}
