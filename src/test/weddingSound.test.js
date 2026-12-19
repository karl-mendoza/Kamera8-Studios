// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWeddingMixer } from '@/components/weddings/weddingAudio'
import { aliveAt, clapTimes, LEAVE, leadOf } from '@/components/weddings/weddingMotion'
import { builtWedding, HOLD, MOMENTS } from '@/components/weddings/weddingScene'
import { BEDS, bedsAt, pointOf, scoreOf } from '@/components/weddings/weddingSound'
import {
  birdsong,
  clap,
  crickets,
  cricketsMaker,
  finish,
  lengthOf,
  murmur,
  RATE,
  rustle,
  voiceLine,
  whistle,
  wind,
  windMaker,
} from '@/components/weddings/weddingVoices'
import { CEREMONY, WORDS } from '@/components/weddings/weddingWords'

const scene = builtWedding()
const TURNS = 9
const scores = Array.from({ length: TURNS }, (_, turn) => scoreOf(scene, turn))

const peakOf = (samples) => samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0)
const finite = (samples) => samples.every(Number.isFinite)

describe('the Weddings scene’s sounds', () => {
  const lines = [
    { kind: 'say', voice: 'bride', mood: 'excited', syllables: 6, seed: 1 },
    { kind: 'say', voice: 'elder', mood: 'formal', syllables: 8, phrases: 2, seed: 2 },
    { kind: 'say', voice: 'groom', mood: 'tender', syllables: 5, seed: 3 },
    { kind: 'whisper', voice: 'woman', syllables: 5, seed: 4 },
    { kind: 'laugh', voice: 'bride', style: 'laugh', seed: 5 },
    { kind: 'laugh', voice: 'child', style: 'giggle', seed: 6 },
    { kind: 'laugh', voice: 'man', style: 'chuckle', seed: 7 },
    { kind: 'cheer', voice: 'groom', word: 'woo', seed: 8 },
    { kind: 'cheer', voice: 'woman', word: 'yay', seed: 9 },
    { kind: 'cheer', voice: 'man', word: 'whoohoo', seed: 10 },
    { kind: 'aww', voice: 'woman', seed: 11 },
  ]

  it('says each line the same way every time, for as long as the score gives it, and never clips', () => {
    for (const line of lines) {
      const samples = voiceLine(line)
      expect(finite(samples)).toBe(true)
      expect(peakOf(samples)).toBeGreaterThan(0.5)
      expect(peakOf(samples)).toBeLessThanOrEqual(0.9 + 1e-6)
      expect(samples.length / RATE).toBeCloseTo(lengthOf(line), 2)
      expect(voiceLine(line)).toEqual(samples)
    }
    // A different seed, a different line.
    expect(voiceLine({ ...lines[0], seed: 99 })).not.toEqual(voiceLine(lines[0]))
  })

  it('makes claps, a whistle, birdsong and a rustle, each finite and in range', () => {
    for (const samples of [clap(1, 1400), whistle(2), birdsong(3, 'chickadee'), birdsong(4, 'robin'), birdsong(5, 'thrush'), birdsong(6, 'chip'), rustle(7)]) {
      expect(samples.length).toBeGreaterThan(100)
      expect(finite(samples)).toBe(true)
      expect(peakOf(samples)).toBeLessThanOrEqual(0.9 + 1e-6)
    }
  })

  it('loops what goes on without a jump where it comes round, made a little at a time or all at once alike', () => {
    const seamOf = (channel) => {
      let step = 0
      for (let i = 1; i < channel.length; i += 1) step += Math.abs(channel[i] - channel[i - 1])
      return Math.abs(channel[0] - channel[channel.length - 1]) / (step / (channel.length - 1))
    }
    for (const pair of [wind(31, 24, RATE / 2), crickets(37), murmur(43, { seconds: 6, people: 3 })]) {
      for (const channel of pair) {
        expect(finite(channel)).toBe(true)
        expect(peakOf(channel)).toBeLessThanOrEqual(0.7 + 1e-6)
        expect(seamOf(channel)).toBeLessThan(8)
      }
    }
    // Made a step at a time, as the mixer makes it between frames: many steps, and the same sound.
    const maker = windMaker(31, 24, RATE / 2)
    let steps = 0
    let step = maker.next()
    while (!step.done) {
      steps += 1
      step = maker.next()
    }
    expect(steps).toBeGreaterThan(10)
    expect(step.value).toEqual(wind(31, 24, RATE / 2))
    expect(finish(cricketsMaker(37))).toEqual(crickets(37))
  })
})

