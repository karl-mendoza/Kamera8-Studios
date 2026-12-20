import { Color } from 'three'
import { PALETTES } from '@/components/about/banff3d/palette'

/**
 * The weather in the light of the scenes lit from palette.js (About's and Contact's 3D views): the palette of the
 * chosen time of day (auto keeps each theme's own), graded by the weather: greyer and flatter under cloud, darker
 * under a storm, paler and hazier in fog, the sun's light and shadows thinning as the cloud thickens, the stars and
 * the rainbow going in, the ground lit up by snow. Clear weather at auto changes nothing.
 */

const clamp01 = (value) => Math.min(1, Math.max(0, value))
const smooth = (a, b, value) => {
  const t = clamp01((value - a) / (b - a))
  return t * t * (3 - 2 * t)
}

const day = PALETTES.light

/** Each time of day's light, in the palettes' terms: morning is the scene's own day, night its own night. */
export const TIME_PALETTES = {
  sunrise: {
    ...day,
    skyTop: '#7a8cb4', skyMiddle: '#c8b8c6', skyHorizon: '#f2c8aa', sunGlow: '#ffc690', fog: '#ead2c2',
    sun: '#ffc596', sunStrength: 1.9, sky: '#c6c4d4', ground: '#8a7766', ambient: 0.86, water: '#5d6b84', shallows: '#8c8a8a',
    exposure: 1.05, bow: 0.7, cloud: '#ffe0c8', cloudShade: '#9e92a6', mist: '#f4e0d4', night: 0.12,
  },
  morning: day,
  afternoon: {
    ...day,
    skyTop: '#6e9ac7', skyMiddle: '#b1cae1', skyHorizon: '#e1eaf0', sunGlow: '#fff8e8', fog: '#d8e2e9',
    sun: '#fff8ee', sunStrength: 3.2, sky: '#c2d6ea', ground: '#918c74', ambient: 1.0, water: '#4f6f88', exposure: 0.98, bow: 0.6,
  },
  sunset: {
    ...day,
    skyTop: '#59679a', skyMiddle: '#c88e86', skyHorizon: '#f2a46e', sunGlow: '#ffac6c', fog: '#e6b498',
    sun: '#ff9f5e', sunStrength: 1.7, sky: '#b8a5b8', ground: '#6e5848', ambient: 0.72, water: '#4c5670', shallows: '#7d7272',
    exposure: 1.06, bow: 0.5, cloud: '#ffcca4', cloudShade: '#857387', mist: '#eecbb4', night: 0.3, ripple: '#5a5f78', sprayEdge: '#7f7890',
  },
  night: PALETTES.dark,
}

/** The palette a theme and time of day light a scene by. */
export const timePalette = (theme, time) => (time && time !== 'auto' ? TIME_PALETTES[time] : null) ?? PALETTES[theme] ?? PALETTES.light

/**
 * How much hazier the air is than in clear weather, from how thick the fog is (weather.js `fog`, 0 … 1): 1 in clear
 * air, about 3 in rain, about 60 in thick fog, as the distance one can see falls from tens of kilometres to a few
 * hundred metres.
 */
export const hazeGain = (fog) => Math.exp(5.2 * clamp01(fog) ** 1.5)

const KEYS = Object.keys(day)
const SKY = ['skyTop', 'skyMiddle', 'skyHorizon', 'fog']
const FOG_DAY = new Color('#dfe4e7')
const FOG_NIGHT = new Color('#28313c')
/** Light thrown up from fresh snow. */
export const SNOW_GROUND = new Color('#d9e0e8')

const grey = new Color()
const tone = new Color()

/**
 * What the grading goes by, from the weather's numbers (weather.js resolveWeather): how overcast the sky is (`c`:
 * none until a sixth of it is cloud), how stormy (`s`), how foggy (`f`), and how hard it rains or snows (`p`).
 */
export const weatherShares = (live) => ({ c: smooth(0.15, 1, live.cloud), s: clamp01(live.storm), f: clamp01(live.fog), p: Math.max(live.rain, live.snow) })

/** The colour fog lends everything, `night` (0 … 1) of the way from day's to night's. */
export const fogTone = (night, out = tone) => out.copy(FOG_DAY).lerp(FOG_NIGHT, clamp01(night))

/** A colour `amount` of the way to the grey of its own brightness. */
export function desaturate(colour, amount) {
  if (amount <= 0) return colour
  const light = colour.r * 0.2126 + colour.g * 0.7152 + colour.b * 0.0722
  return colour.lerp(grey.setRGB(light, light, light), amount)
}

