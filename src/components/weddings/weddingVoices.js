/**
 * The Weddings scene's sounds, made here rather than recorded (weddingSound.js
 * says what is heard when, weddingAudio.js plays it): the voices of the couple,
 * the officiant and the guests (talking, laughing, cheering, an "aww", a
 * whisper), hands clapping, a whistle, birdsong, crickets, the wind, the murmur
 * of a crowd, and the meadow's faint echo.
 *
 * A voice is made as a voice is: a buzz from the throat, at a pitch that rises
 * and falls as talk does, shaped by the mouth into vowels (formants:
 * resonances that move as the jaw and tongue move), broken by consonants (the
 * breath stopped and let go, the hiss of an s), with breath through it all.
 * What it says is in no language: it has the sound and the tune of people
 * talking a few rows away, not their words. A recording can stand in for any
 * line (weddingAudio.js).
 *
 * Everything is made from a seed into plain arrays of samples, so each sound is
 * the same every time it is wanted, no two lines are alike, and it can all be
 * tested without a browser.
 */
import { between, random } from '../sketch/pencil'

/** Samples a second, for everything made here (the crowd's murmur at half that: it is only heard from a distance). */
export const RATE = 32000
const TAU = Math.PI * 2

/** Roughly normal, mostly within ±0.5: the small unevenness of anything alive. */
const wobble = (rand) => rand() + rand() + rand() - 1.5
const pick = (rand, list) => list[Math.floor(rand() * list.length)]

/* ── voices ──────────────────────────────────────────────────────────────── */

/**
 * Whose voice: its speaking pitch (Hz), how far its pitch moves, how its
 * formants are scaled from a man's (a shorter throat sets them higher), how long
 * its vocal folds stay open in each cycle (longer: softer, breathier), how much
 * breath is heard in it, and how much its pitch wavers from cycle to cycle.
 */
export const VOICES = {
  man: { f0: 112, range: 1, scale: 1, open: 0.55, breath: 0.05, jitter: 0.006 },
  groom: { f0: 116, range: 1.1, scale: 1.02, open: 0.56, breath: 0.05, jitter: 0.005 },
  woman: { f0: 205, range: 1.15, scale: 1.17, open: 0.64, breath: 0.09, jitter: 0.005 },
  bride: { f0: 224, range: 1.2, scale: 1.18, open: 0.64, breath: 0.08, jitter: 0.004 },
  elder: { f0: 102, range: 0.85, scale: 0.98, open: 0.56, breath: 0.07, jitter: 0.011 },
  child: { f0: 320, range: 1.3, scale: 1.4, open: 0.68, breath: 0.1, jitter: 0.008 },
}

/** A voice, nudged (`tune`: its pitch and its formants, as shares) so that no two guests sound alike. */
export function voiceOf(name, tune = null) {
  const voice = VOICES[name] ?? VOICES.man
  if (!tune) return voice
  return { ...voice, f0: voice.f0 * (tune.pitch ?? 1), scale: voice.scale * (tune.scale ?? 1) }
}

/** Vowels, by their first three formants in a man's voice (Hz, after Peterson and Barney's measurements). */
const VOWEL = {
  i: [270, 2290, 3010],
  I: [390, 1990, 2550],
  e: [440, 2080, 2650],
  E: [530, 1840, 2480],
  ae: [660, 1720, 2410],
  a: [730, 1090, 2440],
  o: [570, 840, 2410],
  O: [460, 900, 2350],
  U: [440, 1020, 2240],
  u: [300, 870, 2240],
  A: [640, 1190, 2390],
  R: [490, 1350, 1690],
  x: [500, 1450, 2450],
  w: [300, 680, 2200],
  j: [280, 2200, 2900],
}

/** Vowels as they are spoken, the long ones gliding from one place to another. */
const NUCLEI = {
  i: ['i', 'i'],
  I: ['I', 'I'],
  ei: ['e', 'I'],
  E: ['E', 'E'],
  ae: ['ae', 'ae'],
  a: ['a', 'a'],
  ai: ['a', 'i'],
  au: ['a', 'U'],
  o: ['o', 'o'],
  ou: ['O', 'U'],
  U: ['U', 'U'],
  u: ['u', 'u'],
  A: ['A', 'A'],
  R: ['R', 'R'],
  x: ['x', 'x'],
}
/** The vowels of stressed syllables, and of the rest (mostly the neutral one), about as often as English has them. */
const STRONG = 'i I ei E ae a ai au o ou u A R I E A ae ei ai'.split(' ')
const WEAK = 'x x x x I I i A E U'.split(' ')

/**
 * Consonants: where the mouth closes or narrows for each (the formants it
 * pulls towards), and how it sounds: a stop (closed, then let go in a burst of
 * noise at `burst` Hz), a hiss (noise about `hiss` Hz, so wide), a breath, a
 * hum through the nose, or a glide.
 */
const CONSONANT = {
  p: { stop: true, locus: [250, 900, 2200], burst: 900 },
  b: { stop: true, voiced: true, locus: [250, 900, 2200], burst: 800 },
  t: { stop: true, locus: [300, 1750, 2700], burst: 4000 },
  d: { stop: true, voiced: true, locus: [250, 1700, 2700], burst: 3400 },
  k: { stop: true, locus: [300, 2000, 2600], burst: 2200 },
  g: { stop: true, voiced: true, locus: [250, 2000, 2600], burst: 2000 },
  s: { hiss: [6000, 2400], gain: 0.55, locus: [300, 1700, 2700], length: 0.1 },
  z: { hiss: [5800, 2400], gain: 0.25, voiced: true, locus: [250, 1700, 2700], length: 0.07 },
  S: { hiss: [3100, 1500], gain: 0.6, locus: [300, 1900, 2500], length: 0.1 },
  f: { hiss: [5200, 6000], gain: 0.16, locus: [300, 900, 2200], length: 0.085 },
  v: { hiss: [4500, 5000], gain: 0.08, voiced: true, locus: [250, 900, 2200], length: 0.055 },
  T: { hiss: [5600, 6000], gain: 0.12, locus: [300, 1450, 2600], length: 0.075 },
  D: { hiss: [5000, 6000], gain: 0.06, voiced: true, locus: [250, 1450, 2600], length: 0.04 },
  h: { breath: true, length: 0.06 },
  m: { nasal: true, locus: [250, 1000, 2200], length: 0.065 },
  n: { nasal: true, locus: [250, 1650, 2600], length: 0.055 },
  l: { glide: true, locus: [360, 1100, 2700], length: 0.055 },
  r: { glide: true, locus: [420, 1150, 1600], length: 0.055 },
  w: { glide: true, locus: [300, 680, 2200], length: 0.05 },
  j: { glide: true, locus: [280, 2200, 2900], length: 0.045 },
}
/** Which begin syllables and which end them, about as often as English has them. */
const ONSETS = 'ttttnnnsssrrrddllDDkkmmwwhhbbppffvjgSzT'.split('')
const CODAS = 'nnnnttssrrddllmmkkzvf'.split('')

