/**
 * The languages the Weddings scene's couple and officiant can speak in, and
 * the voices that speak them: the browser's own (the Web Speech API), so
 * nothing is recorded or fetched. 'original' is the voices as the scene makes
 * them (weddingVoices.js): the sound and tune of people talking, in no
 * language. weddingWords.js has what each says in each language; the mixer
 * (weddingAudio.js) has them say it, when the score has them speak.
 *
 * A language is offered only where the device has a voice for it.
 */

export const ORIGINAL = 'original'

/** Each language: its code (as a voice's `lang` begins), its name in itself, and any other codes its voices go by. */
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'fil', label: 'Filipino', tags: ['fil', 'tl'] },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' },
  { code: 'pt', label: 'Português' },
  { code: 'ja', label: '日本語' },
]

/** The speech engine, where the browser has one. */
export function speech() {
  if (typeof window === 'undefined') return null
  const engine = window.speechSynthesis
  return engine && typeof window.SpeechSynthesisUtterance === 'function' ? engine : null
}

/** The code a voice's language goes by, without its region ('en-GB' and 'en_US' are both 'en'). */
const baseOf = (lang) => String(lang ?? '').toLowerCase().replace('_', '-').split('-')[0]

/** The device's voices for a language. */
export function voicesFor(code, engine = speech()) {
  if (!engine) return []
  const tags = LANGUAGES.find((language) => language.code === code)?.tags ?? [code]
  return engine.getVoices().filter((voice) => tags.includes(baseOf(voice.lang)))
}

/** The languages this device can speak, in the menu's order. */
export function spokenLanguages(engine = speech()) {
  return LANGUAGES.filter(({ code }) => voicesFor(code, engine).length > 0)
}

/** Whether a language is one the voices can be set to. */
export const isLanguage = (code) => code === ORIGINAL || LANGUAGES.some((language) => language.code === code)

// Voices named for a woman or a man, as the common ones are on each system ("Female" before "male", which it holds).
const WOMAN = /female|woman|zira|aria|jenny|samantha|victoria|karen|moira|tessa|fiona|veena|ava|allison|susan|amelie|amélie|audrey|julie|denise|hortense|monica|mónica|paulina|helena|laura|elvira|dalia|anna|petra|katja|hedda|alice|elsa|isabella|luciana|joana|francisca|maria|kyoko|haruka|ayumi|nanami|blessica|sayaka/i
const MAN = /\bmale\b|david|mark|guy|daniel|alex|fred|aaron|arthur|thomas|paul|henri|claude|jorge|diego|juan|pablo|alvaro|raul|stefan|conrad|markus|luca|cosimo|antonio|reed|otoya|ichiro|keita|angelo/i

/**
 * The voice for someone in the scene (`who`: the bride, the groom, the
 * officiant) in a language: a woman's for the bride and a man's for the others
 * where the device has one that says which it is, otherwise its usual voice
 * (their pitch, in `deliveryOf`, still tells them apart).
 */
export function voiceFor(code, who, engine = speech()) {
  const voices = voicesFor(code, engine)
  if (!voices.length) return null
  const woman = (voice) => WOMAN.test(voice.name)
  const man = (voice) => !woman(voice) && MAN.test(voice.name)
  const fits = who === 'bride' ? woman : man
  return voices.find(fits) ?? voices.find((voice) => voice.default) ?? voices[0]
}

/** How fast each mood is spoken, and how high each person speaks (as the speech engine has them: 1 is its usual). */
const RATES = { excited: 1.06, warm: 1, tender: 0.9, formal: 0.88, earnest: 0.92 }
const PITCHES = { bride: 1.12, groom: 0.92, officiant: 0.82 }

/** How a line is spoken: its pace for its mood, its pitch for its speaker. */
export function deliveryOf(line) {
  const who = line.voice === 'elder' ? 'officiant' : line.voice
  return { who, rate: RATES[line.mood] ?? 1, pitch: PITCHES[who] ?? 1 }
}

/**
 * Some browsers (Safari on iPhone) let a page speak only once it has been
 * from a click: said (with nothing to say) from one, so the lines can come
 * when the score has them.
 */
export function wakeSpeech(engine = speech()) {
  if (!engine) return
  try {
    const nothing = new window.SpeechSynthesisUtterance('')
    nothing.volume = 0
    engine.speak(nothing)
  } catch {
    // Speech will simply not be heard.
  }
}
