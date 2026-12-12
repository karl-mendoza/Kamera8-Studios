import { EYE, PUPIL } from './banffFishModel'
import { RIVER_BOX } from './banffRiver'
import { DARK } from './banffScene'
import { TROUT_COUNT } from './banffSchool'
import { RINGS, wavesAt } from './banffWater'

/** The living river is drawn in its own box of the drawing (RIVER_BOX): only so much is drawn again as it moves. */
const VIEW_BOX = `${RIVER_BOX.x} ${RIVER_BOX.y} ${RIVER_BOX.w} ${RIVER_BOX.h}`

const FIN = 'var(--sk-trout-fin)'
const BACK = 'var(--sk-trout-back)'
const SPOT = 'var(--sk-trout-spot)'
const GLEAM = 'var(--sk-gleam)'
/** The shapes a trout is drawn with, one over another: a fill, and a pencil line so heavy (`line`, its strength; `weight`, beside the weight of its outline). */
const TROUT = [
  { name: 'fins', fill: FIN, opacity: 0.85, line: 0.55, weight: 0.8 },
  { name: 'rays', line: 0.35, weight: 0.5 },
  // Its outline lies under its fill: only the outer half shows.
  { name: 'body', fill: 'var(--sk-trout-side)', line: 0.75, weight: 2, under: true },
  { name: 'belly', fill: 'var(--sk-trout-belly)', opacity: 0.85 },
  { name: 'flush', fill: 'var(--sk-trout-flush)', opacity: 0.42 },
  { name: 'back', fill: BACK, opacity: 0.6 },
  { name: 'ridge', fill: BACK, opacity: 0.6 },
  { name: 'scales', line: 0.2, weight: 0.4 },
  { name: 'spots', line: 0.8, dot: 0.0165, stroke: SPOT },
  { name: 'specks', line: 0.75, dot: 0.0105, stroke: SPOT },
  { name: 'marks', line: 0.6, weight: 0.7 },
  { name: 'lateral', line: 0.25, weight: 0.5 },
  { name: 'paddles', fill: FIN, opacity: 0.9, line: 0.55, weight: 0.8 },
  { name: 'paddleRays', line: 0.35, weight: 0.5 },
]

/**
 * A trout, as the page draws it (drawTroutIn in banffDraw.js); `drawn` is how
 * it is drawn to begin with, if at all. How thick its lines and spots are
 * follows its length, `--len` (banffSketch.css). Out of the water it is `wet`:
 * light lies along its skin, not bent over it by the ripples.
 */
export function Trout({ name, drawn = null, wet = false }) {
  return (
    <g data-part={name} display={drawn ? 'inline' : 'none'} opacity={drawn?.opacity} strokeLinecap="round" strokeLinejoin="round" style={{ '--len': drawn ? Math.round(drawn.size) : 60 }}>
      {TROUT.map(({ name: shape, fill, opacity, line, weight, dot, stroke = DARK, under }) => (
        <path
          key={shape}
          data-part={`${name}-${shape}`}
          d={drawn?.parts[shape]}
          className={dot ? 'sk-trout-spot' : line ? 'sk-trout-line' : undefined}
          fill={fill ?? 'none'}
          fillOpacity={opacity}
          stroke={line ? stroke : undefined}
          strokeOpacity={line}
          paintOrder={under ? 'stroke' : undefined}
          style={line ? { '--w': dot ?? weight } : undefined}
        />
      ))}
      <path data-part={`${name}-light`} d={drawn?.light} className="sk-trout-spot" fill="none" stroke={GLEAM} strokeOpacity={wet ? 0.6 : 0.28} style={{ '--w': wet ? 0.009 : 0.02 }} />
      <g data-part={`${name}-eye`} transform={drawn?.parts.eye ? `translate(${drawn.parts.eye.join(' ')})` : 'scale(0)'}>
        <circle data-part={`${name}-iris`} r={drawn ? drawn.size * EYE : 0} fill="var(--sk-trout-iris)" stroke={DARK} strokeOpacity="0.7" className="sk-trout-line" style={{ '--w': 0.5 }} />
        <circle data-part={`${name}-pupil`} r={drawn ? drawn.size * PUPIL : 0} fill="var(--sk-trout-spot)" />
      </g>
    </g>
  )
}

