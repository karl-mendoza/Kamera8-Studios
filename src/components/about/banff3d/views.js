/**
 * The 3D Banff scene's camera views. FRONT is the drawing's own view: from
 * the eye on the river, straight ahead, through the drawing's lens, so the
 * scene falls exactly where the drawing is. The others look at the same
 * place, the bride and groom and the footbridge, from above and the sides.
 *
 * Each is an orbit about a point: how far the camera is from it, how far
 * round (`turn`, degrees: 0 straight on, negative from the left) and how high
 * (`rise`, degrees above level). Angles in three's terms: `polar` from
 * straight up, `azimuth` about the vertical from straight toward us.
 */
import { EYE } from './frame'

const DEG = Math.PI / 180

/** The views, in the order the controls list them. */
export const VIEW_NAMES = ['front', 'iso', 'side', 'top']

export const VIEWS = {
  front: { target: [0, EYE, -36], distance: 36, turn: 0, rise: 0, label: 'Front' },
  // Not much higher than this, or the peaks leave the top of the frame.
  iso: { target: [10, 2.5, -44], distance: 74, turn: -32, rise: 7.5, label: 'Iso' },
  side: { target: [12, 2.5, -46], distance: 72, turn: 62, rise: 7, label: 'Side' },
  top: { target: [10, 0, -44], distance: 175, turn: -10, rise: 58, label: 'Top' },
}

/** A view's orbit in three's terms. */
export function orbitOf(view) {
  return { target: view.target, distance: view.distance, polar: (90 - view.rise) * DEG, azimuth: view.turn * DEG }
}

/** Where the camera is for an orbit. */
export function cameraAt({ target, distance, polar, azimuth }) {
  const across = distance * Math.sin(polar)
  return [target[0] + across * Math.sin(azimuth), target[1] + distance * Math.cos(polar), target[2] + across * Math.cos(azimuth)]
}

/** How far the camera may go, so the scene always makes sense: never under the land, behind the mountains or round the back. */
export const LIMITS = {
  polar: [12 * DEG, 90 * DEG],
  azimuth: [-82 * DEG, 82 * DEG],
  distance: [7, 420],
  target: { x: [-160, 220], y: [0, 60], z: [-320, 0] },
  /** The least height above the land or the water, in metres. */
  clearance: 1.2,
}

/** Eased in and out, as a camera move should be. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Between two orbits, `t` of the way: distance on a log scale, so zooming feels even. */
export function blendOrbits(a, b, t) {
  const mix = (x, y) => x + (y - x) * t
  return {
    target: a.target.map((value, i) => mix(value, b.target[i])),
    distance: Math.exp(mix(Math.log(a.distance), Math.log(b.distance))),
    polar: mix(a.polar, b.polar),
    azimuth: mix(a.azimuth, b.azimuth),
  }
}