describe('the Weddings scene’s score', () => {
  it('scores every turn within its time, a different way each time a moment comes round', () => {
    scores.forEach((score, turn) => {
      expect(score.name).toBe(MOMENTS[turn % MOMENTS.length])
      expect(score.length).toBeGreaterThanOrEqual(HOLD[score.name])
      for (const [index, cue] of score.cues.entries()) {
        if (index > 0) expect(cue.at).toBeGreaterThanOrEqual(score.cues[index - 1].at)
        expect(cue.at).toBeGreaterThanOrEqual(0)
        expect(cue.at).toBeLessThan(score.length)
        expect(cue.from.every(Number.isFinite)).toBe(true)
        expect(cue.gain).toBeGreaterThan(0)
        expect(['ambience', 'crowd', 'dialogue']).toContain(cue.bus)
        // Everything begun is over before the next moment comes in.
        if (cue.sound !== 'clap') expect(cue.at + cue.lasts).toBeLessThan(score.length)
      }
    })
    const talk = (score) => score.cues.filter((cue) => cue.bus === 'dialogue').map((cue) => `${cue.who} ${cue.at.toFixed(2)}`)
    expect(talk(scores[3])).not.toEqual(talk(scores[0]))
    expect(talk(scores[4])).not.toEqual(talk(scores[1]))
    expect(talk(scores[5])).not.toEqual(talk(scores[2]))
  })

  it('has one person speak at a time, the couple in every moment and the officiant at the vows, each from where they stand', () => {
    for (const score of scores) {
      const lines = score.cues.filter((cue) => cue.bus === 'dialogue')
      expect(lines.length).toBeGreaterThanOrEqual(5)
      for (let i = 1; i < lines.length; i += 1) expect(lines[i].at).toBeGreaterThanOrEqual(lines[i - 1].at + lines[i - 1].lasts + 0.15)
      const { figures } = scene.moments[score.name]
      const couple = figures.find((figure) => figure.look.kind === 'celebrating' || figure.look.kind === 'behind')
      const officiant = figures.find((figure) => figure.look.holding === 'book')
      for (const line of lines) {
        expect(['bride', 'groom', 'officiant']).toContain(line.who)
        const figure = line.who === 'officiant' ? officiant : couple
        expect(line.from[2]).toBe(-figure.place.Z)
        expect(Math.abs(line.from[0] - figure.place.X)).toBeLessThan(0.8)
        expect(line.id).toMatch(new RegExp(`^${score.name}/${line.who}/\\d+$`))
      }
      const speakers = new Set(lines.map((line) => line.who))
      expect(speakers.has('bride') && speakers.has('groom')).toBe(true)
      expect(speakers.has('officiant')).toBe(score.name === 'vows')
      if (score.name === 'vows') {
        expect(lines[0].who).toBe('officiant')
        expect(lines[lines.length - 1].who).toBe('officiant')
      }
      // Laughter from the couple in the celebration and at golden hour.
      if (score.name !== 'vows') expect(lines.some((line) => line.line.kind === 'laugh')).toBe(true)
    }
  })

  it('claps each guest’s hands as they meet in the drawing, from where they stand', () => {
    const score = scores[0]
    const lead = leadOf(0)
    const clappers = scene.moments.celebration.figures.filter((figure) => figure.parts.some((part) => part.anim === 'clap'))
    expect(clappers).toHaveLength(8)
    for (const figure of clappers) {
      const part = figure.parts.find((p) => p.anim === 'clap')
      const heard = score.cues.filter((cue) => cue.sound === 'clap' && cue.from[0] === pointOf(figure, 0, 1.22)[0] && cue.from[2] === -figure.place.Z).map((cue) => cue.at)
      expect(heard).toEqual(clapTimes(part, aliveAt(figure, lead), 0, score.length))
      expect(heard.length).toBeGreaterThan(20)
    }
  })

  it('has the groom whoop as his fist goes up, and the guests sigh as the couple lean in at the vows', () => {
    for (const score of scores) {
      const lead = leadOf(score.turn)
      const { figures } = scene.moments[score.name]
      const couple = figures.find((figure) => figure.look.kind === 'celebrating' || figure.look.kind === 'behind')
      const alive = aliveAt(couple, lead)
      if (score.name === 'celebration') {
        const fist = couple.parts.find((part) => part.id === 'fist')
        const whoops = score.cues.filter((cue) => cue.who === 'groom' && cue.line.kind === 'cheer')
        expect(whoops.length).toBeGreaterThanOrEqual(1)
        for (const cue of whoops) {
          const into = (cue.at + 0.08 - alive) / fist.p
          expect(into - Math.round(into - 0.1)).toBeCloseTo(0.1, 6)
        }
      }
      if (score.name === 'vows') {
        const lean = couple.parts.find((part) => part.anim === 'lean')
        const awws = score.cues.filter((cue) => cue.line?.kind === 'aww')
        expect(awws.length).toBeGreaterThanOrEqual(3)
        const into = ((awws[0].at - alive) / lean.p) % 1
        expect(into).toBeGreaterThan(0.44)
        expect(into).toBeLessThan(0.58)
        // The officiant's last words end as they lean in.
        const last = score.cues.filter((cue) => cue.bus === 'dialogue').at(-1)
        expect(awws[0].at - (last.at + last.lasts)).toBeLessThan(0.5)
      }
    }
  })

  it('brings what goes on up and down with the moments, across the fade from one to the next', () => {
    const clockAt = (turn, now, turnAt, last = null) => ({ turn, turnAt, last, read: () => now })
    // The celebration: the breeze at once, the guests' murmur only once they are drawn, no crickets.
    expect(bedsAt(clockAt(0, 0.5, 0))).toEqual({ wind: BEDS.celebration.wind, crickets: 0, murmur: 0 })
    expect(bedsAt(clockAt(0, 20, 0)).murmur).toBe(1)
    // Into golden hour: halfway through the fade, halfway between the two.
    const halfway = bedsAt(clockAt(1, 30 + LEAVE / 2, 30, { turn: 0, at: 0 }))
    expect(halfway.wind).toBeCloseTo((BEDS.celebration.wind + BEDS.golden.wind) / 2, 6)
    expect(halfway.murmur).toBeCloseTo(0.5, 6)
    const dusk = bedsAt(clockAt(1, 40, 30, { turn: 0, at: 0 }))
    expect(dusk).toEqual({ wind: BEDS.golden.wind, crickets: 1, murmur: 0 })
    expect(bedsAt(null)).toEqual({ wind: 0, crickets: 0, murmur: 0 })
  })
})