/** The formants' bandwidths (Hz): open, and through the nose. */
const OPEN = [60, 90, 150]
const NASAL = [110, 300, 350]

/**
 * How someone is speaking: how fast, how high and how far their pitch moves,
 * how loud, how breathy, how much their pitch falls through a phrase, and
 * whether it is a whisper (breath only).
 */
const MOODS = {
  excited: { rate: 1.12, pitch: 1.18, range: 1.25, amp: 1, breath: 0.05, slope: 1 },
  warm: { rate: 1, pitch: 1, range: 1, amp: 0.95, breath: 0.04, slope: 1 },
  tender: { rate: 0.86, pitch: 0.97, range: 0.75, amp: 0.82, breath: 0.14, slope: 0.8 },
  earnest: { rate: 0.9, pitch: 1.02, range: 0.95, amp: 0.95, breath: 0.07, slope: 1.1 },
  formal: { rate: 0.87, pitch: 1, range: 0.9, amp: 1, breath: 0.03, slope: 1.2 },
  whisper: { rate: 0.95, pitch: 1, range: 0.6, amp: 0.8, breath: 0, slope: 0.8, whisper: true },
}

/** A vowel's formants in this voice, a little different each time it is said. */
function formants(voice, F, rand) {
  const first = 1 + (voice.scale - 1) * 0.8
  return [F[0] * first * (1 + 0.03 * wobble(rand)), F[1] * voice.scale * (1 + 0.03 * wobble(rand)), F[2] * voice.scale]
}

/* ── what is said: segments ──────────────────────────────────────────────── */

/*
 * What a voice does, as a list of segments, each held for `d` seconds: its
 * pitch (`f0`, Hz), how loud its voice (`av`), its breath through the mouth
 * (`ah`) and any hiss (`af`, about `ff` Hz, `bf` wide), its formants (`F`, Hz)
 * and their bandwidths (`B`), how long its folds stay open (`open`), and whether
 * its loudness changes at once (`fast`, a burst). Each is the target the voice
 * moves towards through the segment, as a mouth does, never jumping.
 */

function consonant(segments, ctx, name, V, f0, amp, closing) {
  const { voice, mood, rand } = ctx
  const spec = CONSONANT[name]
  const L = spec.locus ? formants(voice, spec.locus, rand) : V
  const pace = 1 / mood.rate
  const whisper = mood.whisper
  if (spec.stop) {
    // Closed: the voice stops (or hums on, if voiced), the formants heading for where the mouth closes.
    segments.push({ d: between(rand, 0.04, 0.06) * pace, f0, av: spec.voiced && !whisper ? 0.1 * amp : 0, ah: 0, af: 0, F: L })
    // Let go: a burst of noise, then breath while the voice starts again (if unvoiced).
    segments.push({ d: 0.007, f0, av: spec.voiced && !whisper ? 0.25 * amp : 0, ah: 0, af: 0.38 * amp, ff: spec.burst, bf: spec.burst * 0.6, F: L, fast: true })
    if (!spec.voiced && !closing) segments.push({ d: 0.04 * pace, f0, av: 0, ah: 0.3 * amp, af: 0.03 * amp, ff: spec.burst, bf: 2000, F: V, fast: true })
  } else if (spec.hiss) {
    segments.push({ d: spec.length * pace, f0, av: spec.voiced && !whisper ? 0.3 * amp : 0, ah: 0, af: spec.gain * amp, ff: spec.hiss[0], bf: spec.hiss[1], F: L })
  } else if (spec.breath) {
    segments.push({ d: spec.length * pace, f0, av: 0, ah: 0.45 * amp, af: 0, F: V })
  } else if (spec.nasal) {
    segments.push({ d: spec.length * pace, f0, av: whisper ? 0 : 0.32 * amp, ah: whisper ? 0.15 * amp : 0, af: 0, F: L, B: NASAL })
  } else {
    segments.push({ d: spec.length * pace, f0, av: whisper ? 0 : 0.6 * amp, ah: whisper ? 0.3 * amp : 0, af: 0, F: L })
  }
}

/** A voiced stretch: the voice at `amp`, or in a whisper its breath. */
function voiced(ctx, d, f0, amp, F, extra = null) {
  const { mood } = ctx
  return { d, f0, av: mood.whisper ? 0 : amp, ah: mood.whisper ? 0.55 * amp : mood.breath * amp, af: 0, F, ...extra }
}

/** A syllable: the consonant it begins with (if any), its vowel (its pitch from `peak` to `fall`), the one it ends with. */
function syllable(segments, ctx, { onset, nucleus, coda, start, peak, fall, length, amp }) {
  const { voice, rand } = ctx
  const [first, last] = NUCLEI[nucleus].map((v) => formants(voice, VOWEL[v], rand))
  if (onset) consonant(segments, ctx, onset, first, start, amp, false)
  segments.push(voiced(ctx, length * 0.55, peak, amp, first))
  segments.push(voiced(ctx, length * 0.45, fall, amp * 0.92, last))
  if (coda) consonant(segments, ctx, coda, last, fall, amp * 0.8, true)
}

