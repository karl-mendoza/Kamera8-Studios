import { useCallback, useEffect, useRef, useState } from 'react'
import { builtWedding } from './weddingScene'

/** How often the sound looks ahead by the drawing's clock (ms). */
const TICK = 100

const contextClass = () => (typeof window === 'undefined' ? null : (window.AudioContext ?? window.webkitAudioContext ?? null))

/** The mixer and what it makes (weddingAudio.js and weddingVoices.js), fetched only when the sound is first turned on. */
const loadMixer = () => import('./weddingAudio')

/**
 * The Weddings scene's sound (weddingAudio.js), for its switch and volume
 * slider (WeddingSceneViewer): off until it is turned on; then kept in time with
 * the drawing's clock (`clockRef`, WeddingSketch's useWeddingClock), whichever
 * view shows it, and quiet whenever the clock stops (the scene out of view,
 * paused, the tab hidden). Its audio context is made, and woken, by the click
 * that first turns it on, as some browsers allow sound to start only then; the
 * mixer takes it over once it has been fetched.
 */
export function useWeddingSound(clockRef) {
  const [available] = useState(() => contextClass() !== null)
  const [on, setOn] = useState(false)
  const [volume, setVolumeState] = useState(0.72)
  const [error, setError] = useState(null)
  const mixer = useRef(null)
  const context = useRef(null)
  const wanted = useRef(false)
  const level = useRef(0.72)
  const gone = useRef(false)

  // While on: a look ahead every tick (once the mixer is here), and at once when the tab is hidden or shown again.
  useEffect(() => {
    if (!on) return undefined
    const tick = () => {
      const player = mixer.current
      if (!player) return
      const clock = clockRef.current
      const running = Boolean(clock) && clock.start !== null && document.visibilityState !== 'hidden'
      player.setActive(running)
      if (running) player.hear(clock)
    }
    tick()
    const timer = window.setInterval(tick, TICK)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      mixer.current?.setActive(false)
    }
  }, [on, clockRef])

  // Gone with the page (and the context with it, if the mixer never came).
  useEffect(() => {
    gone.current = false
    return () => {
      gone.current = true
      if (mixer.current) mixer.current.dispose()
      else context.current?.close?.().catch(() => {})
      mixer.current = null
      context.current = null
    }
  }, [])

  /** Off, and why, if the sound could not start. */
  const fail = useCallback((message) => {
    wanted.current = false
    setOn(false)
    setError(message)
  }, [])

  const toggle = useCallback(
    (next) => {
      const want = typeof next === 'boolean' ? next : !wanted.current
      setError(null)
      if (want && !context.current) {
        const Context = contextClass()
        let made
        try {
          made = new Context({ latencyHint: 'interactive' })
        } catch {
          fail('The scene’s sound isn’t available in this browser.')
          return
        }
        context.current = made
        loadMixer()
          .then(({ createWeddingMixer }) => {
            if (gone.current || context.current !== made) return
            const player = createWeddingMixer(() => made, builtWedding(), level.current)
            mixer.current = player
            player.ready.catch(() => {
              if (mixer.current !== player) return
              player.dispose()
              mixer.current = null
              context.current = null
              fail('The scene’s sound could not start. Try again.')
            })
          })
          .catch(() => {
            if (gone.current || context.current !== made) return
            made.close?.().catch(() => {})
            context.current = null
            fail('The scene’s sound could not load. Try again.')
          })
      }
      // Woken from the click itself: browsers let sound start only from one.
      if (want) context.current.resume?.().catch(() => {})
      wanted.current = want
      setOn(want)
    },
    [fail],
  )

  const setVolume = useCallback((value) => {
    level.current = value
    setVolumeState(value)
    mixer.current?.volume(value)
  }, [])

  return { available, on, toggle, volume, setVolume, error }
}
