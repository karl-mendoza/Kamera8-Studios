import { render } from '@testing-library/react'
import { createRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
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