/**
 * Grades `base` (a palette of Colors and numbers) into `out` by the weather `live` (weather.js resolveWeather's
 * numbers): the same keys, the same kinds.
 */
export function gradePalette(base, live, out) {
  for (const key of KEYS) {
    if (typeof base[key] === 'number') out[key] = base[key]
    else out[key].copy(base[key])
  }
  const { c, s, f, p } = weatherShares(live)
  if (c + s + f + p < 1e-4) return out
  // The haze: pale in fog, dark under a storm.
  const tone = fogTone(base.night).multiplyScalar(1 - 0.5 * s)
  // The sky greys and flattens under cloud, darkens under a storm, and pales into the fog.
  for (const key of SKY) desaturate(out[key], 0.75 * c)
  out.skyTop.lerp(out.skyMiddle, 0.55 * c)
  for (const key of SKY) out[key].multiplyScalar(1 - 0.55 * s).lerp(tone, 0.85 * f)
  // The sun goes in: its glow and disc, then its light and the shadows it casts.
  out.sunGlow.lerp(out.skyMiddle, clamp01(1.1 * c + 0.6 * f))
  desaturate(out.sun, 0.5 * c)
  out.sunStrength = base.sunStrength * (1 - 0.82 * c) * (1 - 0.5 * s) * (1 - 0.6 * f)
  out.veil = clamp01(1.2 * c + f)
  // The sky's light is grey and even under cloud, dim under a storm; snow lights things from below.
  desaturate(out.sky, 0.6 * c).multiplyScalar(1 - 0.3 * s)
  out.ground.lerp(SNOW_GROUND, 0.35 * live.snow)
  out.ambient = base.ambient * (1 + 0.15 * c - 0.45 * s)
  out.exposure = base.exposure * (1 + 0.06 * c)
  out.fogDensity = base.fogDensity * hazeGain(f) * (1 + 0.8 * p)
  out.stars = base.stars * (1 - c) ** 2 * (1 - f)
  out.bow = base.bow * (1 - c) * (1 - f) * (1 - p)
  // The clouds and the mist darken with the storm and fade into the fog; the water dulls.
  desaturate(out.cloud, 0.3 * c).multiplyScalar(1 - 0.6 * s)
  out.cloudShade.multiplyScalar(1 - 0.7 * s)
  out.cloud.lerp(tone, 0.5 * f)
  out.cloudShade.lerp(tone, 0.5 * f)
  out.mist.lerp(tone, 0.5 * f)
  for (const key of ['water', 'shallows']) desaturate(out[key], 0.4 * c).multiplyScalar(1 - 0.35 * s)
  out.night = base.night + (1 - base.night) * (0.08 * c + 0.3 * s)
  return out
}

/**
 * The palette to ease a scene toward: `update(theme, time, live, seconds, still)` gives the theme's palette or the
 * time of day's (eased over a few seconds when the time changes, as light does; a change of theme at auto is left
 * to the scene's own easing), graded by the weather `live`. Its Colors are its own, kept from frame to frame.
 */
export function createWeatherGoal() {
  const make = () => Object.fromEntries(KEYS.map((key) => [key, typeof day[key] === 'string' ? new Color(day[key]) : day[key]]))
  const base = make()
  const goal = make()
  const aim = new Color()
  let last = null
  let settled = true
  return {
    goal,
    update(theme, time, live, seconds = 0, still = false) {
      const palette = timePalette(theme, time)
      const snap = still || last === null || (time === 'auto' && last === 'auto' && settled)
      const amount = snap ? 1 : 1 - Math.exp(-Math.min(seconds, 0.25) * 1.1)
      let gap = 0
      for (const key of KEYS) {
        const value = palette[key]
        if (typeof value === 'number') {
          gap = Math.max(gap, Math.abs(value - base[key]) / (Math.abs(value) + 1e-3))
          base[key] += (value - base[key]) * amount
        } else {
          aim.set(value)
          const colour = base[key]
          gap = Math.max(gap, Math.abs(colour.r - aim.r) + Math.abs(colour.g - aim.g) + Math.abs(colour.b - aim.b))
          colour.lerp(aim, amount)
        }
      }
      settled = time === 'auto' && (snap || gap < 0.004)
      last = time
      return gradePalette(base, live, goal)
    },
  }
}
