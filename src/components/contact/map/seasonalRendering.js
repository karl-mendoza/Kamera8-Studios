import { preferenceStorage } from '@/consent/consent'

export const SEASON_STORAGE_KEY = 'kamera8-contact-map-season'
export const MAP_HEMISPHERE = 'north'

export const SEASONS = {
  auto: { label: 'Auto' },
  spring: { label: 'Spring' },
  summer: { label: 'Summer' },
  autumn: { label: 'Autumn' },
  winter: { label: 'Winter' },
}

const SEASONAL_VEGETATION = {
  spring: { colour: [165, 209, 139], strength: 0.42 },
  summer: { colour: [112, 177, 91], strength: 0.48 },
  autumn: { colour: [203, 146, 76], strength: 0.62 },
  winter: { colour: [224, 233, 236], strength: 0.78 },
}

const TILE_CACHE_LIMIT = 48
const seasonalTileCache = new Map()

export function normalizeSeason(value) {
  return Object.hasOwn(SEASONS, value) ? value : 'auto'
}

export function resolveSeason(season, date = new Date(), hemisphere = MAP_HEMISPHERE) {
  const normalized = normalizeSeason(season)
  if (normalized !== 'auto') return normalized

  const month = date.getMonth() + 1
  if (hemisphere === 'south') {
    if (month >= 3 && month <= 5) return 'autumn'
    if (month >= 6 && month <= 8) return 'winter'
    if (month >= 9 && month <= 11) return 'spring'
    return 'summer'
  }
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  if (month >= 9 && month <= 11) return 'autumn'
  return 'winter'
}

export function loadSeason(storage = preferenceStorage) {
  try {
    return normalizeSeason(storage.getItem(SEASON_STORAGE_KEY))
  } catch {
    return 'auto'
  }
}

export function saveSeason(season, storage = preferenceStorage) {
  const normalized = normalizeSeason(season)
  try {
    storage.setItem(SEASON_STORAGE_KEY, normalized)
  } catch {
    // Keep the selected season active for this visit when storage is unavailable.
  }
  return normalized
}

function recolourTile(image, season) {
  const palette = SEASONAL_VEGETATION[season]
  if (!image || !palette) return image
  const width = image.naturalWidth || image.videoWidth || image.width
  const height = image.naturalHeight || image.videoHeight || image.height
  if (!width || !height) return image

  try {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return image
    // Cesium loads a tile as an ImageBitmap that is already upside down, as WebGL wants it, but turns a canvas over
    // itself as it uploads it: so the canvas gets the tile the right way up.
    if (typeof ImageBitmap === 'function' && image instanceof ImageBitmap) context.setTransform(1, 0, 0, -1, 0, height)
    context.drawImage(image, 0, 0, width, height)
    const pixels = context.getImageData(0, 0, width, height)
    const data = pixels.data
    for (let index = 0; index < data.length; index += 4) {
      const red = data[index]
      const green = data[index + 1]
      const blue = data[index + 2]
      const redGap = green - red
      const blueGap = green - blue
      if (green < 95 || redGap < 15 || blueGap < 10) continue
      const greenness = Math.min(1, (redGap - 8) / 45) * Math.min(1, (blueGap - 5) / 48)
      if (greenness < 0.08) continue

      const shade = 0.72 + (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255 * 0.28
      const strength = palette.strength * greenness
      data[index] = red + (palette.colour[0] * shade - red) * strength
      data[index + 1] = green + (palette.colour[1] * shade - green) * strength
      data[index + 2] = blue + (palette.colour[2] * shade - blue) * strength
    }
    context.putImageData(pixels, 0, 0)
    return canvas
  } catch {
    // Tainted or unavailable canvases leave the original OSM tile intact.
    return image
  }
}

function rememberTile(key, promise) {
  seasonalTileCache.delete(key)
  seasonalTileCache.set(key, promise)
  while (seasonalTileCache.size > TILE_CACHE_LIMIT) {
    seasonalTileCache.delete(seasonalTileCache.keys().next().value)
  }
}

/** Wraps Cesium's current imagery source and recolours only green land-use pixels in its map tiles. */
export function createSeasonalImageryProvider(source, season) {
  const resolved = resolveSeason(season)
  const state = { pendingTileRequests: 0, requestedTiles: false }
  const requestImage = (x, y, level, request) => {
    const key = `${resolved}:${level}:${x}:${y}`
    const cached = seasonalTileCache.get(key)
    if (cached) {
      state.requestedTiles = true
      seasonalTileCache.delete(key)
      seasonalTileCache.set(key, cached)
      state.pendingTileRequests++
      return cached.finally(() => {
        state.pendingTileRequests--
      })
    }

    const sourceImage = source.requestImage(x, y, level, request)
    if (!sourceImage) return undefined
    state.requestedTiles = true
    state.pendingTileRequests++
    const processed = Promise.resolve(sourceImage)
      .then((image) => recolourTile(image, resolved))
      .catch((error) => {
        if (seasonalTileCache.get(key) === processed) seasonalTileCache.delete(key)
        throw error
      })
      .finally(() => {
        state.pendingTileRequests--
      })
    rememberTile(key, processed)
    return processed
  }

  return new Proxy(source, {
    get(target, property) {
      if (property === 'requestImage') return requestImage
      if (property === 'pendingTileRequests') return state.pendingTileRequests
      if (property === 'requestedTiles') return state.requestedTiles
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

export function seasonalTileCacheSize() {
  return seasonalTileCache.size
}
