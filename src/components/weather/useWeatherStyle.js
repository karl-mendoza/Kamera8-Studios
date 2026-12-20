import { useMemo } from 'react'
import { useThemeName } from './useThemeName'
import { swayGain } from './weather'
import { useWeather } from './weatherStore'

const clamp01 = (value) => Math.min(1, Math.max(0, value))
const smooth = (a, b, value) => {
  const t = clamp01((value - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** The weather's say over a drawing's sky and trees, from the settings and the theme (useWeatherStyle). */
export function weatherStyle({ wind, clouds, visibility, time }, theme) {
  const sun = (1 - smooth(0.3, 0.92, clouds)) * (0.15 + 0.85 * visibility ** 2) * (time === 'night' && theme !== 'dark' ? 0 : 1)
  const stars = (1 - smooth(0.15, 0.8, clouds)) ** 2 * visibility
  return { '--wx-sway': swayGain(wind).toFixed(3), '--wx-sun': sun.toFixed(3), '--wx-stars': stars.toFixed(3) }
}

/**
 * The weather's say over the drawing's own sky and trees, as custom properties for its root (the sketches' CSS reads
 * them, easing each change in): how hard the trees sway (`--wx-sway`), how much of the sun and the rainbow shows
 * through the cloud and fog (`--wx-sun`; none by night in the light theme, whose sun it is), and how much of the
 * stars (`--wx-stars`). Clear weather leaves the drawing as it is.
 */
export function useWeatherStyle() {
  const { wind, clouds, visibility, time } = useWeather()
  const theme = useThemeName()
  return useMemo(() => weatherStyle({ wind, clouds, visibility, time }, theme), [wind, clouds, visibility, time, theme])
}
