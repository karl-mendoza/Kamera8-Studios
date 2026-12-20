// @vitest-environment node
import { Color, HemisphereLight, PerspectiveCamera, Scene } from 'three'
import { describe, expect, it } from 'vitest'
import { PALETTES } from '@/components/about/banff3d/palette'
import { MOODS } from '@/components/weddings/scene3d/weddingLight'
import { createWeatherGoal, gradePalette, hazeGain, timePalette, TIME_PALETTES } from '@/components/weather/atmosphere'
import { createMoodGrade, weddingLightFor } from '@/components/weather/mood'
import { BANFF_WEATHER, CONTACT_WEATHER, WEDDING_WEATHER } from '@/components/weather/scenes'
import { weatherStyle } from '@/components/weather/useWeatherStyle'
import {
  boltPath,
  chooseCondition,
  compassPoint,
  CONDITIONS,
  createWeatherLive,
  DEFAULT_WEATHER,
  lightningAt,
  normalizeWeather,
  PRESETS,
  resolveWeather,
  swayGain,
  TIMES,
  weatherIsQuiet,
  windVector,
} from '@/components/weather/weather'
import { createSceneWeather, createWeatherEffects, createWeatherFog } from '@/components/weather/sceneWeather'
import { getWeather, resetWeather, selectCondition, updateWeather } from '@/components/weather/weatherStore'
import { windGain } from '@/components/weather/wind'

const settled = (settings) => {
  const weather = createWeatherLive(DEFAULT_WEATHER)
  weather.step(settings, 0, true)
  return weather.live
}

describe('weather settings', () => {
  it('offers every condition and time of day, each with its own settings', () => {
    expect(CONDITIONS.map(({ id }) => id)).toEqual(['clear', 'partly-cloudy', 'overcast', 'fog', 'windy', 'rain', 'thunderstorm', 'snow'])
    expect(TIMES.map(({ id }) => id)).toEqual(['auto', 'sunrise', 'morning', 'afternoon', 'sunset', 'night'])
    for (const { id } of CONDITIONS) expect(PRESETS[id]).toBeDefined()
    expect(DEFAULT_WEATHER).toMatchObject({ condition: 'clear', time: 'auto' })
  })

  it('makes whatever was stored whole and in range', () => {
    expect(normalizeWeather(null)).toEqual(DEFAULT_WEATHER)
    expect(normalizeWeather({ condition: 'hail', time: 'teatime' })).toEqual(DEFAULT_WEATHER)
    const odd = normalizeWeather({ condition: 'rain', intensity: 4, wind: -1, direction: -90, clouds: Number.NaN, visibility: '0.2' })
    expect(odd).toMatchObject({ condition: 'rain', intensity: 1, wind: 0, direction: 270, clouds: PRESETS.rain.clouds, visibility: PRESETS.rain.visibility })
    expect(normalizeWeather({ direction: 725 }).direction).toBe(5)
  })

  it('brings a condition\'s own settings with it and keeps the time of day', () => {
    const chosen = chooseCondition({ ...DEFAULT_WEATHER, time: 'sunset', wind: 0.9 }, 'snow')
    expect(chosen).toEqual({ condition: 'snow', time: 'sunset', ...PRESETS.snow })
  })

  it('names the wind by the compass and blows it the way it goes', () => {
    expect(compassPoint(0)).toBe('N')
    expect(compassPoint(250)).toBe('WSW')
    expect(compassPoint(-90)).toBe('W')
    // A west wind blows east (+x); a north wind blows south, toward the viewer (+z).
    expect(windVector(270).x).toBeCloseTo(1)
    expect(windVector(0).z).toBeCloseTo(1)
  })
})

