// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createPerch } from './banffPerch'
import { createRiver } from './banffRiver'

/** The same random numbers every time, from a seed (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Where the letter T of ABOUT is, what is in view, where the drawing is and the page's text, as in banffPerch.test.js. */
const PAGES = [
  ['desktop', { spot: { x: 420, y: 221, cap: 126 }, screen: { left: 0, top: 88, right: 1440, bottom: 900 }, drawing: { left: 0, top: 351, scale: 0.6 }, text: { left: 56, top: 379, right: 632, bottom: 827 } }],
  ['tablet', { spot: { x: 233, y: 206, cap: 67 }, screen: { left: 0, top: 88, right: 768, bottom: 1024 }, drawing: { left: -206, top: 322, scale: 0.473 }, text: { left: 31, top: 890, right: 703, bottom: 1340 } }],
  ['phone', { spot: { x: 130, y: 168, cap: 38 }, screen: { left: 0, top: 88, right: 390, bottom: 844 }, drawing: { left: -194, top: 232, scale: 0.312 }, text: { left: 20, top: 607, right: 370, bottom: 1231 } }],
]
const metreOf = ({ spot, screen }) => Math.min(spot.cap * 1.3, (spot.y - screen.top) / 0.68)

/** Every point of the outlines the eagle is drawn with. */
const pointsOf = (parts) => parts.flatMap(({ d }) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]))
/** Where a feather is drawn: the point it turns about. */
const placeOf = ({ transform }) => transform.match(/matrix\((.+)\)/)[1].split(' ').map(Number).slice(4)

/**
 * A visit at 60 frames a second, the feathers falling on for a while after it (as createEagle lets them), with
 * the river (fishing) or without; `falling` false leaves them be. What the eagle did, in turn, and each
 * feather as it was drawn, frame by frame.
 */
function visit(page, { seed = 1, fishing = true, falling = true } = {}) {
  const dt = 1 / 60
  const river = fishing ? createRiver(seeded(seed + 100)) : null
  const tick = () => {
    if (!river) return
    river.settle(dt, page.drawing, page.screen, { x: 0, y: 0 })
    river.update(dt)
  }
  for (let i = 0; i < 120; i += 1) tick()
  const perch = createPerch(seeded(seed))
  expect(perch.begin(page, river)).toBe(true)
  const modes = []
  const feathers = []
  let time = 0
  let after = 0
  while (after < 12 && time < 60) {
    tick()
    perch.update(dt, page, river)
    if (falling) perch.fall(dt, page)
    time += dt
    if (perch.done) after += dt
    const state = perch.look()
    if (modes.at(-1)?.mode !== state.mode) modes.push({ mode: state.mode, at: time })
    perch.feathers.drawn.forEach((drawn, index) => {
      if (!drawn) return
      const shape = drawn.shape
      let feather = feathers.find((each) => each.shape === shape && each.index === index)
      if (!feather) {
        feather = { index, shape, frames: [], shed: { time, mode: state.mode, since: state.since, ruffle: state.ruffle, eagle: perch.parts } }
        feathers.push(feather)
      }
      feather.frames.push({ time, at: placeOf(drawn), opacity: drawn.opacity, transform: drawn.transform, fill: drawn.fill })
    })
  }
  return { modes, feathers, perch }
}

describe.each(PAGES)('the feathers it shakes loose: %s', (_, page) => {
  const metre = metreOf(page)
  const runs = [1, 2, 3].flatMap((seed) => [visit(page, { seed }), visit(page, { seed, fishing: false })])

  it('are a few, shed as it shakes itself on the letter, from its body', () => {
    let shed = 0
    for (const { feathers } of runs) {
      shed += feathers.length > 0 ? 1 : 0
      expect(feathers.length).toBeLessThanOrEqual(4)
      if (feathers.length) expect(feathers.length).toBeGreaterThanOrEqual(2)
      for (const { shed: when, frames } of feathers) {
        expect(when.mode).toBe('PERCHED')
        expect(when.since).toBeGreaterThanOrEqual(when.ruffle)
        expect(when.since).toBeLessThanOrEqual(when.ruffle + 0.9)
        // It comes away from the eagle as it is drawn then.
        const eagle = pointsOf(when.eagle)
        const [x, y] = frames[0].at
        const xs = eagle.map(([px]) => px)
        const ys = eagle.map(([, py]) => py)
        expect(x).toBeGreaterThan(Math.min(...xs))
        expect(x).toBeLessThan(Math.max(...xs))
        expect(y).toBeGreaterThan(Math.min(...ys))
        expect(y).toBeLessThan(Math.max(...ys))
        expect(frames[0].opacity).toBeLessThan(0.3)
      }
    }
    // With a trout on its way it always shakes itself before it looks for it, so always sheds some.
    expect(shed).toBeGreaterThanOrEqual(3)
  })

  it('fall slowly and smoothly, swinging from side to side, and fade from sight below the letter', () => {
    for (const { feathers } of runs) {
      for (const { frames } of feathers) {
        expect(JSON.stringify(frames)).not.toMatch(/NaN|Infinity/)
        let ways = 0
        let way = 0
        for (let i = 1; i < frames.length; i += 1) {
          const [x0, y0] = frames[i - 1].at
          const [x1, y1] = frames[i].at
          const dt = frames[i].time - frames[i - 1].time
          // Never a jump; never dropping faster than a feather falls.
          expect(Math.hypot(x1 - x0, y1 - y0) / metre / dt).toBeLessThan(1.1)
          if (frames[i].time - frames[0].time > 1) expect((y1 - y0) / metre / dt).toBeLessThan(0.8)
          expect(Math.abs(frames[i].opacity - frames[i - 1].opacity)).toBeLessThan(0.25)
          const now = Math.sign(x1 - x0)
          if (now && way && now !== way) ways += 1
          if (now) way = now
        }
        expect(ways).toBeGreaterThanOrEqual(2)
        // Down past the letter, at a feather's pace, and gone gradually: never more than faintly there at the last.
        const first = frames[0]
        const last = frames.at(-1)
        const fell = (last.at[1] - first.at[1]) / metre
        const took = last.time - first.time
        expect(fell).toBeGreaterThan(0.9)
        expect(fell / took).toBeGreaterThan(0.2)
        expect(fell / took).toBeLessThan(0.6)
        expect(took).toBeLessThan(9.5)
        expect(last.opacity).toBeLessThan(0.08)
        expect(Math.max(...frames.map(({ opacity }) => opacity))).toBeGreaterThan(0.95)
      }
    }
  })

  it('turn and catch the light as they fall', () => {
    for (const { feathers } of runs) {
      for (const { frames } of feathers) {
        expect(new Set(frames.map(({ transform }) => transform.split(' ').slice(0, 4).join(' '))).size).toBeGreaterThan(frames.length * 0.8)
        expect(new Set(frames.map(({ fill }) => fill)).size).toBeGreaterThan(3)
      }
    }
  })

  it('leave all else the eagle does as it was', () => {
    // The same visits, the feathers left be: the eagle does all it did, at the same moments.
    expect(visit(page, { seed: 1, falling: false }).modes).toEqual(runs[0].modes)
    expect(visit(page, { seed: 2, fishing: false, falling: false }).modes).toEqual(runs[3].modes)
  }, 60000)
})
