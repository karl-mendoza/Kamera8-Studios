import { LOOSE_FEATHERS } from './banffFeathers'
import { DARK } from './banffScene'

/** The pale down about a feather's base, and its shaft: the pale of the page, warmed by the brown of the plumage. */
const DOWN = 'color-mix(in srgb, var(--sk-pale), var(--sk-plume-top) 28%)'
const SHAFT = 'color-mix(in srgb, var(--sk-pale), var(--sk-plume-top) 42%)'

const EACH = Array.from({ length: LOOSE_FEATHERS }, (_, index) => index)

/**
 * The feathers the eagle shakes loose on the title, over the page, in front of
 * the eagle (whether the drawing's or the 3D view's) and the title: out of
 * sight until it sheds them. Each is shaped as it comes away, and placed,
 * turned and lit frame by frame (drawFeathers in banffDraw.js), in its own
 * units; its lines keep their weight on screen however it is turned.
 */
export function LooseFeathers({ ref }) {
  return (
    <svg ref={ref} className="absolute inset-0 z-[1] size-full overflow-visible" style={{ visibility: 'hidden' }} aria-hidden="true" focusable="false">
      {EACH.map((index) => (
        <g key={index} data-part={`feather${index}`} display="none">
          <path
            data-part={`feather${index}-vane`}
            stroke={DARK}
            strokeOpacity="0"
            strokeWidth="1"
            strokeLinejoin="round"
            paintOrder="stroke"
            vectorEffect="non-scaling-stroke"
          />
          <path data-part={`feather${index}-tip`} fill="var(--sk-plume-under)" fillOpacity="0.45" />
          <path
            data-part={`feather${index}-barbs`}
            fill="none"
            stroke="var(--sk-plume-under)"
            strokeOpacity="0.55"
            strokeWidth="0.35"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path data-part={`feather${index}-down`} fill={DOWN} fillOpacity="0.9" />
          <path
            data-part={`feather${index}-wisps`}
            fill="none"
            stroke={DOWN}
            strokeOpacity="0.75"
            strokeWidth="0.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path data-part={`feather${index}-shaft`} fill="none" stroke={SHAFT} strokeWidth="0.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </svg>
  )
}
