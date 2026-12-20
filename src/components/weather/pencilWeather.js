import { boltPath, hashUnit } from './weather'

/**
 * The weather drawn in pencil over the scenes' drawings, on canvases laid among their planes (Weather2D.jsx):
 *
 * - `sky`, behind the ranges: the sky washed grey under cloud, dark before a storm, warm at sunrise and sunset and
 *   deep at night, pencilled clouds drifting with the wind, and lightning;
 * - `mist`, between the far ranges and the near ground: fog lying in the valleys;
 * - `front`, over everything: rain and snow falling at three depths and leaning with the wind, fog over the
 *   ground, gusts, the storm's gloom, and a flash when lightning strikes.
 *
 * Everything is drawn with the drawing's own ink and paper, so it suits either theme.
 */

const clamp01 = (value) => Math.min(1, Math.max(0, value))
const smooth = (a, b, value) => {
  const t = clamp01((value - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const rgba = ([r, g, b], alpha) => `rgba(${r | 0},${g | 0},${b | 0},${clamp01(alpha).toFixed(3)})`
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** A canvas's 2D context, where it can really draw: none where there is no canvas to draw with (as in tests). */
function drawingOn(canvas, options) {
  if (typeof CanvasRenderingContext2D === 'undefined') return null
  const context = canvas.getContext?.('2d', options) ?? null
  return context instanceof CanvasRenderingContext2D ? context : null
}

/** Any CSS colour as [r, g, b], read back from a pixel (so oklch and var() colours work too). */
export function parseColour(css, fallback = [128, 128, 128]) {
  if (typeof document === 'undefined' || !css) return fallback
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const context = drawingOn(probe, { willReadFrequently: true })
  if (!context) return fallback
  context.fillStyle = '#000'
  context.fillStyle = css
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

const luminance = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

/**
 * The drawing's colours, from the page's styles: its ink and paper, and whether the paper is light. `cloud`, one of
 * the drawing's own clouds where there is one, gives the clouds theirs: by moonlight the clouds have a paper and
 * pencil of their own (banffSketch.css), and the weather's clouds should match them.
 */
export function readInk(root = document.documentElement, cloud = null) {
  const style = getComputedStyle(root)
  const ink = parseColour(style.getPropertyValue('--sk-ink').trim(), [38, 35, 31])
  const paper = parseColour(style.getPropertyValue('--sk-paper').trim(), [246, 245, 241])
  const light = luminance(paper) > 0.5
  const own = cloud ? getComputedStyle(cloud) : null
  const cloudPaper = own ? parseColour(own.getPropertyValue('--sk-paper').trim(), paper) : paper
  return {
    ink,
    paper,
    light,
    // A cloud's pencil and paper, and its colour as a storm darkens it: slate by day; by night still a shade
    // lighter than the night sky, so it can be seen.
    cloud: {
      ink: own ? parseColour(own.getPropertyValue('--sk-ink').trim(), ink) : ink,
      paper: cloudPaper,
      storm: light ? [78, 86, 98] : mix(cloudPaper, [0, 0, 0], 0.38),
    },
    // Storm cloud: slate by day, near black by night.
    storm: light ? [78, 86, 98] : [8, 11, 16],
    // Fog: the paper, a little cooler.
    fog: mix(paper, light ? [226, 232, 236] : [70, 82, 96], 0.35),
  }
}

/**
 * The light of each time of day over the sky: [top colour, alpha], [horizon colour, alpha]. Auto adds nothing (the
 * drawing keeps its own light). By day in the dark theme the wash is stronger, to bring the day back.
 */
const SKY_TINTS = {
  auto: null,
  sunrise: [[118, 128, 172], 0.22, [252, 186, 140], 0.5],
  morning: [[168, 198, 232], 0.2, [236, 242, 246], 0.16],
  afternoon: [[112, 160, 214], 0.3, [210, 228, 240], 0.18],
  sunset: [[86, 92, 142], 0.36, [246, 146, 86], 0.56],
  night: [[8, 14, 32], 0.8, [26, 38, 62], 0.62],
}

/** The wash laid over the land for each time of day (Weather2D's tint), by theme: colour, strength, how it is laid on. */
const LAND_TINTS = {
  light: {
    sunrise: { colour: 'rgb(255 214 188)', opacity: 0.42, blend: 'multiply' },
    morning: { colour: 'rgb(232 240 250)', opacity: 0.3, blend: 'multiply' },
    afternoon: { colour: 'rgb(255 248 236)', opacity: 0.2, blend: 'multiply' },
    sunset: { colour: 'rgb(255 184 136)', opacity: 0.5, blend: 'multiply' },
    night: { colour: 'rgb(64 80 118)', opacity: 0.62, blend: 'multiply' },
  },
  dark: {
    sunrise: { colour: 'rgb(255 196 160)', opacity: 0.38, blend: 'soft-light' },
    morning: { colour: 'rgb(214 228 246)', opacity: 0.55, blend: 'soft-light' },
    afternoon: { colour: 'rgb(246 240 226)', opacity: 0.6, blend: 'soft-light' },
    sunset: { colour: 'rgb(255 166 110)', opacity: 0.45, blend: 'soft-light' },
    night: { colour: 'rgb(150 166 204)', opacity: 0.3, blend: 'multiply' },
  },
}

/** The wash over the land for a time of day in the light theme or the dark (null for auto). */
export const landTint = (time, light) => LAND_TINTS[light ? 'light' : 'dark'][time] ?? null

// ── Pencilled clouds ─────────────────────────────────────────────────────────────────────────────────────────

const CLOUDS = 16

/** A cloud's outline: billows along its top (x, y, r as shares of its width), on a flattish base at y 0.5. */
function cloudBillows(seed) {
  const random = (i) => hashUnit(seed * 53 + i)
  const count = 4 + Math.floor(random(1) * 4)
  const billows = []
  for (let i = 0; i < count; i++) {
    const along = (i + 0.5) / count
    // Tallest in the middle, as a heap of cumulus is.
    const height = Math.sin(along * Math.PI) * (0.6 + 0.4 * random(10 + i))
    const r = (0.1 + 0.08 * height + 0.05 * random(20 + i)) * (count < 6 ? 1.15 : 1)
    billows.push({ x: 0.08 + along * 0.84 + (random(30 + i) - 0.5) * 0.06, y: 0.5 - r * 0.55 - height * 0.12, r })
  }
  return billows
}

/** Draws a cloud's shape (its billows and base) as a path, `w` wide, at x, y. */
function cloudPath(context, billows, x, y, w) {
  context.beginPath()
  for (const billow of billows) {
    context.moveTo(x + (billow.x + billow.r) * w, y + billow.y * w)
    context.arc(x + billow.x * w, y + billow.y * w, billow.r * w, 0, Math.PI * 2)
  }
  const first = billows[0]
  const last = billows[billows.length - 1]
  context.rect(x + (first.x - first.r * 0.2) * w, y + 0.32 * w, (last.x - first.x + first.r * 0.4) * w, 0.18 * w)
}

/** A cloud's outline: the top of each billow in two light passes, as an artist's hand goes over a line, and its base. */
function cloudOutline(context, billows, seed, x, y, width, colour, ratio) {
  context.lineCap = 'round'
  for (let pass = 0; pass < 2; pass++) {
    context.strokeStyle = rgba(colour, pass ? 0.22 : 0.45)
    context.lineWidth = (pass ? 0.7 : 1) * ratio
    context.beginPath()
    billows.forEach((billow, i) => {
      const wobble = (hashUnit(seed * 7 + i * 3 + pass) - 0.5) * 0.012 * width
      const cx = x + billow.x * width + wobble
      const cy = y + billow.y * width + wobble
      const r = billow.r * width
      const from = Math.PI * (1.02 + 0.08 * hashUnit(seed + i))
      const to = Math.PI * (1.98 - 0.08 * hashUnit(seed + i + 9))
      context.moveTo(cx + Math.cos(from) * r, cy + Math.sin(from) * r)
      context.arc(cx, cy, r, from, to)
    })
    context.stroke()
  }
  // A light line along its base.
  const first = billows[0]
  const last = billows[billows.length - 1]
  context.strokeStyle = rgba(colour, 0.18)
  context.lineWidth = 0.8 * ratio
  context.beginPath()
  context.moveTo(x + first.x * width, y + 0.5 * width)
  context.quadraticCurveTo(x + width * 0.5, y + 0.52 * width, x + last.x * width, y + 0.49 * width)
  context.stroke()
}

/**
 * A cloud drawn in pencil on a canvas of its own: paper inside, its top outlined in short strokes, a light grey
 * wash and hatching underneath; `shade` instead draws the dark of a storm cloud, laid over the first as the storm
 * gathers, with the outline drawn again over it so the cloud keeps its shape. Returns the `image` and where in it
 * the cloud's own corner (`x`, `y`) lies.
 */
function cloudSprite(seed, width, ink, ratio, shade) {
  const billows = cloudBillows(seed)
  const { cloud } = ink
  const pad = Math.ceil(6 * ratio)
  // Room for every billow, as far as each reaches past the cloud's width, so none is cut off straight.
  const left = Math.min(0, ...billows.map((billow) => billow.x - billow.r))
  const right = Math.max(1, ...billows.map((billow) => billow.x + billow.r))
  const top = Math.min(0, ...billows.map((billow) => billow.y - billow.r))
  const bottom = Math.max(0.55, ...billows.map((billow) => billow.y + billow.r))
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil((right - left) * width + pad * 2)
  canvas.height = Math.ceil((bottom - top) * width + pad * 2)
  const context = canvas.getContext('2d')
  const x = pad - left * width
  const y = pad - top * width
  if (shade) {
    context.save()
    cloudPath(context, billows, x, y, width)
    context.clip()
    const wash = context.createLinearGradient(0, y, 0, y + width * 0.5)
    wash.addColorStop(0, rgba(cloud.storm, 0.42))
    wash.addColorStop(1, rgba(cloud.storm, 0.9))
    context.fillStyle = wash
    context.fillRect(0, 0, canvas.width, canvas.height)
    // Dense hatching, as a pencil darkens a storm cloud.
    context.strokeStyle = rgba(ink.light ? cloud.ink : [0, 0, 0], 0.3)
    context.lineWidth = 0.7 * ratio
    context.beginPath()
    for (let i = -canvas.height; i < canvas.width; i += 3.2 * ratio) {
      context.moveTo(i, canvas.height)
      context.lineTo(i + canvas.height * 0.7, 0)
    }
    context.stroke()
    context.restore()
    cloudOutline(context, billows, seed, x, y, width, cloud.ink, ratio)
    return { image: canvas, x, y }
  }
  context.save()
  cloudPath(context, billows, x, y, width)
  context.fillStyle = rgba(cloud.paper, 0.97)
  context.fill()
  context.clip()
  // Grey beneath, as a soft pencil shades the cloud's underside.
  const under = context.createLinearGradient(0, y + width * 0.18, 0, y + width * 0.5)
  under.addColorStop(0, rgba(cloud.ink, 0))
  under.addColorStop(1, rgba(cloud.ink, ink.light ? 0.12 : 0.2))
  context.fillStyle = under
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = rgba(cloud.ink, ink.light ? 0.13 : 0.2)
  context.lineWidth = 0.6 * ratio
  context.beginPath()
  for (let i = -canvas.height; i < canvas.width; i += 5.5 * ratio) {
    context.moveTo(i, y + width * 0.5)
    context.lineTo(i + width * 0.16, y + width * 0.3)
  }
  context.stroke()
  context.restore()
  cloudOutline(context, billows, seed, x, y, width, cloud.ink, ratio)
  return { image: canvas, x, y }
}

/** A soft bank of fog: an oval of the paper fading at its edges, drawn once and laid down many times. */
function fogSprite(colour) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const context = canvas.getContext('2d')
  context.translate(128, 32)
  context.scale(1, 0.25)
  const glow = context.createRadialGradient(0, 0, 0, 0, 0, 128)
  glow.addColorStop(0, rgba(colour, 0.9))
  glow.addColorStop(0.45, rgba(colour, 0.55))
  glow.addColorStop(1, rgba(colour, 0))
  context.fillStyle = glow
  context.beginPath()
  context.arc(0, 0, 128, 0, Math.PI * 2)
  context.fill()
  return canvas
}

// ── Falling rain and snow ────────────────────────────────────────────────────────────────────────────────────

/** Rain or snow, a fixed set of drops scattered at random depths (z: 0 far … 1 near); only some fall at a time. */
function createFall(count) {
  const x = new Float32Array(count)
  const y = new Float32Array(count)
  const z = new Float32Array(count)
  const phase = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    x[i] = hashUnit(i * 5 + 1)
    y[i] = hashUnit(i * 5 + 2)
    z[i] = hashUnit(i * 5 + 3)
    phase[i] = hashUnit(i * 5 + 4) * Math.PI * 2
  }
  return { count, x, y, z, phase }
}

const BANDS = [
  [0, 0.4],
  [0.4, 0.75],
  [0.75, 1.01],
]

/**
 * A painter for one canvas (`kind`: sky, mist or front). `paint(frame)` draws a frame of the weather `frame.live`
 * (weather.js numbers) in the drawing's ink (`frame.ink`, readInk), at `frame.time` of day, `frame.now` seconds on,
 * `frame.dt` after the last; `frame.strike` is the lightning (lightningAt); `frame.solid` while the 3D view shows
 * instead (only the sky stays, as the 3D view's sky); `frame.still` holds everything still.
 */
export function createPainter(canvas, kind, { lite = false } = {}) {
  const context = drawingOn(canvas)
  // With nothing to draw with, nothing is drawn.
  if (!context) return { resize() {}, setInk() {}, paint() {}, clear() {}, dispose() {} }
  let width = 0
  let height = 0
  let ratio = 1
  let ink = null
  let sprites = null
  let fog = null
  const rain = kind === 'front' ? createFall(lite ? 520 : 1100) : null
  const snow = kind === 'front' ? createFall(lite ? 380 : 760) : null
  const gusts = kind === 'front' ? createFall(14) : null
  let cleared = true

  const makeSprites = () => {
    if (!ink || !width) return
    sprites = []
    for (let i = 0; i < CLOUDS; i++) {
      // High clouds are larger than those far off near the horizon.
      const row = hashUnit(i * 13 + 5)
      const w = width * (0.1 + 0.16 * (1 - row) + 0.05 * hashUnit(i * 13 + 6))
      const light = cloudSprite(i + 1, w, ink, ratio, false)
      sprites.push({
        row,
        w,
        rank: 0.06 + 0.88 * hashUnit(i * 13 + 7),
        start: hashUnit(i * 13 + 8),
        drift: 0.6 + 0.8 * hashUnit(i * 13 + 9),
        light: light.image,
        dark: cloudSprite(i + 1, w, ink, ratio, true).image,
        // Where the cloud's corner lies in its images.
        x: light.x,
        y: light.y,
      })
    }
    fog = fogSprite(ink.fog)
  }

  const clear = () => {
    if (cleared) return
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    cleared = true
  }

  /** The sky: its wash for the time of day and the weather, the clouds, and lightning. */
  const paintSky = (frame) => {
    const { live, time, strike, solid, now } = frame
    const tint = SKY_TINTS[time] ?? null
    const overcast = smooth(0.15, 1, live.cloud)
    const horizon = height * 0.78
    const day = time !== 'night' && time !== 'auto'
    const boost = !ink.light && day ? 2.3 : 1
    if (tint) {
      const sky = context.createLinearGradient(0, 0, 0, horizon)
      sky.addColorStop(0, rgba(tint[0], tint[1] * boost))
      sky.addColorStop(1, rgba(tint[2], tint[3] * boost))
      context.fillStyle = sky
      context.fillRect(0, 0, width, height)
    }
    // Cloud greys the sky, storm darkens it; fog pales it toward the paper.
    const grey = 0.1 * overcast + 0.62 * live.storm
    if (grey > 0.003) {
      const wash = context.createLinearGradient(0, 0, 0, horizon)
      wash.addColorStop(0, rgba(ink.storm, grey * (ink.light ? 0.8 : 1)))
      wash.addColorStop(1, rgba(ink.storm, grey * 0.45))
      context.fillStyle = wash
      context.fillRect(0, 0, width, height)
    }
    // Fog is pale, the haze under a storm dark.
    if (live.fog > 0.01) {
      context.fillStyle = rgba(mix(ink.fog, ink.storm, 0.6 * live.storm), live.fog * 0.62)
      context.fillRect(0, 0, width, height)
    }
    // The 3D view draws its own clouds.
    if (!solid && sprites && live.cloud > 0.05) {
      const blow = live.windX * (0.15 + live.wind) * width * 0.011
      for (const cloud of sprites) {
        const shown = smooth(cloud.rank - 0.08, cloud.rank + 0.08, live.cloud * 1.04)
        if (shown < 0.01) continue
        const span = width + cloud.w * 1.2
        const travel = cloud.start * span + (blow * cloud.drift + 0.0015 * width) * now
        const x = (((travel % span) + span) % span) - cloud.w * 1.1
        const y = height * (0.05 + 0.55 * cloud.row) - cloud.w * 0.2
        context.globalAlpha = shown * (1 - live.fog * 0.6)
        context.drawImage(cloud.light, x - cloud.x, y - cloud.y)
        if (live.storm > 0.02) {
          context.globalAlpha = shown * Math.min(1, live.storm * 1.15) * (1 - live.fog * 0.6)
          context.drawImage(cloud.dark, x - cloud.x, y - cloud.y)
        }
      }
      context.globalAlpha = 1
    }
    if (strike.flash > 0.01) {
      context.fillStyle = `rgba(255,255,255,${(strike.flash * (ink.light ? 0.45 : 0.32)).toFixed(3)})`
      context.fillRect(0, 0, width, height)
      // The 3D view draws its own bolt.
      if (strike.bolt && !solid) paintBolt(strike, horizon)
    }
  }

  /** The bolt, in a glowing pencil line from the cloud base toward the ground. */
  const paintBolt = (strike, horizon) => {
    const { trunk, branches } = boltPath(strike.seed)
    const top = height * 0.3
    const tall = horizon - top
    const x0 = strike.x * width
    const fade = clamp01(1 - strike.age / 0.32)
    const line = (points) => {
      context.beginPath()
      points.forEach((point, i) => (i ? context.lineTo : context.moveTo).call(context, x0 + point.x * tall, top + point.y * tall))
      context.stroke()
    }
    context.lineJoin = 'round'
    context.lineCap = 'round'
    context.shadowColor = 'rgba(255,255,255,0.9)'
    context.shadowBlur = 14 * ratio
    context.strokeStyle = `rgba(255,255,255,${(0.85 * fade).toFixed(3)})`
    context.lineWidth = 4 * ratio
    line(trunk)
    context.shadowBlur = 0
    context.strokeStyle = rgba(ink.light ? ink.ink : [236, 242, 250], 0.85 * fade)
    context.lineWidth = 1.4 * ratio
    line(trunk)
    context.lineWidth = 0.8 * ratio
    for (const branch of branches) line(branch)
  }

  /** Fog lying in the valleys, between the far ranges and the near ground. */
  const paintMist = (frame) => {
    const { live, now } = frame
    if (frame.solid || live.fog < 0.01 || !fog) return
    const blow = live.windX * (0.05 + live.wind) * width * 0.006
    for (let i = 0; i < 9; i++) {
      const w = width * (0.45 + 0.35 * hashUnit(i * 7 + 1))
      const span = width + w
      const travel = hashUnit(i * 7 + 2) * span + (blow + width * 0.002) * (0.5 + hashUnit(i * 7 + 3)) * now
      const x = (((travel % span) + span) % span) - w
      const y = height * (0.34 + 0.4 * hashUnit(i * 7 + 4))
      // Banks of pale fog lie in still air, not under a storm.
      context.globalAlpha = live.fog * (0.55 + 0.4 * hashUnit(i * 7 + 5)) * (1 - 0.6 * live.storm)
      context.drawImage(fog, x, y - w * 0.09, w, w * 0.25)
    }
    context.globalAlpha = 1
  }

  /** Rain, snow, the fog over the ground, gusts, the storm's gloom and lightning's flash. */
  const paintFront = (frame) => {
    const { live, now, dt, strike, still } = frame
    if (frame.solid) return
    if (live.storm > 0.01) {
      context.fillStyle = rgba(ink.storm, live.storm * (ink.light ? 0.16 : 0.22))
      context.fillRect(0, 0, width, height)
    }
    if (live.fog > 0.01 && fog) {
      context.fillStyle = rgba(mix(ink.fog, ink.storm, 0.6 * live.storm), live.fog * 0.3)
      context.fillRect(0, 0, width, height)
      const blow = live.windX * (0.05 + live.wind) * width * 0.01
      for (let i = 0; i < 7; i++) {
        const w = width * (0.5 + 0.4 * hashUnit(i * 11 + 1))
        const span = width + w
        const travel = hashUnit(i * 11 + 2) * span + (blow + width * 0.003) * (0.6 + hashUnit(i * 11 + 3)) * now
        const x = (((travel % span) + span) % span) - w
        const y = height * (0.62 + 0.34 * hashUnit(i * 11 + 4))
        context.globalAlpha = live.fog * 0.65 * (1 - 0.6 * live.storm)
        context.drawImage(fog, x, y - w * 0.1, w, w * 0.28)
      }
      context.globalAlpha = 1
    }
    const scale = height / 900
    const windPx = live.windX * live.wind
    if (live.rain > 0.005) paintRain(live, scale, windPx, still ? 0 : dt)
    if (live.snow > 0.005) paintSnow(live, scale, windPx, still ? 0 : dt, now)
    if (live.wind > 0.45 && !still) paintGusts(live, scale, windPx, dt)
    if (strike.flash > 0.01) {
      context.fillStyle = `rgba(255,255,255,${(strike.flash * 0.18).toFixed(3)})`
      context.fillRect(0, 0, width, height)
    }
  }

  const paintRain = (live, scale, windPx, dt) => {
    const shown = Math.round(rain.count * live.rain)
    context.lineCap = 'round'
    for (const [low, high] of BANDS) {
      const depth = (low + high) / 2
      const fall = (680 + 1100 * depth) * scale
      const across = windPx * (520 + 700 * depth) * scale
      const length = (9 + 30 * depth) * scale * ratio
      const lean = across / fall
      context.strokeStyle = rgba(ink.ink, (0.14 + 0.3 * depth) * (ink.light ? 1 : 1.25))
      context.lineWidth = (0.55 + 0.85 * depth) * ratio
      context.beginPath()
      for (let i = 0; i < shown; i++) {
        const z = rain.z[i]
        if (z < low || z >= high) continue
        rain.y[i] += (dt * fall * (0.9 + 0.2 * z)) / height
        rain.x[i] += (dt * across) / width
        // Back to the top somewhere else, so no drop retraces another's path.
        if (rain.y[i] > 1.05) {
          rain.y[i] -= 1.1
          rain.x[i] += 0.618034
        }
        rain.x[i] -= Math.floor(rain.x[i])
        const x = rain.x[i] * width
        const y = rain.y[i] * height
        context.moveTo(x, y)
        context.lineTo(x - lean * length, y - length)
      }
      context.stroke()
    }
  }

  const paintSnow = (live, scale, windPx, dt, now) => {
    const shown = Math.round(snow.count * live.snow)
    for (const [low, high] of BANDS) {
      const depth = (low + high) / 2
      const fall = (34 + 80 * depth) * scale
      const across = windPx * (90 + 160 * depth) * scale
      const radius = (0.8 + 2.6 * depth) * scale * ratio
      context.beginPath()
      for (let i = 0; i < shown; i++) {
        const z = snow.z[i]
        if (z < low || z >= high) continue
        snow.y[i] += (dt * fall * (0.8 + 0.4 * z)) / height
        snow.x[i] += (dt * across) / width
        if (snow.y[i] > 1.03) snow.y[i] -= 1.06
        snow.x[i] -= Math.floor(snow.x[i])
        const sway = Math.sin(now * (0.5 + 0.9 * z) + snow.phase[i]) * (5 + 12 * z) * scale * ratio
        const x = snow.x[i] * width + sway
        const y = snow.y[i] * height
        const r = radius * (0.7 + 0.6 * snow.phase[i] / (Math.PI * 2))
        context.moveTo(x + r, y)
        context.arc(x, y, r, 0, Math.PI * 2)
      }
      // The nearest flakes drawn round in pencil and left white; the far ones only dots.
      if (depth > 0.5) {
        context.fillStyle = rgba(ink.paper, 0.95)
        context.fill()
        context.strokeStyle = rgba(ink.ink, 0.42)
        context.lineWidth = 0.7 * ratio
        context.stroke()
      } else {
        context.fillStyle = rgba(ink.light ? ink.ink : [232, 238, 246], 0.22 + 0.25 * depth)
        context.fill()
      }
    }
  }

  /** Long faint strokes racing across, as a pencil shows the wind. */
  const paintGusts = (live, scale, windPx, dt) => {
    const strength = smooth(0.45, 1, live.wind)
    const speed = (Math.sign(windPx) || 1) * (900 + 900 * strength) * scale
    context.lineCap = 'round'
    context.strokeStyle = rgba(ink.ink, 0.16 * strength)
    context.lineWidth = 0.8 * ratio
    context.beginPath()
    const count = Math.round(gusts.count * strength)
    for (let i = 0; i < count; i++) {
      gusts.x[i] += (dt * speed * (0.7 + 0.6 * gusts.z[i])) / width
      // A gust gone off one side comes back in at the other, at another height.
      if (gusts.x[i] > 1.3 || gusts.x[i] < -0.3) {
        gusts.x[i] += gusts.x[i] > 1.3 ? -1.6 : 1.6
        gusts.y[i] = (gusts.y[i] + 0.618034) % 1
      }
      const x = gusts.x[i] * width
      const y = (0.15 + 0.75 * gusts.y[i]) * height
      const length = (120 + 220 * gusts.z[i]) * scale * ratio * (Math.sign(windPx) || 1)
      context.moveTo(x, y)
      context.bezierCurveTo(x - length * 0.35, y - 6 * scale * ratio, x - length * 0.7, y + 5 * scale * ratio, x - length, y)
    }
    context.stroke()
  }

  return {
    /** Size the canvas to `w` × `h` CSS pixels at `pixelRatio`. */
    resize(w, h, pixelRatio) {
      ratio = pixelRatio
      const nextW = Math.max(1, Math.round(w * pixelRatio))
      const nextH = Math.max(1, Math.round(h * pixelRatio))
      if (nextW === canvas.width && nextH === canvas.height && width) return
      canvas.width = nextW
      canvas.height = nextH
      width = nextW
      height = nextH
      cleared = false
      if (kind === 'sky') makeSprites()
      else if (ink) fog = fogSprite(ink.fog)
    },
    /** The drawing's colours changed (the theme). */
    setInk(next) {
      ink = next
      if (kind === 'sky') makeSprites()
      else fog = fogSprite(ink.fog)
    },
    paint(frame) {
      if (!ink || !width) return
      clear()
      cleared = false
      context.setTransform(1, 0, 0, 1, 0, 0)
      if (kind === 'sky') paintSky(frame)
      else if (kind === 'mist') paintMist(frame)
      else paintFront(frame)
    },
    clear,
    dispose() {
      sprites = null
      fog = null
      canvas.width = canvas.height = 0
    },
  }
}
