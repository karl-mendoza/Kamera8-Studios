import { useCallback, useEffect, useRef, useState } from 'react'
import { preferenceStorage } from '@/consent/consent'
import { builtWedding } from './weddingScene'
import { isLanguage, ORIGINAL, speech, spokenLanguages, wakeSpeech } from './weddingSpeech'

/** How often the sound looks ahead by the drawing's clock (ms). */
const TICK = 100
/** Where the language chosen for the voices is kept between visits. */
const LANGUAGE_KEY = 'kamera8-weddings-voice'

function savedLanguage() {
  try {
    const code = preferenceStorage.getItem(LANGUAGE_KEY)
    return isLanguage(code) ? code : ORIGINAL
  } catch {
    return ORIGINAL
  }
}

/** The languages the device can speak, kept up to date: browsers list their voices only after a while, and may add more. */
function useSpokenLanguages() {
  const [languages, setLanguages] = useState(() => spokenLanguages())
  useEffect(() => {
    const engine = speech()
    if (!engine) return undefined
    const update = () => setLanguages(spokenLanguages(engine))
    update()
    engine.addEventListener?.('voiceschanged', update)
    return () => engine.removeEventListener?.('voiceschanged', update)
  }, [])
  return languages
}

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
 *
 * The voices speak in no language (`language` 'original'), or in one the
 * visitor chooses (`setLanguage`, from `languages`: those the device has a
 * voice for; weddingSpeech.js), kept between visits. `toggleEnglish` goes to
 * English, and back to the language before it.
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
  const languages = useSpokenLanguages()
  const [language, setLanguageState] = useState(savedLanguage)
  const spoken = useRef(language)
  // The language English is toggled back to.
  const before = useRef(language === 'en' ? ORIGINAL : language)
  const [previous, setPrevious] = useState(language === 'en' ? ORIGINAL : language)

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

  /** Off, and why, if the sound could not start: `soundUnavailable` or `soundFailed`, as in the `scene.*` translations. */
  const fail = useCallback((reason) => {
    wanted.current = false
    setOn(false)
    setError(reason)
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
          fail('soundUnavailable')
          return
        }
        context.current = made
        loadMixer()
          .then(({ createWeddingMixer }) => {
            if (gone.current || context.current !== made) return
            const player = createWeddingMixer(() => made, builtWedding(), level.current, { language: spoken.current })
            mixer.current = player
            player.ready.catch(() => {
              if (mixer.current !== player) return
              player.dispose()
              mixer.current = null
              context.current = null
              fail('soundFailed')
            })
          })
          .catch(() => {
            if (gone.current || context.current !== made) return
            made.close?.().catch(() => {})
            context.current = null
            fail('soundFailed')
          })
      }
      // Woken from the click itself: browsers let sound start only from one (speech too, in some).
      if (want) context.current.resume?.().catch(() => {})
      if (want && spoken.current !== ORIGINAL) wakeSpeech()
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

  /** The voices in `code` (or 'original'), from a click: kept, and spoken from the next line on. */
  const setLanguage = useCallback((code) => {
    if (!isLanguage(code)) return
    if (code !== 'en') {
      before.current = code
      setPrevious(code)
    }
    spoken.current = code
    setLanguageState(code)
    mixer.current?.language(code)
    if (code !== ORIGINAL) wakeSpeech()
    try {
      preferenceStorage.setItem(LANGUAGE_KEY, code)
    } catch {
      // Chosen for this visit only.
    }
  }, [])

  /** English, or back from it to the language before. */
  const toggleEnglish = useCallback(() => setLanguage(spoken.current === 'en' ? before.current : 'en'), [setLanguage])

  return { available, on, toggle, volume, setVolume, error, language, languages, setLanguage, toggleEnglish, previous }
}
