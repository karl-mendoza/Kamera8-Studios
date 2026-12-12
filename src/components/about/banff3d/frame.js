/**
 * The Banff sketch seen in three dimensions: the camera the pencil drawing is
 * seen through, so that the 3D scene, seen from the front, falls where the
 * drawing is. Everything in the 3D scene is placed by it.
 *
 * The drawing (2400 × 1100 units, banffScene.js) is a view from an eye 1.7 m
 * above the river, looking level across it: straight ahead is the middle of
 * the drawing, at the height of the horizon. A unit of the drawing seen at a
 * depth of FOCAL metres is a metre; some 31 units are a degree, as the
 * rainbow is drawn (banffRainbow.js), so the drawing spans 68° across.
 *
 * The world is in metres, as three.js has it: x to the right, y up, z toward
 * the viewer, the eye at (0, EYE, 0) and the water at y = 0. `depth` is how
 * far ahead a point is (−z).
 */
import { VIEW_W } from '../banffScene'

export const FOCAL = 1776
/** The horizon's height in the drawing, and straight ahead across it. */
export const HORIZON = 820
export const AHEAD = VIEW_W / 2
/** How high the eye is above the water (metres). */
export const EYE = 1.7

/** Where a point of the drawing is in the world, seen `depth` metres ahead. */
export function unproject([x, y], depth) {
  return [((x - AHEAD) / FOCAL) * depth, EYE + ((HORIZON - y) / FOCAL) * depth, -depth]
}

/** Where a point of the drawing lies on level ground `level` metres above the water; null at or above the horizon. */
export function onGround([x, y], level = 0) {
  if (y <= HORIZON) return null
  return unproject([x, y], (FOCAL * (EYE - level)) / (y - HORIZON))
}

/** Where a point of the world is in the drawing, seen from the front. */
export function project([x, y, z]) {
  const depth = -z
  return [AHEAD + (x / depth) * FOCAL, HORIZON - ((y - EYE) / depth) * FOCAL]
}

/**
 * The lens: the full frame it covers is centred on straight ahead, from the
 * drawing's left to right and from its top down as far again below the
 * horizon. The canvas shows part of that frame (see viewOffset).
 */
export const FRAME = { width: VIEW_W, height: 2 * HORIZON }
/** The lens's field of view from top to bottom of the full frame, in degrees. */
export const FOV = (2 * Math.atan(HORIZON / FOCAL) * 180) / Math.PI

/**
 * How the canvas frames the lens: `scale` canvas pixels to a unit of the
 * drawing, and the pixel (`x`, `y`) where straight ahead falls. Seen from the
 * front, the scene then falls exactly where the drawing is shown at that
 * scale with its horizon there.
 */
export function framingOf(stage) {
  const scale = stage.width / VIEW_W
  return { scale, x: stage.left + AHEAD * scale, y: stage.top + HORIZON * scale }
}

/** The arguments to three's PerspectiveCamera.setViewOffset for a framing, on a canvas `width` × `height` pixels. */
export function viewOffset({ scale, x, y }, width, height) {
  return {
    fullWidth: FRAME.width * scale,
    fullHeight: FRAME.height * scale,
    x: AHEAD * scale - x,
    y: HORIZON * scale - y,
    width,
    height,
  }
}
