// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { drawEagle } from './banffEagleModel'
import { perchedStill } from './banffPerch'
import { CALL_GAP, CALLS, createVoice, NOTES, opening } from './banffVoice'

const DT = 1 / 60
/** How far before a note the bill starts to open, and how soon after it it is shut (banffVoice.js), and a frame more. */
const LEAD = 0.04
const CLOSE = 0.07

/** A desktop page, as banffPerch.test.js has it. */
const PAGE = {
  spot: { x: 420, y: 221, cap: 126 },
  screen: { left: 0, top: 88, right: 1440, bottom: 900 },
  drawing: { left: 0, top: 351, scale: 0.6 },
  text: { left: 56, top: 379, right: 632, bottom: 827 },
}

/**
 * A call said after a quiet while, followed frame by frame until it is over and a little after: at each frame,
 * where in the recording it is (`heard`, null once over), and how the bill and head are.
 */
function follow(call, rate = 1) {
  const voice = createVoice()
  const frames = []
  const step = (said) => {
    voice.frame()
    if (said) expect(voice.say(call, 'test', rate)).toBe(true)
    const heard = voice.calling ? voice.calling.from + voice.calling.since * voice.calling.rate : null
    voice.update(DT)
    frames.push({ heard, gape: voice.gape, lift: voice.lift, stretch: voice.stretch, started: voice.started })
  }
  for (let i = 0; i < 30; i += 1) step(false)
  step(true)
  while (voice.calling) step(false)
  for (let i = 0; i < 40; i += 1) step(false)
  return { voice, frames, said: frames.findIndex(({ started }) => started.length) }
}

describe('the eagle’s voice and its bill', () => {
  for (const call of Object.keys(CALLS)) {
    const { from, length } = CALLS[call]
    const notes = NOTES.filter(([start, , end]) => start >= from && end <= from + length + 0.02)

    it(`opens its bill with each note of its ${call} as it is heard, as wide as it is loud, and shuts it between them`, () => {
      const { frames, said } = follow(call)
      expect(notes.length).toBeGreaterThan(1)
      // Shut until it calls, and once it is done.
      expect(frames.slice(0, said).every(({ gape }) => gape === 0)).toBe(true)
      const over = frames.findIndex(({ heard }, i) => i > said && heard === null)
      expect(frames.slice(over).every(({ gape }) => gape === 0)).toBe(true)
      for (const { heard, gape } of frames.slice(said, over)) {
        const sounding = notes.find(([start, , end]) => heard >= start - LEAD && heard <= end + CLOSE)
        // Between the notes, shut; from a little before each is heard until just after it ends, open.
        if (!sounding) expect(gape).toBe(0)
        const full = notes.find(([start, loudest, end]) => heard >= start + 0.6 * (loudest - start) && heard <= end - 0.03)
        if (full) expect(gape).toBeCloseTo(full[3], 3)
      }
      // It begins to open no sooner than a moment before the first note, and is shut a moment after the last.
      const opens = frames.find(({ gape }) => gape > 0)
      expect(opens.heard).toBeGreaterThanOrEqual(notes[0][0] - LEAD)
      expect(opens.heard).toBeLessThan(notes[0][0])
      const lastOpen = frames.findLast(({ gape }) => gape > 0)
      expect(lastOpen.heard).toBeLessThan(notes.at(-1)[2] + CLOSE)
      // It is over once the call has been heard to its end.
      expect((over - said) * DT).toBeGreaterThanOrEqual(length)
      expect((over - said) * DT).toBeLessThan(length + CLOSE + 2 * DT)
    })
  }

  it('lifts its head a little and stretches its neck with the notes, and settles after', () => {
    const { frames, said } = follow('call')
    const lifts = frames.map(({ lift }) => lift)
    const stretches = frames.map(({ stretch }) => stretch)
    expect(Math.max(...lifts)).toBeGreaterThan(2)
    expect(Math.max(...lifts)).toBeLessThanOrEqual(4)
    expect(Math.max(...stretches)).toBeGreaterThan(0.05)
    expect(Math.max(...stretches)).toBeLessThanOrEqual(0.12)
    expect(frames.slice(0, said).every(({ lift, stretch }) => lift === 0 && stretch === 0)).toBe(true)
    const last = frames.at(-1)
    expect(last.lift).toBeLessThan(0.01)
    expect(last.stretch).toBeLessThan(0.02)
  })

  it('pitched higher, says it faster, its bill keeping time', () => {
    const { frames, said } = follow('chirp', 1.05)
    const over = frames.findIndex(({ heard }, i) => i > said && heard === null)
    expect((over - said) * DT).toBeLessThan(CALLS.chirp.length / 1.05 + CLOSE + 2 * DT)
  })

  it('keeps the time of its call as it is heard, however slow or late the frames come', () => {
    const voice = createVoice()
    let now = 10
    let on = true
    const lag = 0.06
    voice.clock = () => (on ? { now, lag } : null)
    voice.frame()
    voice.say('call', 'test')
    // The frames come slow: a twentieth of a second of the sound each, but only a sixtieth of the scene's time.
    const frames = []
    while (voice.calling) {
      voice.update(DT)
      frames.push({ heard: now - (10 + lag), gape: voice.gape })
      now += 0.05
      voice.frame()
    }
    // Not open before it is heard; as it is heard, its notes; over once it has been heard to its end.
    expect(frames[0].heard).toBeCloseTo(-lag, 9)
    for (const { heard, gape } of frames) expect(gape).toBe(Math.round(opening(heard, 0, CALLS.call.length) * 1000) / 1000)
    expect(frames.at(-1).heard).toBeGreaterThan(CALLS.call.length + CLOSE)
    expect(frames.at(-2).heard).toBeLessThanOrEqual(CALLS.call.length + CLOSE)
    // Turned off as it calls, it goes on from where it was, in the frames' time.
    for (let i = 0; i < 200; i += 1) voice.update(DT)
    voice.frame()
    voice.say('callShort', 'test')
    for (let i = 0; i < 20; i += 1) {
      voice.update(DT)
      now += 0.05
    }
    on = false
    const before = voice.calling.since
    expect(before).toBeCloseTo(19 * 0.05 - lag, 9)
    voice.update(DT)
    voice.update(DT)
    expect(voice.calling.since).toBeCloseTo(before + 2 * DT, 9)
  })

  it('never calls over a call, nor straight after one', () => {
    const voice = createVoice()
    voice.frame()
    expect(voice.say('callShort', 'test')).toBe(true)
    let time = 0
    let next = null
    while (next === null && time < 10) {
      voice.update(DT)
      time += DT
      voice.frame()
      if (voice.say('chirp', 'test')) next = time
    }
    expect(next).toBeGreaterThanOrEqual(CALLS.callShort.length + CALL_GAP - 1e-9)
    expect(next).toBeLessThan(CALLS.callShort.length + CALL_GAP + 2 * DT)
  })

  it('is quiet at once, its bill shut, as a new visit begins', () => {
    const voice = createVoice()
    voice.frame()
    voice.say('call', 'test')
    for (let i = 0; i < 35; i += 1) voice.update(DT)
    expect(voice.gape).toBeGreaterThan(0)
    voice.hush()
    expect([voice.gape, voice.lift, voice.stretch, voice.calling]).toEqual([0, 0, 0, null])
    voice.frame()
    expect(voice.say('chirp', 'test')).toBe(true)
  })
})

