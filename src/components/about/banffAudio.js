/**
 * The Banff scene's sound, played: what banffSound.js says is to be heard,
 * through the Web Audio API. There is one for the page, whichever view shows
 * the scene: the drawing and its 3D view are one scene, and sound as one.
 *
 * It is off until it is turned on (`setSceneSound`, from the switch beside
 * the scene's 2D / 3D switch; `useSceneSound` reads it). Browsers let a page
 * make a sound only once someone has done something on it, and a portfolio
 * should make none unasked. Turned on, it stays on for the rest of the visit
 * (sessionStorage), starting again at the first click, tap or key after a
 * reload. It falls quiet while the tab is hidden, and while the scene is out
 * of view (`hush`, as its life stops).
 *
 * The recordings are the U.S. National Park Service's, in the public domain
 * (credit: National Park Service), each cut, cleaned of hiss, levelled and made
 * mono:
 *   eagle-call.mp3   a bald eagle (NPS Audio, Natural Sounds gallery):
 *                    https://www.nps.gov/nps-audiovideo/legacy/mp3/nri/avElement/nri-BaldEagleYELL.mp3
 *   splash-strike.mp3, splash-thrash.mp3, trout-rise.mp3
 *                    river otters in the water (NPS/Canyonlands National Park):
 *                    https://www.nps.gov/nps-audiovideo/audiovideo/99323aab-cdd5-432a-bd33-08e8826b41de.mp3
 *   stream.mp3       a stream (NPS Audio): https://www.nps.gov/nps-audiovideo/legacy/mp3/nri/avElement/nri-StreamMUWO.mp3
 * The beat of the wings, the rush of the dive, the rustle of feathers, the
 * scrape of talons and the drips are made here, from noise.
 */
import { useSyncExternalStore } from 'react'
import callUrl from '@/assets/sounds/eagle-call.mp3'
import strikeUrl from '@/assets/sounds/splash-strike.mp3'
import thrashUrl from '@/assets/sounds/splash-thrash.mp3'
import streamUrl from '@/assets/sounds/stream.mp3'
import riseUrl from '@/assets/sounds/trout-rise.mp3'

const CLIPS = { call: callUrl, strike: strikeUrl, thrash: thrashUrl, rise: riseUrl, stream: streamUrl }
/**
 * The sounds that are recordings: which, from when, and for how long (seconds; to its end if not said). The eagle's
 * calls are parts of one recording, five notes: all of them, the first three, the last two (CALLS in banffSound.js).
 */
const RECORDED = {
  call: { clip: 'call', from: 0, length: 1.9 },
  callShort: { clip: 'call', from: 0, length: 1.1 },
  chirp: { clip: 'call', from: 1.1, length: 0.8 },
  strike: { clip: 'strike' },
  thrash: { clip: 'thrash' },
  rise: { clip: 'rise' },
}
/** How loud it all is: the eagle’s calls about as loud as speech heard close to, at an everyday volume. */
const VOLUME = 1.6
/** A little ahead of now, so that each sound starts cleanly (seconds). */
const AHEAD = 0.01
const SETTING = 'banff-scene-sound'
const LEVEL_SETTING = 'banff-scene-volume'

/* ── whether it is on, and how loud ─────────────────────────────────────── */

const listeners = new Set()
let on = readSetting()
/** The visitor's volume (0 … 1), from the slider beside the sound switch: kept for the visit, like the switch. */
let level = readLevel()

function readSetting() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(SETTING) === 'on'
  } catch {
    return false
  }
}

function readLevel() {
  try {
    const saved = typeof window === 'undefined' ? null : window.sessionStorage.getItem(LEVEL_SETTING)
    const value = saved === null ? NaN : Number(saved)
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1
  } catch {
    return 1
  }
}

/** Set the scene's volume (0 … 1); heard at once if the sound is on. */
export function setSceneVolume(next) {
  level = Math.min(1, Math.max(0, Number(next) || 0))
  try {
    window.sessionStorage.setItem(LEVEL_SETTING, String(level))
  } catch {
    // Not kept, then: it is still this loud for now.
  }
  listeners.forEach((listener) => listener())
  if (on && audio) {
    const { context, master } = audio
    master.gain.cancelScheduledValues(context.currentTime)
    master.gain.setTargetAtTime(VOLUME * level, context.currentTime, 0.035)
  }
}

/** How loud the scene's sound is set (0 … 1). */
export const useSceneVolume = () => useSyncExternalStore(subscribe, () => level, () => 1)

/** Whether this browser can play the scene's sound at all. */
export const canPlaySound = () => typeof window !== 'undefined' && Boolean(window.AudioContext ?? window.webkitAudioContext)

