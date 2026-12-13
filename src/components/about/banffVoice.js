/**
 * The bald eagle's voice: when it calls, and, while it does, how far its bill
 * is open and how its head goes with the call. Its calls are a real bald
 * eagle's (eagle-call.mp3, see banffAudio.js): five high, piping notes, or the
 * first three, or the last two. Its bill opens with each note as the note is
 * heard, as wide as the note is loud, and closes as it ends; at each note its
 * head lifts a little and its neck stretches, and settles again after. Silent,
 * its bill is closed.
 *
 * The eagle calls as part of what it does (banffPerch.js, banffEagle.js), and
 * what it says is heard from there (banffSound.js): the sound and the bill
 * keep time because they are one thing. The drawing and the 3D view draw the
 * same eagle, so its bill moves alike in both, and only once.
 */
import { clamp, ease, lerp, smooth } from './banffRig'

/** Where each call is in the recording: from when, and for how long (seconds). */
export const CALLS = { call: { from: 0, length: 1.9 }, callShort: { from: 0, length: 1.1 }, chirp: { from: 1.1, length: 0.8 } }
/**
 * The notes of the recording, each `[start, loudest, end, open]` (seconds), as they are heard from it in the browser;
 * `open`, how wide the bill opens for it, the loudest the widest.
 */
export const NOTES = [
  [0.115, 0.195, 0.26, 0.8],
  [0.455, 0.57, 0.645, 1],
  [0.82, 0.93, 1.045, 0.95],
  [1.285, 1.34, 1.425, 0.9],
  [1.62, 1.705, 1.745, 0.7],
]
/** At least so long from the end of one call to the start of the next. */
export const CALL_GAP = 0.9
/** How far before a note is heard the bill starts to open, and how long it takes to close after it (seconds). */
const LEAD = 0.04
const CLOSE = 0.07
/** At each note its head lifts so far (degrees), and its neck stretches so far (of how far it can draw it up). */
const LIFT = 4
const STRETCH = 0.12

/** A number from 0 to 1 that follows from `seed` and `salt`, always the same: so a call is decided without a roll of the eagle's own dice, and its flight is as it was. */
export function pick(seed, salt) {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** How far the bill is open, `time` seconds into the recording, for a call that plays it from `from` to `to`. */
export function opening(time, from = 0, to = Infinity) {
  let open = 0
  for (const [start, loudest, end, wide] of NOTES) {
    if (start < from || end > to + 0.02) continue
    const rise = smooth(clamp((time - (start - LEAD)) / (LEAD + 0.6 * (loudest - start)), 0, 1))
    const fall = 1 - smooth(clamp((time - (end - 0.03)) / (CLOSE + 0.03), 0, 1))
    open = Math.max(open, wide * Math.min(rise, fall))
  }
  return open
}

/**
 * A voice. `say(call, why, rate)` starts a call (one of CALLS), unless it is still calling or has only just
 * stopped; `why` is what it calls for (heard in banffSound.js), `rate` how high it pitches it (1, as recorded).
 * Each frame, `frame()` before it might call, then `update(dt)` once it has: `started` is what it began to say this
 * frame, `gape` how far its bill is open (0 … 1), `lift` how far its head lifts (degrees) and `stretch` its neck.
 *
 * `clock`, if it is given one, is how its calls are heard (banffAudio.js): a function that says the time now on the
 * clock they are heard by (`now`, seconds) and how long after that a call begun now is heard (`lag`), or null while
 * nothing is heard (the sound off). A call begun while it is heard keeps the time of its sound, however the frames
 * come, slow or late; any other keeps the frames' time.
 */
export function createVoice() {
  const voice = { gape: 0, lift: 0, stretch: 0, calling: null, started: [], quiet: 0, time: 0, speed: {}, clock: null }

  voice.frame = () => {
    voice.started = []
  }

  /** Quiet at once, as a new visit begins: whatever it was saying is over, its bill closed, and it may call again. */
  voice.hush = () => {
    Object.assign(voice, { gape: 0, lift: 0, stretch: 0, calling: null, quiet: voice.time, speed: {} })
  }

  voice.say = (call, why, rate = 1) => {
    if (voice.time < voice.quiet || !CALLS[call]) return false
    const { from, length } = CALLS[call]
    // When it is first heard, on the clock it is heard by, if it is.
    const heard = voice.clock?.()
    voice.calling = { call, why, rate, from, to: from + length, since: 0, heard: heard ? heard.now + heard.lag : null }
    voice.quiet = voice.time + length / rate + CALL_GAP
    voice.started.push({ call, why, rate })
    return true
  }

  voice.update = (dt) => {
    voice.time += dt
    const { calling } = voice
    let open = 0
    if (calling) {
      // How long it has been heard (before it is, less than nothing): by the clock it is heard by, while it is.
      const clock = calling.heard === null ? null : voice.clock?.()
      if (clock) calling.since = clock.now - calling.heard
      // Where in the recording it is: the bill opens as the note is heard.
      const at = calling.from + calling.since * calling.rate
      open = opening(at, calling.from, calling.to)
      if (!clock) calling.since += dt
      if (at > calling.to + CLOSE) voice.calling = null
    }
    voice.gape = Math.round(open * 1000) / 1000
    // Its head lifts at each note and settles between them; its neck stretches through the call.
    ease(voice, 'lift', LIFT * open, 0.07, dt)
    ease(voice, 'stretch', STRETCH * (calling ? lerp(0.4, 1, open) : 0), 0.18, dt)
    return voice
  }

  return voice
}
