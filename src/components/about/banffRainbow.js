/**
 * The rainbow in the Banff sketch: where it stands, how wide it is, and how
 * its colours run.
 *
 * The morning sun is low on the left (the glow in banffSketch.css) and
 * behind us, so a rainbow stands opposite it: about the point straight away
 * from the sun, which lies on the right, below the horizon by as much as the
 * sun is above it (some 20°). The bow is the circle 42° about that point,
 * red outside and violet in, the sky within it a little brighter; a second,
 * fainter bow stands 51° about it, its colours the other way round, and the
 * sky between the two is a little darker. Here, where a degree is some 31 of
 * the drawing's units, only the left of the bows is seen: rising from behind
 * the ridge to the right of the peak, behind the clouds, and fading as it
 * climbs, where the passing shower thins out.
 *
 * Places are in the drawing's own units: x across it, y down it.
 */

/** The point straight away from the sun, about which both bows stand. */
export const ANTISOLAR = { x: 2650, y: 1300 }
/** The sun's small disk in the drawing, clear of the bows and above the left-hand range. */
export const SUN_POSITION = { x: 410, y: 315 }
/** The bow, and the second bow: the middle of each band, how wide it is from its red to its violet, and how high it shows before it has faded out (`fade`: from fully seen at `from` to nothing at `to`). */
export const PRIMARY = { r: 1300, band: 64, fade: { from: 520, to: 70 } }
export const SECONDARY = { r: Math.round((PRIMARY.r * 51) / 42), band: 118, fade: { from: 460, to: 140 } }
/** From where each band begins, low behind the mountains, round to past the top of the drawing (degrees, counterclockwise from the right). */
export const SWEEP = { from: 152, to: 84 }

/** The colours of a bow from its inside out, each with how strongly it shows: violet the faintest, yellow the brightest. */
export const SPECTRUM = [
  ['violet', 0.42],
  ['indigo', 0.52],
  ['blue', 0.62],
  ['green', 0.7],
  ['yellow', 0.82],
  ['orange', 0.8],
  ['red', 0.72],
]

const point = (r, degrees) => {
  const angle = (degrees * Math.PI) / 180
  return `${Math.round((ANTISOLAR.x + r * Math.cos(angle)) * 10) / 10} ${Math.round((ANTISOLAR.y - r * Math.sin(angle)) * 10) / 10}`
}

/** The part of a ring about the antisolar point between two radii, over SWEEP: the shape a band of colour fills. */
export function ring(inner, outer) {
  const { from, to } = SWEEP
  return `M${point(outer, from)}A${outer} ${outer} 0 0 1 ${point(outer, to)}L${point(inner, to)}A${inner} ${inner} 0 0 0 ${point(inner, from)}Z`
}

/**
 * The stops of a bow's colours, as a radial gradient about the antisolar
 * point reaching out to `reach`: each `[offset, colour, opacity]`, the colour
 * a name in SPECTRUM. Soft at both edges, softest inside; `reversed` for the
 * second bow, red inside.
 */
export function bowStops({ r, band }, reach, reversed = false) {
  const colours = reversed ? [...SPECTRUM].reverse() : SPECTRUM
  const at = (across) => Math.round(((r + across * band) / reach) * 1e5) / 1e5
  const [first] = colours[0]
  const [last] = colours[colours.length - 1]
  return [
    [at(-0.82), first, 0],
    ...colours.map(([name, strength], i) => [at(-0.5 + i / (colours.length - 1)), name, strength]),
    [at(0.74), last, 0],
  ]
}

/** How far out the gradient about the antisolar point reaches: just past the outer edge of the second bow. */
export const REACH = SECONDARY.r + SECONDARY.band
