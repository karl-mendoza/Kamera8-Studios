/**
 * The light of each of the Weddings scene's moments in 3D, as the drawing
 * gives it (weddingSketch.css): the afternoon of the celebration, golden hour
 * with the peak aglow and the lanterns lit, and the cool, clear morning of the
 * vows with haze lying in the valley; and each by moonlight in the dark theme.
 * The sun stands on the right, the east, as the drawing's shading has it (its
 * west faces darkest), lower and further round at golden hour.
 *
 * As the drawing's light changes over 3.2 s when the moment does, the scene
 * eases from one mood to the next (WeddingWorld.light).
 */
import { Color, Vector3 } from 'three'

/** Where the sun is at each moment: a direction towards it (world: x across, y up, z towards us). */
export const SUNS = {
  celebration: new Vector3(0.8, 0.55, 0.25).normalize(),
  golden: new Vector3(0.9, 0.2, -0.38).normalize(),
  vows: new Vector3(0.72, 0.5, 0.42).normalize(),
}

/**
 * Each moment's mood, by theme: the sun (its colour and strength), the sky's
 * light and the ground's (hemisphere), the exposure, how much of the sky's
 * light is thrown back onto near things (bounce), the air (its colour, as
 * the sky at the horizon, and density), the alpenglow on the peak, the
 * morning's veil and the valley's haze (colour, strength), and how bright the
 * lanterns burn.
 */
export const MOODS = {
  light: {
    celebration: {
      sun: '#fff1dc', sunStrength: 3.6, sky: '#cbd9e8', ground: '#8f8a68', ambient: 0.62, exposure: 1.0, bounce: 0.85,
      air: '#e3e8ea', density: 0.95e-4, glow: ['#ffffff', 0], morning: ['#e6f0fb', 0], haze: ['#ffffff', 0], lanterns: 0,
    },
    golden: {
      sun: '#ffb06e', sunStrength: 3.3, sky: '#e2c3aa', ground: '#6e5a48', ambient: 0.52, exposure: 1.04, bounce: 0.62,
      air: '#f0d5bb', density: 1.3e-4, glow: ['#f2a27c', 0.75], morning: ['#e6f0fb', 0], haze: ['#ffffff', 0], lanterns: 1,
    },
    vows: {
      sun: '#f6f9ff', sunStrength: 3.0, sky: '#d3e2f2', ground: '#858b7c', ambient: 0.72, exposure: 1.0, bounce: 0.9,
      air: '#e9eff6', density: 1.4e-4, glow: ['#ffffff', 0], morning: ['#e6f0fb', 0.45], haze: ['#ffffff', 0.6], lanterns: 0,
    },
  },
  dark: {
    celebration: {
      sun: '#a9bede', sunStrength: 0.62, sky: '#3a4c68', ground: '#151a20', ambient: 0.5, exposure: 1.18, bounce: 0.24,
      air: '#202b39', density: 1.5e-4, glow: ['#ffffff', 0], morning: ['#a0b8d6', 0], haze: ['#b0c2d8', 0], lanterns: 0,
    },
    golden: {
      sun: '#c9a58f', sunStrength: 0.55, sky: '#3d4660', ground: '#18161a', ambient: 0.42, exposure: 1.2, bounce: 0.2,
      air: '#262a38', density: 1.5e-4, glow: ['#c98a7a', 0.32], morning: ['#a0b8d6', 0], haze: ['#b0c2d8', 0], lanterns: 1,
    },
    vows: {
      sun: '#b4c6e2', sunStrength: 0.6, sky: '#3a4c68', ground: '#151a20', ambient: 0.52, exposure: 1.18, bounce: 0.24,
      air: '#222d3c', density: 1.6e-4, glow: ['#ffffff', 0], morning: ['#a0b8d6', 0.12], haze: ['#b0c2d8', 0.22], lanterns: 0,
    },
  },
}

const MOMENTS = ['celebration', 'golden', 'vows']

/**
 * The mood the scene is lit by right now, easing towards a moment's and a
 * theme's: live Colors and numbers, and how much of each moment's sun there
 * is (for the shadows worked out for each, weddingLand.js).
 */
export function createMood(theme, moment) {
  const goal = MOODS[theme]?.[moment] ?? MOODS.light.celebration
  const live = { weights: new Vector3(...MOMENTS.map((name) => (name === moment ? 1 : 0))), sunDirection: SUNS[moment].clone() }
  for (const [key, value] of Object.entries(goal)) {
    if (typeof value === 'string') live[key] = new Color(value)
    else if (Array.isArray(value)) live[key] = { color: new Color(value[0]), strength: value[1] }
    else live[key] = value
  }
  const target = new Color()
  const weights = new Vector3()
  const set = (theme, moment, amount) => {
    const mood = MOODS[theme]?.[moment] ?? MOODS.light.celebration
    for (const [key, value] of Object.entries(mood)) {
      if (typeof value === 'string') live[key].lerp(target.set(value), amount)
      else if (Array.isArray(value)) {
        live[key].color.lerp(target.set(value[0]), amount)
        live[key].strength += (value[1] - live[key].strength) * amount
      } else live[key] += (value - live[key]) * amount
    }
    weights.set(...MOMENTS.map((name) => (name === moment ? 1 : 0)))
    live.weights.lerp(weights, amount)
    live.sunDirection.lerp(SUNS[moment], amount).normalize()
  }
  return {
    live,
    /** Ease towards a theme's and moment's mood by `amount` (0 … 1 of the way). */
    ease: set,
    /** Straight to it. */
    jump(theme, moment) {
      set(theme, moment, 1)
    },
  }
}
