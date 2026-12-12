// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSchool, stillSchool, TROUT_COUNT } from './banffSchool'
import { createWater } from './banffWater'

/** The same random numbers every time, from a seed (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const MARK = { x: 1320, y: 985 }
const run = (thing, seconds, each = () => {}) => {
  for (let i = 0; i < seconds * 30; i += 1) {
    thing.update(1 / 30)
    each()
  }
}

describe('the trout', () => {
  it('swim about their stretch of the river, and stay in it', () => {
    const school = createSchool(seeded(4))
    let wandered = 0
    run(school, 60, () => {
      for (const trout of school.members) {
        expect(trout.x).toBeGreaterThan(900)
        expect(trout.x).toBeLessThan(1950)
        expect(trout.y).toBeGreaterThan(940)
        expect(trout.y).toBeLessThan(1040)
      }
      wandered += school.members.filter(({ turning }) => Math.abs(turning) > 0.2).length
    })
    expect(wandered).toBeGreaterThan(0)
    expect(school.drawn).toHaveLength(TROUT_COUNT)
    expect(JSON.stringify(school.drawn)).not.toMatch(/NaN|Infinity/)
  })

  it('send one to the mark when it is called, and it waits there', () => {
    const school = createSchool(seeded(5))
    school.call(MARK)
    let ready = null
    run(school, 12, () => {
      if (ready === null && school.ready) ready = { ...school.quarry }
    })
    expect(ready).not.toBeNull()
    expect(Math.abs(ready.y - MARK.y)).toBeLessThan(12)
    expect(Math.abs(ready.x - MARK.x)).toBeLessThan(140)
  })

  it('dart away as one is taken, and another comes in its place, called if it was', () => {
    const school = createSchool(seeded(6))
    school.call(MARK)
    run(school, 10)
    school.rise()
    run(school, 1)
    const taken = school.take()
    expect(taken.size).toBeGreaterThan(40)
    school.update(1 / 30)
    expect(school.drawn[0]).toBeNull()
    expect(school.members.slice(1).every(({ mode }) => mode === 'fleeing')).toBe(true)
    // Called again while there is none to come.
    school.call(MARK)
    let back = false
    run(school, 25, () => {
      back ||= school.ready
    })
    expect(school.drawn[0]).not.toBeNull()
    expect(back).toBe(true)
  })

  it('are drawn still where nothing moves', () => {
    const still = stillSchool()
    expect(still).toHaveLength(TROUT_COUNT)
    for (const trout of still) expect(trout.parts.body).toMatch(/^M/)
    expect(JSON.stringify(still)).not.toMatch(/NaN|Infinity/)
  })
})

describe('the water', () => {
  it('is thrown up where it is struck, rings out, and falls still again', () => {
    const water = createWater(seeded(8))
    water.strike({ x: 1320, y: 985, way: 200 })
    let sheets = 0
    let drops = 0
    run(water, 0.5, () => {
      sheets = Math.max(sheets, water.spray.filter(({ sheet }) => sheet).length)
      drops = Math.max(drops, water.spray.filter(({ fine, heavy }) => fine || heavy).length)
    })
    expect(sheets).toBe(2)
    expect(drops).toBe(2)
    expect(water.foam.opacity).toBeGreaterThan(0)
    expect(water.mist.opacity).toBeGreaterThan(0)
    expect(water.rings.filter(({ opacity }) => opacity > 0).length).toBeGreaterThan(1)
    run(water, 5)
    expect(water.stirred()).toBe(false)
    expect(water.thrown()).toBe(false)
    expect(water.spray.every(({ sheet, fine, heavy }) => !sheet && !fine && !heavy)).toBe(true)
    expect(water.foam.opacity).toBe(0)
    expect(water.mist.opacity).toBe(0)
    expect(water.rings.every(({ opacity }) => opacity === 0)).toBe(true)
  })

  it('takes drips from above, each falling to the water', () => {
    const water = createWater(seeded(9))
    water.drip({ x: 1400, y: 991, high: 80, vx: 30 })
    expect(water.thrown()).toBe(true)
    run(water, 1.5)
    expect(water.thrown()).toBe(false)
  })
})