/** A phrase of `count` syllables, its tune falling as it goes, rising on its accents, and at its end falling (or rising, asking). */
function phrase(segments, ctx, count, ask) {
  const { voice, mood, rand } = ctx
  const base = voice.f0 * mood.pitch * (1 + 0.05 * wobble(rand))
  const first = Math.floor(rand() * Math.min(3, count))
  const nuclear = Math.max(first + 1, count - 1 - Math.floor(rand() * 2))
  for (let s = 0; s < count; s += 1) {
    const u = count > 1 ? s / (count - 1) : 1
    const stressed = s === first || s === nuclear || (count > 6 && rand() < 0.12)
    const last = s === count - 1
    const line = base * (1 + 0.16 * mood.slope * (0.5 - u))
    const lift = 0.2 * voice.range * mood.range * between(rand, 0.6, 1.2)
    const peak = stressed ? line * (1 + lift) : line
    let fall = stressed ? line * (1 + lift * 0.3) : line * 0.98
    if (last) fall = ask ? line * (1 + 0.3 * mood.range) : line * (1 - 0.16 * mood.range)
    syllable(segments, ctx, {
      onset: rand() < 0.82 ? pick(rand, ONSETS) : null,
      nucleus: stressed ? pick(rand, STRONG) : pick(rand, WEAK),
      coda: rand() < (last ? 0.55 : 0.28) ? pick(rand, CODAS) : null,
      start: line,
      peak,
      fall,
      length: ((stressed ? 0.17 : 0.09) * (last ? 1.5 : 1) * between(rand, 0.85, 1.15)) / mood.rate,
      amp: (stressed ? 1 : 0.7) * (last ? 0.85 : 1) * (1 - 0.15 * u) * mood.amp,
    })
  }
}

/** Quiet between phrases, with a breath in if it is long enough for one. */
function pause(segments, ctx, length) {
  const F = formants(ctx.voice, VOWEL.x, ctx.rand)
  const f0 = ctx.voice.f0
  if (length > 0.3) {
    segments.push({ d: length - 0.2, f0, av: 0, ah: 0, af: 0, F })
    segments.push({ d: 0.16, f0, av: 0, ah: 0.07, af: 0, F })
    segments.push({ d: 0.04, f0, av: 0, ah: 0, af: 0, F })
  } else {
    segments.push({ d: length, f0, av: 0, ah: 0, af: 0, F })
  }
}

const silence = (voice, rand, d = 0.02) => ({ d, f0: voice.f0, av: 0, ah: 0, af: 0, F: formants(voice, VOWEL.x, rand) })

/** Talk: `phrases` phrases, the first of `syllables` syllables, the rest about as long, said in a `mood`. */
function speech(voice, rand, { syllables = 6, phrases = 1, mood = 'warm', ask = false }) {
  const ctx = { voice, mood: MOODS[mood] ?? MOODS.warm, rand }
  const segments = [silence(voice, rand)]
  for (let p = 0; p < phrases; p += 1) {
    const count = p === 0 ? syllables : Math.max(2, Math.round(syllables * between(rand, 0.6, 1.2)))
    phrase(segments, ctx, count, ask && p === phrases - 1)
    if (p < phrases - 1) pause(segments, ctx, between(rand, 0.2, 0.45))
  }
  segments.push(silence(voice, rand, 0.04))
  return segments
}

/**
 * A laugh: a run of breathy calls ("ha", "hee" in a giggle, a low "heh" or a
 * hum in a chuckle), each a little shorter, softer and lower than the last,
 * then a breath in.
 */
function laughter(voice, rand, { style = 'laugh', size = 1 }) {
  const giggle = style === 'giggle'
  const chuckle = style === 'chuckle'
  const calls = Math.max(2, Math.round((chuckle ? between(rand, 2, 4) : between(rand, 4, 7)) * size))
  const vowel = formants(voice, VOWEL[giggle ? 'i' : chuckle ? 'A' : rand() < 0.6 ? 'ae' : 'a'], rand)
  const hum = formants(voice, CONSONANT.m.locus, rand)
  const base = voice.f0 * (giggle ? 1.7 : chuckle ? 1.12 : 1.45) * between(rand, 0.95, 1.08)
  const segments = [silence(voice, rand)]
  for (let k = 0; k < calls; k += 1) {
    const u = k / Math.max(1, calls - 1)
    const amp = (1 - 0.45 * u) * between(rand, 0.85, 1)
    const pitch = base * (1.08 - 0.22 * u) * (1 + 0.05 * wobble(rand))
    const d = (giggle ? 0.075 : chuckle ? 0.1 : 0.105) * (1 - 0.25 * u) * between(rand, 0.85, 1.15)
    const nasal = chuckle && rand() < 0.5
    const F = nasal ? hum : vowel
    segments.push({ d: 0.035, f0: pitch, av: 0, ah: (nasal ? 0.2 : 0.6) * amp, af: 0, F })
    segments.push({ d, f0: pitch * 1.04, av: amp, ah: 0.25 * amp, af: 0, F, B: nasal ? NASAL : undefined, open: 0.72 })
    segments.push({ d: 0.03, f0: pitch * 0.92, av: 0.1 * amp, ah: 0.35 * amp, af: 0, F, open: 0.75 })
    segments.push({ d: between(rand, 0.025, 0.05), f0: pitch, av: 0, ah: 0.04 * amp, af: 0, F })
  }
  // The breath in, through a smile.
  const inhale = formants(voice, VOWEL.i, rand)
  segments.push({ d: between(rand, 0.2, 0.32) * (chuckle ? 0.6 : 1), f0: base, av: giggle ? 0.03 : 0, ah: 0.07, af: 0.01, ff: 2600, bf: 2200, F: inhale })
  segments.push(silence(voice, rand, 0.05))
  return segments
}