describe('weather in numbers', () => {
  it('is quiet in clear weather: nothing to draw', () => {
    const live = resolveWeather(DEFAULT_WEATHER)
    expect(live).toMatchObject({ rain: 0, snow: 0, storm: 0, fog: 0, lightning: 0 })
    expect(weatherIsQuiet(live)).toBe(true)
  })

  it('rains, snows, storms and fogs as each condition should', () => {
    const at = (condition) => resolveWeather(chooseCondition(DEFAULT_WEATHER, condition))
    expect(at('rain').rain).toBeGreaterThan(0.5)
    expect(at('rain').snow).toBe(0)
    expect(at('snow').snow).toBeGreaterThan(0.5)
    expect(at('thunderstorm').lightning).toBeGreaterThan(0.5)
    expect(at('thunderstorm').storm).toBeGreaterThan(at('rain').storm)
    expect(at('fog').fog).toBeGreaterThan(0.8)
    expect(at('windy').wind).toBeGreaterThan(0.8)
    expect(at('overcast').cloud).toBeGreaterThan(at('partly-cloudy').cloud)
    for (const condition of ['partly-cloudy', 'overcast', 'fog', 'windy', 'rain', 'thunderstorm', 'snow']) expect(weatherIsQuiet(at(condition))).toBe(false)
  })

  it('eases from one weather to the next, and jumps there when still', () => {
    const storm = chooseCondition(DEFAULT_WEATHER, 'thunderstorm')
    const weather = createWeatherLive(DEFAULT_WEATHER)
    expect(weather.step(storm, 0.1)).toBe(true)
    expect(weather.live.rain).toBeGreaterThan(0)
    expect(weather.live.rain).toBeLessThan(0.3)
    for (let i = 0; i < 400; i++) weather.step(storm, 0.05)
    expect(weather.live.rain).toBeCloseTo(resolveWeather(storm).rain, 3)
    expect(weather.step(storm, 0.05)).toBe(false)
    const still = createWeatherLive(DEFAULT_WEATHER)
    still.step(storm, 0.016, true)
    expect(still.live).toEqual(resolveWeather(storm))
  })

  it('turns the wind the short way round and keeps its direction a unit vector', () => {
    const weather = createWeatherLive({ ...DEFAULT_WEATHER, direction: 350 })
    const target = { ...DEFAULT_WEATHER, direction: 10 }
    for (let i = 0; i < 30; i++) {
      weather.step(target, 0.05)
      expect(Math.hypot(weather.live.windX, weather.live.windZ)).toBeCloseTo(1, 6)
      // Through north, never round by the south.
      expect(weather.live.windZ).toBeGreaterThan(0.9)
    }
  })

  it('sways the trees as each scene does in its own breeze, stills them in a calm, bends them in a gale', () => {
    expect(swayGain(DEFAULT_WEATHER.wind)).toBeCloseTo(1)
    expect(swayGain(0)).toBeCloseTo(0.35)
    expect(swayGain(1)).toBeCloseTo(4)
  })
})

describe('lightning', () => {
  it('never strikes in a calm and is the same for every clock that reads the same time', () => {
    expect(lightningAt(123.4, 0).flash).toBe(0)
    expect(lightningAt(200, 0.9)).toEqual(lightningAt(200, 0.9))
  })

  it('flashes softly, one strike at a time, never closer than 0.75 s (under three flashes a second)', () => {
    let last = null
    let previous = -1
    let strikes = 0
    let gap = Infinity
    for (let ms = 0; ms < 600000; ms += 5) {
      const strike = lightningAt(ms / 1000, 1)
      expect(strike.flash).toBeLessThanOrEqual(1)
      if (strike.flash > 0 && strike.seed !== previous) {
        const start = ms / 1000 - strike.age
        if (last !== null) gap = Math.min(gap, start - last)
        last = start
        previous = strike.seed
        strikes += 1
      }
    }
    expect(strikes).toBeGreaterThan(50)
    expect(gap).toBeGreaterThanOrEqual(0.75 - 0.006)
  })

  it('draws the same bolt for the same strike, from the cloud down to the ground', () => {
    const bolt = boltPath(42)
    expect(boltPath(42)).toEqual(bolt)
    expect(boltPath(43)).not.toEqual(bolt)
    expect(bolt.trunk[0]).toEqual({ x: 0, y: 0 })
    expect(bolt.trunk.at(-1).y).toBe(1)
    for (let i = 1; i < bolt.trunk.length; i++) expect(bolt.trunk[i].y).toBeGreaterThan(bolt.trunk[i - 1].y)
    expect(bolt.branches.length).toBeGreaterThanOrEqual(1)
  })
})

