/**
 * Textures for the 3D Banff scene, made here rather than downloaded: tiling
 * noise for the land's detail (mipmapped, so it never shimmers far off),
 * timber grain for the footbridge, and soft billows for the clouds.
 */
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import { random } from './noise'

/**
 * The land's detail as a texture, from detailData (detail.js): broad patches
 * (r), finer mottling (g), pebbles (b) and grain (a), tiling and mipmapped.
 */
export function landDetail({ data, size }) {
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** A canvas, or null where there is no document (tests, workers). */
function canvas(width, height) {
  if (typeof document === 'undefined') return null
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  return element
}

/** Weathered timber: long grain along its length (the texture's x), knots here and there, greyed brown, as the drawing washes it. */
export function timberTexture() {
  const element = canvas(512, 128)
  if (!element) return null
  const context = element.getContext('2d')
  const rand = random(1368)
  context.fillStyle = '#8e7a66'
  context.fillRect(0, 0, 512, 128)
  for (let line = 0; line < 170; line += 1) {
    const y = rand() * 128
    const shade = rand()
    context.strokeStyle = shade < 0.5 ? `rgba(60, 50, 40, ${0.08 + 0.2 * rand()})` : `rgba(198, 184, 166, ${0.06 + 0.14 * rand()})`
    context.lineWidth = 0.6 + rand() * 1.8
    context.beginPath()
    let wave = rand() * 6
    context.moveTo(0, y)
    for (let x = 0; x <= 512; x += 16) {
      wave += (rand() - 0.5) * 0.5
      context.lineTo(x, y + Math.sin(x / 70 + wave) * 1.4)
    }
    context.stroke()
  }
  for (let knot = 0; knot < 6; knot += 1) {
    const x = rand() * 512
    const y = rand() * 128
    const gradient = context.createRadialGradient(x, y, 0, x, y, 5 + rand() * 6)
    gradient.addColorStop(0, 'rgba(52, 40, 30, 0.7)')
    gradient.addColorStop(1, 'rgba(52, 40, 30, 0)')
    context.fillStyle = gradient
    context.beginPath()
    context.ellipse(x, y, 12, 5, 0, 0, Math.PI * 2)
    context.fill()
  }
  // Silvered by the weather in streaks.
  for (let streak = 0; streak < 40; streak += 1) {
    context.fillStyle = `rgba(200, 196, 186, ${0.04 + 0.06 * rand()})`
    context.fillRect(rand() * 512, rand() * 128, 40 + rand() * 160, 2 + rand() * 6)
  }
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** A billow of cloud: soft-edged, lumpy, brighter where it faces up. White, its shape in the alpha. */
export function billowTexture() {
  const element = canvas(256, 256)
  if (!element) return null
  const context = element.getContext('2d')
  const rand = random(1827)
  context.clearRect(0, 0, 256, 256)
  for (let puff = 0; puff < 46; puff += 1) {
    const angle = rand() * Math.PI * 2
    const reach = Math.sqrt(rand()) * 62
    const x = 128 + Math.cos(angle) * reach
    const y = 136 + Math.sin(angle) * reach * 0.72
    const radius = 26 + rand() * 40
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, 'rgba(255,255,255,0.34)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.16)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fill()
  }
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  return texture
}