/** A cheer: "woo!", "yay!", "yeah!" or "whoo-hoo!", high and loud, the voice wavering as it is held. */
function cheer(voice, rand, { word = 'woo' }) {
  const f = (name) => formants(voice, VOWEL[name], rand)
  const b = voice.f0 * between(rand, 0.95, 1.1)
  const hold = between(rand, 0.32, 0.55)
  const v = { vibrato: 0.018 }
  const segments = [silence(voice, rand)]
  if (word === 'yay') {
    segments.push(
      { d: 0.05, f0: b * 1.55, av: 0.6, ah: 0.05, af: 0, F: f('j') },
      { d: 0.2, f0: b * 2.0, av: 1, ah: 0.12, af: 0, F: f('e'), ...v },
      { d: hold * 0.8, f0: b * 1.85, av: 0.95, ah: 0.13, af: 0, F: f('I'), ...v },
      { d: 0.16, f0: b * 1.45, av: 0.45, ah: 0.18, af: 0, F: f('I') },
    )
  } else if (word === 'yeah') {
    segments.push(
      { d: 0.05, f0: b * 1.6, av: 0.6, ah: 0.05, af: 0, F: f('j') },
      { d: 0.18, f0: b * 1.85, av: 1, ah: 0.12, af: 0, F: f('E'), ...v },
      { d: hold * 0.7, f0: b * 1.4, av: 0.9, ah: 0.14, af: 0, F: f('x'), ...v },
      { d: 0.14, f0: b * 1.15, av: 0.35, ah: 0.18, af: 0, F: f('x') },
    )
  } else if (word === 'whoohoo') {
    segments.push(
      { d: 0.05, f0: b * 1.4, av: 0.5, ah: 0.08, af: 0, F: f('w') },
      { d: 0.22, f0: b * 1.85, av: 1, ah: 0.12, af: 0, F: f('u'), ...v },
      { d: 0.05, f0: b * 1.7, av: 0.15, ah: 0.45, af: 0, F: f('u') },
      { d: 0.12, f0: b * 2.15, av: 1, ah: 0.12, af: 0, F: f('u'), ...v },
      { d: hold, f0: b * 1.9, av: 0.95, ah: 0.14, af: 0, F: f('u'), ...v },
      { d: 0.16, f0: b * 1.45, av: 0.4, ah: 0.2, af: 0, F: f('u') },
    )
  } else {
    segments.push(
      { d: 0.06, f0: b * 1.45, av: 0.55, ah: 0.08, af: 0, F: f('w') },
      { d: 0.18, f0: b * 2.1, av: 1, ah: 0.12, af: 0, F: f('u'), ...v },
      { d: hold, f0: b * 1.92, av: 0.95, ah: 0.14, af: 0, F: f('u'), ...v },
      { d: 0.18, f0: b * 1.5, av: 0.45, ah: 0.2, af: 0, F: f('u') },
    )
  }
  segments.push({ d: 0.08, f0: b * 1.4, av: 0, ah: 0.06, af: 0, F: f('x') }, silence(voice, rand, 0.04))
  return segments
}

/** "Aww": breathy, swelling a little then falling away, as a crowd says it when the couple lean in to each other. */
function aww(voice, rand) {
  const o = formants(voice, VOWEL.o, rand)
  const a = formants(voice, VOWEL.a, rand)
  const b = voice.f0 * between(rand, 0.95, 1.1)
  return [
    silence(voice, rand),
    { d: 0.05, f0: b * 1.3, av: 0, ah: 0.25, af: 0, F: o },
    { d: 0.25, f0: b * 1.32, av: 0.9, ah: 0.18, af: 0, F: o, open: 0.7 },
    { d: between(rand, 0.45, 0.7), f0: b * 0.95, av: 0.75, ah: 0.2, af: 0, F: a, open: 0.7 },
    { d: 0.2, f0: b * 0.85, av: 0.2, ah: 0.15, af: 0, F: a },
    silence(voice, rand, 0.08),
  ]
}

/** What a line of the score has a voice do (weddingSound.js): its segments. */
export function segmentsOf(line) {
  const voice = voiceOf(line.voice, line.tune)
  const rand = random(line.seed)
  if (line.kind === 'laugh') return { voice, segments: laughter(voice, rand, line) }
  if (line.kind === 'cheer') return { voice, segments: cheer(voice, rand, line) }
  if (line.kind === 'aww') return { voice, segments: aww(voice, rand) }
  return { voice, segments: speech(voice, rand, { ...line, mood: line.kind === 'whisper' ? 'whisper' : line.mood }) }
}

/** How long a line lasts (seconds), known before it is made, so the score can give each its time. */
export function lengthOf(line) {
  return segmentsOf(line).segments.reduce((sum, segment) => sum + segment.d, 0) + TAIL
}

/** A little after the last segment, as the voice dies away. */
const TAIL = 0.06

/* ── making a voice sound ────────────────────────────────────────────────── */

/** A resonance (Klatt's): its three coefficients, at `F` Hz and `B` Hz wide. */
function resonance(F, B, rate, out, index) {
  const r = Math.exp((-Math.PI * B) / rate)
  const c = -r * r
  const b = 2 * r * Math.cos((TAU * F) / rate)
  out[index] = 1 - b - c
  out[index + 1] = b
  out[index + 2] = c
}

/** Recalculated this often (samples), in between which the voice holds still. */
const STEP = 16
/** The two highest formants, fixed for a voice (Hz, a man's), and all five formants' widths beyond the first three. */
const HIGH = [3500, 4500]
const HIGH_B = [250, 350]
/** How much of the source's highs (above about 2.5 kHz) is heard beside the formants: the air in a voice above its fifth. */
const PRESENCE = 0.3
/** How much louder the hiss path is than the voice's own breath, so an s sits beside a vowel as it does in speech. */
const HISS = 6.5

/**
 * Sound a list of segments in a voice: the buzz of the vocal folds (a pulse
 * each cycle, its shape after Klatt and Klatt's model of the glottis), and
 * breath, through five formants in turn, and any hiss beside them. Each
 * setting moves smoothly towards the segment's, as a mouth moves.
 */