describe('the bill, drawn', () => {
  const { pose } = perchedStill(PAGE)
  const closed = drawEagle(pose.state, pose.seen)

  it('is drawn shut, exactly as ever, when it is silent', () => {
    expect(drawEagle({ ...pose.state, gape: 0, lift: 0, stretch: 0 }, pose.seen)).toEqual(closed)
    expect(drawEagle({ ...pose.state, gape: 0.01 }, pose.seen)).toEqual(closed)
  })

  it('opens in two, the upper half as it was and the mandible beneath, the dark of its mouth between them', () => {
    const open = drawEagle({ ...pose.state, gape: 1 }, pose.seen)
    expect(open).toHaveLength(closed.length)
    const changed = open.filter((part, i) => JSON.stringify(part) !== JSON.stringify(closed[i]))
    expect(changed).toHaveLength(1)
    const [bill] = changed
    const shut = closed[open.indexOf(bill)]
    expect(bill.d.match(/M/g)).toHaveLength(2)
    expect(shut.d.match(/M/g)).toHaveLength(1)
    expect(bill.shade.startsWith(shut.shade)).toBe(true)
    expect(bill.shade.length).toBeGreaterThan(shut.shade.length)
    // Wider open, lower its mandible reaches on the page (y down).
    const lowest = (d) => Math.max(...[...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, , y]) => Number(y)))
    const half = drawEagle({ ...pose.state, gape: 0.5 }, pose.seen).find((part, i) => part.d !== closed[i].d)
    expect(lowest(bill.d)).toBeGreaterThan(lowest(half.d))
    expect(lowest(half.d)).toBeGreaterThan(lowest(shut.d))
  })
})
