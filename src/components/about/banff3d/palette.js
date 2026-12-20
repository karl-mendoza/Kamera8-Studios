/**
 * The 3D Banff scene's light and colour, for the site's two themes: a bright
 * morning after rain in the light theme (pale sky, soft sun low behind us,
 * a rainbow), a clear moonlit night in the dark theme (deep blue sky, stars,
 * a faint moonbow), as the drawing has them in each (banffSketch.css). The
 * scene eases between them when the theme changes. The weather grades them
 * (weather/atmosphere.js) into goals of the same shape, which the scene eases
 * toward in the same way.
 */
import { Color } from 'three'

/** Each theme's values: colours as hex, the rest as numbers. */
export const PALETTES = {
  light: {
    skyTop: '#8fa9c2',
    skyMiddle: '#c4d2de',
    skyHorizon: '#e6e9e7',
    sunGlow: '#fff1d6',
    fog: '#dde3e5',
    fogDensity: 6.5e-5,
    sun: '#fff3e2',
    sunStrength: 2.9,
    sky: '#c9d8e6',
    ground: '#8c8a76',
    ambient: 1.05,
    water: '#5b7487',
    shallows: '#8f9c8c',
    exposure: 1.0,
    stars: 0,
    bow: 1,
    cloud: '#ffffff',
    cloudShade: '#aab4c0',
    mist: '#f3f4f2',
    // The pencil's marks on the water, as the drawing's: a ring's line and the light inside it, and drops thrown up,
    // with their edge (--sk-ripple, --sk-gleam, --sk-spray, --sk-spray-edge).
    ripple: '#5f7486',
    gleam: '#ffffff',
    spray: '#ffffff',
    sprayEdge: '#7c93a5',
    night: 0,
    // How much cloud hides the sun's disc (the weather's; none of the scene's own).
    veil: 0,
  },
  dark: {
    skyTop: '#060a12',
    skyMiddle: '#0f1724',
    skyHorizon: '#1f2a38',
    sunGlow: '#3a4a62',
    fog: '#1b2531',
    fogDensity: 8e-5,
    sun: '#a9bede',
    sunStrength: 0.55,
    sky: '#3a4c68',
    ground: '#151a20',
    ambient: 0.5,
    water: '#16232f',
    shallows: '#223038',
    exposure: 1.15,
    stars: 1,
    bow: 0.3,
    cloud: '#3c4a5e',
    cloudShade: '#141c27',
    mist: '#2a3646',
    ripple: '#b9c9d8',
    gleam: '#e6eef6',
    spray: '#dfe9f2',
    sprayEdge: '#4d6073',
    night: 1,
    veil: 0,
  },
}

/** A theme's palette, or a goal of the same shape (its colours as hex or Colors) as it is. */
const goalOf = (goal) => (goal && typeof goal === 'object' ? goal : PALETTES[goal] ?? PALETTES.light)

/**
 * The palette the scene is drawn in right now: live Colors and numbers,
 * shared by every material that needs them, eased toward a theme's values
 * (or a goal's, as the weather grades them) by `ease(theme, seconds)`.
 */
export function createAtmosphere(theme) {
  const start = PALETTES[theme] ?? PALETTES.light
  const live = {}
  for (const [key, value] of Object.entries(start)) live[key] = typeof value === 'string' ? new Color(value) : value
  const target = new Color()
  return {
    live,
    /** Ease toward `theme` by `amount` (0 … 1 of the way); returns whether anything is still changing. */
    ease(theme, amount) {
      let changing = false
      for (const [key, value] of Object.entries(goalOf(theme))) {
        if (typeof value === 'number') {
          if (Math.abs(live[key] - value) > Math.abs(value) * 0.002 + 1e-6) changing = true
          live[key] += (value - live[key]) * amount
        } else {
          target.set(value)
          const color = live[key]
          if (Math.abs(color.r - target.r) + Math.abs(color.g - target.g) + Math.abs(color.b - target.b) > 0.002) changing = true
          color.lerp(target, amount)
        }
      }
      return changing
    },
    /** Jump straight to a theme's values (or a goal's). */
    set(theme) {
      for (const [key, value] of Object.entries(goalOf(theme))) {
        if (typeof value === 'number') live[key] = value
        else live[key].set(value)
      }
    },
  }
}