const EACH_RING = Array.from({ length: RINGS }, (_, index) => index)
/** The trout nearest the surface, the eagle's quarry, is drawn over the others. */
const EACH_TROUT = Array.from({ length: TROUT_COUNT }, (_, index) => TROUT_COUNT - 1 - index)
const [WAVES_DARK, WAVES_LIGHT] = wavesAt(0)

/** A line on the water: it keeps its weight on screen like the drawing's others. */
function Line({ width, ...path }) {
  return <path className="sk-line" fill="none" strokeLinecap="round" strokeWidth={width} style={{ '--w': width }} {...path} />
}

/**
 * The river, living: the trout in it over their shadows on its bed, small
 * waves, the eagle's reflection, and the rings and foam where it is touched.
 * The page redraws it (drawRiver in banffDraw.js); `trout` is how they are
 * drawn to begin with, if at all.
 */
export function SketchRiver({ ref, trout = null }) {
  return (
    <svg ref={ref} viewBox={VIEW_BOX} className="sk-plane-near absolute inset-0 size-full" aria-hidden="true" focusable="false">
      {EACH_TROUT.map((index) => {
        const shadow = trout?.[index]?.shadow
        return <path key={index} data-part={`shadow${index}`} d={shadow?.d} transform={shadow ? `translate(${shadow.x} ${shadow.y})` : undefined} opacity={shadow?.opacity ?? 0} fill={DARK} />
      })}
      {EACH_TROUT.map((index) => (
        <Trout key={index} name={`trout${index}`} drawn={trout?.[index]} />
      ))}
      <Line data-part="wavesDark" d={WAVES_DARK} stroke="var(--sk-ink)" strokeOpacity="0.3" width={0.8} />
      <Line data-part="wavesLight" d={WAVES_LIGHT} stroke={GLEAM} strokeOpacity="0.8" width={1} />
      <path data-part="mirror" opacity="0" fill="none" stroke="var(--sk-plume-body)" strokeWidth="1.7" />
      <path data-part="foam" opacity="0" fill="var(--sk-spray)" />
      {EACH_RING.map((index) => (
        <g key={index} data-part={`ring${index}`} opacity="0">
          <Line data-part={`ringDark${index}`} stroke="var(--sk-ripple)" width={1.1} />
          <Line data-part={`ringLight${index}`} stroke={GLEAM} width={1.2} />
        </g>
      ))}
    </svg>
  )
}

/** Water thrown up as the eagle strikes: tongues of it, and drops, pale with a darker edge. The page draws it (drawSpray in banffDraw.js). */
export function Spray({ name }) {
  return (
    <g data-part={name} display="none" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path data-part={`${name}-sheet`} fill="var(--sk-spray)" stroke="var(--sk-spray-edge)" strokeOpacity="0.75" strokeWidth="0.7" />
      {['heavy', 'fine'].map((kind) => (
        <g key={kind}>
          <path data-part={`${name}-${kind}Edge`} stroke="var(--sk-spray-edge)" strokeOpacity="0.6" />
          <path data-part={`${name}-${kind}`} stroke="var(--sk-spray)" />
        </g>
      ))}
    </g>
  )
}

/** The veil of fine spray that hangs over the splash a moment. */
export function Mist() {
  return (
    <>
      <radialGradient id="sk-mist-veil">
        <stop offset="0" stopColor="var(--sk-spray)" />
        <stop offset="0.55" stopColor="var(--sk-spray)" stopOpacity="0.5" />
        <stop offset="1" stopColor="var(--sk-spray)" stopOpacity="0" />
      </radialGradient>
      <circle data-part="mist" r="1" opacity="0" fill="url(#sk-mist-veil)" />
    </>
  )
}
