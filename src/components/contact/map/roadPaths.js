/** The key a road between two places is stored under: both ids, in alphabetical order. */
export const roadKey = (a, b) => [a, b].sort().join('|')

/** Decodes Google's encoded polyline format (precision 5) into [lat, lon] points. */
export function decodePolyline(text) {
  const points = []
  let index = 0
  let lat = 0
  let lon = 0
  while (index < text.length) {
    for (let which = 0; which < 2; which++) {
      let result = 0
      let shift = 0
      let byte
      do {
        byte = text.charCodeAt(index++) - 63
        result |= (byte & 0x1f) << shift
        shift += 5
      } while (byte >= 0x20)
      const delta = result & 1 ? ~(result >> 1) : result >> 1
      if (which === 0) lat += delta
      else lon += delta
    }
    points.push([lat / 1e5, lon / 1e5])
  }
  return points
}

/**
 * The road from place `from` to place `to` as [lat, lon] points, in the direction of travel, or null when
 * none is stored (a place added without running `npm run map:roads`).
 *
 * @param {Record<string, string>} roads
 * @param {string} from
 * @param {string} to
 */
export function roadBetween(roads, from, to) {
  const text = roads[roadKey(from, to)]
  if (!text) return null
  const points = decodePolyline(text)
  return from <= to ? points : points.reverse()
}
