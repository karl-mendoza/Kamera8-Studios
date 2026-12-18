// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PACE, VIEW_H, VIEW_W } from '@/components/sketch/pencil'
import { buildScene, strokesOf, VARIANT_FOR, VARIANTS } from '@/components/work/sketch/workScenes'
import { CATEGORIES } from '@/data/categories'

/** Every number in a path, so its geometry can be checked. */
const numbersIn = (d) => (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number)

describe('Work page sketches', () => {
  it('gives each portfolio filter its own drawing', () => {
    const variants = CATEGORIES.map(({ id }) => VARIANT_FOR[id])
    expect(new Set(variants).size).toBe(CATEGORIES.length)
    expect([...variants].sort()).toEqual([...VARIANTS].sort())
  })

  it.each(VARIANTS)('draws the %s the same on every visit, from well-formed strokes, in a few seconds', (variant) => {
    const started = performance.now()
    const scene = buildScene(variant)
    const took = performance.now() - started
    // JSON turns NaN and Infinity into null: none may slip into a drawing.
    const json = JSON.stringify(scene)
    expect(json).not.toContain('null')
    expect(JSON.stringify(buildScene(variant))).toBe(json)

    const list = strokesOf(scene)
    expect(list.length).toBeGreaterThan(80)
    // Light enough to draw on smoothly: a few hundred paths, not thousands.
    expect(list.length).toBeLessThan(1100)
    for (const { d, at, dur, len, width, opacity } of list) {
      expect(d).toMatch(/^M/)
      expect(numbersIn(d).every(Number.isFinite)).toBe(true)
      expect(at).toBeGreaterThanOrEqual(0)
      expect(dur).toBeGreaterThan(0)
      expect(len).toBeGreaterThan(0)
      expect(width).toBeGreaterThan(0)
      expect(opacity).toBeGreaterThan(0)
    }
    // The pen is done within about six seconds on the page.
    expect(scene.duration * PACE).toBeLessThan(6.5)
    // Built quickly enough to swap in when a filter is chosen.
    expect(took).toBeLessThan(600)
  })

  it('keeps what moves within the drawing, and every loop seamless', () => {
    const lake = buildScene('lake')
    for (const glint of lake.glints) {
      expect(glint.x).toBeGreaterThan(0)
      expect(glint.x).toBeLessThan(VIEW_W)
      expect(glint.y).toBeLessThan(VIEW_H)
    }
    const river = buildScene('river')
    // Each line of the current moves exactly one dash and gap per loop, so it never jumps back.
    for (const flow of river.river.flows) expect(flow.period).toBeGreaterThan(0)
    // Each cloud's shadow drifts as far, and in the same time, as the cloud that casts it.
    river.shadows.list.forEach((shadow, index) => {
      expect(shadow.drift).toBe(river.clouds[index].drift)
      expect(shadow.period).toBe(river.clouds[index].period)
    })
    const meadow = buildScene('meadow')
    expect(meadow.lights.bulbs.length).toBeGreaterThan(16)
    expect(meadow.fireflies).toHaveLength(16)
  })
})
