import { ARBOUR_Z, CAMERA } from './weddingScene'

export const weddingViews = {
  front: { label: 'Front', target: [0, CAMERA.eye, -ARBOUR_Z], distance: ARBOUR_Z, turn: 0, rise: 0 },
  // Turned to look left, where the drawing's land goes on; the peak and the forest end just past its right edge.
  iso: { label: 'Iso', target: [0, 1.35, -11], distance: 14, turn: 32, rise: 17 },
  side: { label: 'Side', target: [0, 1.35, -11], distance: 13, turn: 65, rise: 10 },
  top: { label: 'Top', target: [0, 0, -10.5], distance: 19, turn: 0, rise: 72 },
}

export const weddingViewOptions = Object.entries(weddingViews).map(([name, { label }]) => ({ name, label }))

export const weddingLimits = {
  // Never turned right of the front view: the land is made only a little past the drawing's right edge.
  polar: [Math.PI / 18, Math.PI / 2], azimuth: [-0.02, 1.47], distance: [3, 33],
  target: { x: [-5, 5], y: [0, 3], z: [-18, -4] }, clearance: 0.7,
}

export const meadowHeight = () => 0
