// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createEagle } from './banffEagle'
import { createPerch } from './banffPerch'
import { createRiver } from './banffRiver'
import { VIEW_W } from './banffScene'
import { createSoundTrack, STROKE_AT } from './banffSound'
import { CALL_GAP, CALLS, NOTES } from './banffVoice'

/** The same random numbers every time, from a seed (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A desktop page, laid out as banffPage.js measures it (as in banffPerch.test.js). */
const PAGE = {
  spot: { x: 420, y: 221, cap: 126 },
  screen: { left: 0, top: 88, right: 1440, bottom: 900 },
  drawing: { left: 0, top: 351, scale: 0.6 },
  text: { left: 56, top: 379, right: 632, bottom: 827 },
}
const VIEW = { left: 0, right: VIEW_W }
const DT = 1 / 60
const VOICES = Object.keys(CALLS)
const TAU = Math.PI * 2

/**
 * A visit to the page, heard frame by frame: the river goes on before and after, as it does on the page, and the
 * eagle fishes it if `fishing`. Returns each frame's time, the eagle's state then, and what was heard.
 */
function hearVisit({ seed = 1, fishing = true } = {}) {
  const river = createRiver(seeded(seed + 100))
  const still = { x: 0, y: 0 }
  const tick = () => {
    river.settle(DT, PAGE.drawing, PAGE.screen, still)
    river.update(DT)
  }
  for (let i = 0; i < 120; i += 1) tick()
  const perch = createPerch(seeded(seed))
  const track = createSoundTrack()
  const eagle = { perching: perch, soaring: { visible: false } }
  expect(perch.begin(PAGE, fishing ? river : null)).toBe(true)
  const frames = []
  let time = 0
  while (!perch.done && time < 60) {
    tick()
    perch.update(DT, PAGE, fishing ? river : null)
    time += DT
    const state = perch.look()
    const heard = track.listen(DT, { eagle, place: PAGE, view: VIEW, river: fishing ? river : null, inSight: true })
    frames.push({
      time,
      mode: state.mode,
      since: state.since,
      phase: state.flap.phase,
      period: state.period,
      sheets: river.water.spray.filter(({ sheet }) => sheet).length,
      // Its bill, as its voice has it and as it is drawn, and the call it is making, if any.
      gape: perch.voice.gape,
      drawn: perch.pose?.state.gape ?? 0,
      calling: perch.voice.calling ? { ...perch.voice.calling } : null,
      ...heard,
    })
  }
  expect(perch.done).toBe(true)
  return frames
}

const cuesOf = (frames) => frames.flatMap(({ cues, time, mode, since }) => cues.map((cue) => ({ ...cue, time, mode, since })))
const first = (frames, mode) => frames.find((frame) => frame.mode === mode)

