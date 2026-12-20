/**
 * Builds src/components/contact/map/roads.js: the roads the Contact map's van drives between every two places.
 *
 *   npm run map:roads            fetch the pairs that are missing (after adding a place to places.js)
 *   npm run map:roads -- --all   fetch every pair again
 *
 * Routes come from the public OSRM demo server, which routes over OpenStreetMap data (© OpenStreetMap
 * contributors, ODbL: the map shows that credit). Its usage policy asks for at most one request a second
 * and a user agent of our own, so the site never asks it at runtime: this script runs once, by hand.
 * Each road is simplified to within TOLERANCE metres and stored as an encoded polyline (precision 5).
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PLACES } from '../src/components/contact/map/places.js'
import { roadKey } from '../src/components/contact/map/roadPaths.js'

const OUT = fileURLToPath(new URL('../src/components/contact/map/roads.js', import.meta.url))
const ESTIMATES = new URL('../src/components/contact/map/routeEstimates.json', import.meta.url)
const SERVER = process.env.OSRM_URL || 'https://router.project-osrm.org'
const TOLERANCE = 30
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Douglas–Peucker on [lat, lon] points, measured in metres on a local flat projection. */
function simplify(points, tolerance) {
  const lat0 = (points[0][0] * Math.PI) / 180
  const xy = points.map(([lat, lon]) => [lon * 111320 * Math.cos(lat0), lat * 110540])
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    const [ax, ay] = xy[first]
    const [bx, by] = xy[last]
    const dx = bx - ax
    const dy = by - ay
    const span = dx * dx + dy * dy
    let worst = -1
    let index = -1
    for (let i = first + 1; i < last; i++) {
      const [px, py] = xy[i]
      const t = span ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / span)) : 0
      const distance = Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
      if (distance > worst) {
        worst = distance
        index = i
      }
    }
    if (worst > tolerance) {
      keep[index] = 1
      stack.push([first, index], [index, last])
    }
  }
  return points.filter((_, i) => keep[i])
}

function encodeValue(value) {
  let rest = value < 0 ? ~(value << 1) : value << 1
  let text = ''
  while (rest >= 0x20) {
    text += String.fromCharCode((0x20 | (rest & 0x1f)) + 63)
    rest >>= 5
  }
  return text + String.fromCharCode(rest + 63)
}

/** Google's encoded polyline format, precision 5 (about a metre). */
function encode(points) {
  let lastLat = 0
  let lastLon = 0
  let text = ''
  for (const [lat, lon] of points) {
    const la = Math.round(lat * 1e5)
    const lo = Math.round(lon * 1e5)
    text += encodeValue(la - lastLat) + encodeValue(lo - lastLon)
    lastLat = la
    lastLon = lo
  }
  return text
}

async function route(from, to) {
  const url = `${SERVER}/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'route-precompute-script/1.0' } })
      const body = await response.json()
      if (body.code !== 'Ok' || !body.routes?.length) throw new Error(body.message || body.code)
      return body.routes[0]
    } catch (error) {
      if (attempt >= 3) throw new Error(`No road from ${from.id} to ${to.id}: ${error.message}`)
      await wait(2000 * attempt)
    }
  }
}

let roads = {}
if (!process.argv.includes('--all')) {
  try {
    roads = { ...(await import('../src/components/contact/map/roads.js')).ROADS }
  } catch {
    roads = {}
  }
}

const wanted = []
PLACES.forEach((a, i) => PLACES.slice(i + 1).forEach((b) => wanted.push([a, b].sort((x, y) => x.id.localeCompare(y.id)))))
const missing = wanted.filter(([a, b]) => !roads[roadKey(a.id, b.id)])
console.log(`${wanted.length} pairs of places, ${missing.length} to fetch from ${SERVER}`)

for (const [a, b] of missing) {
  const found = await route(a, b)
  const points = simplify(found.geometry.coordinates.map(([lon, lat]) => [lat, lon]), TOLERANCE)
  roads[roadKey(a.id, b.id)] = encode(points)
  console.log(`  ${a.id} → ${b.id}: ${(found.distance / 1000).toFixed(0)} km, ${found.geometry.coordinates.length} → ${points.length} points`)
  await wait(1100)
}

// Keep only pairs of places that still exist.
// One table request covers both directions, including one-way streets at either end.
const coordinates = PLACES.map(({ lon, lat }) => [lon, lat].join(',')).join(';')
const tableResponse = await fetch(`${SERVER}/table/v1/driving/${coordinates}?annotations=distance,duration&skip_waypoints=true`, {
  headers: { 'User-Agent': 'route-precompute-script/1.0' },
  signal: AbortSignal.timeout(30000),
})
if (!tableResponse.ok) throw new Error(`Routing table request failed: ${tableResponse.status}`)
const table = await tableResponse.json()
if (table.code !== 'Ok') throw new Error(table.message || table.code)
const estimates = {}
for (const [i, from] of PLACES.entries()) {
  estimates[from.id] = {}
  for (const [j, to] of PLACES.entries()) {
    if (i === j) continue
    const metres = table.distances?.[i]?.[j]
    const seconds = table.durations?.[i]?.[j]
    if (!(metres > 0 && seconds > 0)) throw new Error(`Missing estimate for ${from.id} to ${to.id}`)
    estimates[from.id][to.id] = { metres: Math.round(metres), seconds: Math.round(seconds) }
  }
}
writeFileSync(ESTIMATES, JSON.stringify(estimates, null, 2) + '\n')

const keys = wanted.map(([a, b]) => roadKey(a.id, b.id)).sort()
const lines = keys.map((key) => `  '${key}': ${JSON.stringify(roads[key])},`)
writeFileSync(
  OUT,
  `// Generated by \`npm run map:roads\` (scripts/map-roads.js): don't edit by hand.
// The roads the Contact map's van drives between every two places, as encoded polylines (precision 5), keyed by
// the two place ids in alphabetical order. Routed by OSRM over OpenStreetMap data, © OpenStreetMap contributors (ODbL).

export const ROADS = {
${lines.join('\n')}
}
`,
)
console.log(`Wrote ${keys.length} roads to ${OUT}`)
