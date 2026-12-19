/**
 * The Weddings scene's sound, played: what weddingSound.js scores, made by
 * weddingVoices.js, through the Web Audio API, kept in time with the drawing's
 * clock whichever view shows it (WeddingSketch's useWeddingClock;
 * useWeddingSound.js looks ahead with it ten times a second).
 *
 * Everything goes through one context and one mix, so the volume, the switch
 * and who is heard over whom all agree:
 *
 *   ambience  the breeze, the crickets, the birds
 *   crowd     the guests: their murmur, claps, cheers, laughter, an "aww"
 *   dialogue  the couple and the officiant, one at a time; while one speaks
 *             the crowd and the meadow are turned down, and come back up
 *             after
 *
 * Each sound comes from where its maker stands, heard from where the drawing's
 * eye is (1.1 m above the aisle, looking up it to the arbour): further off, it
 * is quieter; to the left, it is heard on the left (through a model of the
 * head and ears, HRTF, for the voices). The guests and the voices sound a
 * little in the meadow's echo.
 *
 * The voices can speak a language instead (`language`, chosen by the visitor:
 * weddingSpeech.js): then what the couple and the officiant say is said in
 * words (weddingWords.js) by the browser's own speech voices, still one at a
 * time, the crowd turned down under them. The browser speaks them itself, so
 * they come from in front, not from where each stands, and the meadow's echo
 * is not on them. Laughs and cheers are as ever.
 *
 * A recording can stand in for any line of the score: put it in
 * src/assets/sounds/, import it here, and add it to RECORDED by the line's id
 * (weddingSound.js: "celebration/groom/1", "vows/officiant/2" …).
 */
import { bedsAt, CLAPS, scoreOf } from './weddingSound'
import { deliveryOf, ORIGINAL, speech, voiceFor } from './weddingSpeech'
import { birdsong, clap, cricketsMaker, meadowEcho, murmurMaker, RATE, rustle, voiceLine, whistle, windMaker } from './weddingVoices'
import { CEREMONY, wordsOf } from './weddingWords'

/** Recordings that stand in for lines of the score, by the line's id (none yet: every line is made). */
const RECORDED = {}

/** How loud it all is at full volume. */
const VOLUME = 1.4
/** How far ahead sounds are set going (seconds), and how far ahead they are made. */
const AHEAD = 0.35
const MAKE_AHEAD = 3
/** How long one look ahead may spend making sounds (ms), so the page never stutters for it. */
const BUDGET = 6
/** Each bus's level; the crowd's and the meadow's while someone speaks; how much of each the meadow echoes. */
const BUSES = { ambience: 0.6, crowd: 0.7, dialogue: 1 }
const DUCKED = { ambience: 0.8, crowd: 0.36 }
const ECHO = { ambience: 0, crowd: 0.16, dialogue: 0.1 }
/** How a sound fades with distance (Web Audio's "inverse" model: full within REACH metres), voices least, birds far off. */
const REACH = 5
const ROLLOFF = { ambience: 0.25, crowd: 0.8, dialogue: 0.35 }
/** The sounds that go on: how loud each is at its fullest, through which bus, how each is made (a little at a time) and at what rate. */
const BEDS = {
  wind: { level: 0.55, bus: 'ambience', make: () => windMaker(31, 24, RATE / 2), rate: RATE / 2 },
  crickets: { level: 0.35, bus: 'ambience', make: () => cricketsMaker(37), rate: RATE },
  murmur: { level: 0.5, bus: 'crowd', make: () => murmurMaker(43), rate: RATE / 2 },
}
/** How loud a spoken line is beside the made sounds; how late one may start before it is let go (ms, but never in the ceremony); how long the crowd is held down for a line still being spoken. */
const SPOKEN = 0.9
const LATE = 2500
const HELD = 30
/** Where we stand: the drawing's eye. */
const EAR = [0, 1.1, 0]

