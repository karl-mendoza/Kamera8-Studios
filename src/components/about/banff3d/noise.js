/**
 * Seeded noise for shaping the land of the 3D Banff scene: the same hills,
 * gullies and forest every visit.
 */

/** Random numbers from a seed (mulberry32), as the drawing makes its own. */
export function random(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
export const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Smooth value noise in two dimensions, with its slope: `sample(x, y)` fills
 * and returns `{ value, dx, dy }`, value in −1 … 1, one feature to a unit.
 */
export function valueNoise(seed) {
  const rand = random(seed)
  const SIZE = 256
  const grid = Float32Array.from({ length: SIZE * SIZE }, () => rand() * 2 - 1)
  const out = { value: 0, dx: 0, dy: 0 }
  const at = (x, y) => grid[(y & (SIZE - 1)) * SIZE + (x & (SIZE - 1))]
  return (x, y) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    // Quintic easing, so the slope is smooth too.
    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    const dux = 30 * fx * fx * (fx * (fx - 2) + 1)
    const duy = 30 * fy * fy * (fy * (fy - 2) + 1)
    const a = at(ix, iy)
    const b = at(ix + 1, iy)
    const c = at(ix, iy + 1)
    const d = at(ix + 1, iy + 1)
    const k1 = b - a
    const k2 = c - a
    const k4 = a - b - c + d
    out.value = a + k1 * ux + k2 * uy + k4 * ux * uy
    out.dx = dux * (k1 + k4 * uy)
    out.dy = duy * (k2 + k4 * ux)
    return out
  }
}

/**
 * Noise summed over octaves, each finer one weaker where the land already
 * slopes steeply: so slopes come out smooth and ridges and valleys branch, as
 * erosion leaves them. About −1 … 1.
 */
export function erodedNoise(seed, octaves = 7) {
  const sample = valueNoise(seed)
  return (x, y) => {
    let sum = 0
    let amplitude = 0.5
    let dx = 0
    let dy = 0
    let px = x
    let py = y
    for (let octave = 0; octave < octaves; octave += 1) {
      const n = sample(px, py)
      dx += n.dx
      dy += n.dy
      sum += (amplitude * n.value) / (1 + dx * dx + dy * dy)
      amplitude *= 0.5
      // Turned and doubled each octave, so the grid never shows.
      const nx = 1.6 * px - 1.2 * py
      py = 1.2 * px + 1.6 * py
      px = nx
    }
    return sum * 1.6
  }
}

/** Sharp-crested noise, 0 … 1: arêtes and couloirs where it is high and low. */
export function ridgedNoise(seed, octaves = 5) {
  const sample = valueNoise(seed)
  return (x, y) => {
    let sum = 0
    let amplitude = 0.5
    let weight = 1
    let px = x
    let py = y
    for (let octave = 0; octave < octaves; octave += 1) {
      const ridge = 1 - Math.abs(sample(px, py).value)
      const sharp = ridge * ridge * weight
      sum += sharp * amplitude
      weight = clamp(sharp * 1.6, 0, 1)
      amplitude *= 0.5
      const nx = 1.7 * px - 1.1 * py
      py = 1.1 * px + 1.7 * py
      px = nx
    }
    return sum
  }
}

/** Plain fractal noise, about −1 … 1: soft variation. */
export function fractalNoise(seed, octaves = 4) {
  const sample = valueNoise(seed)
  return (x, y) => {
    let sum = 0
    let amplitude = 0.5
    let px = x
    let py = y
    for (let octave = 0; octave < octaves; octave += 1) {
      sum += amplitude * sample(px, py).value
      amplitude *= 0.5
      const nx = 1.8 * px - 0.9 * py
      py = 0.9 * px + 1.8 * py
      px = nx
    }
    return sum * 1.1
  }
}