/** Turn the scene's sound on or off: to be called from a click or a key, so that the browser lets it play. */
export function setSceneSound(next) {
  on = Boolean(next)
  try {
    window.sessionStorage.setItem(SETTING, on ? 'on' : 'off')
  } catch {
    // Not kept, then: it is still on or off for now.
  }
  listeners.forEach((listener) => listener())
  if (on) wake()
  else fall()
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
/** Whether the scene's sound is on. */
export const useSceneSound = () => useSyncExternalStore(subscribe, () => on, () => false)

/* ── the sound itself ───────────────────────────────────────────────────── */

// The context, its output, a couple of seconds of noise, the recordings once they are in, and the two sounds that
// go on (the rush of the dive, the river's murmur). Made the first time the sound is turned on, from a click or a key.
let audio = null
// The recordings' bytes, each fetched once (again, if it failed to come).
const fetched = {}

function build() {
  const Context = window.AudioContext ?? window.webkitAudioContext
  if (!Context) return null
  const context = new Context({ latencyHint: 'interactive' })
  // Held under full scale, so that a strike under a call never clips.
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -6
  limiter.knee.value = 6
  limiter.ratio.value = 8
  limiter.attack.value = 0.004
  limiter.release.value = 0.25
  const master = context.createGain()
  master.gain.value = 0
  master.connect(limiter).connect(context.destination)
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  const built = { context, master, noise, clips: {}, rush: null, murmur: null, decoding: null }
  // The rush of air as it drops: always going, silent until it dives.
  const rush = going(built, noise, { type: 'bandpass', frequency: 900, Q: 0.9, boost: 2.5 })
  built.rush = rush
  return built
}

/**
 * A sound that goes on, from a looped buffer through a filter: its level and its filter set as it goes. Played at
 * more than one speed at once (`rates`), the loop is heard to come round again only after a long while. `boost`
 * makes up for what the filter takes away.
 */
function going({ context, master }, buffer, { type, frequency, Q = 0.7, rates = [1], boost = 1 }) {
  const filter = context.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = Q
  const level = context.createGain()
  level.gain.value = 0
  const panner = context.createStereoPanner ? context.createStereoPanner() : null
  filter.connect(level)
  if (panner) level.connect(panner).connect(master)
  else level.connect(master)
  for (const rate of rates) {
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.playbackRate.value = rate
    const share = context.createGain()
    share.gain.value = boost / Math.sqrt(rates.length)
    source.connect(share).connect(filter)
    source.start(context.currentTime, (buffer.duration * rates.indexOf(rate)) / rates.length)
  }
  return { filter, level, panner, last: { gain: 0, frequency, pan: 0 } }
}

/**
 * Fetch the recordings (once each), and decode them into the context: each on its own, so that one that fails to
 * come takes none of the others with it. It is tried again the next time the sound is turned on.
 */
function load() {
  for (const [name, url] of Object.entries(CLIPS)) {
    if (fetched[name]) continue
    fetched[name] = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`)
      return response.arrayBuffer()
    })
    // Heard of when it is decoded, below; until then, a failure is no one's business.
    fetched[name].catch(() => {})
  }
  if (!audio || audio.decoding) return
  const current = audio
  const wanted = Object.keys(CLIPS).filter((name) => !current.clips[name])
  current.decoding = Promise.allSettled(
    wanted.map(async (name) => {
      try {
        current.clips[name] = await current.context.decodeAudioData((await fetched[name]).slice(0))
      } catch (error) {
        delete fetched[name]
        throw error
      }
    }),
  ).then((results) => {
    current.decoding = null
    if (current.clips.stream) current.murmur ??= going(current, current.clips.stream, { type: 'lowpass', frequency: 6000, rates: [1, 0.917] })
    const failed = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason)
    if (failed.length && import.meta.env.DEV) console.warn('Some of the scene’s sounds did not load:', failed)
  })
}

/** On: the context made (or woken), the recordings loaded, and the sound brought up. */
function wake() {
  if (!on || typeof window === 'undefined') return
  audio ??= build()
  if (!audio) return
  load()
  const { context, master } = audio
  if (context.state !== 'running' && !document.hidden) context.resume().catch(() => {})
  master.gain.cancelScheduledValues(context.currentTime)
  master.gain.setTargetAtTime(VOLUME * level, context.currentTime, 0.12)
}

/** Off: the sound let down, then the context put to sleep. */
function fall() {
  if (!audio) return
  const { context, master } = audio
  master.gain.cancelScheduledValues(context.currentTime)
  master.gain.setTargetAtTime(0, context.currentTime, 0.08)
  setTimeout(() => {
    if (!on && audio) audio.context.suspend().catch(() => {})
  }, 600)
}

if (typeof document !== 'undefined') {
  // Quiet while the tab is hidden; back as it comes back.
  document.addEventListener('visibilitychange', () => {
    if (!audio) return
    if (document.hidden) audio.context.suspend().catch(() => {})
    else if (on) audio.context.resume().catch(() => {})
  })
  // On from an earlier page of the visit: it may start at the first click, tap or key, and is listened for until then.
  const GESTURES = ['pointerup', 'keydown', 'touchend']
  const gesture = () => {
    if (!on) return
    wake()
    audio?.context
      .resume()
      .then(() => {
        if (audio.context.state === 'running') GESTURES.forEach((type) => window.removeEventListener(type, gesture, true))
      })
      .catch(() => {})
  }
  if (on) {
    GESTURES.forEach((type) => window.addEventListener(type, gesture, true))
    load()
  }
}

/* ── each sound ─────────────────────────────────────────────────────────── */

/** To the left or the right, and moving across as it sounds (`glide`, from and to), if it does. */
function side(context, pan = 0, glide, at, lasts) {
  if (!context.createStereoPanner) return null
  const panner = context.createStereoPanner()
  const [from, to] = glide ?? [pan, pan]
  panner.pan.setValueAtTime(Math.max(-1, Math.min(1, from)), at)
  if (to !== from) panner.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, to)), at + lasts)
  return panner
}

/** Through `nodes` in turn, to the left or right, to the output; all let go once it has sounded. */
function route({ context, master }, source, nodes, cue, at, lasts) {
  const panner = side(context, cue.pan, cue.glide, at, lasts)
  const chain = panner ? [...nodes, panner] : nodes
  chain.reduce((from, to) => from.connect(to), source).connect(master)
  source.onended = () => [source, ...chain].forEach((node) => node.disconnect())
}

function filter(context, type, frequency, Q = 0.7) {
  const node = context.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = Q
  return node
}

/** Noise, from somewhere in the buffer of it. */
function noiseFrom({ context, noise }) {
  const source = context.createBufferSource()
  source.buffer = noise
  source.loop = true
  return source
}

/** A part of a recording: brought in and let out smoothly, swelling or fading as it sounds if it does (`swell`, from and to). */
function recorded(cue, at) {
  const part = RECORDED[cue.sound]
  const buffer = audio.clips[part.clip]
  if (!buffer) return
  const { context } = audio
  const rate = cue.rate ?? 1
  const from = part.from ?? 0
  const length = Math.min(part.length ?? Infinity, buffer.duration - from)
  const lasts = length / rate
  const source = context.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate
  const level = context.createGain()
  const [first, last] = cue.swell ?? [1, 1]
  level.gain.setValueAtTime(0, at)
  level.gain.linearRampToValueAtTime(cue.gain * first, at + 0.03)
  level.gain.linearRampToValueAtTime(cue.gain * last, at + Math.max(0.04, lasts - 0.08))
  level.gain.linearRampToValueAtTime(0, at + lasts)
  route(audio, source, [filter(context, 'lowpass', cue.tone ?? 16000, 0.5), level], cue, at, lasts)
  source.start(at, from, length)
}

/** One beat of its wings: a low push of air through the downstroke, falling in pitch, with the hiss of its feathers. */
function wing(cue, at) {
  const { context } = audio
  const length = cue.length ?? 0.3
  const centre = (cue.low ? 300 : 430) * (0.9 + Math.random() * 0.2)
  const source = noiseFrom(audio)
  const body = filter(context, 'bandpass', centre * 1.3, 0.9)
  body.frequency.setValueAtTime(centre * 1.3, at)
  body.frequency.exponentialRampToValueAtTime(centre * 0.75, at + length)
  const push = context.createGain()
  push.gain.value = 3
  const feathers = filter(context, 'highpass', 2500)
  const hiss = context.createGain()
  hiss.gain.value = 0.12
  const level = context.createGain()
  const peak = at + length * 0.45
  level.gain.setValueAtTime(0, at)
  level.gain.linearRampToValueAtTime(cue.gain, peak)
  level.gain.setTargetAtTime(0, peak, length * 0.25)
  const air = filter(context, 'lowpass', Math.min(cue.tone ?? 16000, 3000))
  source.connect(feathers).connect(hiss).connect(level)
  route(audio, source, [body, push, air, level], cue, at, length * 1.6)
  source.start(at, Math.random() * 1.5)
  source.stop(peak + length * 1.5)
}

/** Its feathers: a rustle swelling and dying, shaken (`shake`) as it shakes them into place. */
function rustle(cue, at) {
  const { context } = audio
  const length = cue.length ?? 0.8
  const source = noiseFrom(audio)
  const level = context.createGain()
  const curve = new Float32Array(96)
  let wobble = 0.5
  for (let i = 0; i < curve.length; i += 1) {
    const u = i / (curve.length - 1)
    wobble += (Math.random() - wobble) * 0.35
    const flutter = cue.shake ? 0.5 + 0.5 * Math.abs(Math.sin(TAU_SHAKE * u * length)) : 0.55 + 0.45 * wobble
    curve[i] = cue.gain * Math.sin(Math.PI * u) ** 2 * flutter
  }
  level.gain.setValueCurveAtTime(curve, at, length)
  route(audio, source, [filter(context, 'highpass', 1500), filter(context, 'bandpass', 3800, 0.6), filter(context, 'lowpass', Math.min(cue.tone ?? 16000, 9000)), level], cue, at, length)
  source.start(at, Math.random() * 1.5)
  source.stop(at + length + 0.05)
}
/** How fast it shakes its feathers (banffPerch.js): about seven times a second. */
const TAU_SHAKE = 2 * Math.PI * 7.3

/** Its talons taking hold of the letter, or pushing off it: one foot, then the other. */
function scuff(cue, at) {
  const { context } = audio
  for (const [delay, share] of [
    [0, 1],
    [0.045, 0.6],
  ]) {
    const source = noiseFrom(audio)
    const level = context.createGain()
    const start = at + delay
    level.gain.setValueAtTime(0, start)
    level.gain.linearRampToValueAtTime(cue.gain * share * 2.5, start + 0.004)
    level.gain.setTargetAtTime(0, start + 0.004, 0.022)
    route(audio, source, [filter(context, 'bandpass', 1200, 1.1), filter(context, 'lowpass', Math.min(cue.tone ?? 16000, 3500)), level], cue, start, 0.2)
    source.start(start, Math.random() * 1.5)
    source.stop(start + 0.2)
  }
}

/** Water falling from its catch: drops, fewer and fainter. */
function drips(cue, at) {
  const { context } = audio
  const length = cue.length ?? 1.2
  const count = 10
  for (let i = 0; i < count; i += 1) {
    const share = i / count
    const start = at + length * share ** 1.3 + Math.random() * 0.05
    const source = noiseFrom(audio)
    const level = context.createGain()
    level.gain.setValueAtTime(0, start)
    level.gain.linearRampToValueAtTime(cue.gain * 6 * (1 - share) ** 1.2 * (0.6 + 0.4 * Math.random()), start + 0.002)
    level.gain.setTargetAtTime(0, start + 0.002, 0.012)
    route(audio, source, [filter(context, 'bandpass', 1800 + Math.random() * 2000, 9), level], cue, start, 0.1)
    source.start(start, Math.random() * 1.5)
    source.stop(start + 0.1)
  }
}

const MADE = { wing, rustle, scuff, drips }

/** Set a level (or a filter, or a side) a sound that goes on is heading for, if it has changed enough to be heard; silence, always. */
function steer(param, last, key, value, time, at) {
  if (value === 0 ? last[key] === 0 : Math.abs(last[key] - value) < 0.002 * Math.max(1, Math.abs(value))) return
  last[key] = value
  param.setTargetAtTime(value, at, time)
}

/**
 * Play what is heard this frame (see banffSound.js): its `cues` from now, and the levels of the sounds that go on.
 * Nothing while the sound is off, or the browser has not yet let it start.
 */
function hear({ cues, rush, murmur }) {
  if (!on || !audio || audio.context.state !== 'running') return
  const at = audio.context.currentTime + AHEAD
  for (const cue of cues) {
    if (RECORDED[cue.sound]) recorded(cue, at)
    else MADE[cue.sound]?.(cue, at)
  }
  const { rush: air, murmur: river } = audio
  steer(air.level.gain, air.last, 'gain', rush ? rush.gain : 0, rush ? 0.06 : 0.12, at)
  if (rush) {
    steer(air.filter.frequency, air.last, 'frequency', rush.tone, 0.08, at)
    if (air.panner) steer(air.panner.pan, air.last, 'pan', rush.pan, 0.1, at)
  }
  if (river) steer(river.level.gain, river.last, 'gain', murmur, 1.2, at)
}

/** The scene is out of view, or gone: what goes on falls quiet (what is sounding ends as it would). */
function hush() {
  if (!audio) return
  const at = audio.context.currentTime
  for (const going of [audio.rush, audio.murmur]) if (going) steer(going.level.gain, going.last, 'gain', 0, 0.3, at)
}

/**
 * How the scene's sounds are heard now, for what moves with them (the eagle's bill, see banffVoice.js): the time on
 * the clock they are heard by (`now`, seconds: what is coming out of the speakers now) and how long after that a
 * sound begun this frame is heard (`lag`: it is played a moment ahead, and takes the browser's output latency to
 * come out). Null while nothing is heard.
 */
function clock() {
  if (!on || !audio || audio.context.state !== 'running') return null
  const { context } = audio
  const latency = (context.baseLatency || 0) + (context.outputLatency || 0)
  return { now: context.currentTime - latency, lag: AHEAD + latency }
}

/** What the scene's life plays its sound through. */
export const sceneSound = { hear, hush, clock }
