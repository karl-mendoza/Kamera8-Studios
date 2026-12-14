import { useCallback, useState } from 'react'
import { SceneViewControls } from '@/components/about/SceneViewControls'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { ContactSketch } from './sketch/ContactSketch'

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
  const [supported, setSupported] = useState(() => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window && typeof ResizeObserver !== 'undefined')
  const [mode, setMode] = useState(() => supported ? savedMode() : '2d')
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const select = useCallback((next) => {
    setMode(next)
    try {
      window.localStorage.setItem(MODE_KEY, next)
    } catch {
      // The switch still works with storage disabled.
    }
  }, [])
  const onReady = useCallback(() => setReady(true), [])
  const onExit = useCallback(() => setReady(false), [])
  const onError = useCallback(() => {
    select('2d')
    setFailed(true)
    setSupported(false)
  }, [select])
  return (
    <div className={cn('absolute inset-0', className)}>
      <div className="contact-scene-fade absolute inset-0">
        <ContactSketch skyAbove={wide} lakeView={{ mode, ready, onReady, onError, onExit }} />
      </div>
      {supported ? (
        <SceneViewControls
          className="absolute top-2 left-3 sm:top-4 sm:left-4 lg:top-auto lg:right-6 lg:bottom-5 lg:left-auto"
          mode={mode}
          loading={mode === '3d' && !ready}
          onMode={select}
        />
      ) : null}
      <span className="sr-only" role="status">
        {failed ? '3D is unavailable. Showing the illustrated lake.' : ready && mode === '3d' ? 'Showing the lakeshore in 3D.' : ''}
      </span>
    </div>
  )
}
