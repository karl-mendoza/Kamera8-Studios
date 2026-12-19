// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildWedding, SPRUCES } from '../components/weddings/weddingScene'
import { gridGeometry, peakFace } from '../components/weddings/scene3d/weddingLand'
import { tuftsOf } from '../components/weddings/scene3d/weddingGrass'
import { SUNS } from '../components/weddings/scene3d/weddingLight'
import { spruceTree } from '../components/weddings/scene3d/weddingSpruce'

const scene = buildWedding()

describe('the Weddings scene’s land in 3D', () => {
  it('stands the peak’s face as one: its streaks of light end with their bed, not running down it bed after bed', () => {
    const face = peakFace(scene.land, { detail: 1 })
    const normal = gridGeometry(face.columns.length - 1, face.rows, face.positions).getAttribute('normal')
    const sun = SUNS.celebration
    const width = face.rows + 1
    // The light across the face at height y (below the summit block), less its broad change across.
    const lightAt = (y) => {
      const light = []
      face.columns.forEach(([x, top], c) => {
        if (x < 1640 || x > 2300) return
        const i = c * width + Math.round(((y - top) / (778 - top)) * face.rows)
        light.push(Math.max(0, normal.getX(i) * sun.x + normal.getY(i) * sun.y + normal.getZ(i) * sun.z))
      })
      return light.map((v, k) => {
        const near = light.slice(Math.max(0, k - 12), k + 13)
        return v - near.reduce((s, n) => s + n, 0) / near.length
      })
    }
    const correlation = (a, b) => {
      const dot = (p, q) => p.reduce((s, v, k) => s + v * q[k], 0)
      return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b))
    }
    let carried = 0
    let count = 0
    for (let y = 360; y <= 560; y += 25) {
      carried += correlation(lightAt(y), lightAt(y + 50))
      count += 1
    }
    // Fluted from foot to summit, the same streaks carried a bed down at about 0.8.
    expect(carried / count).toBeLessThan(0.6)
  })

  it('grows the drawing’s grass: a tuft for each it draws, where it draws it', () => {
    const tufts = tuftsOf(scene)
    const left = tufts.filter(({ x }) => x < 900)
    const right = tufts.filter(({ x }) => x >= 900)
    // All 50 on the left; on the right, the 110 drawn less those it leaves out of the aisle.
    expect(left).toHaveLength(50)
    expect(right.length).toBeGreaterThan(60)
    expect(right.length).toBeLessThanOrEqual(110)
    for (const { y, size } of right) {
      expect(y).toBeGreaterThanOrEqual(996)
      expect(size).toBeGreaterThan(0)
      expect(size).toBeLessThanOrEqual(22 * 1.1 * 1.2)
    }
  })

  it('grows each tall spruce within the drawing’s outline: bough upon bough to its tip, its foot bare', () => {
    for (const [index, tree] of SPRUCES.entries()) {
      const aspect = tree.width / tree.height
      const position = spruceTree({ seed: 71 + index * 13, aspect }).boughs.getAttribute('position')
      let lowest = Infinity
      let highest = -Infinity
      let widest = 0
      for (let i = 0; i < position.count; i += 1) {
        lowest = Math.min(lowest, position.getY(i))
        highest = Math.max(highest, position.getY(i))
        widest = Math.max(widest, Math.hypot(position.getX(i), position.getZ(i)))
      }
      expect(lowest).toBeGreaterThan(0.02)
      expect(highest).toBeGreaterThan(0.97)
      expect(highest).toBeLessThanOrEqual(1)
      // Its longest boughs as long as the drawing's (half its width, at most 1.1 of that), the sprays' spread besides.
      expect(widest).toBeGreaterThan(aspect * 0.45)
      expect(widest).toBeLessThan(aspect * 0.62)
    }
  })
})
