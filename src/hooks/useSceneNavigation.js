import { useCallback, useEffect, useRef, useState } from 'react'
import { preferenceStorage } from '@/consent/consent'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useSceneFullscreen } from '@/hooks/useSceneFullscreen'
import { useI18n } from '@/i18n/useI18n'

export function useSceneNavigation({ views, preference, mode, ready, select, reduceMotion }) {
  const { t } = useI18n()
  const rootRef = useRef(null)
  const api = useRef(null)
  const drawingRef = useRef(null)
  const keyboardTrigger = useRef(null)
  const returnTimer = useRef(null)
  const [view, setView] = useState(() => {
    try {
      const name = preferenceStorage.getItem(preference)
      if (Object.hasOwn(views, name)) return name
    } catch { /* Use the scene's front view when storage is unavailable. */ }
    return 'front'
  })
  const interactive = ready && mode === '3d'
  const { fullscreen, toggleFullscreen, exitFullscreen } = useSceneFullscreen(rootRef, interactive)
  const [hint, setHint] = useState('')
  const fine = useMediaQuery('(pointer: fine)')
  const moved = useCallback(kind => {
    setHint(kind === 'wheel' ? t('scene.hintWheel') : '')
  }, [t])
  useEffect(() => {
    if (!interactive) return
    if (keyboardTrigger.current && keyboardTrigger.current === document.activeElement) {
      rootRef.current?.querySelector('[data-camera-layer]')?.focus({ preventScroll: true })
    }
    keyboardTrigger.current = null
  }, [interactive])
  useEffect(() => {
    if (!hint) return
    const timer = setTimeout(() => setHint(''), 5000)
    return () => clearTimeout(timer)
  }, [hint])
  useEffect(() => () => clearTimeout(returnTimer.current), [])
  useEffect(() => {
    if (!view || !interactive) return
    try { preferenceStorage.setItem(preference, view) } catch { /* Optional preference. */ }
  }, [view, interactive, preference])

  function chooseMode(next, event) {
    clearTimeout(returnTimer.current)
    if (next === '3d') {
      if (interactive && event.detail === 0) rootRef.current?.querySelector('[data-camera-layer]')?.focus({ preventScroll: true })
      else keyboardTrigger.current = event.detail === 0 ? event.currentTarget : null
      select(next)
      return
    }
    keyboardTrigger.current = null
    exitFullscreen()
    if (interactive && api.current && !api.current.atFront()) {
      api.current.toFront(reduceMotion)
      if (!reduceMotion) {
        returnTimer.current = setTimeout(() => select('2d'), 1300)
        return
      }
    }
    select('2d')
  }
  const announceControls = useCallback(() => {
    setHint(t(fine ? 'scene.hintDrag' : 'scene.hintSwipe'))
  }, [fine, t])
  const resetFocus = useCallback(() => {
    clearTimeout(returnTimer.current)
    keyboardTrigger.current = null
    if (rootRef.current?.contains(document.activeElement)) drawingRef.current?.focus({ preventScroll: true })
  }, [])
  return {
    rootRef, fullscreen, interactive, hint, announceControls, resetFocus,
    camera: { api, view, fullscreen: Boolean(fullscreen), onView: setView, onMove: moved },
    toolbar: {
      showViews: interactive, view, fullscreen: Boolean(fullscreen), drawingRef,
      onView: name => { setHint(''); api.current?.setView(name) },
      onOpenViews: () => setHint(''),
      onZoom: factor => api.current?.zoom(factor),
      onRecenter: () => api.current?.recenter(),
      onFullscreen: toggleFullscreen,
      onMode: chooseMode,
    },
  }
}
