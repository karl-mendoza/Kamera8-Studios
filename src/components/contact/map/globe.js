import { Event, GeographicTilingScheme, buildModuleUrl } from 'cesium'

/**
 * The Earth as seen from space, made only from open source parts: Natural Earth II, the public domain world
 * picture that ships with CesiumJS (served from the site itself, no outside service), with its oceans
 * recoloured here, pixel by pixel, a deep navy blue, and its land toned down a little to sit with it.
 */

const TILE = 256
// The tiles CesiumJS ships: three levels, the last 2048 × 1024 pixels for the whole world.
const LEVELS = 2

// Ocean blues, dark navy: the deep sea and the shallows near the coast.
const DEEP = [3, 14, 46]
const SHALLOW = [12, 46, 108]
// Land keeps its colours, a little richer and a little darker, so it reads clearly but never glares beside the
// dark sea.
const LAND_SATURATION = 1.08
const LAND_LIGHT = 0.86

const clamp01 = (value) => Math.min(1, Math.max(0, value))

/**
 * How watery a Natural Earth II colour is (0 → 1). Its sea is a steel blue (about 56, 104, 152), well bluer
 * than it is red; land, ice and snow are not. The soft edge keeps coastlines smooth.
 */
export const wateriness = ([r, g, b]) => clamp01((b - r - 40) / 30) * clamp01((b - g + 8) / 16)

/** A Natural Earth II colour with its sea a deep navy (darker water, deeper sea, stays darker) and its land toned down. */
export function recolour([r, g, b]) {
  const water = wateriness([r, g, b])
  const light = 0.3 * r + 0.59 * g + 0.11 * b
  const depth = clamp01((light - 78) / 56)
  const sea = DEEP.map((deep, i) => deep + (SHALLOW[i] - deep) * depth)
  const land = [r, g, b].map((channel) => (light + (channel - light) * LAND_SATURATION) * LAND_LIGHT)
  return land.map((channel, i) => Math.round(Math.min(255, Math.max(0, channel + (sea[i] - channel) * water))))
}

function loadTile(level, x, y) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    // The tiles are numbered from the south (TMS), Cesium's from the north.
    image.src = buildModuleUrl(`Assets/Textures/NaturalEarthII/${level}/${x}/${(1 << level) - 1 - y}.jpg`)
  })
}

async function earthTile(level, x, y) {
  const image = await loadTile(level, x, y)
  const canvas = document.createElement('canvas')
  canvas.width = TILE
  canvas.height = TILE
  const paint = canvas.getContext('2d', { willReadFrequently: true })
  paint.drawImage(image, 0, 0, TILE, TILE)
  const pixels = paint.getImageData(0, 0, TILE, TILE)
  const data = pixels.data
  const colour = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    colour[0] = data[i]
    colour[1] = data[i + 1]
    colour[2] = data[i + 2]
    const [r, g, b] = recolour(colour)
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
  }
  paint.putImageData(pixels, 0, 0)
  // A canvas, as Cesium expects: WebGL turns it the right way up as it uploads it.
  return canvas
}

/** Natural Earth II, from the CesiumJS files the site serves, with deeper blue seas. */
export class EarthImageryProvider {
  constructor() {
    this.tilingScheme = new GeographicTilingScheme()
    this.rectangle = this.tilingScheme.rectangle
    this.tileWidth = TILE
    this.tileHeight = TILE
    this.minimumLevel = 0
    this.maximumLevel = LEVELS
    this.tileDiscardPolicy = undefined
    this.errorEvent = new Event()
    this.credit = undefined
    this.proxy = undefined
    this.hasAlphaChannel = false
  }

  getTileCredits() {
    return undefined
  }

  requestImage(x, y, level) {
    return earthTile(level, x, y)
  }

  pickFeatures() {
    return undefined
  }
}