describe('the chosen weather', () => {
  it('is one for every scene, kept as settings in range', () => {
    selectCondition('rain')
    expect(getWeather()).toMatchObject({ condition: 'rain', ...PRESETS.rain })
    updateWeather({ time: 'sunset', intensity: 3 })
    expect(getWeather()).toMatchObject({ condition: 'rain', time: 'sunset', intensity: 1 })
    resetWeather()
    expect(getWeather()).toMatchObject({ condition: 'rain', time: 'sunset', ...PRESETS.rain })
    selectCondition('clear')
    updateWeather({ time: 'auto' })
    expect(getWeather()).toEqual(DEFAULT_WEATHER)
  })
})

/** A palette (Colors and numbers) as plain hex and numbers, to compare. */
const plain = (palette) => Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, value instanceof Color ? value.getHexString() : Number(value.toFixed(6))]))
const asPalette = (source) => Object.fromEntries(Object.entries(source).map(([key, value]) => [key, typeof value === 'string' ? new Color(value) : value]))

describe('the weather in the 3D light', () => {
  it('leaves each scene\'s own light as it is in clear weather at auto', () => {
    const clear = settled(DEFAULT_WEATHER)
    for (const theme of ['light', 'dark']) {
      const goal = createWeatherGoal()
      expect(plain(goal.update(theme, 'auto', clear, 0.016))).toEqual(plain(asPalette(PALETTES[theme])))
    }
  })

  it('lights each time of day by its own palette, and auto by the theme\'s', () => {
    expect(timePalette('dark', 'auto')).toBe(PALETTES.dark)
    expect(timePalette('light', 'night')).toBe(PALETTES.dark)
    expect(timePalette('dark', 'morning')).toBe(PALETTES.light)
    expect(timePalette('light', 'sunset')).toBe(TIME_PALETTES.sunset)
    for (const palette of Object.values(TIME_PALETTES)) expect(Object.keys(palette).sort()).toEqual(Object.keys(PALETTES.light).sort())
  })

  it('eases into a new time of day over a few seconds rather than jumping', () => {
    const clear = settled(DEFAULT_WEATHER)
    const goal = createWeatherGoal()
    goal.update('light', 'auto', clear, 0.016)
    const first = goal.update('light', 'sunset', clear, 0.016).sunStrength
    expect(first).toBeLessThan(PALETTES.light.sunStrength)
    expect(first).toBeGreaterThan(TIME_PALETTES.sunset.sunStrength)
    let strength = first
    for (let i = 0; i < 600; i++) strength = goal.update('light', 'sunset', clear, 0.016).sunStrength
    expect(strength).toBeCloseTo(TIME_PALETTES.sunset.sunStrength, 3)
    expect(goal.update('light', 'sunset', clear, 0.016, true).sunStrength).toBeCloseTo(TIME_PALETTES.sunset.sunStrength, 6)
  })

  it('dims the sun, hides its disc, the stars and the bow under cloud, darkens a storm and thickens the haze in fog', () => {
    const base = asPalette(PALETTES.light)
    const out = asPalette(PALETTES.light)
    const overcast = gradePalette(base, settled(chooseCondition(DEFAULT_WEATHER, 'overcast')), out)
    expect(overcast.sunStrength).toBeLessThan(base.sunStrength * 0.3)
    expect(overcast.veil).toBe(1)
    expect(overcast.bow).toBeLessThan(0.1)
    const storm = gradePalette(base, settled(chooseCondition(DEFAULT_WEATHER, 'thunderstorm')), asPalette(PALETTES.light))
    expect(storm.skyTop.getHSL({}).l).toBeLessThan(base.skyTop.getHSL({}).l)
    expect(storm.ambient).toBeLessThan(base.ambient)
    const fog = gradePalette(base, settled(chooseCondition(DEFAULT_WEATHER, 'fog')), asPalette(PALETTES.light))
    expect(fog.fogDensity).toBeGreaterThan(base.fogDensity * 30)
    const night = gradePalette(asPalette(PALETTES.dark), settled(chooseCondition(DEFAULT_WEATHER, 'overcast')), asPalette(PALETTES.dark))
    expect(night.stars).toBeLessThan(0.05)
    expect(hazeGain(0)).toBe(1)
  })

  it('lights the Weddings scene by the time of day\'s moment, and leaves its own mood in clear weather at auto', () => {
    expect(weddingLightFor('dark', 'golden', 'auto')).toEqual({ theme: 'dark', moment: 'golden' })
    expect(weddingLightFor('dark', 'golden', 'afternoon')).toEqual({ theme: 'light', moment: 'celebration' })
    expect(weddingLightFor('light', 'vows', 'sunset')).toEqual({ theme: 'light', moment: 'golden' })
    expect(weddingLightFor('light', 'vows', 'night')).toEqual({ theme: 'dark', moment: 'vows' })
    const mood = MOODS.light.celebration
    const live = {
      ...Object.fromEntries(Object.entries(mood).map(([key, value]) => [key, typeof value === 'string' ? new Color(value) : Array.isArray(value) ? { color: new Color(value[0]), strength: value[1] } : value])),
      weights: { x: 1, y: 0, z: 0 },
      sunDirection: { x: 0, y: 1, z: 0 },
    }
    const grade = createMoodGrade()
    const lit = grade.update(live, settled(DEFAULT_WEATHER), 'auto', 0.016)
    expect(lit.sun.getHexString()).toBe(live.sun.getHexString())
    expect(lit.sunStrength).toBe(mood.sunStrength)
    expect(lit.density).toBe(mood.density)
    expect(lit.glow.strength).toBe(mood.glow[1])
    const stormy = grade.update(live, settled(chooseCondition(DEFAULT_WEATHER, 'thunderstorm')), 'auto', 0.016)
    expect(stormy.sunStrength).toBeLessThan(mood.sunStrength * 0.2)
    expect(grade.tones.night).toBeGreaterThan(0.5)
  })

  it('leaves the drawing\'s own sky and trees as they are in clear weather', () => {
    expect(weatherStyle(DEFAULT_WEATHER, 'light')).toEqual({ '--wx-sway': '1.000', '--wx-sun': '1.000', '--wx-stars': '1.000' })
    const overcast = weatherStyle(chooseCondition(DEFAULT_WEATHER, 'overcast'), 'light')
    expect(Number(overcast['--wx-sun'])).toBe(0)
    expect(Number(overcast['--wx-stars'])).toBeLessThan(0.05)
    expect(Number(weatherStyle(chooseCondition(DEFAULT_WEATHER, 'windy'), 'light')['--wx-sway'])).toBeGreaterThan(2.5)
  })
})

