import { useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { createWeatherLive, lightningAt, weatherIsQuiet } from './weather'
import { createPainter, landTint, readInk } from './pencilWeather'
import { useThemeName } from './useThemeName'
import { getWeather, subscribeWeather, useWeather } from './weatherStore'

/**
 * The weather in the drawing: canvases laid among its planes (`sky` behind the ranges, `mist` between them and the
 * near ground, `front` over everything), drawn by pencilWeather.js. One clock and one easing weather serve every canvas
 * on the page, so a change of weather comes over the whole drawing together and a lightning flash lights it all at
 * once (and the 3D view too, which keeps the same clock). Nothing is drawn while the drawing is off screen, the tab
 * is hidden, or the weather is still; with reduced motion the weather is drawn once, at rest, and never flashes.
 */

const layers = new Set()
let weather = null
let last = 0
let frame = 0
let even = false

const NO_STRIKE = { flash: 0, seed: -1, x: 0.5, age: 0, bolt: false }

function tick(ms) {
  frame = 0
  const now = ms / 1000
  const dt = last ? Math.min(0.1, now - last) : 0
  last = now
  const showing = [...layers].filter((layer) => layer.showing && layer.sized && !layer.off)
  if (!showing.length) {
    last = 0
    return
  }
  const still = showing.every((layer) => layer.still)
  const settings = getWeather()
  weather ??= createWeatherLive(settings)
  const moving = weather.step(settings, dt, still)
  const live = weather.live
  const strike = still ? NO_STRIKE : lightningAt(performance.now() / 1000, live.lightning)
  const quiet = weatherIsQuiet(live)
  // Cloud and fog only drift: half the frames are enough for them; rain, snow, wind and lightning get every one.
  const lively = live.rain > 0.005 || live.snow > 0.005 || live.lightning > 0.005 || live.wind > 0.45
  even = !even
  if (moving || lively || even || still || showing.some((layer) => layer.dirty)) {
    for (const layer of showing) {
      if (layer.dirty || !quiet || moving || settings.time !== 'auto' || strike.flash > 0) {
        layer.painter.paint({ live, time: settings.time, now, dt, strike, still: layer.still, solid: layer.solid })
        layer.dirty = false
      } else layer.painter.clear()
    }
  }
  if (!still && (moving || !quiet)) frame = requestAnimationFrame(tick)
  // Settled back to clear: leave nothing behind.
  else if (quiet && !moving && settings.time === 'auto') for (const layer of showing) layer.painter.clear()
}

/** Draw again soon: the weather, a canvas's size or the theme changed, or a canvas came into view. */
function wake() {
  if (!frame && typeof window !== 'undefined') frame = requestAnimationFrame(tick)
}

subscribeWeather(() => {
  for (const layer of layers) layer.dirty = true
  wake()
})

/** How sharp each kind of canvas is drawn: the soft fog needs fewer pixels than the falling rain. */
const SHARPNESS = { sky: 1.25, mist: 1, front: 1.25 }
/** The most pixels a canvas is given, however large it is shown: drawing more each frame costs more than it shows. */
const MOST_PIXELS = 4.5e6

/**
 * One of the drawing's weather canvases (`kind`: sky, mist or front), filling its plane. `solid` while the 3D view
 * shows in its place over it: then only the sky is drawn, as the 3D view's sky. `off` while the drawing is hidden
 * altogether: nothing is drawn.
 */
export function WeatherCanvas({ kind, solid = false, off = false, className, style }) {
  const canvasRef = useRef(null)
  const layerRef = useRef(null)
  const theme = useThemeName()
  const still = useMediaQuery('(prefers-reduced-motion: reduce)')
  const narrow = useMediaQuery('(max-width: 767px)')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const painter = createPainter(canvas, kind, { lite: narrow })
    const layer = { painter, showing: false, sized: false, solid: false, off: false, still: false, dirty: true }
    layerRef.current = layer
    layers.add(layer)
    const sharpness = Math.min(window.devicePixelRatio || 1, narrow ? 1 : SHARPNESS[kind])
    const sizes = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width < 2 || height < 2) return
      painter.resize(width, height, Math.min(sharpness, Math.sqrt(MOST_PIXELS / (width * height))))
      layer.sized = true
      layer.dirty = true
      wake()
    })
    sizes.observe(canvas)
    const seen = new IntersectionObserver(([entry]) => {
      layer.showing = entry.isIntersecting && document.visibilityState === 'visible'
      layer.dirty = true
      if (layer.showing) wake()
    })
    seen.observe(canvas)
    const tab = () => {
      layer.showing = document.visibilityState === 'visible' && layer.showing
      if (document.visibilityState === 'visible') {
        // Back in front: look again whether it is on screen.
        seen.unobserve(canvas)
        seen.observe(canvas)
      }
    }
    document.addEventListener('visibilitychange', tab)
    return () => {
      sizes.disconnect()
      seen.disconnect()
      document.removeEventListener('visibilitychange', tab)
      layers.delete(layer)
      painter.dispose()
    }
  }, [kind, narrow])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    layer.solid = solid
    layer.off = off
    layer.still = still
    layer.dirty = true
    wake()
  }, [solid, off, still])

  // The drawing's ink and paper, read once the theme's colours are on the page; the clouds' from the drawing's own.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const layer = layerRef.current
      if (!layer) return
      const cloud = canvasRef.current?.closest('.sk-stage')?.querySelector('.sk-plane-cloud') ?? null
      layer.painter.setInk(readInk(document.documentElement, cloud))
      layer.dirty = true
      wake()
    })
    return () => cancelAnimationFrame(id)
  }, [theme, kind, narrow])

  return <canvas ref={canvasRef} aria-hidden="true" className={cn('pointer-events-none absolute', className)} style={style} />
}

