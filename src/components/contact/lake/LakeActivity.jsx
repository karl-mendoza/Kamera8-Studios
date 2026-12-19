import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { PACE } from '../../sketch/pencil'
import { pctY, timing } from '../../sketch/sketchFrame'
import { useTheme } from '@/hooks/useTheme'
import { TIMING } from '../sketch/contactScene'
import { CREW_DRAWN_AT, crewColours, sketchCrew } from '../sketch/drawCrew'
import { drawLake, pencilFor } from './lakeDrawing'
import { FRAME, lakeAt } from './paddling'

const Contact3D = lazy(() => import('../scene3d/Contact3D'))
const START = TIMING.lake + 1.55
const FADE = 0.48
const INK_TIME = 0.78
// In this still both boats are in open water between the photographer and couple.
const STILL_TIME = START * PACE + INK_TIME + 1.8
const height = FRAME.bottom - FRAME.top

class LakeFallback extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    this.props.onError(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// Both surfaces sample the same elapsed time, including during crossfades.
// Pausing the picture or switching tabs never advances the boats off screen.
function useLakeClock(play, session) {
  const ref = useRef({
    elapsed: play === 'static' ? STILL_TIME : 0,
    start: null,
    history: [],
    read() {
      return this.elapsed + (this.start === null ? 0 : (performance.now() - this.start) / 1000)
    },
    sample() {
      const elapsed = this.read() - START * PACE
      // A saved 3D view can appear before the pencil has reached the lake.
      // Sample the lead-in too, so the people are already moving on arrival.
      const frame = lakeAt(elapsed - INK_TIME, this.history, true)
      // Without a session (no sound, no direction) the couple keep their opening pose.
      frame.direction = session?.direction(frame.t) ?? 0
      if (this.start !== null && frame.t >= 0) session?.onFrame(frame)
      return frame
    },
  })
  useLayoutEffect(() => {
    const clock = ref.current
    // Finish the entrance even when motion is disabled partway through the crew's fade.
    if (play === 'static' && clock.elapsed < CREW_DRAWN_AT) clock.elapsed = STILL_TIME
    if (play !== 'on') return
    const pause = () => {
      clock.elapsed = clock.read()
      clock.start = null
    }
    const resume = () => {
      if (document.hidden) pause()
      else clock.start = performance.now()
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      pause()
      document.removeEventListener('visibilitychange', resume)
    }
  }, [play])
  return ref
}

function Ink({ clock, play, shown, theme, session }) {
  const ref = useRef(null)
  // ThemeProvider applies the page's CSS variables in its layout effect.
  // Read them afterwards, including when reduced motion means only one draw.
  useEffect(() => {
    const canvas = ref.current
    if (typeof CanvasRenderingContext2D === 'undefined') return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pencil = pencilFor(canvas, theme === 'dark')
    pencil.crew = crewColours(canvas)
    let request
    let width
    let last = -Infinity
    const until = shown ? Infinity : performance.now() + FADE * 1000
    function draw() {
      const t = clock.current.read() - START * PACE
      if (t < 0 || !width) return
      const frame = clock.current.sample()
      drawLake(ctx, frame, pencil, width, Math.min(1, t / INK_TIME), session?.drawBoat)
      sketchCrew(ctx, frame, pencil, width, t + START * PACE, frame.direction)
    }
    function tick(now) {
      if (now >= until) return
      const fps = session && width < 1200 ? 30 : 60
      if (now - last >= 1000 / fps - 1) {
        last = now
        draw()
      }
      request = requestAnimationFrame(tick)
    }
    const resize = () => {
      width = canvas.clientWidth
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(canvas.clientHeight * ratio)
      ctx.setTransform(canvas.width / FRAME.width, 0, 0, canvas.height / height, 0, -FRAME.top * canvas.height / height)
      draw()
    }
    resize()
    const observer = typeof ResizeObserver !== 'undefined' && new ResizeObserver(resize)
    if (observer) observer.observe(canvas)
    if (play === 'on') request = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(request)
      if (observer) observer.disconnect()
    }
  }, [clock, play, shown, theme, session])
  return <canvas ref={ref} className="absolute inset-0 size-full transition-opacity duration-[480ms]" style={{ opacity: shown ? 1 : 0 }} />
}

/**
 * The lake's life over the drawing: the paddlers, the photographer and the
 * couple, drawn (Ink), or in the 3D view once it is chosen (`view`); `shown`
 * says when the 3D view is the one on show, which the drawing decides, once
 * its planes are at rest where the 3D view has them.
 */
export function LakeActivity({ active, play, view, shown = false, session }) {
  const { theme } = useTheme()
  // An offscreen pause holds the current frame. Reduced motion needs a complete still.
  const playback = !active && play === 'on' ? 'off' : play
  const still = play === 'static'
  const clock = useLakeClock(playback, session)
  useEffect(() => {
    session?.setVisible(active)
    return () => session?.setVisible(false)
  }, [active, session])
  const solid = view?.mode === '3d'
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <div className="sk-fade absolute inset-x-0" style={{ ...timing(START, 1.1), top: pctY(FRAME.top), height: pctY(height) }}>
        <Ink clock={clock} play={playback} shown={!shown} theme={theme} session={session} />
      </div>
      {/* Discard a failed canvas immediately so even a quick retry mounts a new one. */}
      <AnimatePresence key={view?.failed ? 'failed' : 'lake'} onExitComplete={view?.onExit}>
        {solid ? (
          <motion.div
            key="lake"
            className={`ct-world absolute inset-x-0 bottom-0 ${shown ? 'pointer-events-auto' : ''}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: shown ? 1 : 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0 : FADE }}
          >
            <LakeFallback onError={view.onError}>
              <Suspense fallback={null}>
                <Contact3D clock={clock} active={active} still={still} theme={theme} navigation={view.navigation} onReady={view.onReady} onError={view.onError} />
              </Suspense>
            </LakeFallback>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
