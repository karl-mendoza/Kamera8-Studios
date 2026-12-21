import { useEffect, useMemo, useRef, useState } from 'react'
import { drawPedalBoat } from './pedalBoat'
import { coupleResponse, createSessionMixer } from './sessionSound'

export function useLakeSession() {
  const mixer = useRef(null)
  const visible = useRef(false)
  const enabled = useRef(false)
  const [on, setOn] = useState(false)
  const [volume, setVolume] = useState(0.72)
  // Why there is no sound, as in the `scene.*` translations.
  const [error, setError] = useState('')
  const session = useMemo(() => ({
    drawBoat: drawPedalBoat,
    direction: coupleResponse,
    onFrame(frame) { mixer.current?.frame(frame) },
    setVisible(inView) {
      visible.current = inView
      mixer.current?.setActive(enabled.current && inView && !document.hidden)
    },
  }), [])
  useEffect(() => {
    const sync = () => session.setVisible(visible.current)
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      mixer.current?.dispose()
      mixer.current = null
    }
  }, [session])
  function toggle() {
    const next = !enabled.current
    setError('')
    try {
      if (next && !mixer.current) {
        const player = createSessionMixer(window.AudioContext ?? window.webkitAudioContext, volume)
        mixer.current = player
        player.ready.catch(() => {
          if (mixer.current !== player) return
          player.dispose()
          mixer.current = null
          enabled.current = false
          setOn(false)
          setError('soundFailed')
        })
      }
      enabled.current = next
      setOn(next)
      session.setVisible(visible.current)
    } catch {
      setError('soundUnavailable')
    }
  }
  function adjustVolume(value) {
    setVolume(value)
    mixer.current?.volume(value)
  }
  return { session, on, toggle, volume, adjustVolume, error }
}
