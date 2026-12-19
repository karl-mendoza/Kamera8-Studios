// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PACE, VIEW_H, VIEW_W } from '@/components/sketch/pencil'
import { buildWedding, DEPTHS, HOLD, MOMENTS, momentStrokes, strokesOf, TIMING } from '@/components/weddings/weddingScene'

/** Every number in a path, so its geometry can be checked. */
const numbersIn = (d) => (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number)
const endOf = (list) => Math.max(...list.map((item) => item.at + item.dur))

const started = performance.now()
const scene = buildWedding()
const took = performance.now() - started
const json = JSON.stringify(scene)

/** Each stroke well formed: a path of finite numbers, drawn from a time, for a while, at a weight. */
function expectWellFormed(list) {
  for (const { d, at, dur, len, width, opacity } of list) {
    expect(d).toMatch(/^M/)
    expect(numbersIn(d).every(Number.isFinite)).toBe(true)
    expect(at).toBeGreaterThanOrEqual(0)
    expect(dur).toBeGreaterThan(0)
    expect(len).toBeGreaterThan(0)
    expect(width).toBeGreaterThan(0)
    expect(opacity).toBeGreaterThan(0)
  }
}

describe('Weddings page sketch', () => {
  it('is drawn the same on every visit, quickly, with nothing undefined in it', () => {
    // JSON turns NaN and Infinity into null, and a path built from them reads NaN: none may slip in.
    expect(json).not.toMatch(/null|NaN|Infinity|undefined/)
    expect(JSON.stringify(buildWedding())).toBe(json)
    expect(took).toBeLessThan(600)
    // Light enough to draw on smoothly: the setting and its three moments together well under a megabyte and a half.
    expect(json.length).toBeLessThan(1_400_000)
  })

  it('sets the landscape, the arbour and the chairs down in a few seconds, from well-formed strokes', () => {
    const list = strokesOf(scene)
    expect(list.length).toBeGreaterThan(300)
    expect(list.length).toBeLessThan(1100)
    expectWellFormed(list)
    // The pen is done with the setting within about four seconds on the page, and the colour washed in.
    expect(endOf(list) * PACE).toBeLessThan(4.5)
    expect(scene.rows).toHaveLength(DEPTHS.length - 1)
    // The rows from the back of the ceremony to the front, as they are painted.
    expect(scene.rows.map((row) => row.Z)).toEqual(DEPTHS.slice(1))
  })

  it('has three moments taking turns, each staying a while and drawn quickly as it comes in', () => {
    expect(Object.keys(scene.moments).sort()).toEqual([...MOMENTS].sort())
    for (const name of MOMENTS) {
      const moment = scene.moments[name]
      expect(HOLD[name]).toBeGreaterThanOrEqual(20)
      const list = momentStrokes(moment)
      expect(list.length).toBeGreaterThan(80)
      expectWellFormed(list)
      // Its people drawn and washed in within a few seconds, so it is a while on show.
      expect(moment.life * PACE).toBeLessThan(3)
      expect(moment.life).toBeGreaterThanOrEqual(endOf(list))
      // Only one moment is on the page at a time, and each is light.
      expect(JSON.stringify(moment).length).toBeLessThan(320_000)
    }
    // The first moment's people come once the setting is mostly drawn.
    expect(TIMING.people).toBeGreaterThan(TIMING.chairs)
  })

  it('stands everyone among the chairs at their depth, so the chairs in front of them hide them', () => {
    for (const name of MOMENTS) {
      for (const figure of scene.moments[name].figures) {
        expect(figure.slot).toBeGreaterThanOrEqual(0)
        expect(figure.slot).toBeLessThanOrEqual(DEPTHS.length)
        // Beyond everything painted before its gap, nearer than what is painted after it.
        if (figure.slot < DEPTHS.length) expect(DEPTHS[figure.slot]).toBeLessThan(figure.Z)
        if (figure.slot > 0) expect(DEPTHS[figure.slot - 1]).toBeGreaterThanOrEqual(figure.Z)
        expect(figure.wash).toBeGreaterThan(figure.end)
      }
    }
  })

  it('gives every moving part a point to turn about, within its own drawing', () => {
    const figures = [scene.arbour, ...MOMENTS.flatMap((name) => scene.moments[name].figures)]
    const parts = figures.flatMap((figure) => figure.parts)
    expect(parts.length).toBeGreaterThan(20)
    for (const part of parts) {
      expect(['wave', 'swish', 'sway', 'pump', 'clap', 'flutter', 'tilt', 'lean']).toContain(part.anim)
      expect(part.p).toBeGreaterThan(0)
      expect(Math.abs(part.a)).toBeGreaterThan(0)
      const [x, y] = part.pivot
      const { box } = part
      expect(x).toBeGreaterThanOrEqual(box.x - 12)
      expect(x).toBeLessThanOrEqual(box.x + box.w + 12)
      expect(y).toBeGreaterThanOrEqual(box.y - 12)
      expect(y).toBeLessThanOrEqual(box.y + box.h + 12)
    }
  })

  it('draws the reference photo as its first moment: the couple celebrating, the guests clapping, petals in the air', () => {
    const { celebration, golden, vows } = scene.moments
    const parts = celebration.figures.flatMap((figure) => figure.parts.map((part) => part.id))
    expect(parts).toEqual(expect.arrayContaining(['bouquet', 'fist', 'veil', 'skirt', 'wave']))
    expect(parts.filter((id) => id.startsWith('clap-')).length).toBeGreaterThanOrEqual(12)
    expect(celebration.petals.length).toBeGreaterThan(20)
    for (const petal of celebration.petals) {
      expect(petal.x).toBeGreaterThan(0)
      expect(petal.x).toBeLessThan(VIEW_W)
      expect(petal.y + petal.fall).toBeLessThan(VIEW_H + 40)
      expect(petal.period).toBeGreaterThan(0)
    }
    // Golden hour: the lanterns along the aisle lit; the vows: the guests seated.
    expect(golden.flames.length).toBeGreaterThanOrEqual(14)
    expect(golden.motes.length).toBeGreaterThan(0)
    expect(vows.figures.length).toBeGreaterThan(20)
  })
})