export function utter(segments, voice, seed, rate = RATE) {
  const rand = random(seed)
  const total = segments.reduce((sum, segment) => sum + segment.d, 0)
  const n = Math.ceil((total + TAIL) * rate)
  const out = new Float32Array(n)
  const smoothing = (tau) => 1 - Math.exp(-STEP / (tau * rate))
  const kFormant = smoothing(0.018)
  const kLoud = smoothing(0.008)
  const kBurst = smoothing(0.0015)
  const kPitch = smoothing(0.03)
  const wide = voice.scale > 1.1 ? 1.15 : 1
  const first = segments[0]
  let f0 = first.f0
  let f0b = first.f0
  let av = 0
  let ah = 0
  let af = 0
  let open = voice.open
  const F = first.F.slice()
  const Fb = first.F.slice()
  const B = OPEN.map((b) => b * wide)
  const high = HIGH.map((f) => f * voice.scale)
  const coefficients = new Float64Array(15)
  const y1 = new Float64Array(5)
  const y2 = new Float64Array(5)
  for (let j = 0; j < 2; j += 1) resonance(high[j], HIGH_B[j] * wide, rate, coefficients, (3 + j) * 3)
  // The hiss's filter (two band-passes of unit gain at their middle, in turn, so little of it is heard far from there) and its memory.
  let h0 = 0
  let h1 = 0
  let h2 = 0
  const hiss = new Float64Array(8)
  const tuneHiss = (ff = 4000, bf = 3000) => {
    const w = (TAU * Math.min(ff, rate * 0.45)) / rate
    const alpha = Math.sin(w) / (2 * Math.max(0.3, ff / bf))
    const a0 = 1 + alpha
    h0 = alpha / a0
    h1 = (-2 * Math.cos(w)) / a0
    h2 = (1 - alpha) / a0
  }
  tuneHiss(first.ff, first.bf)
  let phase = 0
  let period = 1
  let shimmer = 1
  let tilt = 0
  let breathNoise = 0
  let dc = 0
  let last = 0
  let lip = 0
  let air = 0
  const kAir = 1 - Math.exp((-TAU * 2500) / rate)
  let index = 0
  let segment = first
  let until = first.d * rate
  const end = total * rate
  const quiet = { ...segments[segments.length - 1], av: 0, ah: 0, af: 0 }
  const vibratoRate = TAU * 5.4
  for (let i = 0; i < n; i += 1) {
    if (i >= until && index < segments.length - 1) {
      index += 1
      segment = segments[index]
      until += segment.d * rate
      if (segment.af) tuneHiss(segment.ff, segment.bf)
    }
    if (i % STEP === 0) {
      const target = i < end ? segment : quiet
      f0b += (target.f0 - f0b) * kPitch
      f0 += (f0b - f0) * kPitch
      const k = target.fast ? kBurst : kLoud
      av += (target.av - av) * k
      ah += (target.ah - ah) * k
      af += ((target.af ?? 0) - af) * k
      open += ((target.open ?? voice.open) - open) * kLoud
      const widths = target.B ?? OPEN
      for (let j = 0; j < 3; j += 1) {
        Fb[j] += (target.F[j] - Fb[j]) * kFormant
        F[j] += (Fb[j] - F[j]) * kFormant
        B[j] += (widths[j] * wide - B[j]) * kFormant
        resonance(F[j], B[j], rate, coefficients, j * 3)
      }
    }
    // The vocal folds: a pulse each cycle, the cycles a little uneven in length and strength.
    const vibrato = segment.vibrato ? 1 + segment.vibrato * Math.sin((vibratoRate * i) / rate) : 1
    phase += (f0 * vibrato * period) / rate
    if (phase >= 1) {
      phase -= 1
      period = 1 + voice.jitter * 2 * wobble(rand)
      shimmer = 1 + 0.07 * wobble(rand)
    }
    let pulse = 0
    if (phase < open) {
      const x = phase / open
      pulse = 2 * x - 3 * x * x
    }
    tilt += (pulse - tilt) * 0.8
    // Breath: noise, louder while the folds are open.
    breathNoise += (rand() * 2 - 1 - breathNoise) * 0.5
    const flow = phase < open ? 1 : 0.35
    let x = av * shimmer * tilt * 3 + (ah + av * voice.breath) * breathNoise * flow
    air += (x - air) * kAir
    const highs = (x - air) * PRESENCE
    for (let j = 0; j < 5; j += 1) {
      const c = j * 3
      const y = coefficients[c] * x + coefficients[c + 1] * y1[j] + coefficients[c + 2] * y2[j]
      y2[j] = y1[j]
      y1[j] = y
      x = y
    }
    // The hiss, beside the formants, as the tongue or lips make it.
    let hy = af > 0.0005 ? (rand() * 2 - 1) * af * HISS : 0
    for (let j = 0; j < 8; j += 4) {
      const hx = hy
      hy = h0 * hx - h0 * hiss[j + 1] - h1 * hiss[j + 2] - h2 * hiss[j + 3]
      hiss[j + 1] = hiss[j]
      hiss[j] = hx
      hiss[j + 3] = hiss[j + 2]
      hiss[j + 2] = hy
    }
    const sample = x + hy + highs
    // No standing offset, and no hiss above what a mouth makes.
    dc = sample - last + 0.995 * dc
    last = sample
    lip += (dc - lip) * 0.85
    out[i] = lip
  }
  return normalise(out, 0.9)
}

/** Scale a sound so its loudest sample is `peak`, faded in and out over a few milliseconds so it never clicks. */
export function normalise(samples, peak = 0.9, rate = RATE) {
  let most = 0
  for (let i = 0; i < samples.length; i += 1) most = Math.max(most, Math.abs(samples[i]))
  const gain = most > 1e-9 ? peak / most : 0
  const fadeIn = Math.min(samples.length >> 1, Math.round(0.003 * rate))
  const fadeOut = Math.min(samples.length >> 1, Math.round(0.012 * rate))
  for (let i = 0; i < samples.length; i += 1) {
    let g = gain
    if (i < fadeIn) g *= i / fadeIn
    const left = samples.length - 1 - i
    if (left < fadeOut) g *= left / fadeOut
    samples[i] *= g
  }
  return samples
}

