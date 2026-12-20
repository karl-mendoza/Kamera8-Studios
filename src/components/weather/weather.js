/**
 * The weather over the site's scenes (About, Weddings, Contact), the same in the drawing and in 3D: what can be
 * chosen (a condition, a time of day, and the settings beneath them), what each comes to in numbers, how those
 * numbers ease from one weather to the next, and when lightning strikes. Nothing here draws: pencilWeather.js draws
 * it in pencil, Weather3D.jsx in the round.
 */

export const CONDITIONS = [
  { id: 'clear', label: 'Clear' },
  { id: 'partly-cloudy', label: 'Partly cloudy' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'fog', label: 'Fog' },
  { id: 'windy', label: 'Windy' },
  { id: 'rain', label: 'Rain' },
  { id: 'thunderstorm', label: 'Thunderstorm' },
  { id: 'snow', label: 'Snow' },
]

/** The time of day the scene is lit for. Auto keeps each scene's own light: day in the light theme, night in the dark. */
export const TIMES = [
  { id: 'auto', label: 'Auto', note: 'day / night' },
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
]

/**
 * What choosing a condition sets its settings to: how hard it rains or snows (`intensity`, 0 … 1), the wind's
 * strength (`wind`, 0 calm … 1 a gale) and where it blows from (`direction`, degrees: 0 north, 90 east), how much
 * of the sky is cloud (`clouds`, 0 … 1), and how far one can see (`visibility`, 1 clear … 0 thick fog).
 */
export const PRESETS = {
  clear: { intensity: 0, wind: 0.15, direction: 250, clouds: 0.05, visibility: 1 },
  'partly-cloudy': { intensity: 0, wind: 0.25, direction: 250, clouds: 0.45, visibility: 0.95 },
  overcast: { intensity: 0, wind: 0.3, direction: 240, clouds: 0.92, visibility: 0.8 },
  fog: { intensity: 0, wind: 0.05, direction: 250, clouds: 0.55, visibility: 0.15 },
  windy: { intensity: 0, wind: 0.85, direction: 260, clouds: 0.4, visibility: 0.9 },
  rain: { intensity: 0.6, wind: 0.35, direction: 240, clouds: 0.88, visibility: 0.62 },
  thunderstorm: { intensity: 0.85, wind: 0.6, direction: 230, clouds: 1, visibility: 0.45 },
  snow: { intensity: 0.55, wind: 0.2, direction: 300, clouds: 0.85, visibility: 0.55 },
}

export const DEFAULT_WEATHER = { condition: 'clear', time: 'auto', ...PRESETS.clear }

const clamp01 = (value) => Math.min(1, Math.max(0, value))
const number = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)

/** What falls in a condition: rain, snow or nothing. */
export const precipitation = (condition) => (condition === 'rain' || condition === 'thunderstorm' ? 'rain' : condition === 'snow' ? 'snow' : null)

/** Settings made whole and in range, whatever was stored: an unknown condition or time becomes clear and auto. */
export function normalizeWeather(raw) {
  const condition = CONDITIONS.some(({ id }) => id === raw?.condition) ? raw.condition : DEFAULT_WEATHER.condition
  const time = TIMES.some(({ id }) => id === raw?.time) ? raw.time : DEFAULT_WEATHER.time
  const preset = PRESETS[condition]
  const direction = number(raw?.direction, preset.direction)
  return {
    condition,
    time,
    intensity: clamp01(number(raw?.intensity, preset.intensity)),
    wind: clamp01(number(raw?.wind, preset.wind)),
    direction: ((Math.round(direction) % 360) + 360) % 360,
    clouds: clamp01(number(raw?.clouds, preset.clouds)),
    visibility: clamp01(number(raw?.visibility, preset.visibility)),
  }
}

/** The settings after choosing `condition`: its preset, the time of day kept. */
export const chooseCondition = (settings, condition) => normalizeWeather({ ...settings, condition, ...PRESETS[condition] })

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']

/** The compass point nearest a direction in degrees (0 north, 90 east). */
export const compassPoint = (degrees) => COMPASS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16]

/** Where the wind blows to, from where it blows from (degrees): east along +x, north along −z, as the scenes lie. */
export function windVector(direction) {
  const radians = (direction * Math.PI) / 180
  return { x: -Math.sin(radians), z: Math.cos(radians) }
}

/**
 * The weather in numbers, 0 … 1 each: how much of the sky is cloud (`cloud`), how dark the cloud is (`storm`),
 * how hard it rains and snows (`rain`, `snow`), how thick the fog (`fog`), how strong the wind (`wind`) and where
 * it blows to (`windX`, `windZ`: a unit vector), and how often lightning strikes (`lightning`).
 */
export function resolveWeather(settings) {
  const { condition, intensity, wind, direction, clouds, visibility } = normalizeWeather(settings)
  const falling = precipitation(condition)
  const to = windVector(direction)
  const storm =
    condition === 'thunderstorm' ? 0.7 + 0.3 * intensity : condition === 'rain' ? 0.25 + 0.3 * intensity : condition === 'snow' ? 0.12 + 0.12 * intensity : 0
  return {
    cloud: clouds,
    storm: storm * (0.4 + 0.6 * clouds),
    rain: falling === 'rain' ? intensity : 0,
    snow: falling === 'snow' ? intensity : 0,
    fog: 1 - visibility,
    wind,
    windX: to.x,
    windZ: to.z,
    lightning: condition === 'thunderstorm' ? 0.35 + 0.65 * intensity : 0,
  }
}

