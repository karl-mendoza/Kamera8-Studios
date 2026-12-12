// @vitest-environment node
import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { EYE, FOV, FRAME, framingOf, HORIZON, onGround, project, unproject, viewOffset } from './frame'

describe('the 3D scene’s lens', () => {
  it('puts a point of the drawing back where the drawing has it, from any depth', () => {
    for (const point of [
      [0, 0],
      [1200, 820],
      [2400, 1100],
      [530, 960],
    ]) {
      for (const depth of [3, 40, 6300]) {
        const [x, y] = project(unproject(point, depth))
        expect(x).toBeCloseTo(point[0], 6)
        expect(y).toBeCloseTo(point[1], 6)
      }
    }
  })

  it('sets what is below the horizon on the ground, and nothing above it', () => {
    expect(onGround([700, HORIZON])).toBeNull()
    expect(onGround([700, 500])).toBeNull()
    const [, y, z] = onGround([700, 962])
    expect(y).toBeCloseTo(0, 9)
    expect(z).toBeLessThan(0)
    expect(onGround([700, 962], 0.5)[1]).toBeCloseTo(0.5, 9)
    // Lower in the drawing is nearer.
    expect(onGround([700, 1060])[2]).toBeGreaterThan(z)
  })

  it('frames the camera so that, from the front, the world falls exactly where the drawing is shown', () => {
    // The drawing shown 1440 px wide, 350 px down a 1440 × 900 canvas, and again offset on a narrower one.
    for (const [stage, width, height] of [
      [{ left: 0, top: 350, width: 1440, height: 660 }, 1440, 900],
      [{ left: -120, top: 210, width: 640, height: 293 }, 390, 844],
    ]) {
      const framing = framingOf(stage)
      const offset = viewOffset(framing, width, height)
      const camera = new PerspectiveCamera(FOV, FRAME.width / FRAME.height, 0.5, 50000)
      camera.position.set(0, EYE, 0)
      camera.setViewOffset(offset.fullWidth, offset.fullHeight, offset.x, offset.y, offset.width, offset.height)
      camera.updateMatrixWorld()
      for (const [x, y] of [
        [0, 0],
        [2400, 1100],
        [1200, 820],
        [1990, 962],
      ]) {
        const seen = new Vector3(...unproject([x, y], 50)).project(camera)
        expect(((seen.x + 1) / 2) * width).toBeCloseTo(stage.left + x * framing.scale, 3)
        expect(((1 - seen.y) / 2) * height).toBeCloseTo(stage.top + y * framing.scale, 3)
      }
    }
  })
})