/** A line of the score, voiced (weddingSound.js): its samples. */
export function voiceLine(line, rate = RATE) {
  const { voice, segments } = segmentsOf(line)
  return utter(segments, voice, line.seed * 7 + 3, rate)
}

/* ── hands, a whistle, birds ─────────────────────────────────────────────── */

/** A band-pass filter of unit gain at its middle (`f` Hz, sharpness `q`), as a function of each sample in turn. */
function bandpass(f, q, rate) {
  const w = (TAU * Math.min(f, rate * 0.45)) / rate
  const alpha = Math.sin(w) / (2 * q)
  const a0 = 1 + alpha
  const b0 = alpha / a0
  const a1 = (-2 * Math.cos(w)) / a0
  const a2 = (1 - alpha) / a0
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  return (x) => {
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

/**
 * Two hands meeting: a crack of noise, ringing for a few milliseconds at the
 * pitch of the air caught between the palms (`tone`, Hz: lower for cupped
 * hands, higher for flat), never quite the same twice.
 */
export function clap(seed, tone = 1400, rate = RATE) {
  const rand = random(seed)
  const n = Math.round(0.09 * rate)
  const out = new Float32Array(n)
  const ring = bandpass(tone * between(rand, 0.93, 1.07), between(rand, 1.6, 2.8), rate)
  const pocket = bandpass(between(rand, 380, 520), 1.2, rate)
  const attack = 0.0006 * rate
  const decay = between(rand, 0.006, 0.011) * rate
  const crack = 0.0016 * rate
  let previous = 0
  for (let i = 0; i < n; i += 1) {
    const noise = rand() * 2 - 1
    const envelope = i < attack ? i / attack : Math.exp(-(i - attack) / decay)
    const snap = (noise - previous) * Math.exp(-i / crack) * 0.4
    previous = noise
    out[i] = ring(noise * envelope) * 1.6 + pocket(noise * envelope) * 0.5 + snap
  }
  return normalise(out, 0.9, rate)
}

/** A note of a whistle or a bird: a tone gliding by `glide` (0 … 1 of its length → Hz), swelling in and out. */
function tone(out, rate, start, length, glide, { amp = 1, harmonic = 0.06, attack = 0.15, release = 0.25, flutter = 0, flutterRate = 0, breath = 0, rand = null }) {
  const from = Math.round(start * rate)
  const count = Math.round(length * rate)
  let phase = 0
  const hiss = breath && rand ? bandpass(glide(0.5), 6, rate) : null
  for (let i = 0; i < count && from + i < out.length; i += 1) {
    const u = i / count
    const shape = Math.min(1, u / attack, (1 - u) / release)
    const envelope = Math.sin((Math.PI / 2) * Math.max(0, shape)) ** 2
    const f = glide(u) * (1 + flutter * Math.sin(TAU * flutterRate * (i / rate)))
    phase += (TAU * f) / rate
    let sample = Math.sin(phase) + harmonic * Math.sin(2 * phase)
    if (hiss) sample += hiss(rand() * 2 - 1) * breath
    out[from + i] += amp * envelope * sample
  }
}

/** A glide from `a` to `b` Hz, eased (`bend` above 1 slow then quick, below 1 quick then slow). */
const glideOf = (a, b, bend = 1) => (u) => a + (b - a) * u ** bend

/** Someone at the arbour whistling with two fingers: "fweet … fwee-oo". */
export function whistle(seed, rate = RATE) {
  const rand = random(seed)
  const out = new Float32Array(Math.round(1.25 * rate))
  const k = between(rand, 0.92, 1.08)
  const breath = { breath: 0.04, rand, harmonic: 0.02, flutter: 0.005, flutterRate: 6 }
  tone(out, rate, 0.02, 0.3, glideOf(1500 * k, 3100 * k, 0.6), { attack: 0.1, release: 0.2, ...breath })
  tone(out, rate, 0.44, 0.7, (u) => (u < 0.3 ? 1600 + 1400 * (u / 0.3) ** 0.6 : 3000 - 1500 * ((u - 0.3) / 0.7) ** 1.4) * k, { attack: 0.08, release: 0.25, ...breath })
  return normalise(out, 0.9, rate)
}

/**
 * Birdsong from the forest, as the Rockies have it: a chickadee's two clear
 * notes ("fee-bee"), a robin's carol of short warbled phrases, a thrush's flute
 * spiralling upwards (towards evening), or a sparrow's sharp chips.
 */
export function birdsong(seed, song = 'chickadee', rate = RATE) {
  const rand = random(seed)
  const k = between(rand, 0.95, 1.05)
  if (song === 'robin') {
    const phrases = 2 + Math.floor(rand() * 3)
    const out = new Float32Array(Math.round((phrases * 0.95 + 0.3) * rate))
    let t = 0.02
    for (let p = 0; p < phrases; p += 1) {
      const notes = 2 + Math.floor(rand() * 2)
      for (let q = 0; q < notes; q += 1) {
        const length = between(rand, 0.12, 0.2)
        const low = between(rand, 2100, 2500) * k
        const high = low + between(rand, 500, 1100)
        tone(out, rate, t, length, (u) => low + (high - low) * Math.sin(Math.PI * Math.min(1, u * 1.3)), { amp: between(rand, 0.6, 1), harmonic: 0.12, attack: 0.1, release: 0.3 })
        t += length + 0.05
      }
      t += between(rand, 0.25, 0.45)
    }
    return normalise(out.subarray(0, Math.min(out.length, Math.round((t + 0.05) * rate))).slice(), 0.9, rate)
  }
  if (song === 'thrush') {
    const out = new Float32Array(Math.round(1.6 * rate))
    tone(out, rate, 0.02, 0.26, glideOf(2650 * k, 2580 * k), { harmonic: 0.15, attack: 0.15, release: 0.3 })
    const notes = 10 + Math.floor(rand() * 6)
    let t = 0.34
    for (let q = 0; q < notes; q += 1) {
      const u = q / (notes - 1)
      const centre = (2900 + 2700 * u) * k
      const length = between(rand, 0.035, 0.055)
      tone(out, rate, t, length, glideOf(centre * (q % 2 ? 1.08 : 0.92), centre * (q % 2 ? 0.94 : 1.07)), { amp: 0.85 - 0.35 * u, harmonic: 0.2, attack: 0.2, release: 0.4 })
      t += length + 0.012
    }
    return normalise(out.subarray(0, Math.round((t + 0.05) * rate)).slice(), 0.9, rate)
  }
  if (song === 'chip') {
    const chips = 1 + Math.floor(rand() * 3)
    const out = new Float32Array(Math.round((chips * 0.4 + 0.1) * rate))
    for (let q = 0; q < chips; q += 1) tone(out, rate, 0.02 + q * between(rand, 0.25, 0.38), 0.02, glideOf(6600 * k, 3600 * k, 0.7), { harmonic: 0.05, attack: 0.1, release: 0.5 })
    return normalise(out, 0.9, rate)
  }
  // The chickadee: "fee" a little higher than "bee", sometimes "fee-bee-bee".
  const out = new Float32Array(Math.round(1.1 * rate))
  tone(out, rate, 0.02, 0.3, glideOf(3950 * k, 3880 * k), { harmonic: 0.04, attack: 0.18, release: 0.25 })
  const twice = rand() < 0.35
  tone(out, rate, 0.4, twice ? 0.17 : 0.32, glideOf(3380 * k, 3320 * k), { amp: 0.9, harmonic: 0.04, attack: 0.15, release: 0.3 })
  if (twice) tone(out, rate, 0.6, 0.17, glideOf(3380 * k, 3310 * k), { amp: 0.8, harmonic: 0.04, attack: 0.15, release: 0.3 })
  return normalise(out, 0.9, rate)
}

/** Clothes and a chair: a guest shifting in their seat, a crinkle of small sounds swelling and dying. */
export function rustle(seed, rate = RATE) {
  const rand = random(seed)
  const length = between(rand, 0.3, 0.6)
  const out = new Float32Array(Math.round(length * rate))
  const band = bandpass(between(rand, 1800, 3200), 0.8, rate)
  let crinkle = 0
  for (let i = 0; i < out.length; i += 1) {
    if (rand() < 70 / rate) crinkle = between(rand, 0.4, 1)
    crinkle *= 0.9985
    const u = i / out.length
    out[i] = band((rand() * 2 - 1) * (0.25 + crinkle)) * Math.sin(Math.PI * u)
  }
  return normalise(out, 0.9, rate)
}

/* ── what goes on: the wind, the crickets, the crowd, the meadow's echo ──── */

/*
 * These take a while to make (tens of milliseconds), so each is made by a
 * generator that stops now and then (`yield`), to be taken a little at a time
 * between frames (weddingAudio.js); `finish` makes one all at once.
 */

/** Run a maker to its end: what it makes. */
export function finish(maker) {
  let step = maker.next()
  while (!step.done) step = maker.next()
  return step.value
}

/** How many samples a maker works through before it stops for a moment. */
const STRETCH = 24000

/** Add `sound` into a looped track at `at` samples, coming round to the start past the end (so the loop is seamless). */
function mixInto(track, sound, at, gain) {
  const n = track.length
  for (let i = 0; i < sound.length; i += 1) track[(at + i) % n] += sound[i] * gain
}

/** A one-pole low-pass over a track, `passes` times: what distance takes from a sound. */
function soften(track, cutoff, rate, passes = 1) {
  const k = 1 - Math.exp((-TAU * cutoff) / rate)
  for (let p = 0; p < passes; p += 1) {
    // Started from the end, so the loop's seam carries no jump.
    let y = track[track.length - 1]
    for (let i = 0; i < track.length; i += 1) {
      y += (track[i] - y) * k
      track[i] = y
    }
  }
}

/** Both channels of a stereo track scaled together so the louder peaks at `peak`. */
function normaliseBoth([left, right], peak) {
  let most = 0
  for (let i = 0; i < left.length; i += 1) most = Math.max(most, Math.abs(left[i]), Math.abs(right[i]))
  const gain = most > 1e-9 ? peak / most : 0
  for (let i = 0; i < left.length; i += 1) {
    left[i] *= gain
    right[i] *= gain
  }
  return [left, right]
}

/** How much of a sound goes to the left and the right, for it `pan` across (−1 … 1), keeping its power. */
const sides = (pan) => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)]

