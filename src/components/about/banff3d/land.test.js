// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FAR_RIDGE, FOOTHILLS, RIDGE } from '../banffScene'
import { AHEAD, FOCAL, project } from './frame'
import { farLand, heightAt, intoWater } from './land'
import { COUPLE, MALLARDS } from './layout'

/** y of an outline at x, between its points; null off it. */
function outlineAt(points, x) {
  if (x < points[0][0] || x > points[points.length - 1][0]) return null
  const index = points.findIndex(([px]) => px >= x)
  if (index <= 0) return points[0][1]
  const [x0, y0] = points[index - 1]
  const [x1, y1] = points[index]
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}

/** The drawing’s skyline at x: the highest of its ranges’ outlines there. */
const drawn = (x) => Math.min(...[RIDGE, FAR_RIDGE, FOOTHILLS].map((outline) => outlineAt(outline, x) ?? Infinity))

/** The 3D land’s skyline at x, seen from the front: the highest it rises anywhere along that line of sight. */
function seen(x) {
  let highest = Infinity
  for (let depth = 1500; depth < 17000; depth *= 1.004) {
    const across = ((x - AHEAD) / FOCAL) * depth
    highest = Math.min(highest, project([across, heightAt(across, -depth), -depth])[1])
  }
  return highest
}

describe('the 3D scene’s land', () => {
  it('rises, seen from the front, to the drawing’s skyline and no higher, all the way across', () => {
    for (let x = 40; x <= 2360; x += 80) expect(Math.abs(seen(x) - drawn(x))).toBeLessThan(1.5)
  })

  it('lies under the water where the river runs and stands above it on the banks', () => {
    // The bride stands on the point at the water's edge, the river a step in front of her; the mallards float over its deep middle.
    const [x, , z] = COUPLE.her
    expect(intoWater(x, z).depth).toBeLessThan(0)
    expect(intoWater(x, z).depth).toBeGreaterThan(-1)
    expect(intoWater(x, z + 1).depth).toBeGreaterThan(0)
    const [dx, , dz] = MALLARDS.pair[0].at
    expect(heightAt(dx, dz)).toBeLessThan(-1)
    // The deer's bank, further back, is dry.
    expect(heightAt(-18, -27.5)).toBeGreaterThan(0)
  })

  it('builds the mountains as one mesh with sound numbers, the photo’s say easing out toward its edges', () => {
    // A photo whose tones stop at x = 1400 in the drawing.
    const land = farLand(0.5, (x) => (x < 1400 ? 0.3 : -1))
    expect(land.positions.every(Number.isFinite)).toBe(true)
    expect(land.indices.reduce((most, index) => Math.max(most, index), 0)).toBeLessThan(land.positions.length / 3)
    expect(land.photo.length).toBe(land.tones.length)
    let full = 0
    let easing = 0
    land.photo.forEach((say, i) => {
      expect(say).toBeGreaterThanOrEqual(0)
      expect(say).toBeLessThanOrEqual(1)
      // Wherever the photo has a say, there is a tone for it.
      if (say > 0) expect(land.tones[i]).toBeGreaterThanOrEqual(0)
      if (say === 1) full += 1
      else if (say > 0) easing += 1
    })
    // Well inside its tones it has its full say; toward their edge, less.
    expect(full).toBeGreaterThan(0)
    expect(easing).toBeGreaterThan(0)
  })
})
