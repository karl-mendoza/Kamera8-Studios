import { Color } from 'three'
import { desaturate, fogTone, hazeGain, SNOW_GROUND, weatherShares } from './atmosphere'

export { weddingLightFor } from './weddingLightFor'

/**
 * The weather in the Weddings scene's light (its moods, weddingLight.js), as atmosphere.js has it for the scenes lit
 * from palettes: which of the scene's own lights a time of day takes, and the mood graded by the weather. Clear
 * weather at auto changes nothing.
 */

/** Sunrise: the morning's light warmed, the peak catching the first sun. */
const DAWN = { sun: new Color('#ffc79c'), sky: new Color('#e7cdc4'), air: new Color('#f1d8c9'), glow: new Color('#f4a988') }
const COLOURS = ['sun', 'sky', 'ground', 'air']
const NUMBERS = ['sunStrength', 'ambient', 'exposure', 'bounce', 'density', 'lanterns']
const PAIRS = ['glow', 'morning', 'haze']

/**
 * The mood to light the scene by: `update(live, weather, time, seconds, still)` gives the scene's mood as it is
 * (createMood's `live`), warmed toward sunrise when that is the time (eased in and out over a second or two), and
 * graded by the weather (weather.js numbers). Its Colors are its own; the moment's weights and the sun's direction
 * are the mood's own. `tones` is the weather's cloud in the same light (Weather3D's WeatherEffects): bright where
 * the sun is out, grey under a storm.
 */
export function createMoodGrade() {
  const lit = { weights: null, sunDirection: null }
  for (const key of COLOURS) lit[key] = new Color()
  for (const key of NUMBERS) lit[key] = 0
  for (const key of PAIRS) lit[key] = { color: new Color(), strength: 0 }
  const tones = { lit: new Color(), shaded: new Color(), air: new Color(), night: 0 }
  let dawn = 0
  const shade = () => {
    const bright = Math.min(1.1, 0.22 + lit.sunStrength / 3.4 + 0.3 * lit.ambient)
    tones.lit.setRGB(1, 1, 1).lerp(lit.sun, 0.3).multiplyScalar(bright)
    tones.shaded.copy(lit.sky).multiplyScalar(0.72)
    tones.air.copy(lit.air)
    tones.night = Math.min(1, Math.max(0, 1 - lit.sunStrength / 2.5))
    return lit
  }
  return {
    lit,
    tones,
    update(live, weather, time, seconds = 0, still = false) {
      for (const key of COLOURS) lit[key].copy(live[key])
      for (const key of NUMBERS) lit[key] = live[key]
      for (const key of PAIRS) {
        lit[key].color.copy(live[key].color)
        lit[key].strength = live[key].strength
      }
      lit.weights = live.weights
      lit.sunDirection = live.sunDirection
      const toward = time === 'sunrise' ? 1 : 0
      dawn = still ? toward : dawn + (toward - dawn) * (1 - Math.exp(-Math.min(seconds, 0.25) * 1.1))
      if (dawn > 1e-3) {
        lit.sun.lerp(DAWN.sun, 0.55 * dawn)
        lit.sky.lerp(DAWN.sky, 0.35 * dawn)
        lit.air.lerp(DAWN.air, 0.4 * dawn)
        lit.glow.color.lerp(DAWN.glow, dawn)
        lit.glow.strength += (0.6 - lit.glow.strength) * dawn
        lit.sunStrength *= 1 - 0.3 * dawn
      }
      const { c, s, f, p } = weatherShares(weather)
      if (c + s + f + p < 1e-4) return shade()
      // The haze: pale in fog, dark under a storm.
      const tone = fogTone(1 - live.sunStrength / 3).multiplyScalar(1 - 0.5 * s)
      lit.sunStrength *= (1 - 0.82 * c) * (1 - 0.5 * s) * (1 - 0.6 * f)
      desaturate(lit.sun, 0.5 * c)
      desaturate(lit.sky, 0.6 * c).multiplyScalar(1 - 0.3 * s)
      lit.ambient *= 1 + 0.15 * c - 0.45 * s
      lit.exposure *= 1 + 0.06 * c
      lit.bounce *= 1 - 0.4 * s
      desaturate(lit.air, 0.6 * c).multiplyScalar(1 - 0.45 * s).lerp(tone, 0.85 * f)
      lit.density *= hazeGain(f) * (1 + 0.8 * p)
      // The peak's alpenglow needs the sun; fog fills the valley's haze.
      lit.glow.strength *= (1 - c) * (1 - f)
      lit.haze.strength += (1 - lit.haze.strength) * 0.7 * f
      lit.haze.color.lerp(tone, f)
      lit.ground.lerp(SNOW_GROUND, 0.35 * weather.snow)
      return shade()
    },
  }
}