/**
 * The breeze over the meadow, looped (`seconds` long, seamless): a low rush
 * that swells and falls in gusts, and over it the grass and the nearer trees
 * rustling as each gust passes, a little later on the right than the left.
 */
export function* windMaker(seed, seconds = 24, rate = RATE) {
  const rand = random(seed)
  const n = Math.round(seconds * rate)
  const overlap = Math.round(1.5 * rate)
  const waves = [1, 2, 3, 5, 8].map((k) => ({ w: (TAU * k) / seconds, phase: rand() * TAU, a: 1 / (1 + 0.6 * k) }))
  const sum = waves.reduce((s, wave) => s + wave.a, 0)
  // The gusts repeat exactly with the loop, so where it comes round they agree.
  const gust = (t) => {
    let g = 0
    for (const wave of waves) g += wave.a * Math.sin(wave.w * t + wave.phase)
    const x = (g / sum + 1) / 2
    return 0.25 + 0.75 * x ** 1.6
  }
  function* channel(lag) {
    const track = new Float32Array(n + overlap)
    const leaves = bandpass(2800, 0.6, rate)
    let brown = 0
    let low = 0
    let flutter = 0
    let g = 0
    let k = 0
    for (let i = 0; i < track.length; i += 1) {
      if (i % 64 === 0) {
        g = gust(i / rate - lag)
        k = 1 - Math.exp((-TAU * (250 + 700 * g)) / rate)
      }
      const white = rand() * 2 - 1
      brown = 0.985 * brown + 0.06 * white
      low += (brown - low) * k
      flutter += (rand() - flutter) * 0.004
      track[i] = low * (0.6 + 0.8 * g) + leaves(white) * g * g * (0.5 + flutter) * 0.5
      if (i % STRETCH === 0) yield
    }
    // The loop's end laid over its start, faded across, so it never jumps.
    const out = track.subarray(0, n).slice()
    for (let i = 0; i < overlap; i += 1) {
      const u = i / overlap
      out[i] = track[i] * Math.sqrt(u) + track[n + i] * Math.sqrt(1 - u)
    }
    return out
  }
  const left = yield* channel(0)
  const right = yield* channel(0.35)
  return normaliseBoth([left, right], 0.7)
}
export const wind = (seed, seconds, rate) => finish(windMaker(seed, seconds, rate))

