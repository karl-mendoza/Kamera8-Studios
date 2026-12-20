import { PLACES } from './places'

/**
 * Street View for the Contact map, from Mapillary: street-level photos taken by the people who use it, free to
 * show under CC BY-SA 4.0. Mapillary needs a client token: the public one made for browsers (it starts
 * "MLY|"), never the app's client secret. It goes in .env as VITE_MAPILLARY_TOKEN; without one the Street
 * View button stays hidden.
 */
export const MAPILLARY_TOKEN = (import.meta.env.VITE_MAPILLARY_TOKEN ?? '').trim()
export const STREET_VIEW = MAPILLARY_TOKEN.length > 0
export const PHOTO_LICENCE = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' }
export const MAPILLARY_HOME = 'https://www.mapillary.com'

/** The photo's own page on Mapillary, with its photographer: the source the licence asks a credit to link to. */
export const photoPage = (id) => `${MAPILLARY_HOME}/app/?pKey=${encodeURIComponent(id)}&focus=photo`

/**
 * The credit CC BY-SA asks for, for a photo the viewer shows (mapillary-js's Image): who took it, where it is
 * published, and when. Mapillary hides the names of some contributors; those are credited as a contributor.
 */
export function photoCredit(image) {
  if (!image?.id) return null
  return { by: image.creatorUsername || 'a Mapillary contributor', page: photoPage(image.id), takenAt: image.capturedAt || null }
}

const GRAPH = 'https://graph.mapillary.com/images'
// How far to look, in degrees of latitude: about 220 m, then 900 m, then 3 km. Each box stays small, as
// the Graph API asks, and the search widens only when the smaller box has nothing.
const REACH = [0.002, 0.008, 0.028]
// Degrees of longitude are shorter up here (about 51° north): a box this much wider is about square.
const WIDER = 1.6
// A 360° photo can be this much farther away (metres) and still be chosen over a flat one.
const PANORAMA_BONUS = 80
// From this far away (metres from the middle of the view), the map is showing the region, not a street.
const STREET_RANGE = 40000
// A place this close (metres) names the spot: "Street View near Banff".
const NEAR = 25000

const HOME = PLACES[0]

/** Metres between two points, close enough over a few kilometres. */
export function metresBetween(a, b) {
  const north = (b.lat - a.lat) * 110574
  const east = (b.lon - a.lon) * 111320 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180))
  return Math.hypot(north, east)
}

/** The place within reach of a point, nearest first, or null. */
export function placeNear(point, within = NEAR) {
  let best = null
  for (const place of PLACES) {
    const distance = metresBetween(point, place)
    if (distance <= within && (!best || distance < best.distance)) best = { place, distance }
  }
  return best?.place ?? null
}

/**
 * Where Street View opens: the middle of the view once the map is close enough to show streets, otherwise
 * the chosen place (or Calgary, the studio's base). `view` is `{ lat, lon, range }` from the map; `place` the
 * chosen place, if any. Gives `{ lat, lon, name }`, where `name` is the place it is near, if any.
 */
export function streetSpot(view, place) {
  if (view && view.range <= STREET_RANGE) return { lat: view.lat, lon: view.lon, name: placeNear(view)?.name ?? null }
  const there = place ?? HOME
  return { lat: there.lat, lon: there.lon, name: there.name }
}

/**
 * The photo to open from a Graph API search near `point`: the nearest, though a 360° photo a little farther
 * away beats a flat one, and the newer of two the same distance away. Null when there are none.
 */
export function pickImage(images, point) {
  let best = null
  for (const image of images ?? []) {
    const [lon, lat] = (image.computed_geometry ?? image.geometry)?.coordinates ?? []
    if (!image.id || !Number.isFinite(lat) || !Number.isFinite(lon)) continue
    const score = metresBetween(point, { lat, lon }) - (image.is_pano ? PANORAMA_BONUS : 0)
    const newer = (image.captured_at ?? 0) > (best?.image.captured_at ?? 0)
    if (!best || score < best.score || (score === best.score && newer)) best = { image, score }
  }
  return best ? String(best.image.id) : null
}

/** The Graph API's box round a point, `reach` degrees of latitude each way: west, south, east, north. */
export function boxAround({ lat, lon }, reach) {
  const across = reach * WIDER
  return [lon - across, lat - reach, lon + across, lat + reach].map((degrees) => degrees.toFixed(6)).join(',')
}

/**
 * The id of the Mapillary photo nearest `point` (`{ lat, lon }`), looking a little farther each time, or
 * null when there is none within about 3 km. Throws when Mapillary cannot be reached or refuses the token.
 */
export async function nearestImage(point, { signal } = {}) {
  for (const reach of REACH) {
    const query = new URLSearchParams({ fields: 'id,computed_geometry,geometry,is_pano,captured_at', bbox: boxAround(point, reach), limit: '200' })
    const response = await fetch(`${GRAPH}?${query}`, { headers: { Authorization: `OAuth ${MAPILLARY_TOKEN}` }, signal })
    if (!response.ok) throw new Error(`Mapillary answered ${response.status}`)
    const { data } = await response.json()
    const id = pickImage(data, point)
    if (id) return id
  }
  return null
}