/** Samples (mono, or a pair for stereo) as a buffer in `context`. */
function bufferFrom(context, samples, rate = RATE) {
  const channels = Array.isArray(samples) ? samples : [samples]
  const buffer = context.createBuffer(channels.length, channels[0].length, rate)
  channels.forEach((channel, index) => buffer.getChannelData(index).set(channel))
  return buffer
}

/** Set an AudioParam-or-setter pair the way the browser has it (older Safari has only the setters). */
function placeNode(node, [x, y, z], setter = 'setPosition', prefix = 'position') {
  if (node[`${prefix}X`]) {
    node[`${prefix}X`].value = x
    node[`${prefix}Y`].value = y
    node[`${prefix}Z`].value = z
  } else {
    node[setter](x, y, z)
  }
}

/**
 * The mixer, made when the sound is first turned on (from a click: browsers
 * let a page make sound only once someone has done something on it).
 * `makeContext` gives it its audio context; `scene` is the drawing
 * (weddingScene.js), whose people it scores.
 */
export function createWeddingMixer(makeContext, scene, initialVolume, { ahead = AHEAD, language: initialLanguage = ORIGINAL } = {}) {
  const context = makeContext()
  const realtime = typeof context.startRendering !== 'function'
  // Held under full scale, so that a cheer over the claps never clips.
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.knee.value = 6
  limiter.ratio.value = 6
  limiter.attack.value = 0.004
  limiter.release.value = 0.25
  const master = context.createGain()
  master.gain.value = 0
  master.connect(limiter).connect(context.destination)
  const echo = context.createConvolver()
  echo.normalize = false
  // Made at the context's own rate: a convolver takes no other.
  echo.buffer = bufferFrom(context, meadowEcho(41, context.sampleRate), context.sampleRate)
  echo.connect(master)
  const buses = {}
  for (const [name, level] of Object.entries(BUSES)) {
    const bus = context.createGain()
    bus.gain.value = level
    bus.connect(master)
    if (ECHO[name]) {
      const send = context.createGain()
      send.gain.value = ECHO[name]
      bus.connect(send).connect(echo)
    }
    buses[name] = bus
  }
  const { listener } = context
  placeNode(listener, EAR)
  if (listener.forwardX) {
    listener.forwardX.value = 0
    listener.forwardY.value = 0
    listener.forwardZ.value = -1
    listener.upX.value = 0
    listener.upY.value = 1
    listener.upZ.value = 0
  } else {
    listener.setOrientation(0, 0, -1, 0, 1, 0)
  }

  let active = false
  let disposed = false
  let volume = initialVolume
  let sleepTimer
  /** The turn being played (its score), and the next of its cues to set going. */
  let score = null
  let next = 0
  /** Sounds made, by what they are (each tagged with the turn it was made for, so old ones can go). */
  const made = new Map()
  /** What is sounding (or about to), to be stopped if the scene stops. */
  const live = new Set()
  /** The sounds that go on, once made; those still to make, and the one being made (a little each look ahead). */
  const beds = {}
  const toMake = Object.keys(BEDS)
  let making = null
  /** Until when someone is speaking (in the context's time), and when the crowd is to come back up. */
  let speakingUntil = 0
  let restoreAt = -Infinity
  const recordings = {}
  /** The language the voices speak; the line being spoken in it, those waiting to be, and those set for later. */
  let language = initialLanguage
  let talking = null
  let watchdog
  const waiting = []
  const timers = new Set()

  // Any recordings, fetched and decoded; one that fails is made instead.
  const ready = Promise.all(
    Object.entries(RECORDED).map(async ([id, url]) => {
      try {
        const response = await fetch(url)
        if (!response.ok) throw new Error(`${url}: ${response.status}`)
        recordings[id] = await context.decodeAudioData(await response.arrayBuffer())
      } catch (error) {
        if (import.meta.env.DEV) console.warn('A recorded line did not load; it will be made instead:', error)
      }
    }),
  )

  /** A sound for a cue: made the first time it is wanted, and kept while its turn (or the next) is playing. */
  function bufferOf(cue, turn) {
    if (cue.sound === 'voice' && cue.id && recordings[cue.id]) return recordings[cue.id]
    const key = cue.sound === 'voice' ? `voice ${cue.line.seed}` : cue.sound === 'bird' ? `bird ${cue.song} ${cue.seed}` : `${cue.sound} ${cue.seed}`
    const kept = made.get(key)
    if (kept) return kept.buffer
    let samples
    if (cue.sound === 'voice') samples = voiceLine(cue.line)
    else if (cue.sound === 'clap') samples = clap(9001 + (cue.seed % CLAPS), 1400)
    else if (cue.sound === 'bird') samples = birdsong(cue.seed, cue.song)
    else if (cue.sound === 'whistle') samples = whistle(cue.seed)
    else if (cue.sound === 'rustle') samples = rustle(cue.seed)
    else return null
    const buffer = bufferFrom(context, samples)
    made.set(key, { buffer, turn: cue.sound === 'clap' ? Infinity : turn })
    return buffer
  }

  /** Where a sound is heard from: a panner at its maker, and (far off) the air taking its highs. */
  function placed(cue) {
    const [x, y, z] = cue.from
    const panner = context.createPanner()
    panner.panningModel = cue.sound === 'voice' && cue.bus === 'dialogue' ? 'HRTF' : 'equalpower'
    panner.distanceModel = 'inverse'
    panner.refDistance = REACH
    panner.rolloffFactor = ROLLOFF[cue.bus]
    panner.maxDistance = 500
    placeNode(panner, [x, y, z])
    const distance = Math.hypot(x - EAR[0], y - EAR[1], z - EAR[2])
    if (distance < 20) return [panner]
    const air = context.createBiquadFilter()
    air.type = 'lowpass'
    air.frequency.value = 16000 * Math.sqrt(20 / distance)
    air.Q.value = 0.5
    return [air, panner]
  }

  /** The crowd and the meadow turned down while someone speaks (from `from` until `to`, in the context's time), and back up after. */
  function duck(from, to) {
    const now = context.currentTime
    const start = Math.max(now, from - 0.15)
    if (restoreAt > now && start <= restoreAt + 0.6) {
      // Still down for the last line: kept down through this one.
      for (const name of Object.keys(DUCKED)) buses[name].gain.cancelScheduledValues(restoreAt)
    } else {
      for (const [name, share] of Object.entries(DUCKED)) buses[name].gain.setTargetAtTime(BUSES[name] * share, start, 0.08)
    }
    restoreAt = to + 0.12
    for (const name of Object.keys(DUCKED)) buses[name].gain.setTargetAtTime(BUSES[name], restoreAt, 0.3)
  }

  /** The crowd and the meadow back up, someone having finished speaking at `at` (the context's time). */
  function release(at) {
    for (const name of Object.keys(DUCKED)) {
      buses[name].gain.cancelScheduledValues(at)
      buses[name].gain.setTargetAtTime(BUSES[name], at + 0.12, 0.3)
    }
    restoreAt = at + 0.12
  }

  /** A line in the chosen language, where it has words there and the device a voice for it: what is said, by which voice, how. */
  function spokenOf(cue) {
    if (language === ORIGINAL || cue.sound !== 'voice' || cue.bus !== 'dialogue' || cue.line.kind !== 'say') return null
    const engine = speech()
    const text = engine ? wordsOf(language, cue.line) : null
    if (!text) return null
    const delivery = deliveryOf(cue.line)
    const voice = voiceFor(language, delivery.who, engine)
    return voice ? { text, voice, engine, ...delivery } : null
  }

  /**
   * A line in words, to be said at `when` (the context's time), or as soon after as whoever is speaking has finished:
   * after a made line, when it ends; after one said in words, in its turn (speakNext).
   */
  function sayAloud(cue, spoken, when) {
    const wait = Math.max(0, when - context.currentTime, talking ? 0 : speakingUntil - context.currentTime)
    const item = { cue, spoken, turn: score.turn, due: performance.now() + wait * 1000 }
    const timer = setTimeout(() => {
      timers.delete(timer)
      speakNext(item)
    }, wait * 1000)
    timers.add(timer)
  }

  /** Say a line now, unless someone is still speaking (then it waits its turn) or its moment has gone (then it goes). */
  function speakNext(item) {
    if (!active || disposed) return
    if (talking) {
      waiting.push(item)
      return
    }
    const late = performance.now() - item.due
    if (score?.turn !== item.turn || (late > LATE && !CEREMONY.includes(item.cue.line.part))) {
      speakWaiting()
      return
    }
    const { text, voice, rate, pitch, engine } = item.spoken
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = rate
    utterance.pitch = pitch
    utterance.volume = Math.min(1, volume * item.cue.gain * SPOKEN)
    talking = utterance
    const now = context.currentTime
    speakingUntil = now + HELD
    duck(now, now + HELD)
    const done = () => {
      if (talking !== utterance) return
      clearTimeout(watchdog)
      talking = null
      const at = context.currentTime
      speakingUntil = at
      release(at)
      speakWaiting()
    }
    utterance.onend = done
    utterance.onerror = done
    // Should the browser never say it has finished, the line is over in a while all the same.
    clearTimeout(watchdog)
    watchdog = setTimeout(done, (2 + text.length / (8 * rate)) * 1000)
    engine.speak(utterance)
  }

  function speakWaiting() {
    const item = waiting.shift()
    if (item) speakNext(item)
  }

  /** No one speaking in words, nor waiting to: the line being said cut short, the crowd back up. */
  function hush() {
    for (const timer of timers) clearTimeout(timer)
    timers.clear()
    waiting.length = 0
    clearTimeout(watchdog)
    if (!talking) return
    talking = null
    speech()?.cancel()
    speakingUntil = context.currentTime
    release(context.currentTime)
  }

  /** Set a cue going at `when` (the context's time). A line waits for whoever is speaking, or is let go if its moment has passed. */
  function play(cue, when) {
    const spoken = spokenOf(cue)
    if (spoken) {
      sayAloud(cue, spoken, when)
      return
    }
    const buffer = bufferOf(cue, score.turn)
    if (!buffer) return
    const rate = cue.rate ?? 1
    let start = when
    if (cue.bus === 'dialogue') {
      if (start < speakingUntil - 0.02) {
        const wait = speakingUntil + 0.1 - start
        if (wait > 0.8) return
        start += wait
      }
      speakingUntil = start + buffer.duration / rate
      duck(start, speakingUntil)
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const level = context.createGain()
    level.gain.value = cue.gain
    const chain = [level, ...placed(cue)]
    chain.reduce((from, to) => from.connect(to), source).connect(buses[cue.bus])
    source.onended = () => {
      live.delete(source)
      for (const node of [source, ...chain]) node.disconnect()
    }
    live.add(source)
    source.start(start)
  }

  /** The sounds that go on, made a little at a time until `until` (performance.now()), each set going once it is. */
  function makeBeds(until) {
    while (performance.now() < until) {
      if (!making) {
        if (!toMake.length) return
        const name = toMake.shift()
        making = { name, maker: BEDS[name].make() }
      }
      const step = making.maker.next()
      if (step.done) {
        startBed(making.name, step.value)
        making = null
      }
    }
  }

  /** A sound that goes on, set looping, silent until it is brought up. */
  function startBed(name, samples) {
    const buffer = bufferFrom(context, samples, BEDS[name].rate)
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(buses[BEDS[name].bus])
    // The murmur twice over, a little apart in pace, so that it comes round again only after a long while.
    const paces = name === 'murmur' ? [1, 0.94] : [1]
    paces.forEach((pace, index) => {
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = pace
      const share = context.createGain()
      share.gain.value = 1 / Math.sqrt(paces.length)
      source.connect(share).connect(gain)
      source.start(context.currentTime, (buffer.duration * index) / paces.length)
    })
    beds[name] = { gain, level: 0 }
  }

  /** The sounds that go on, brought to their levels by the clock. */
  function steerBeds(clock, now) {
    const levels = bedsAt(clock)
    for (const [name, { level }] of Object.entries(BEDS)) {
      const bed = beds[name]
      if (!bed) continue
      const want = levels[name] * level
      if (Math.abs(bed.level - want) < 0.004) continue
      bed.level = want
      bed.gain.gain.setTargetAtTime(want, now, 0.35)
    }
  }

  /** The score of the clock's turn, from where the clock is in it; what was made for turns before the last let go. */
  function begin(clock, now) {
    score = scoreOf(scene, clock.turn)
    const t = now - clock.turnAt
    next = score.cues.findIndex((cue) => cue.at >= t - 0.02)
    if (next < 0) next = score.cues.length
    for (const [key, entry] of made) if (entry.turn < clock.turn - 1) made.delete(key)
  }

  /**
   * A look ahead, by the drawing's clock: what is due in the next moment set
   * going, what is due in the next few seconds made, the sounds that go on
   * brought to their levels. Nothing while the sound is off.
   */
  function hear(clock) {
    if (!active || disposed || !clock || context.state === 'closed') return
    if (realtime && context.state !== 'running') return
    const now = clock.read()
    if (!score || score.turn !== clock.turn) begin(clock, now)
    const t = now - clock.turnAt
    const audioNow = context.currentTime
    // Started early by the time the browser takes to get a sound out, so it is heard as it is seen.
    const lag = Math.min(0.2, (context.outputLatency || 0) + (context.baseLatency || 0))
    const started = performance.now()
    for (let i = next; i < score.cues.length && score.cues[i].at < t + MAKE_AHEAD; i += 1) {
      if (performance.now() - started > BUDGET) break
      // Not a line that will be said in words.
      if (language === ORIGINAL || !spokenOf(score.cues[i])) bufferOf(score.cues[i], score.turn)
    }
    while (next < score.cues.length && score.cues[next].at < t + ahead) {
      const cue = score.cues[next]
      next += 1
      const when = audioNow + (cue.at - t) - lag
      if (when < audioNow - (cue.sound === 'voice' ? 0.25 : 0.05)) continue
      play(cue, Math.max(audioNow, when))
    }
    makeBeds(started + BUDGET)
    steerBeds(clock, audioNow)
  }

  /** On, while the scene is playing where it can be seen; off (quickly quiet, then asleep) while it is not. */
  function setActive(on) {
    if (disposed || active === on) return
    active = on
    clearTimeout(sleepTimer)
    const now = context.currentTime
    master.gain.cancelScheduledValues(now)
    if (active) {
      context.resume?.().catch(() => {})
      master.gain.setTargetAtTime(VOLUME * volume, now, 0.12)
      return
    }
    master.gain.setTargetAtTime(0, now, 0.05)
    // Words are spoken by the browser, past the mix: stopped at once.
    hush()
    sleepTimer = setTimeout(() => {
      for (const source of live) {
        try {
          source.stop()
        } catch {
          // Already stopped.
        }
      }
      live.clear()
      // Begun again where the clock is, when it plays again.
      score = null
      speakingUntil = 0
      restoreAt = -Infinity
      for (const [name, level] of Object.entries(BUSES)) {
        buses[name].gain.cancelScheduledValues(context.currentTime)
        buses[name].gain.value = level
      }
      if (realtime) context.suspend().catch(() => {})
    }, 250)
  }

  return {
    ready,
    hear,
    setActive,
    volume(value) {
      volume = value
      if (active) master.gain.setTargetAtTime(VOLUME * value, context.currentTime, 0.035)
    },
    /** The language the voices speak (weddingSpeech.js), from the next line on; whoever is speaking in words stops. */
    language(code) {
      if (code === language) return
      language = code
      hush()
    },
    dispose() {
      if (disposed) return
      disposed = true
      active = false
      clearTimeout(sleepTimer)
      hush()
      master.gain.cancelScheduledValues(context.currentTime)
      master.gain.setTargetAtTime(0, context.currentTime, 0.02)
      setTimeout(() => {
        for (const source of live) {
          try {
            source.stop()
          } catch {
            // Already stopped.
          }
        }
        live.clear()
        made.clear()
        if (realtime) context.close().catch(() => {})
      }, 120)
    },
  }
}