/**
 * How long, in seconds, each number takes to come most of the way to a new weather: the fog and the cloud slowly,
 * as weather does, the rain sooner.
 */
const SETTLE = { cloud: 3.2, storm: 3.2, rain: 2.2, snow: 2.6, fog: 3.6, wind: 2.4, windX: 2.4, windZ: 2.4, lightning: 1.5 }

/**
 * The weather as it is right now, easing toward `settings`: `live` holds the numbers resolveWeather gives, and
 * `step(settings, seconds, still)` moves them on (straight there if `still`). Returns whether anything moved.
 */
export function createWeatherLive(settings = DEFAULT_WEATHER) {
  let source = settings
  let target = resolveWeather(settings)
  const live = { ...target }
  return {
    live,
    target: () => target,
    step(next, seconds, still = false) {
      if (next !== source) {
        source = next
        target = resolveWeather(next)
      }
      let moving = false
      for (const key of Object.keys(SETTLE)) {
        const gap = target[key] - live[key]
        if (Math.abs(gap) < 1e-4) {
          live[key] = target[key]
          continue
        }
        moving = true
        live[key] = still ? target[key] : live[key] + gap * (1 - Math.exp(-Math.min(seconds, 0.25) * (3 / SETTLE[key])))
      }
      // The wind's direction eased as a vector, so it turns the short way round; kept a unit vector.
      const length = Math.hypot(live.windX, live.windZ)
      if (length > 1e-3) {
        live.windX /= length
        live.windZ /= length
      }
      return moving
    },
  }
}

/** How much the weather is doing: nothing to draw below this. */
export const weatherIsQuiet = (live) => live.rain < 0.005 && live.snow < 0.005 && live.fog < 0.02 && live.cloud < 0.12 && live.lightning < 0.005 && live.wind < 0.2

/** The wind's pull on the trees and plants, from its strength: 1 is each scene's own breeze, calm stills them. */
export const swayGain = (wind) => (wind <= 0.15 ? 0.35 + (0.65 * wind) / 0.15 : 1 + (3 * (wind - 0.15)) / 0.85)

// ── Lightning ────────────────────────────────────────────────────────────────────────────────────────────────
// Strikes are worked out from the clock, the same for the drawing and the 3D view, so a flash lights both at once.
// Each strike is one soft flash, at least 0.75 s after the last, so the light never strobes (WCAG: under three
// flashes a second).

const SLOT = 2.5
const NONE = Object.freeze({ flash: 0, seed: -1, x: 0.5, age: 0, bolt: false })

/** A repeatable random number 0 … 1 from a whole number. */
export function hashUnit(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b)
  x ^= x >>> 13
  x = Math.imul(x, 0xc2b2ae35)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

/**
 * The lightning at `seconds` (on any steady clock) for a storm striking at `rate` (0 … 1): how bright its flash
 * (`flash`, 0 … 1), which strike it is (`seed`), where across the view (`x`, 0 … 1), how long ago it struck
 * (`age`, s), and whether its bolt still shows (`bolt`).
 */
export function lightningAt(seconds, rate) {
  if (!(rate > 0)) return NONE
  const slot = Math.floor(seconds / SLOT)
  let best = NONE
  for (let s = slot - 1; s <= slot; s++) {
    if (hashUnit(s * 4 + 1) > rate * 0.55) continue
    const start = (s + 0.15 + 0.7 * hashUnit(s * 4 + 2)) * SLOT
    const age = seconds - start
    if (age < 0 || age > 1.2) continue
    // A sharp rise, a fall over a quarter second, and the cloud glowing a little after.
    const flash = age < 0.04 ? age / 0.04 : Math.exp(-(age - 0.04) * 9) * 0.85 + 0.15 * Math.exp(-(age - 0.04) * 2.2)
    if (flash > best.flash) best = { flash, seed: s, x: 0.12 + 0.76 * hashUnit(s * 4 + 3), age, bolt: age < 0.32 }
  }
  return best
}

/**
 * A lightning bolt's path from its strike's `seed`: points from the cloud (y 0) down to the ground (y 1), each
 * `x` a share of the bolt's height off its line, and a branch or two (lists of points of their own).
 */
export function boltPath(seed, steps = 14) {
  const random = (i) => hashUnit(seed * 131 + i)
  const trunk = [{ x: 0, y: 0 }]
  let x = 0
  for (let i = 1; i <= steps; i++) {
    x += (random(i) - 0.5) * 0.16
    trunk.push({ x, y: i / steps })
  }
  const branches = []
  const count = 1 + Math.floor(random(97) * 2)
  for (let b = 0; b < count; b++) {
    const from = 2 + Math.floor(random(101 + b) * (steps - 6))
    const side = random(111 + b) < 0.5 ? -1 : 1
    const branch = [trunk[from]]
    let { x: bx, y: by } = trunk[from]
    const length = 3 + Math.floor(random(121 + b) * 4)
    for (let i = 1; i <= length; i++) {
      bx += side * (0.03 + random(131 + b * 9 + i) * 0.06)
      by += (0.6 + random(171 + b * 9 + i) * 0.5) / steps
      branch.push({ x: bx, y: by })
    }
    branches.push(branch)
  }
  return { trunk, branches }
}