/** A frame as R3F gives it, for a camera looking down −z. */
function frameFor(scene, seconds = 10) {
  const camera = new PerspectiveCamera(50, 16 / 9, 0.5, 20000)
  camera.position.set(0, 1.7, 0)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  return { camera, scene, clock: { elapsedTime: seconds }, gl: { getDrawingBufferSize: (out) => out.set(1600, 900) } }
}

describe('the weather in a 3D scene', () => {
  it('measures every scene\'s weather', () => {
    for (const place of [BANFF_WEATHER, WEDDING_WEATHER, CONTACT_WEATHER]) {
      expect(Object.keys(place).sort()).toEqual(['bolt', 'deck', 'rain', 'snow'])
      expect(place.deck.extent).toHaveLength(2)
      expect(place.rain.box).toHaveLength(3)
    }
  })

  it('shows nothing in clear weather, the rain and cloud in rain, the snow in snow', () => {
    const scene = new Scene()
    const effects = createWeatherEffects(BANFF_WEATHER, 'low')
    scene.add(effects.group)
    const tones = { lit: new Color('#ffffff'), shaded: new Color('#999999'), air: new Color('#dddddd'), night: 0 }
    const [deck, rain, snow] = effects.group.children
    const show = (condition) => {
      const weather = { live: settled(chooseCondition(DEFAULT_WEATHER, condition)), strike: { flash: 0, seed: -1, x: 0.5, age: 0, bolt: false } }
      effects.update(frameFor(scene), weather, tones)
      return [deck.visible, rain.visible, snow.visible]
    }
    expect(show('clear')).toEqual([false, false, false])
    expect(show('rain')).toEqual([true, true, false])
    expect(show('snow')).toEqual([true, false, true])
    // The rain leans with the wind.
    const lean = rain.material.uniforms.velocity.value
    show('rain')
    expect(Math.hypot(lean.x, lean.z)).toBeGreaterThan(0)
    expect(lean.y).toBeLessThan(0)
    effects.dispose()
  })

  it('strikes a bolt while it shows, flashes the scene\'s light for a frame and puts it back', () => {
    const scene = new Scene()
    const light = new HemisphereLight('#ffffff', '#000000', 1)
    const sky = new Color('#336699')
    scene.add(light)
    const effects = createWeatherEffects(BANFF_WEATHER, 'low')
    scene.add(effects.group)
    effects.flashing([sky])
    const detach = effects.attach(scene)
    const tones = { lit: new Color('#ffffff'), shaded: new Color('#999999'), air: new Color('#dddddd'), night: 0 }
    const weather = { live: settled(chooseCondition(DEFAULT_WEATHER, 'thunderstorm')), strike: { flash: 0.9, seed: 7, x: 0.3, age: 0.05, bolt: true } }
    const frame = frameFor(scene)
    effects.update(frame, weather, tones)
    const bolts = () => scene.children.filter((child) => child.isMesh)
    expect(bolts()).toHaveLength(1)
    // Lit for the drawing of the frame, a reflection drawn inside it included, and as it was after.
    scene.onBeforeRender()
    expect(light.intensity).toBeGreaterThan(2)
    expect(sky.getHexString()).not.toBe('336699')
    scene.onBeforeRender()
    scene.onAfterRender()
    expect(light.intensity).toBeGreaterThan(2)
    scene.onAfterRender()
    expect(light.intensity).toBe(1)
    expect(sky.getHexString()).toBe('336699')
    effects.update(frame, { ...weather, strike: { flash: 0.1, seed: 7, x: 0.3, age: 0.6, bolt: false } }, tones)
    expect(bolts()).toHaveLength(0)
    detach()
    effects.dispose()
  })

  it('keeps the plants\' own breeze unless the wind changes, and gives it back when it goes', () => {
    selectCondition('windy')
    const weather = createSceneWeather()
    weather.step(0.016)
    expect(windGain.value).toBeGreaterThan(2.5)
    // With reduced motion nothing sways at all: the plants keep their own (still) breeze.
    weather.step(0.016, true)
    expect(windGain.value).toBe(1)
    weather.release()
    expect(windGain.value).toBe(1)
    selectCondition('clear')
    const calm = createSceneWeather()
    calm.step(0.016)
    expect(windGain.value).toBeCloseTo(1)
    calm.release()
  })

  it('lays no fog in clear air and thickens it toward what the camera looks at in fog', () => {
    const scene = new Scene()
    const weatherFog = createWeatherFog()
    const detach = weatherFog.attach(scene)
    expect(scene.fog).toBe(weatherFog.fog)
    const camera = new PerspectiveCamera()
    camera.position.set(0, 12, 104)
    weatherFog.update(camera, 0, new Color('#dddddd'), 106)
    expect(weatherFog.fog.near).toBeGreaterThan(1e5)
    weatherFog.update(camera, 0.85, new Color('#dddddd'), 106)
    expect(weatherFog.fog.near).toBeLessThan(camera.position.length())
    expect(weatherFog.fog.far).toBeGreaterThan(weatherFog.fog.near)
    detach()
    expect(scene.fog).toBe(null)
  })
})
