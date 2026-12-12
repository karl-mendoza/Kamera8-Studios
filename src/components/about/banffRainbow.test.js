// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { CLOUD_TOP } from './banffPhoto'
import { ANTISOLAR, bowStops, PRIMARY, REACH, ring, SECONDARY, SPECTRUM, SWEEP } from './banffRainbow'
import { fromPhoto, RIDGE, VIEW_W } from './banffScene'

const at = (r, degrees) => {
  const angle = (degrees * Math.PI) / 180
  return { x: ANTISOLAR.x + r * Math.cos(angle), y: ANTISOLAR.y - r * Math.sin(angle) }
}

/** The height of a line of points at `x`, or nothing where the line does not reach. */
const heightOn = (line, x) => {
  const after = line.findIndex(([px]) => px >= x)
  if (after < 1) return Infinity
  const [x0, y0] = line[after - 1]
  const [x1, y1] = line[after]
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}
const BANK = CLOUD_TOP.y.map((y, index) => fromPhoto([CLOUD_TOP.x + index * CLOUD_TOP.step, y]))
/** The skyline at `x` in the drawing: the top of the range, or of the cloud bank resting on it. */
const skyline = (x) => Math.min(heightOn(RIDGE, x), heightOn(BANK, x))

const BOWS = { primary: PRIMARY, secondary: SECONDARY }

describe('the rainbow', () => {
  it('stands as a rainbow does: the second bow at 51° where the first is at 42°, wider and outside it', () => {
    expect(SECONDARY.r / PRIMARY.r).toBeCloseTo(51 / 42, 2)
    expect(SECONDARY.band).toBeGreaterThan(PRIMARY.band)
    expect(SECONDARY.r - SECONDARY.band / 2).toBeGreaterThan(PRIMARY.r + PRIMARY.band / 2)
    expect(REACH).toBeGreaterThan(SECONDARY.r + SECONDARY.band / 2)
  })

  it('stands opposite the morning sun, its centre to the right and below the horizon', () => {
    expect(ANTISOLAR.x).toBeGreaterThan(VIEW_W / 2)
    expect(ANTISOLAR.y).toBeGreaterThan(1100)
  })

  it('draws each band as a closed part of a ring, every number in it a number', () => {
    for (const { r, band } of Object.values(BOWS)) {
      const path = ring(r - band, r + band)
      expect(path).toMatch(/^M[^A]+A[^A]+L[^A]+A[^A]+Z$/)
      const numbers = path.match(/-?[\d.]+(e-?\d+)?/g).map(Number)
      expect(numbers.every(Number.isFinite)).toBe(true)
    }
  })

  it.each(Object.entries(BOWS))('rises, in the %s bow, from behind the range and its clouds', (_, { r, band }) => {
    for (const edge of [r - band, r + band]) {
      const foot = at(edge, SWEEP.from)
      expect(foot.y).toBeGreaterThan(skyline(foot.x) + 40)
    }
    // ...and shows above them before it fades.
    const seen = Array.from({ length: SWEEP.from - SWEEP.to }, (_, i) => at(r, SWEEP.from - i)).filter(
      ({ x, y }) => x < VIEW_W && y < skyline(x),
    )
    expect(seen.length).toBeGreaterThan(10)
  })

  it.each(Object.entries(BOWS))('has faded out, in the %s bow, before its band ends', (_, { r, band, fade }) => {
    expect(fade.from).toBeGreaterThan(fade.to)
    for (const edge of [r - band, r + band]) {
      const end = at(edge, SWEEP.to)
      expect(end.y < fade.to || end.x > VIEW_W).toBe(true)
    }
  })

  it('runs violet to red outward in the bow, and red to violet in the second', () => {
    const names = (stops) => stops.slice(1, -1).map(([, name]) => name)
    const inward = SPECTRUM.map(([name]) => name)
    expect(inward[0]).toBe('violet')
    expect(inward.at(-1)).toBe('red')
    expect(names(bowStops(PRIMARY, REACH))).toEqual(inward)
    expect(names(bowStops(SECONDARY, REACH, true))).toEqual([...inward].reverse())
  })

  it('melts into the sky at both edges of each band, within the gradient', () => {
    for (const [bow, reversed] of [
      [PRIMARY, false],
      [SECONDARY, true],
    ]) {
      const stops = bowStops(bow, REACH, reversed)
      const offsets = stops.map(([offset]) => offset)
      expect(offsets.every((offset, i) => i === 0 || offset > offsets[i - 1])).toBe(true)
      expect(offsets[0]).toBeGreaterThan(0)
      expect(offsets.at(-1)).toBeLessThanOrEqual(1)
      expect(stops[0][2]).toBe(0)
      expect(stops.at(-1)[2]).toBe(0)
      expect(stops.slice(1, -1).every(([, , strength]) => strength > 0 && strength < 1)).toBe(true)
    }
  })
})
