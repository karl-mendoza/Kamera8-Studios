import { useCallback, useState } from 'react'
import { SceneViewControls } from '@/components/about/SceneViewControls'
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
  const onReady = useCallback(() => setReady(true), [])
  const onExit = useCallback(() => setReady(false), [])
  const onError = useCallback((error) => {
    select('2d')
    setReady(false)
    // A context lost after WebGL started can be retried with a fresh canvas.
    setFailure(error?.type === 'webglcontextlost' ? 'lost' : 'unavailable')
  }, [select])
  const notice = failure === 'lost' ? 'The 3D view was interrupted. You can try 3D again.' : '3D is unavailable. Showing the illustrated lake.'
  return (
    <div className={cn('absolute inset-0', className)}>
      <div className="contact-scene-fade absolute inset-0">
        <ContactSketch skyAbove={wide} session={audio.session} lakeView={{ mode, ready, onReady, onError, onExit, failed: Boolean(failure) }} />
      </div>
      <div className="pointer-events-auto absolute top-2 left-3 flex items-center gap-2 sm:top-4 sm:left-4 lg:top-auto lg:right-6 lg:bottom-5 lg:left-auto">
        {audio.on && (
          <input type="range" aria-label="Lake scene volume" min="0" max="1" step="0.01"
            className="w-20 accent-current" value={audio.volume} onChange={event => audio.adjustVolume(Number(event.target.value))} />
        )}
        <SceneViewControls
          switchable={supported && failure !== 'unavailable'}
          sound={canPlay ? audio.on : null}
          soundTitle="Hear the lake and photographer"
          onSound={audio.toggle}
          mode={mode}
          loading={mode === '3d' && !ready}
          onMode={select}
        />
        {audio.error && <span role="alert" className="rounded bg-background px-2 text-xs">{audio.error}</span>}
      </div>
      <span className="sr-only" role="status">
        {failure ? notice : ready && mode === '3d' ? 'Showing the lakeshore in 3D.' : ''}
      </span>
    </div>
  )
}
