import { useCallback, useEffect, useState } from 'react'

export function useSceneFullscreen(rootRef, interactive) {
  const [fullscreen, setFullscreen] = useState(null)
  const exitFullscreen = useCallback(() => {
    if (rootRef.current && document.fullscreenElement === rootRef.current) document.exitFullscreen?.().catch(() => {})
    setFullscreen(null)
  }, [rootRef])
  // A graphics failure can also happen while the browser is granting a fullscreen request.
  useEffect(() => {
    // Reconcile the browser's fullscreen state if its WebGL view was lost.
    // eslint-disable-next-line react-hooks/set-state-in-effect, react/set-state-in-effect
    if (fullscreen && !interactive) exitFullscreen()
  }, [fullscreen, interactive, exitFullscreen])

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

  return { fullscreen, toggleFullscreen, exitFullscreen }
}