describe('the Weddings scene’s mixer', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  /** A stand-in for the browser's audio context: it records what is connected to what, and what is set going when. */
  function standIn() {
    const param = (value = 0) => ({
      value,
      events: [],
      setTargetAtTime(target, at, constant) {
        this.events.push(['target', target, at, constant])
      },
      cancelScheduledValues(at) {
        this.events.push(['cancel', at])
      },
    })
    const node = (extra = {}) => ({
      outputs: [],
      connect(to) {
        this.outputs.push(to)
        return to
      },
      disconnect() {},
      ...extra,
    })
    const started = []
    const gains = []
    const context = {
      currentTime: 0,
      state: 'running',
      sampleRate: 48000,
      destination: node(),
      listener: { setPosition: vi.fn(), setOrientation: vi.fn() },
      resume: vi.fn(async () => {
        context.state = 'running'
      }),
      suspend: vi.fn(async () => {
        context.state = 'suspended'
      }),
      close: vi.fn(async () => {
        context.state = 'closed'
      }),
      createDynamicsCompressor: () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
      createGain() {
        const gain = node({ gain: param(1) })
        gains.push(gain)
        return gain
      },
      createConvolver: () => node({ buffer: null, normalize: true }),
      createBuffer(channels, length, rate) {
        const data = Array.from({ length: channels }, () => new Float32Array(length))
        return { duration: length / rate, length, sampleRate: rate, numberOfChannels: channels, getChannelData: (index) => data[index] }
      },
      createBufferSource() {
        const source = node({
          buffer: null,
          loop: false,
          playbackRate: param(1),
          start(at = 0) {
            source.at = at
            started.push(source)
          },
          stop() {
            source.stopped = true
          },
        })
        return source
      },
      createPanner: () => node({ setPosition: vi.fn() }),
      createBiquadFilter: () => node({ frequency: param(), Q: param(), type: 'lowpass' }),
    }
    return { context, started, gains }
  }

  /** Where a source ends up: the bus (a gain straight into the master) it reaches. */
  function busOf(source, master) {
    let node = source
    while (node.outputs.length && !node.outputs.includes(master)) node = node.outputs[0]
    return node
  }

  it('plays a turn in time with the drawing, one speaker at a time, the crowd turned down under them, and stops with the scene', () => {
    vi.useFakeTimers()
    const { context, started, gains } = standIn()
    const mixer = createWeddingMixer(() => context, scene, 0.72)
    const master = gains[0]
    const crowd = gains.find((gain) => gain.gain.value === 0.7)
    const dialogue = gains.find((gain) => gain !== master && gain.gain.value === 1 && gain.outputs.includes(master))
    const clock = { turn: 0, turnAt: 0, last: null, start: 0, now: 0, read: () => clock.now }
    // Off until it is turned on.
    mixer.hear(clock)
    expect(started).toHaveLength(0)
    mixer.setActive(true)
    expect(master.gain.events.at(-1)).toEqual(['target', 1.4 * 0.72, 0, 0.12])
    const offset = 3
    const score = scores[0]
    for (let k = 0; k * 0.1 < score.length + 0.5; k += 1) {
      clock.now = k * 0.1
      context.currentTime = offset + clock.now
      mixer.hear(clock)
    }
    const once = started.filter((source) => !source.loop)
    const spoken = once.filter((source) => busOf(source, master) === dialogue).sort((a, b) => a.at - b.at)
    const lines = score.cues.filter((cue) => cue.bus === 'dialogue')
    // Every line, at its time by the drawing's clock; none over another.
    expect(spoken.map((source) => source.at - offset)).toEqual(lines.map((cue) => expect.closeTo(cue.at, 6)))
    for (let i = 1; i < spoken.length; i += 1) expect(spoken[i].at).toBeGreaterThanOrEqual(spoken[i - 1].at + spoken[i - 1].buffer.duration)
    // Every clap, exactly as the hands meet.
    const claps = once.filter((source) => source.buffer.duration < 0.1).map((source) => source.at - offset)
    expect(claps).toEqual(score.cues.filter((cue) => cue.sound === 'clap').map((cue) => expect.closeTo(cue.at, 6)))
    // The crowd down under each line, and back up after.
    const levels = crowd.gain.events.filter(([kind]) => kind === 'target').map(([, level]) => level)
    expect(levels.filter((level) => Math.abs(level - 0.7 * 0.36) < 1e-9).length).toBeGreaterThanOrEqual(3)
    expect(levels.at(-1)).toBe(0.7)
    // The breeze, the crickets and the murmur go on, looping.
    expect(started.filter((source) => source.loop).length).toBeGreaterThanOrEqual(4)
    // Stopped with the scene: quiet at once, everything let go, the context asleep; and nothing new after.
    mixer.setActive(false)
    expect(master.gain.events.at(-1)[1]).toBe(0)
    vi.advanceTimersByTime(300)
    expect(context.suspend).toHaveBeenCalled()
    expect(once.filter((source) => !source.stopped && source.at > context.currentTime)).toHaveLength(0)
    const before = started.length
    mixer.hear(clock)
    expect(started).toHaveLength(before)
    // A louder volume while on; gone with the page.
    mixer.setActive(true)
    mixer.volume(0.3)
    expect(master.gain.events.at(-1)).toEqual(['target', 1.4 * 0.3, context.currentTime, 0.035])
    mixer.dispose()
    vi.advanceTimersByTime(200)
    expect(context.close).toHaveBeenCalled()
  })

  it('lets a line wait for whoever is still speaking, or go if its moment has passed, so no two ever overlap', () => {
    const { context, started, gains } = standIn()
    const mixer = createWeddingMixer(() => context, scene, 1)
    const master = gains[0]
    const dialogue = gains.find((gain) => gain !== master && gain.gain.value === 1 && gain.outputs.includes(master))
    mixer.setActive(true)
    // The score never overlaps its lines; here the context's clock lags the drawing's by up to a second (as a
    // stalled tab's might), so lines are set going early and fall due together, and the mixer must keep them apart.
    const clock = { turn: 0, turnAt: 0, last: null, start: 0, now: 0, read: () => clock.now }
    for (let k = 0; k < 330; k += 1) {
      clock.now = k * 0.1
      context.currentTime = Math.floor(k / 10)
      mixer.hear(clock)
    }
    const spoken = started.filter((source) => !source.loop && busOf(source, master) === dialogue).sort((a, b) => a.at - b.at)
    expect(spoken.length).toBeGreaterThanOrEqual(5)
    for (let i = 1; i < spoken.length; i += 1) expect(spoken[i].at).toBeGreaterThanOrEqual(spoken[i - 1].at + spoken[i - 1].buffer.duration)
  })

  it('says the couple’s and the officiant’s lines in the chosen language, one at a time, the crowd down under each', () => {
    vi.useFakeTimers()
    // A stand-in for the browser's speech engine: each line takes a while to say, then says it is done.
    const said = []
    let saying = null
    let overlapped = false
    const engine = {
      getVoices: () => [{ name: 'Samantha', lang: 'en-US' }, { name: 'Daniel', lang: 'en-GB' }],
      speak(utterance) {
        if (!utterance.text) return
        if (saying) overlapped = true
        saying = utterance
        said.push(utterance)
        setTimeout(() => {
          if (saying !== utterance) return
          saying = null
          utterance.onend?.()
        }, utterance.text.length * 105)
      },
      cancel: vi.fn(() => {
        saying = null
      }),
    }
    vi.stubGlobal('window', { speechSynthesis: engine, SpeechSynthesisUtterance: class { constructor(text) { this.text = text } } })
    const { context, started, gains } = standIn()
    const mixer = createWeddingMixer(() => context, scene, 0.8, { language: 'en' })
    const master = gains[0]
    const crowd = gains.find((gain) => gain.gain.value === 0.7)
    const dialogue = gains.find((gain) => gain !== master && gain.gain.value === 1 && gain.outputs.includes(master))
    mixer.setActive(true)
    // The vows: the ceremony, said in words, in order, each in its speaker's voice.
    const score = scores[2]
    expect(score.name).toBe('vows')
    const clock = { turn: 2, turnAt: 0, last: null, start: 0, now: 0, read: () => clock.now }
    for (let k = 0; k * 0.1 < score.length + 4; k += 1) {
      clock.now = k * 0.1
      context.currentTime = clock.now
      mixer.hear(clock)
      vi.advanceTimersByTime(100)
    }
    const parts = score.cues.filter((cue) => cue.line?.kind === 'say').map((cue) => cue.line.part)
    expect(said.map((utterance) => utterance.text)).toEqual(parts.map((part) => WORDS.en[part]))
    expect(parts).toEqual(CEREMONY.filter((part) => parts.includes(part)))
    expect(overlapped).toBe(false)
    expect(said.find((utterance) => utterance.text === WORDS.en.answer).voice.name).toBe('Samantha')
    expect(said.find((utterance) => utterance.text === WORDS.en.vow).voice.name).toBe('Daniel')
    for (const utterance of said) expect(utterance.volume).toBeCloseTo(0.8 * 0.9, 5)
    // None of them made as well.
    expect(started.filter((source) => !source.loop && busOf(source, master) === dialogue)).toHaveLength(0)
    // The crowd down under the lines (kept down from one straight into the next), and back up after the last.
    const levels = crowd.gain.events.filter(([kind]) => kind === 'target').map(([, level]) => level)
    expect(levels.filter((level) => Math.abs(level - 0.7 * 0.36) < 1e-9).length).toBeGreaterThanOrEqual(1)
    expect(levels.at(-1)).toBe(0.7)

    // The celebration: each thing she says and his answer, and what he calls out, none let go for waiting its turn.
    const celebration = { turn: 6, turnAt: 0, last: null, start: 0, now: 0, read: () => celebration.now }
    const from = said.length
    for (let k = 0; k * 0.1 < scores[6].length + 4; k += 1) {
      celebration.now = k * 0.1
      context.currentTime = 50 + celebration.now
      mixer.hear(celebration)
      vi.advanceTimersByTime(100)
    }
    const talk = scores[6].cues.filter((cue) => cue.line?.kind === 'say').map((cue) => cue.line)
    expect(talk.length).toBeGreaterThanOrEqual(4)
    expect(said.slice(from).map((utterance) => utterance.text)).toEqual(talk.map((line) => (line.part === 'proud' ? WORDS.en.proud[line.n % WORDS.en.proud.length] : WORDS.en.together[line.n % WORDS.en.together.length][line.side])))
    expect(overlapped).toBe(false)

    // Back to the original voices: the next turn's lines are made again, none spoken.
    mixer.language('original')
    const before = said.length
    const next = { turn: 3, turnAt: 0, last: null, start: 0, now: 0, read: () => next.now }
    for (let k = 0; k * 0.1 < scores[3].length; k += 1) {
      next.now = k * 0.1
      context.currentTime = 100 + next.now
      mixer.hear(next)
      vi.advanceTimersByTime(100)
    }
    expect(said).toHaveLength(before)
    expect(started.filter((source) => !source.loop && busOf(source, master) === dialogue).length).toBeGreaterThan(0)

    // In English again, stopped with the scene: whoever is speaking stops at once, and nothing more is said.
    mixer.language('en')
    const third = { turn: 4, turnAt: 0, last: null, start: 0, now: 0, read: () => third.now }
    let k = 0
    while (said.length === before && k < 400) {
      third.now = k * 0.1
      context.currentTime = 200 + third.now
      mixer.hear(third)
      vi.advanceTimersByTime(100)
      k += 1
    }
    expect(said.length).toBe(before + 1)
    mixer.setActive(false)
    expect(engine.cancel).toHaveBeenCalled()
    vi.advanceTimersByTime(20000)
    expect(said.length).toBe(before + 1)
    mixer.dispose()
  })
})
