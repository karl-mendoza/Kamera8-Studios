import { useCallback, useEffect, useRef, useState } from 'react'
import { SceneViewControls } from '@/components/about/SceneViewControls'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useTheme } from '@/hooks/useTheme'
import { useSceneNavigation } from '@/hooks/useSceneNavigation'
import { cn } from '@/utils/cn'
import { loadWedding3D } from './scene3d/loadWedding3D'
import { WeddingSketch } from './WeddingSketch'
import { useWeddingSound } from './useWeddingSound'
import { weddingViews, weddingViewOptions } from './weddingViews'

const MODE_KEY = 'kamera8-weddings-mode'
const VIEW_KEY = 'kamera8-weddings-camera-view'

function savedMode() {
  try {
    return window.localStorage.getItem(MODE_KEY) === '3d' ? '3d' : '2d'
  } catch {
    return '2d'
  }
}

/** Whether this browser can draw the 3D view at all. */
const canDraw3D = () => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window && typeof ResizeObserver !== 'undefined'

/**
 * The Weddings page's scene: the animated drawing (WeddingSketch) and, at the
 * press of a switch, the same ceremony in three dimensions (scene3d/), seen
 * from the drawing's own point of view, so it comes in exactly over the
 * drawing: the same peak, forest and meadow, the same chairs and arbour, the
 * same people in the same places doing the same things at the same moments.
 * The drawing stays on show until the first full 3D frame is drawn. Without
 * WebGL the switch is not shown.
 *
 * Beside it, the scene's sound, off until it is turned on: the guests'
 * murmur, laughter and applause, the couple and the officiant, the meadow
 * (weddingSound.js, weddingAudio.js), kept in time with the drawing's clock,
 * whichever view shows it. With reduced motion nothing moves, so nothing
 * sounds, and it is not shown. While it is on, the language the couple and the
 * officiant speak: none (the original voices), English, or another the device
 * can speak (weddingSpeech.js).
 */
export function WeddingSceneViewer({ className }) {
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const { theme } = useTheme()
  const clockRef = useRef(null)
  const sound = useWeddingSound(clockRef)
  const audible = sound.available && !reduceMotion
  const [supported] = useState(canDraw3D)
  const [mode, setMode] = useState(() => (supported ? savedMode() : '2d'))
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(null)
  const [seen3d, setSeen3d] = useState(false)
  // A 3D view chosen on an earlier visit is fetched at once.
  useEffect(() => {
    if (mode === '3d') loadWedding3D().catch(() => {})
  }, [mode])
  // With reduced motion there is nothing to hear.
  const { on: soundOn, toggle: toggleSound } = sound
  useEffect(() => {
    if (reduceMotion && soundOn) toggleSound(false)
  }, [reduceMotion, soundOn, toggleSound])

  const select = useCallback((next) => {
    if (next === '3d') setFailure(null)
    setMode(next)
    try {
      window.localStorage.setItem(MODE_KEY, next)
    } catch {
      // The switch still works with storage disabled.
    }
  }, [])
  const navigation = useSceneNavigation({ views: weddingViews, preference: VIEW_KEY, mode, ready, select, reduceMotion })
  const { rootRef, fullscreen, interactive, hint, announceControls, resetFocus } = navigation
  const onReady = useCallback(() => {
    setReady(true)
    setSeen3d(true)
    announceControls()
  }, [announceControls])
  const onExit = useCallback(() => setReady(false), [])
  const onError = useCallback(
    (error) => {
      if (import.meta.env.DEV) console.warn('The 3D view is not available:', error)
      resetFocus()
      select('2d')
      setReady(false)
      // A context lost after WebGL started can be retried with a fresh canvas.
      setFailure(error?.type === 'webglcontextlost' ? 'lost' : 'unavailable')
    },
    [select, resetFocus],
  )
  // While the sound is on, the voices' language sits over the controls: on a phone the hint goes over it.
  const voiced = audible && sound.on && sound.languages.length > 0
  const notice = failure === 'lost' ? 'The 3D view was interrupted. You can try 3D again.' : 'The 3D view isn’t available on this device.'

  return (
    <div ref={rootRef} data-fullscreen={fullscreen || undefined} className={cn('wedding-viewer absolute inset-0', fullscreen && 'bg-background', fullscreen === 'window' && 'fixed z-[70]', className)}>
      <WeddingSketch clockRef={clockRef} view={{ mode, ready, theme, onReady, onError, onExit, failed: Boolean(failure),
        navigation: navigation.camera,
      }} />
      {supported || audible ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-end justify-end p-3 sm:p-4 lg:p-6">
          <SceneViewControls
            className="sticky bottom-4"
            mode={mode}
            loading={mode === '3d' && !ready}
            switchable={supported && failure !== 'unavailable'}
            sound={audible ? sound.on : null}
            soundTitle="Hear the wedding: the guests, the couple, the meadow"
            onSound={sound.toggle}
            volume={sound.volume}
            onVolume={sound.setVolume}
            voice={sound.languages.length ? {
              language: sound.language,
              previous: sound.previous,
              languages: sound.languages,
              onLanguage: sound.setLanguage,
              onEnglish: sound.toggleEnglish,
            } : null}
            {...navigation.toolbar}
            views={weddingViewOptions}
            weather
            onPrefetch={() => loadWedding3D().catch(() => {})}
          />
          {interactive && hint ? (
            <p aria-hidden="true" className={cn('pointer-events-none absolute right-3 rounded-full bg-background/85 px-3 py-1.5 text-xs sm:right-64 sm:bottom-6', voiced ? 'bottom-[6.75rem]' : 'bottom-16')}>{hint}</p>
          ) : null}
          {failure ? (
            <p role="status" className="pointer-events-auto mt-2 rounded-full bg-background/85 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur-sm">
              {notice}
            </p>
          ) : null}
          {sound.error ? (
            <p role="alert" className="pointer-events-auto mt-2 rounded-full bg-background/85 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur-sm">
              {sound.error}
            </p>
          ) : null}
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {ready && mode === '3d' ? 'Showing the ceremony in 3D.' : mode === '2d' && seen3d ? 'Showing the drawing.' : ''}
      </p>
    </div>
  )
}