describe('the sound of a hunt', () => {
  const frames = hearVisit()
  const cues = cuesOf(frames)
  const calls = cues.filter(({ sound }) => VOICES.includes(sound))

  it('calls as it comes in, louder as it nears; softly as it lands; sharply as it sees the trout; and fading as it goes', () => {
    expect(calls.map(({ mode, sound }) => [mode, sound])).toEqual([
      ['ARRIVING', 'call'],
      ['PERCHED', 'chirp'],
      ['OBSERVING', 'chirp'],
      ['FLYING_AWAY', 'call'],
    ])
    const [coming, , seen, going] = calls
    expect(coming.since).toBeCloseTo(0.2, 1)
    expect(coming.swell[1]).toBeGreaterThan(coming.swell[0])
    expect(seen.since).toBeCloseTo(0.3, 1)
    expect(going.swell[1]).toBeLessThan(going.swell[0])
  })

  it('opens its bill as each call is heard, on the very frame, with each note, and keeps it shut while silent', () => {
    // Each call heard begins on the frame the eagle begins to make it, and every call it makes is heard.
    const begun = frames.filter(({ calling }) => calling?.since === DT)
    expect(begun.map(({ time, calling }) => [time, calling.call])).toEqual(calls.map(({ time, sound }) => [time, sound]))
    for (const { calling, gape, drawn } of frames) {
      // As it is drawn, in either view, its bill is as its voice has it; silent, shut.
      expect(drawn).toBe(gape)
      if (!calling) expect(gape).toBe(0)
    }
    // Open at the loudest of each note of each call, as wide as the note is loud; shut as each call begins and ends
    // (but for its last, which it is still making as it flies out of sight: the sound goes on, fading, after it).
    const heardAt = ({ calling }) => calling.from + (calling.since - DT) * calling.rate
    for (const start of begun) {
      const at = frames.indexOf(start)
      const { from, to } = start.calling
      const end = frames.findIndex((frame, i) => i > at && !frame.calling)
      const during = frames.slice(at, end < 0 ? frames.length : end)
      expect(during[0].gape).toBe(0)
      if (end < 0) expect(start).toBe(begun.at(-1))
      else expect(during.at(-1).gape).toBe(0)
      const notes = NOTES.filter(([first, , last]) => first >= from && last <= to + 0.02).filter(([, loudest]) => loudest <= heardAt(during.at(-1)))
      expect(notes.length).toBeGreaterThan(1)
      for (const [, loudest, , wide] of notes) {
        const loud = during.filter((frame) => heardAt(frame) >= loudest - 0.02 && heardAt(frame) <= loudest)
        expect(loud.length).toBeGreaterThan(0)
        for (const { gape } of loud) expect(gape).toBeGreaterThanOrEqual(wide - 0.001)
      }
    }
  })

  it('never calls over another call, nor straight after one', () => {
    for (let i = 1; i < calls.length; i += 1) {
      const before = calls[i - 1]
      expect(calls[i].time).toBeGreaterThanOrEqual(before.time + CALLS[before.sound].length / before.rate + CALL_GAP - 1e-9)
    }
  })

  it('strikes the water on the very frame the eagle does, the trout thrashing after', () => {
    const strike = cues.filter(({ sound }) => sound === 'strike')
    expect(strike).toHaveLength(1)
    const caught = first(frames, 'FISH_CAPTURE')
    expect(strike[0].time).toBe(caught.time)
    // The splash is drawn from the next frame, as the river is (sooner than the sound reaches the ear): not before.
    const at = frames.indexOf(caught)
    expect(frames[at - 1].sheets).toBe(0)
    expect(Math.max(frames[at + 1].sheets, frames[at + 2].sheets)).toBeGreaterThan(0)
    const thrash = cues.filter(({ sound }) => sound === 'thrash')
    expect(thrash).toHaveLength(1)
    expect(thrash[0].since).toBeCloseTo(0.25, 1)
    // The trout's rise as its ring spreads, before the eagle's call.
    expect(cues.filter(({ sound }) => sound === 'rise')).toMatchObject([{ mode: 'OBSERVING' }])
  })

  it('beats its wings in time with them, as each downstroke begins, and never as it stands', () => {
    const strokes = cues.filter(({ sound, low, mode }) => sound === 'wing' && !(low && !['FISH_CAPTURE', 'WATER_TAKEOFF'].includes(mode)))
    expect(strokes.length).toBeGreaterThan(8)
    // On the first frame of each downstroke: the frame its wings pass the top, or start a stroke afresh.
    const stroke = (phase) => Math.floor((phase - STROKE_AT) / TAU)
    for (const { time } of strokes) {
      const at = frames.findIndex((each) => each.time === time)
      // Each visit starts with its wings at the top (banffPerch.js).
      const [before, now] = [at > 0 ? frames[at - 1].phase : 0, frames[at].phase]
      expect(now < before || stroke(now) > stroke(before)).toBe(true)
    }
    const standing = cues.filter(({ sound, mode }) => sound === 'wing' && ['PERCHED', 'OBSERVING', 'TARGETING'].includes(mode))
    expect(standing).toEqual([])
  })

  it('rushes through the air only as it drops, quieter as it flares', () => {
    const rushing = frames.filter(({ rush }) => rush)
    expect(new Set(rushing.map(({ mode }) => mode))).toEqual(new Set(['DIVING']))
    const loudest = Math.max(...rushing.map(({ rush }) => rush.gain))
    expect(loudest).toBeGreaterThan(0.08)
    expect(rushing.at(-1).rush.gain).toBeLessThan(loudest * 0.3)
  })

  it('keeps every sound in bounds', () => {
    for (const cue of cues) {
      expect(cue.gain).toBeGreaterThan(0)
      expect(cue.gain).toBeLessThanOrEqual(1)
      expect(Math.abs(cue.pan)).toBeLessThanOrEqual(1)
      expect(Number.isFinite(cue.tone)).toBe(true)
    }
  })

  it('sounds the same whichever view shows the scene: it hears only the scene’s life', () => {
    const again = cuesOf(hearVisit())
    expect(again).toEqual(cues)
  })
})

describe('the sound of a visit with nothing to fish for', () => {
  const cues = cuesOf(hearVisit({ fishing: false, seed: 3 }))

  it('lands, keeps mostly quiet, and flies off', () => {
    expect(cues.filter(({ sound }) => ['strike', 'thrash', 'rise', 'drips'].includes(sound))).toEqual([])
    expect(cues.filter(({ sound, mode }) => sound === 'scuff' && mode === 'PERCHED')).toHaveLength(1)
    // At most a soft call or two as it stands about.
    expect(cues.filter(({ sound, mode }) => VOICES.includes(sound) && mode === 'PERCHED').length).toBeLessThanOrEqual(2)
    expect(cues.filter(({ sound, mode }) => sound === 'wing' && mode === 'TAKEOFF').length).toBeGreaterThan(0)
  })
})

describe('the eagle’s comings and goings', () => {
  it('makes no sound while it is away, and calls but now and then, far off, over the range', () => {
    const eagle = createEagle(seeded(5))
    const track = createSoundTrack()
    let away = 0
    let soaringCalls = 0
    let soaringVisits = 0
    let wasSoaring = false
    for (let time = 0; time < 240; time += DT) {
      eagle.update(DT, VIEW, PAGE, null)
      const { cues } = track.listen(DT, { eagle, place: PAGE, view: VIEW, river: null })
      const { perching, soaring } = eagle
      if (!perching.visible && !soaring.visible) away += cues.length
      if (soaring.visible) {
        if (!wasSoaring) soaringVisits += 1
        for (const cue of cues) {
          expect(VOICES).toContain(cue.sound)
          expect(cue.gain).toBeLessThanOrEqual(0.13)
          soaringCalls += 1
        }
      }
      wasSoaring = soaring.visible
    }
    expect(away).toBe(0)
    expect(soaringVisits).toBeGreaterThan(1)
    expect(soaringCalls).toBeLessThanOrEqual(soaringVisits)
  })
})
