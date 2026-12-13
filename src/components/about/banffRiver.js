/**
 * The river of the Banff sketch, living: its water (banffWater.js), the trout
 * in it (banffSchool.js), where it lies on the page, and how the picture is
 * framed. The sketch stands at the foot of its section, so on many screens
 * the river is just below the window; while the eagle hunts there, the
 * picture is raised, gently, as a camera tilts down, until the water by the
 * eagle's quarry is in view, and afterwards let down again to where it was.
 */
import { ease } from './banffRig'
import { VIEW_W } from './banffScene'
import { createSchool } from './banffSchool'
import { createWater } from './banffWater'

/** The stretch of the drawing the river is in, and all that lives on it and in it. */
export const RIVER_BOX = { x: 0, y: 880, w: VIEW_W, h: 220 }
/** Where the quarry is taken: open water, between the couple's reflection and the bridge's. */
const MARK = { x: 1320, y: 985 }
/** How much of the water past the mark is to be in view. */
const ROOM = 52
/** How far the picture may be raised, beside the height of what is in view: past that, the river is too far off. */
const MOST = 0.5
/** How long the camera takes to tilt down, and to come back. */
const DOWN = 0.95
const BACK = 1.3
const NO_MIRROR = { d: '', opacity: 0 }

/**
 * `place` (see landingPlace in banffPage.js) says where the drawing is in the
 * layer over the page: `left` and `top` of it and `scale`, page pixels to one
 * of its units. Each frame: `settle(dt, place, screen, drift)` first (`drift`
 * is how far the river's plane is moved by the pointer), then `at` gives
 * places on the river in the layer's pixels. `raised` is how far the picture
 * is raised now; set `looking` to have the water in view. Then `update(dt,
 * shown)`: what is in and on the river is drawn only while any of it is in
 * view (see `shown`).
 */
export function createRiver(rand = Math.random) {
  const river = {
    school: createSchool(rand),
    water: createWater(rand),
    mark: MARK,
    /** Whether it may be fished now: not while the scene's 3D view looks at it from elsewhere than the drawing's own view. */
    open: true,
    looking: false,
    raised: 0,
    speed: {},
    left: 0,
    top: 0,
    scale: 1,
  }

  /** How far the picture is to be raised for the water by the mark to be in view. */
  const wanted = (place, screen) => Math.max(0, place.top + (MARK.y + ROOM) * place.scale - screen.bottom)

  return Object.assign(river, {
    /** Whether the river can be in view, with what is in view of the page now. */
    reachable(place, screen) {
      if (!place || !river.open) return false
      const x = place.left + MARK.x * place.scale
      const y = place.top + MARK.y * place.scale - wanted(place, screen)
      const across = screen.right - screen.left
      return x > screen.left + across * 0.2 && x < screen.right - across * 0.12 && y > screen.top + 120 && wanted(place, screen) < (screen.bottom - screen.top) * MOST
    },
    /** Whether it is in view by now. */
    settled: (place, screen) => river.looking && Math.abs(river.raised - wanted(place, screen)) < Math.max(5, 0.06 * wanted(place, screen)),
    settle(dt, place, screen, drift) {
      const want = river.looking ? Math.min(wanted(place, screen), (screen.bottom - screen.top) * MOST) : 0
      if (want !== river.raised) {
        ease(river, 'raised', want, river.looking ? DOWN : BACK, dt)
        // Settled, to within a fraction of a pixel.
        if (Math.abs(river.raised - want) < 0.4 && Math.abs(river.speed.raised) < 2) {
          river.raised = want
          river.speed.raised = 0
        }
      }
      river.left = place.left + drift.x
      river.top = place.top + drift.y - river.raised
      river.scale = place.scale
    },
    at: ({ x, y }) => [river.left + x * river.scale, river.top + y * river.scale],
    /** A point of the layer, in the drawing's units. */
    from: ([x, y]) => [(x - river.left) / river.scale, (y - river.top) / river.scale],
    /** Whether any of the river is in view (`screen`, as for `settle`). */
    shown: (screen) => river.top + RIVER_BOX.y * river.scale < screen.bottom && river.top + (RIVER_BOX.y + RIVER_BOX.h) * river.scale > screen.top,
    update(dt, shown = true) {
      // Small on the screen, the trout's scales are not drawn.
      river.school.fine = river.scale > 0.45
      river.school.scale = river.scale
      river.school.update(dt, shown)
      river.water.update(dt, shown)
      // Whatever flies low over the water this frame is reflected in it (reflectIn in banffHunt.js).
      river.water.mirror = NO_MIRROR
    },
  })
}