// The wash fades in down the drawing, so it lies on the land and leaves no edge across the sky (which the sky's
// own wash lights).
const LAND_ONLY = 'linear-gradient(to bottom, transparent 8%, #000 46%)'

/** The light of the chosen time of day laid over the drawing's land, eased in and out. */
export function WeatherTint({ solid = false }) {
  const theme = useThemeName()
  const { time } = useWeather()
  const [tint, setTint] = useState(null)
  // Kept after the time goes back to auto, so the wash can fade rather than vanish.
  const shown = landTint(time, theme !== 'dark')
  if (shown && shown !== tint) setTint(shown)
  const wash = shown ?? tint
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 transition-[opacity,background-color] duration-[2400ms] ease-in-out"
      style={{
        backgroundColor: wash?.colour,
        mixBlendMode: wash?.blend,
        opacity: shown && !solid ? shown.opacity : 0,
        maskImage: LAND_ONLY,
        WebkitMaskImage: LAND_ONLY,
      }}
    />
  )
}

/** The sky's weather, behind the ranges: it reaches up into the room above the drawing, as its sky does. */
export function WeatherSky({ solid, off }) {
  // A canvas keeps its own size unless given one: its height is set, not left to its top and bottom.
  return <WeatherCanvas kind="sky" solid={solid} off={off} className="inset-x-0" style={{ top: 'calc(-12% - var(--sk-above, 0px))', height: 'calc(94% + var(--sk-above, 0px))', width: '100%' }} />
}

/** Fog lying between the far ranges and the near ground. */
export function WeatherMist({ solid, off }) {
  return <WeatherCanvas kind="mist" solid={solid} off={off} className="inset-0 size-full" />
}

/** Over the whole drawing: the light of the time of day, and the rain, snow, fog, gusts and lightning. */
export function WeatherFront({ solid, off }) {
  return (
    <>
      <WeatherTint solid={solid} />
      <WeatherCanvas kind="front" solid={solid} off={off} className="inset-x-0" style={{ top: 'calc(-1 * var(--sk-above, 0px))', height: 'calc(100% + var(--sk-above, 0px))', width: '100%' }} />
    </>
  )
}

