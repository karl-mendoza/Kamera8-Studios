import { render } from '@testing-library/react'
import { createRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { contactLimits, contactViews, lakeHeight } from '../../contact/contactViews'
import { FRAME as lakeFrame } from '../../contact/lake/paddling'
import { sceneCamera } from '../../contact/scene3d/contactWorld'
import { weddingCamera } from '../../weddings/scene3d/weddingSpace'
import { weddingViews, weddingLimits, meadowHeight } from '../../weddings/weddingViews'
import { CameraRig } from './CameraRig'
import { cameraAt, orbitOf, VIEW_NAMES, VIEWS } from './views'

// Use the real camera and OrbitControls, driving the frame without a WebGL renderer.
const canvas = vi.hoisted(() => ({}))
vi.mock('@react-three/fiber', () => ({
  useThree: () => canvas,
  useFrame: (frame) => { canvas.frame = frame },
}))

it.each(VIEW_NAMES)('starts at the saved %s camera position and target', (view) => {
  const camera = new PerspectiveCamera()
  const api = createRef()
  const stage = { left: 0, top: 0, width: 1200, height: 550 }
  Object.assign(canvas, { camera, size: stage, gl: { domElement: document.createElement('canvas') }, invalidate: vi.fn() })
  render(<CameraRig api={api} stage={stage} view={view} />)
  canvas.frame(null, 0)

  const expected = new Vector3(...cameraAt(orbitOf(VIEWS[view])))
  const direction = new Vector3(...VIEWS[view].target).sub(expected).normalize()
  expect(camera.position.distanceTo(expected)).toBeLessThan(1e-6)
  expect(camera.getWorldDirection(new Vector3()).distanceTo(direction)).toBeLessThan(1e-6)
  expect(api.current.atFront()).toBe(view === 'front')
})

it('frames the wedding presets, zooms toward the ceremony and restores the drawing camera', () => {
  const camera = weddingCamera()
  const lens = camera.projectionMatrix.clone()
  const api = createRef()
  Object.assign(canvas, { camera, size: { width: 960, height: 440 }, gl: { domElement: document.createElement('canvas') }, invalidate: vi.fn() })
  render(<CameraRig api={api} view="front" views={weddingViews} limits={weddingLimits} groundHeight={meadowHeight} fixedLens still />)
  for (const [name, preset] of Object.entries(weddingViews)) {
    api.current.setView(name)
    canvas.frame(null, 1 / 60)
    const target = new Vector3(...preset.target)
    const start = camera.position.clone()
    expect(start.distanceTo(new Vector3(...cameraAt(orbitOf(preset))))).toBeLessThan(1e-6)
    api.current.zoom(1.35)
    expect(camera.position.distanceTo(target)).toBeCloseTo(preset.distance / 1.35, 5)
    api.current.zoom(1 / 1.35)
    expect(camera.position.distanceTo(start)).toBeLessThan(1e-6)
    api.current.turn(6)
    api.current.recenter()
    canvas.frame(null, 1 / 60)
    expect(camera.position.distanceTo(start)).toBeLessThan(1e-6)
  }
  api.current.toFront(true)
  canvas.frame(null, 1 / 60)
  expect(api.current.atFront()).toBe(true)
  expect(camera.projectionMatrix.equals(lens)).toBe(true)
})

it('keeps the Contact view centered on its target while zooming and restores each preset', () => {
  const camera = sceneCamera()
  const api = createRef()
  Object.assign(canvas, { camera, size: { width: 960, height: 440 }, gl: { domElement: document.createElement('canvas') }, invalidate: vi.fn() })
  render(<CameraRig api={api} view="front" views={contactViews} limits={contactLimits} groundHeight={lakeHeight} fixedLens still />)
  for (const [name, preset] of Object.entries(contactViews)) {
    api.current.setView(name)
    canvas.frame(null, 1 / 60)
    expect(camera.zoom).toBeCloseTo(preset.zoom)
    api.current.zoom(1.35)
    expect(camera.zoom).toBeCloseTo(1.35 * preset.zoom)
    camera.updateMatrixWorld()
    const target = new Vector3(...preset.target).project(camera)
    expect(target.x).toBeCloseTo(2 * lakeFrame.x / lakeFrame.width - 1)
    expect(target.y).toBeCloseTo(1 - 2 * lakeFrame.y / lakeFrame.bottom)
    api.current.recenter()
    canvas.frame(null, 1 / 60)
    expect(camera.zoom).toBeCloseTo(preset.zoom)
  }
  api.current.toFront(true)
  canvas.frame(null, 1 / 60)
  expect(api.current.atFront()).toBe(true)
  expect(camera.zoom).toBe(1)
})
