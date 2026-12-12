import { useInView, useReducedMotion } from 'motion/react'
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/utils/cn'
import { VIEW_NAMES, VIEWS } from './banff3d/views'
import { BanffSketch } from './BanffSketch'
import { SceneViewControls } from './SceneViewControls'

/** The 3D view, fetched only when it is first wanted (or the pointer comes near the switch). */
const load3D = () => import('./banff3d/Banff3D.jsx')
const Banff3D = lazy(load3D)

/** How long one view takes to fade into the other (ms). */
const FADE = 750
const LISTED = VIEW_NAMES.map((name) => ({ name, label: VIEWS[name].label }))

/** Catches the 3D view failing (no WebGL, a lost context, its code not loading), so the drawing carries on. */
class Fallback extends Component {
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

/** Whether this browser can draw the 3D view at all. */
const canDraw3D = () => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window && typeof ResizeObserver !== 'undefined'

/** The stage's box (the drawing's), within the scene: as laid out, ignoring any raise of the drawing. */
function stageBox(root) {
  const stage = root?.querySelector('.sk-stage')
  if (!stage || !root) return null
  const outer = root.getBoundingClientRect()
  const inner = stage.getBoundingClientRect()
  if (inner.width <= 0) return null
  const raised = new DOMMatrixReadOnly(getComputedStyle(stage).transform === 'none' ? undefined : getComputedStyle(stage).transform).m42
  return { left: inner.left - outer.left, top: inner.top - outer.top - raised, width: inner.width, height: inner.height }
}

/**
 * The About page's Banff scene: the animated drawing (BanffSketch), and, at
 * the press of a switch, the same scene in three dimensions (banff3d/), to
 * look round with the pointer or a finger. The 3D view comes in exactly over
 * the drawing, seen from the drawing's own point of view, and fades in over
 * it; then the camera rises to show the scene's depth. Back to 2D, the camera
 * returns to the drawing's view and the drawing fades back in. Without WebGL
 * the switch is not shown.
 */
export function BanffSceneViewer({ className }) {
  const rootRef = useRef(null)
  const api = useRef(null)
  const { theme } = useTheme()
  const reduceMotion = useReducedMotion() ?? false
  const wide = useMediaQuery('(min-width: 1024px)')
  const finePointer = useMediaQuery('(pointer: fine)')
  const inView = useInView(rootRef)
  const supported = useMemo(() => canDraw3D(), [])
  // '2d', 'loading' (the 3D view is being made, unseen), 'entering' (fading in), '3d', 'returning' (the camera going back to the drawing's view), 'leaving' (fading out).
  const [phase, setPhase] = useState('2d')
  const [view, setView] = useState('front')
  const [stage, setStage] = useState(null)
  const [fullscreen, setFullscreen] = useState(null)
  const [notice, setNotice] = useState(null)
  const [hint, setHint] = useState(null)
  // Whether the 3D view has been seen: from then on, going back to the drawing is announced too.
  const [seen3d, setSeen3d] = useState(false)
  const timers = useRef([])
  const later = useCallback((ms, run) => {
    timers.current.push(setTimeout(run, ms))
  }, [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const mounted = phase !== '2d'
  const visible3d = phase === 'entering' || phase === '3d' || phase === 'returning'
  const paused = phase !== '2d' && phase !== 'loading'
  const fade = reduceMotion ? 0 : FADE

  // Where the drawing is, for the 3D view's front to fall on it: measured as the page lays out and as the phase changes.
  useEffect(() => {
    const root = rootRef.current
    const stageNode = root?.querySelector('.sk-stage')
    if (!root || !stageNode || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      const box = stageBox(root)
      if (box) setStage((last) => (last && Math.abs(last.left - box.left) + Math.abs(last.top - box.top) + Math.abs(last.width - box.width) < 0.25 ? last : box))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    observer.observe(stageNode)
    return () => observer.disconnect()
  }, [phase, fullscreen])

  const show3D = () => {
    if (phase !== '2d') return
    setNotice(null)
    setView('front')
    setPhase('loading')
    load3D().catch(() => {})
  }

  const onReady = useCallback(() => {
    setPhase((current) => {
      if (current !== 'loading') return current
      later(fade, () => {
        setPhase((now) => (now === 'entering' ? '3d' : now))
        setSeen3d(true)
        // Then the camera rises and swings round a little, so the scene's depth shows at once.
        if (!reduceMotion) later(260, () => api.current?.setView('iso'))
        setHint(finePointer ? 'Drag to look around · Ctrl + scroll to zoom' : 'Swipe to look around · Pinch to zoom')
        later(6000, () => setHint(null))
      })
      return 'entering'
    })
  }, [fade, finePointer, later, reduceMotion])

  const show2D = () => {
    if (phase === 'loading') {
      setPhase('2d')
      return
    }
    if (phase !== '3d' && phase !== 'entering') return
    setHint(null)
    exitFullscreen()
    // Back to the drawing's view first, then the drawing fades in over it.
    const atFront = api.current?.atFront?.() ?? true
    setPhase('returning')
    api.current?.toFront(reduceMotion)
    later(atFront || reduceMotion ? 0 : 1300, () => {
      setPhase('leaving')
      later(fade, () => setPhase('2d'))
    })
  }

  const onError = useCallback(
    (error) => {
      if (import.meta.env.DEV) console.warn('The 3D view is not available:', error)
      setNotice('The 3D view isn’t available on this device.')
      setPhase('2d')
      setFullscreen(null)
      later(5000, () => setNotice(null))
    },
    [later],
  )

  /* ── full screen ──────────────────────────────────────────────────── */

  const exitFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    setFullscreen(null)
  }
  const toggleFullscreen = async () => {
    if (fullscreen) {
      exitFullscreen()
      return
    }
    const root = rootRef.current
    if (root?.requestFullscreen) {
      try {
        await root.requestFullscreen({ navigationUI: 'hide' })
        setFullscreen('native')
        return
      } catch {
        // Not allowed here: fill the window instead.
      }
    }
    setFullscreen('window')
  }
  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement) setFullscreen((current) => (current === 'native' ? null : current))
    }
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  // Filling the window: the page behind holds still, and Escape returns.
  useEffect(() => {
    if (fullscreen !== 'window') return undefined
    const { documentElement } = document
    const before = documentElement.style.overflow
    documentElement.style.overflow = 'hidden'
    const key = (event) => event.key === 'Escape' && setFullscreen(null)
    window.addEventListener('keydown', key)
    return () => {
      documentElement.style.overflow = before
      window.removeEventListener('keydown', key)
    }
  }, [fullscreen])

  /* ── looking round from the keyboard ──────────────────────────────── */

  const onKeyDown = (event) => {
    const controls = api.current
    if (!controls) return
    const step = event.shiftKey ? 15 : 6
    const keys = {
      ArrowLeft: () => controls.turn(step),
      ArrowRight: () => controls.turn(-step),
      ArrowUp: () => controls.tilt(step * 0.6),
      ArrowDown: () => controls.tilt(-step * 0.6),
      '+': () => controls.zoom(1.25),
      '=': () => controls.zoom(1.25),
      '-': () => controls.zoom(0.8),
      Home: () => controls.setView('front'),
    }
    if (keys[event.key]) {
      event.preventDefault()
      keys[event.key]()
    }
  }

  const onMove = useCallback(
    (how) => {
      if (how === 'drag') setHint(null)
      else if (how === 'wheel') {
        setHint(navigator.platform?.startsWith('Mac') ? 'Hold ⌘ and scroll to zoom' : 'Hold Ctrl and scroll to zoom')
        later(1800, () => setHint((current) => (current?.startsWith('Hold') ? null : current)))
      }
    },
    [later],
  )

  const mask =
    stage && !fullscreen
      ? `linear-gradient(to bottom, transparent ${stage.top}px, #000 ${stage.top + stage.height * 0.09}px, #000 ${stage.top + stage.height * 0.92}px, transparent ${stage.top + stage.height}px)`
      : 'none'

  return (
    <div
      ref={rootRef}
      data-view={phase === '3d' || phase === 'entering' || phase === 'returning' ? '3d' : '2d'}
      className={cn(
        'absolute inset-0',
        fullscreen && 'bg-background',
        fullscreen === 'window' && 'fixed z-[70]',
        className,
      )}
    >
      <div className="absolute inset-0" style={{ visibility: phase === '3d' || phase === 'returning' ? 'hidden' : undefined }}>
        <BanffSketch paused={paused} />
      </div>

      {supported && mounted ? (
        // The 3D view is a widget the arrow keys steer, so it takes focus and keys: role="application" says so (jsx-a11y counts it as non-interactive).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          role="application"
          aria-roledescription="3D view"
          aria-label="The Banff scene in 3D: the river, the footbridge, the bride and groom, deer, forest and the snow-capped range under a rainbow. Use the arrow keys to look around and the plus and minus keys to zoom."
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={visible3d ? 0 : -1}
          onKeyDown={onKeyDown}
          className={cn(
            'absolute inset-0 outline-none transition-opacity ease-[cubic-bezier(0.4,0,0.2,1)] focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:ring-inset',
            visible3d ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
          style={{ transitionDuration: `${fade}ms`, maskImage: mask, WebkitMaskImage: mask }}
        >
          <Fallback onError={onError}>
            <Suspense fallback={null}>
              <Banff3D
                theme={theme}
                stage={stage}
                active={inView || !!fullscreen}
                still={reduceMotion}
                view={view}
                wide={wide && !fullscreen}
                fullscreen={!!fullscreen}
                api={api}
                onView={setView}
                onMove={onMove}
                onReady={onReady}
                onError={onError}
              />
            </Suspense>
          </Fallback>
        </div>
      ) : null}

      {hint && visible3d ? (
        <p
          aria-hidden="true"
          // On a phone, beside the controls (clear of them, wrapping); wider, centred under the scene.
          className="pointer-events-none absolute bottom-4 left-3 max-w-[calc(100%-11rem)] rounded-2xl bg-foreground/75 px-3.5 py-2 text-[0.7rem] leading-snug font-medium tracking-[0.12em] text-background uppercase backdrop-blur-sm sm:bottom-6 sm:left-1/2 sm:max-w-none sm:-translate-x-1/2 sm:rounded-full sm:px-4 sm:whitespace-nowrap lg:left-[69%]"
        >
          {hint}
        </p>
      ) : null}

      {supported ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-end justify-end p-3 sm:p-4 lg:p-6">
          <SceneViewControls
            className="sticky bottom-4"
            mode={phase === 'loading' || phase === 'entering' || phase === '3d' ? '3d' : '2d'}
            loading={phase === 'loading'}
            showViews={phase === 'entering' || phase === '3d'}
            view={view}
            views={LISTED}
            fullscreen={!!fullscreen}
            onMode={(mode) => (mode === '3d' ? show3D() : show2D())}
            onView={(name) => {
              setView(name)
              api.current?.setView(name)
            }}
            onRecenter={() => api.current?.recenter()}
            onZoom={(factor) => api.current?.zoom(factor)}
            onFullscreen={toggleFullscreen}
            onPrefetch={() => load3D().catch(() => {})}
          />
          {notice ? (
            <p role="status" className="pointer-events-auto mt-2 rounded-full bg-background/85 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur-sm">
              {notice}
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {phase === '3d' ? 'Showing the scene in 3D.' : phase === '2d' && seen3d ? 'Showing the drawing.' : ''}
      </p>
    </div>
  )
}
