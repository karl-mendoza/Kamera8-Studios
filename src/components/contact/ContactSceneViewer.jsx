import { useCallback, useState } from 'react'
import { SceneViewControls } from '@/components/about/SceneViewControls'
import { handleCameraKey } from '@/components/sketch/cameraKeys'
import { useSceneNavigation } from '@/hooks/useSceneNavigation'
import { contactViews, contactViewOptions } from './contactViews'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { ContactSketch } from './sketch/ContactSketch'
import { useLakeSession } from './lake/useLakeSession'

const MODE_KEY = 'kamera8-contact-lake-mode'

function savedMode() {
  try {
    return window.localStorage.getItem(MODE_KEY) === '3d' ? '3d' : '2d'
  } catch {
    return '2d'
  }
}

/** Keep the drawing visible until the first full 3D frame has rendered. */
export function ContactSceneViewer({ className }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const audio = useLakeSession()
  const canPlay = typeof window !== 'undefined' && Boolean(window.AudioContext ?? window.webkitAudioContext)
  const [supported] = useState(() => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window && typeof ResizeObserver !== 'undefined')
  const [mode, setMode] = useState(() => supported ? savedMode() : '2d')
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(null)
  const select = useCallback((next) => {
    if (next === '3d') setFailure(null)
    setMode(next)
    try {
      window.localStorage.setItem(MODE_KEY, next)
    } catch {
      // The switch still works with storage disabled.
    }
  }, [])
  const navigation = useSceneNavigation({ views: contactViews, preference: 'kamera8-contact-camera-view', mode, ready, select, reduceMotion })
  const { rootRef, fullscreen, interactive, hint, announceControls, resetFocus } = navigation
  const onReady = useCallback(() => {
    setReady(true)
    announceControls()
  }, [announceControls])
  const onExit = useCallback(() => setReady(false), [])
  const onError = useCallback((error) => {
    resetFocus()
    select('2d')
    setReady(false)
    // A context lost after WebGL started can be retried with a fresh canvas.
    setFailure(error?.type === 'webglcontextlost' ? 'lost' : 'unavailable')
  }, [select, resetFocus])
  const notice = failure === 'lost' ? 'The 3D view was interrupted. You can try 3D again.' : '3D is unavailable. Showing the illustrated lake.'
  return (
    <div ref={rootRef} data-fullscreen={fullscreen || undefined} className={cn('contact-viewer absolute inset-0', fullscreen && 'bg-background', fullscreen === 'window' && 'fixed z-[70]', className)}>
      <div className="contact-scene-fade absolute inset-0">
        <ContactSketch skyAbove={wide} session={audio.session} lakeView={{ mode, ready, onReady, onError, onExit, navigation: navigation.camera, failed: Boolean(failure) }} />
        {interactive && (
          // Keyboard users can steer the camera while this layer has focus.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
          <div data-camera-layer="" role="application" aria-label="Lakeshore camera. Use the arrow keys to look around, plus and minus to zoom, and Home to return to the front view."
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0} className="pointer-events-none absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset"
            onKeyDown={event => handleCameraKey(event, navigation.camera.api.current)} />
        )}
      </div>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-end justify-end p-3 sm:p-4 lg:p-6">
        <SceneViewControls
          switchable={supported && failure !== 'unavailable'}
          sound={canPlay ? audio.on : null}
          soundTitle="Hear the lake and photographer"
          onSound={audio.toggle}
          mode={mode}
          loading={mode === '3d' && !ready}
          className="sticky bottom-4"
          volume={audio.volume}
          onVolume={audio.adjustVolume}
          views={contactViewOptions}
          weather
          {...navigation.toolbar}
          onPrefetch={() => import('./scene3d/Contact3D').catch(() => {})}
        />
        {interactive && hint && <p aria-hidden="true" className="absolute right-3 bottom-16 rounded-full bg-background/85 px-3 py-1.5 text-xs sm:right-64 sm:bottom-6">{hint}</p>}
        {audio.error && <span role="alert" className="rounded bg-background px-2 text-xs">{audio.error}</span>}
      </div>
      <span className="sr-only" role="status">
        {failure ? notice : ready && mode === '3d' ? 'Showing the lakeshore in 3D.' : ''}
      </span>
    </div>
  )
}
