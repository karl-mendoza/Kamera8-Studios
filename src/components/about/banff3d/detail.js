/**
 * The land's fine detail for the 3D Banff scene, as numbers: tiling patterns
 * the land's shader samples (textures.js makes the texture). Made with the
 * rest of the world, off the main thread.
 */
import { random } from './noise'

/** Value noise that tiles every `period` cells, summed over octaves: 0 … 1. */
function tilingNoise(size, period, octaves, seed) {
  const rand = random(seed)
  const lattices = []
  for (let octave = 0; octave < octaves; octave += 1) {
    const cells = period << octave
    lattices.push({ cells, values: Float32Array.from({ length: cells * cells }, rand) })
  }
  const out = new Float32Array(size * size)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sum = 0
      let amplitude = 0.5
      let total = 0
      for (const { cells, values } of lattices) {
        const fx = (x / size) * cells
        const fy = (y / size) * cells
        const ix = Math.floor(fx)
        const iy = Math.floor(fy)
        const tx = fx - ix
        const ty = fy - iy
        const sx = tx * tx * (3 - 2 * tx)
        const sy = ty * ty * (3 - 2 * ty)
        const at = (i, j) => values[((j + cells) % cells) * cells + ((i + cells) % cells)]
        const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx
        const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
        sum += (top + (bottom - top) * sy) * amplitude
        total += amplitude
        amplitude *= 0.5
      }
      out[y * size + x] = sum / total
    }
  }
  // Stretched to fill 0 … 1, so every channel has its full range.
  let low = Infinity
  let high = -Infinity
  for (const value of out) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  for (let i = 0; i < out.length; i += 1) out[i] = (out[i] - low) / (high - low)
  return out
}

/** Pebbles: rounded cells, light in the middle and dark in the cracks between; tiling. */
function pebbleNoise(size, count, seed) {
  const rand = random(seed)
  // Bucketed in a grid, so each pixel looks only at the pebbles about it.
  const cells = 16
  const cell = size / cells
  const buckets = Array.from({ length: cells * cells }, () => [])
  for (let i = 0; i < count; i += 1) {
    const point = [rand() * size, rand() * size, 0.6 + 0.4 * rand()]
    buckets[Math.floor(point[1] / cell) * cells + Math.floor(point[0] / cell)].push(point)
  }
  const out = new Float32Array(size * size)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let nearest = Infinity
      let second = Infinity
      let shade = 0
      const cx = Math.floor(x / cell)
      const cy = Math.floor(y / cell)
      for (let j = -2; j <= 2; j += 1) {
        for (let i = -2; i <= 2; i += 1) {
          for (const [px, py, light] of buckets[((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells)]) {
            let dx = Math.abs(px - x)
            let dy = Math.abs(py - y)
            dx = Math.min(dx, size - dx)
            dy = Math.min(dy, size - dy)
            const d = dx * dx + dy * dy
            if (d < nearest) {
              second = nearest
              nearest = d
              shade = light
            } else if (d < second) second = d
          }
        }
      }
      const edge = Math.sqrt(second) - Math.sqrt(nearest)
      out[y * size + x] = shade * Math.min(1, edge / 2.2)
    }
  }
  return out
}

/** The four patterns, one to a channel: broad patches, finer mottling, pebbles and grain. */
export function detailData(size = 256) {
  const r = tilingNoise(size, 4, 4, 11)
  const g = tilingNoise(size, 16, 3, 12)
  const b = pebbleNoise(size, 260, 13)
  const a = tilingNoise(size, 64, 2, 14)
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i += 1) {
    data[i * 4] = r[i] * 255
    data[i * 4 + 1] = g[i] * 255
    data[i * 4 + 2] = b[i] * 255
    data[i * 4 + 3] = a[i] * 255
  }
  return { data, size }
}
