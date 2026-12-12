// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { COUPLE_AT, DUCKS, FLOCKS } from '../banffScene'
import { project } from './frame'
import { heightAt } from './land'
import { BIRD_FLOCKS, COUPLE, deerAt, FOOTBRIDGE, MALLARDS, metresAt, SUN } from './layout'

const near = (actual, expected, within = 0.5) => {
  expect(Math.abs(actual[0] - expected[0])).toBeLessThan(within)
  expect(Math.abs(actual[1] - expected[1])).toBeLessThan(within)
}

describe('where things stand in the 3D scene', () => {
  it('puts the bride and groom where the drawing has them, on the land, he to her right', () => {
    near(project(COUPLE.her), [COUPLE_AT.x, COUPLE_AT.y])
    near(project(COUPLE.his), [COUPLE_AT.x + 17.3 * COUPLE_AT.scale, COUPLE_AT.y])
    // On the land, to within a centimetre or two.
    expect(Math.abs(COUPLE.her[1] - Math.max(0, heightAt(COUPLE.her[0], COUPLE.her[2])))).toBeLessThan(0.02)
    expect(COUPLE.his[0]).toBeGreaterThan(COUPLE.her[0])
    // Life-sized: her figure (about 50 of the drawing's units at her scale) is a woman's height there.
    const tall = metresAt(50 * COUPLE_AT.scale, -COUPLE.her[2])
    expect(tall).toBeGreaterThan(1.4)
    expect(tall).toBeLessThan(1.9)
  })

  it('sets the deer’s bank along the drawing’s ground line, receding to the right', () => {
    for (const x of [-150, 0, 330, 815]) near(project(deerAt(x)), [x, 899])
    expect(deerAt(815)[2]).toBeLessThan(deerAt(0)[2])
  })

  it('lays the footbridge’s near side along the drawing’s, nearer at its left end', () => {
    const start = FOOTBRIDGE.at(0)
    const end = FOOTBRIDGE.at(1)
    expect(end.z).toBeLessThan(start.z)
    expect(start.rail).toBeGreaterThan(start.deck)
    expect(FOOTBRIDGE.length).toBeGreaterThan(20)
    expect(FOOTBRIDGE.away[1]).toBeLessThan(0)
  })

  it('floats the mallards on the water where the drawing has them', () => {
    MALLARDS.pair.forEach(({ at }, index) => {
      expect(at[1]).toBeCloseTo(0, 9)
      near(project(at), [DUCKS.pair[index].x, DUCKS.pair[index].y])
    })
    expect(MALLARDS.swim).toBeGreaterThan(0)
  })

  it('flies each flock where the drawing has it, far off and high', () => {
    BIRD_FLOCKS.forEach(({ leader, members, span }, index) => {
      near(project(leader), [FLOCKS[index].x, FLOCKS[index].y])
      expect(leader[1]).toBeGreaterThan(20)
      expect(members).toHaveLength(FLOCKS[index].members.length)
      expect(span).toBeGreaterThan(0.3)
    })
  })

  it('puts the low sun behind us on the left', () => {
    expect(Math.hypot(...SUN)).toBeCloseTo(1, 9)
    expect(SUN[0]).toBeLessThan(0)
    expect(SUN[1]).toBeGreaterThan(0)
    expect(SUN[2]).toBeGreaterThan(0)
  })
})
