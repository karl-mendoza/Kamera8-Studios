import { useInView } from 'motion/react'
import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/utils/cn'
import { canPlaySound, setSceneSound, useSceneSound } from './banffAudio'
import { VIEW_NAMES, VIEWS } from './banff3d/views'
import { BanffSketch } from './BanffSketch'
import { SceneViewControls } from './SceneViewControls'

/** The 3D view, fetched only when it is first wanted (or the pointer comes near the switch). */
const load3D = () => import('./banff3d/Banff3D.jsx')
const Banff3D = lazy(load3D)

/** How long one view takes to fade into the other (ms). */
const FADE = 750
const LISTED = VIEW_NAMES.map((name) => ({ name, label: VIEWS[name].label }))
const SCENE_MODE_KEY = 'kamera8-scene-mode'
const CAMERA_VIEW_KEY = 'kamera8-camera-view'

function readPreference(key, fallback) {
  try {
    return window.localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function writePreference(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // The scene still works when storage is unavailable.
  }
}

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

/** How the scene's sky dissolves into the page at its top: by these steps (of the way down the fade, and how much is seen), eased in and out. */
const SKY_FADE = [
  [0, 0],
  [0.2, 0.06],
  [0.4, 0.24],
  [0.6, 0.55],
  [0.8, 0.84],
  [1, 1],
]

/**
 * Where the 3D view is seen, as a mask over it. At its foot it dissolves into the page where the drawing does. On a
 * phone or tablet, where the scene is a band between the title and the text, it shows from the drawing's top, as the
 * drawing does. On a wide screen, where the scene lies behind the whole section and its stage stands at the foot,
 * the 3D world goes on above the drawing (more sky, and whatever the camera turns to there), so it shows from just
 * under the page's header, its sky dissolving softly into the page there, and stays clear of the header however far
 * the picture is raised (`--raised`, while the eagle fishes).
 */
function edgesOf(stage, wide) {
  const foot = `#000 ${stage.top + stage.height * 0.92}px, transparent ${stage.top + stage.height}px`
  if (!wide) return `linear-gradient(to bottom, transparent ${stage.top}px, #000 ${stage.top + stage.height * 0.09}px, ${foot})`
  const fade = skyFade(stage)
  const top = (at) => `calc(var(--nav-height, 4.5rem) + var(--raised, 0px) + ${(fade * at).toFixed(1)}px)`
  return `linear-gradient(to bottom, ${SKY_FADE.map(([at, seen]) => `rgb(0 0 0 / ${seen}) ${top(at)}`).join(', ')}, ${foot})`
}

/** How far under the page's header the sky takes to dissolve, on a wide screen: the more sky over the drawing, the further. */
const skyFade = (stage) => Math.min(220, Math.max(96, stage.height * 0.12, stage.top * 0.35))

/**
 * The same for the drawing on a wide screen, whose sky goes on above it there (BanffSketch's `skyAbove`): the page
 * laid over it, whole under the header and thinning below it just as the 3D view's mask thickens, so the two views
 * meet the page alike. It stays where it is as the picture is raised (only the drawing's stage moves).
 */
function veilOf(stage) {
  const fade = stage ? skyFade(stage) : 120
  const at = (step) => `calc(var(--nav-height, 4.5rem) + ${(fade * step).toFixed(1)}px)`
  const page = (seen) => `color-mix(in srgb, var(--color-background, #f6f5f1) ${Math.round((1 - seen) * 100)}%, transparent)`
  return { height: at(1), background: `linear-gradient(to bottom, ${SKY_FADE.map(([step, seen]) => `${page(seen)} ${at(step)}`).join(', ')})` }
}

/**
 * The About page's Banff scene: the animated drawing (BanffSketch), and, at
 * the press of a switch, the same scene in three dimensions (banff3d/), to
 * look round with the pointer or a finger. The 3D view comes in exactly over
 * the drawing, seen from the drawing's own point of view, and fades in over
 * it, and stays at that front view until moved. The drawing's life goes on
 * under it: the 3D river has the drawing's trout, its rings and splashes, and
 * the eagle over the range is the drawing's; at the front view, the eagle over
 * the page flies in from the left and fishes the river as it does over the
 * drawing. Back to 2D, the camera returns to the drawing's view and the
 * drawing fades back in. Without WebGL the switch is not shown.
 *
 * Beside the switch, the scene's sound, off until it is turned on: the eagle,
 * the river, the strike (banffSound.js, banffAudio.js). It is the drawing's
 * life that sounds, whichever view shows it, so the two sound exactly alike.
 * With reduced motion nothing moves, so nothing sounds, and it is not shown.
 */
export function BanffSceneViewer({ className }) {
  const rootRef = useRef(null)
  const api = useRef(null)
  const { theme } = useTheme()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const wide = useMediaQuery('(min-width: 1024px)')
  const finePointer = useMediaQuery('(pointer: fine)')
  const inView = useInView(rootRef)
  const supported = useMemo(() => canDraw3D(), [])
  const [restore3d] = useState(() => supported && readPreference(SCENE_MODE_KEY, '2d') === '3d')
  const hearable = useMemo(() => canPlaySound(), [])
  const audible = hearable && !reduceMotion
  const sound = useSceneSound()
  // '2d', 'loading' (the 3D view is being made, unseen), 'entering' (fading in), '3d', 'returning' (the camera going back to the drawing's view), 'leaving' (fading out).
  const [phase, setPhase] = useState(() => (restore3d ? 'loading' : '2d'))
  const [view, setView] = useState(() => {
    const saved = readPreference(CAMERA_VIEW_KEY, 'front')
    return VIEW_NAMES.includes(saved) ? saved : 'front'
  })
  const [stage, setStage] = useState(null)
  const [fullscreen, setFullscreen] = useState(null)
  const [notice, setNotice] = useState(null)
  const [hint, setHint] = useState(null)
  // Whether the 3D view has been seen: from then on, going back to the drawing is announced too.
  const [seen3d, setSeen3d] = useState(false)
  // How the drawing and the 3D view keep together (see BanffSketch): the drawing's life, which the 3D view shows
  // (its trout, the water's rings and splashes, the eagle over the range), while the eagle over the page fishes the river.
  // Under the 3D view that eagle is drawn in 3D as well (`pageEagle`, once `eagle3d` says it can be).
  const link = useRef({ life: null, perched: false, raised: 0, fishing: null, raise: null, pageEagle: null })
  const [eagle3d, setEagle3d] = useState(false)
  const layer3d = useRef(null)
  const drawingRef = useRef(null)
  const keyboardTrigger = useRef(null)

  const mounted = phase !== '2d'
  const interactive = phase === 'entering' || phase === '3d'
  const visible3d = interactive || phase === 'returning'
  const paused = phase !== '2d' && phase !== 'loading'
  const fade = reduceMotion ? 0 : FADE

  // Loading can take a while. Only move focus if the visitor is still on the activating button.
  useLayoutEffect(() => {
    if (phase === 'entering' && keyboardTrigger.current === document.activeElement) {
      layer3d.current?.focus({ preventScroll: true })
    }
    if (phase !== 'loading') keyboardTrigger.current = null
  }, [phase])

  useEffect(() => {
    if (restore3d) load3D().catch(() => {})
  }, [restore3d])
  useEffect(() => {
    if (VIEW_NAMES.includes(view)) writePreference(CAMERA_VIEW_KEY, view)
  }, [view])

  // The eagle over the page fishes the river where the drawing has it: so, in 3D, only while the camera is at the
  // drawing's own view (as it is while the drawing shows), and not full screen, where the page is out of sight. While
  // it does, the picture is raised as a camera tilts down, the 3D view with it.
  const filling = useRef(false)
  useEffect(() => {
    filling.current = Boolean(fullscreen)
  }, [fullscreen])
  useEffect(() => {
    const current = link.current
    current.fishing = () => !filling.current && (api.current?.atFront?.() ?? true)
    current.raise = (px) => {
      current.raised = px
      if (!layer3d.current) return
      layer3d.current.style.transform = px ? `translate3d(0, ${-px}px, 0)` : ''
      // Its top stays where it is, under the page's header (see `mask`).
      layer3d.current.style.setProperty('--raised', `${px}px`)
    }
    return () => {
      current.fishing = null
      current.raise = null
    }
  }, [])
  // The 3D view comes in raised as far as the picture is.
  useLayoutEffect(() => {
    if (mounted) link.current.raise?.(link.current.raised)
  }, [mounted])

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

  const show3D = (event) => {
    if (interactive) {
      if (event.detail === 0) layer3d.current?.focus({ preventScroll: true })
      return
    }
    keyboardTrigger.current = event.detail === 0 ? event.currentTarget : null
    if (phase === 'returning' || phase === 'leaving') {
      // The canvas is still mounted. Reverse the fade without loading the world again.
      setPhase('entering')
      return
    }
    if (phase !== '2d') return
    setNotice(null)
    setView('front')
    setPhase('loading')
    load3D().catch(() => {})
  }

  const onReady = useCallback(() => {
    setPhase((current) => (current === 'loading' ? 'entering' : current))
  }, [])

  // Only the current transition may finish. A new selection cancels the previous timer.
  useEffect(() => {
    if (phase !== 'entering' && phase !== 'returning' && phase !== 'leaving') return
    const delay = phase === 'returning' && !reduceMotion ? 1300 : fade
    const timer = setTimeout(() => {
      if (phase === 'entering') {
        setPhase('3d')
        setSeen3d(true)
        setHint(finePointer ? 'Drag to look around · Ctrl + scroll to zoom' : 'Swipe to look around · Pinch to zoom')
      } else setPhase(phase === 'returning' ? 'leaving' : '2d')
    }, delay)
    return () => clearTimeout(timer)
  }, [phase, fade, finePointer, reduceMotion])

  useEffect(() => {
    if (!hint) return
    const timer = setTimeout(() => setHint(null), hint.startsWith('Hold') ? 1800 : 6000)
    return () => clearTimeout(timer)
  }, [hint])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [notice])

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
    setPhase(atFront || reduceMotion ? 'leaving' : 'returning')
    if (!atFront) api.current?.toFront(reduceMotion)
  }

  const onError = useCallback((error) => {
    if (import.meta.env.DEV) console.warn('The 3D view is not available:', error)
    if (rootRef.current?.contains(document.activeElement)) drawingRef.current?.focus({ preventScroll: true })
    writePreference(SCENE_MODE_KEY, '2d')
    setNotice(error?.type === 'webglcontextlost' ? 'The 3D view was interrupted. You can try 3D again.' : 'The 3D view isn’t available on this device.')
    setPhase('2d')
    setHint(null)
  }, [])

  /* ── full screen ──────────────────────────────────────────────────── */

  const exitFullscreen = useCallback(() => {
    if (rootRef.current && document.fullscreenElement === rootRef.current) document.exitFullscreen?.().catch(() => {})
    setFullscreen(null)
  }, [])
  // A graphics failure can also happen while the browser is granting a fullscreen request.
  useEffect(() => {
    if (fullscreen && phase !== 'entering' && phase !== '3d') exitFullscreen()
  }, [fullscreen, phase, exitFullscreen])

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
    if (!controls || !interactive || event.ctrlKey || event.metaKey || event.altKey) return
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

  const onMove = useCallback((how) => {
    if (how === 'drag') setHint(null)
    else if (how === 'wheel') {
      setHint(navigator.platform?.startsWith('Mac') ? 'Hold ⌘ and scroll to zoom' : 'Hold Ctrl and scroll to zoom')
    }
  }, [])

  const mask = stage && !fullscreen && wide ? edgesOf(stage, wide) : undefined

  return (
    <div
      ref={rootRef}
      data-view={phase === '3d' || phase === 'entering' || phase === 'returning' ? '3d' : '2d'}
      className={cn('absolute inset-0', fullscreen && 'bg-background', fullscreen === 'window' && 'fixed z-[70]', className)}
    >
      <div className={cn('absolute inset-0', !fullscreen && 'about-scene-fade')} style={{ visibility: phase === '3d' || phase === 'returning' ? 'hidden' : undefined }}>
        <BanffSketch reduceMotion={reduceMotion} paused={paused} link={link} eagleIn3d={paused && eagle3d} skyAbove={wide && !fullscreen} />
        {wide && !fullscreen ? <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0" style={veilOf(stage)} /> : null}
      </div>

      {supported && mounted ? (
        // The 3D view is a widget the arrow keys steer, so it takes focus and keys: role="application" says so (jsx-a11y counts it as non-interactive).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          ref={layer3d}
          role="application"
          aria-roledescription="3D view"
          aria-label="The Banff scene in 3D: a softly glowing sun and rainbow above the snow-capped range, with forest, river, footbridge, wildlife and a couple. Use the arrow keys to look around and the plus and minus keys to zoom."
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={interactive ? 0 : -1}
          aria-hidden={!interactive}
          inert={!interactive}
          onKeyDown={onKeyDown}
          className={cn(
            'absolute inset-0 outline-none transition-opacity ease-[cubic-bezier(0.4,0,0.2,1)] focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:ring-inset',
            !fullscreen && 'about-scene-fade',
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
                link={link}
                pageEagle={paused}
                onView={setView}
                onMove={onMove}
                onReady={onReady}
                onEagle={setEagle3d}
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

      {supported || audible ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-end justify-end p-3 sm:p-4 lg:p-6">
          <SceneViewControls
            className="sticky bottom-4"
            mode={phase === 'loading' || interactive ? '3d' : '2d'}
            loading={phase === 'loading'}
            showViews={interactive}
            view={view}
            views={LISTED}
            fullscreen={!!fullscreen}
            switchable={supported}
            sound={audible ? sound : null}
            onSound={setSceneSound}
            drawingRef={drawingRef}
            onMode={(mode, event) => {
              writePreference(SCENE_MODE_KEY, mode)
              if (mode === '3d') show3D(event)
              else show2D()
            }}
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