/**
 * Field crickets in the evening grass, looped (`seconds` long, seamless): each
 * chirping its own pitch at its own pace, pulses of three or four, stopping now
 * and then, from either side.
 */
export function* cricketsMaker(seed, seconds = 13, rate = RATE) {
  const rand = random(seed)
  const n = Math.round(seconds * rate)
  const left = new Float32Array(n)
  const right = new Float32Array(n)
  const count = 4
  for (let c = 0; c < count; c += 1) {
    const carrier = between(rand, 4100, 4900)
    const [gl, gr] = sides(-0.8 + (1.6 * (c + rand() * 0.6)) / count)
    const period = between(rand, 0.34, 0.55)
    const pulses = rand() < 0.5 ? 3 : 4
    const level = between(rand, 0.35, 0.7)
    const pulseLength = between(rand, 0.012, 0.016)
    const pulse = new Float32Array(Math.round(pulseLength * rate))
    for (let i = 0; i < pulse.length; i += 1) {
      const u = i / pulse.length
      const phase = (TAU * carrier * i) / rate
      pulse[i] = Math.sin(Math.PI * u) ** 2 * (Math.sin(phase) + 0.08 * Math.sin(2 * phase))
    }
    const resting = rand() * seconds
    for (let t = rand() * period; t < seconds; t += period * (1 + 0.04 * wobble(rand))) {
      // Each falls quiet for a few seconds now and then.
      const fromRest = Math.abs(((t - resting + seconds * 1.5) % seconds) - seconds / 2)
      if (fromRest < 1.2) continue
      for (let p = 0; p < pulses; p += 1) {
        const at = Math.round((t + p * 0.032) * rate)
        const gain = level * (1 - 0.12 * p) * between(rand, 0.85, 1)
        mixInto(left, pulse, at, gain * gl)
        mixInto(right, pulse, at, gain * gr)
      }
    }
    yield
  }
  soften(left, 9000, rate)
  soften(right, 9000, rate)
  return normaliseBoth([left, right], 0.6)
}
export const crickets = (seed, seconds, rate) => finish(cricketsMaker(seed, seconds, rate))

/**
 * The guests talking among themselves, looped (`seconds` long, seamless):
 * `people` voices, men and women, across the crowd, each saying a phrase, then
 * another, laughing now and then, heard from a few rows away.
 */
export function* murmurMaker(seed, { seconds = 14, people = 5, mood = 'excited', rate = RATE / 2 } = {}) {
  const rand = random(seed)
  const n = Math.round(seconds * rate)
  const left = new Float32Array(n)
  const right = new Float32Array(n)
  for (let p = 0; p < people; p += 1) {
    const voice = voiceOf(p % 2 === 0 ? 'woman' : 'man', { pitch: between(rand, 0.88, 1.12), scale: between(rand, 0.96, 1.04) })
    const [gl, gr] = sides(-0.6 + (1.2 * (p + 0.5)) / people + 0.1 * wobble(rand))
    let t = between(rand, 0, 1.5)
    let lines = 0
    while (t < seconds) {
      const lineSeed = seed * 131 + p * 17 + lines
      const segments = rand() < 0.15 ? laughter(voice, rand, { style: 'chuckle' }) : speech(voice, rand, { syllables: Math.round(between(rand, 3, 9)), phrases: rand() < 0.3 ? 2 : 1, mood })
      const sound = utter(segments, voice, lineSeed, rate)
      const gain = between(rand, 0.5, 1)
      const at = Math.round(t * rate)
      mixInto(left, sound, at, gain * gl)
      mixInto(right, sound, at, gain * gr)
      t += sound.length / rate + between(rand, 0.4, 2.2)
      lines += 1
      yield
    }
  }
  soften(left, 2400, rate, 2)
  yield
  soften(right, 2400, rate, 2)
  return normaliseBoth([left, right], 0.7)
}
export const murmur = (seed, options) => finish(murmurMaker(seed, options))

/**
 * The meadow's echo, for a voice or a clap to sound in (a convolution's
 * impulse, stereo): a few early reflections off the chairs and the arbour,
 * then a soft, dark wash back from the forest's edge, dying in under a second.
 */
export function meadowEcho(seed, rate = RATE) {
  const rand = random(seed)
  const n = Math.round(0.9 * rate)
  // Only what comes back: the sound itself goes out dry, beside it.
  const channel = () => {
    const out = new Float32Array(n)
    for (let k = 0; k < 8; k += 1) {
      const at = Math.round(between(rand, 0.006, 0.04) * rate)
      out[at] += (rand() < 0.5 ? -1 : 1) * between(rand, 0.12, 0.3) * (1 - k / 10)
    }
    let dark = 0
    const from = Math.round(0.07 * rate)
    for (let i = from; i < n; i += 1) {
      const t = (i - from) / rate
      const cutoff = 2600 * Math.exp(-t * 2.5) + 500
      dark += (rand() * 2 - 1 - dark) * (1 - Math.exp((-TAU * cutoff) / rate))
      const swell = 1 + 0.6 * Math.exp(-(((t - 0.11) / 0.05) ** 2))
      out[i] += dark * 0.32 * Math.exp(-t / 0.16) * swell
    }
    // As loud, all told, as the sound itself: how much of it is heard is the send's to say.
    let energy = 0
    for (let i = 0; i < n; i += 1) energy += out[i] * out[i]
    const gain = 1 / Math.sqrt(energy)
    for (let i = 0; i < n; i += 1) out[i] *= gain
    return out
  }
  return [channel(), channel()]
}
