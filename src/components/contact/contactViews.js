import { FRAME } from './lake/paddling'

export const contactViews = {
  front: { label: 'Front', target: [0, 0, 0], distance: 105, rise: Math.asin(FRAME.slope) * 180 / Math.PI, turn: 0, zoom: 1 },
  // Turned to look left, where the drawing's land goes on: the forest and the peaks end at its right edge.
  iso: { label: 'Iso', target: [1, 1, 4], distance: 85, rise: 20, turn: 28, zoom: 1.4 },
  side: { label: 'Side', target: [2, 1, 5], distance: 80, rise: 13, turn: 54, zoom: 1.55 },
  top: { label: 'Top', target: [1, 0, 4], distance: 90, rise: 66, turn: -6, zoom: 1.35 },
}

export const contactViewOptions = Object.entries(contactViews).map(([name, { label }]) => ({ name, label }))
export const contactLimits = {
  // Only a little right of the front view: the land is made only as far as the drawing's right edge.
  polar: [Math.PI / 18, Math.PI * 0.49], azimuth: [-0.12, 1.22],
  distance: [65, 120], zoom: [0.85, 3.5],
  target: { x: [-14, 14], y: [0, 8], z: [-8, 16] }, clearance: 1,
}
export const lakeHeight = () => 0
