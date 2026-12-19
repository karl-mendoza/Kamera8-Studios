/**
 * The planes of a landscape sketch built as data (sketch/scenery.js): each
 * one's paper, colour washes and pencil lines, painted in order, and the mist
 * that lies between them. The Work page's drawings and the Weddings page's are
 * drawn with them.
 */
import { PAPER } from './pencil'
import { boxStyle, timing } from './sketchFrame'
import { Fade, Plane, Strokes } from './SketchKit'

/**
 * One plane: its paper, colour washes and pencil lines, painted in order. `id` keeps its gradients' ids its own.
 * Items are `paper`, a flat `wash`, a `gradient` wash (`stops`: [offset, colour, opacity], `to`: its direction)
 * and `strokes`.
 */
export function ScenePlane({ plane, id }) {
  return (
    <Plane className={plane.className}>
      {plane.items.map((item, index) => {
        const key = `${id}-${index}`
        if (item.type === 'paper') return <path key={key} d={item.d} fill={PAPER} />
        if (item.type === 'wash') {
          return (
            <Fade key={key} at={item.at} dur={item.dur}>
              <path d={item.d} fill={item.color} fillOpacity={item.opacity} />
            </Fade>
          )
        }
        if (item.type === 'gradient') {
          return (
            <Fade key={key} at={item.at} dur={item.dur}>
              <defs>
                <linearGradient id={key} x1="0" y1="0" x2={item.to[0]} y2={item.to[1]}>
                  {item.stops.map(([offset, color, opacity]) => (
                    <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
                  ))}
                </linearGradient>
              </defs>
              <path d={item.d} fill={`url(#${key})`} />
            </Fade>
          )
        }
        return <Strokes key={key} list={item.list} />
      })}
    </Plane>
  )
}

/** Mist lying in a valley, drifting slowly along it and thinning and thickening as it goes; it comes in at beat `at`. */
export function Mist({ bands, at, dur = 3 }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(at, dur)}>
      {bands.map((band, index) => (
        <div
          key={index}
          className="sk-drift absolute"
          style={{ ...boxStyle({ x: band.x - band.w / 2, y: band.y - band.h / 2, w: band.w, h: band.h }), '--dx': `${(band.drift / band.w) * 100}%`, '--p': `${band.period}s`, '--pd': `${-index * 7}s` }}
        >
          <div className="sk-mist sk-breathe size-full" style={{ '--o1': band.opacity * 0.55, '--o2': band.opacity, '--p': `${band.period * 0.6}s` }} />
        </div>
      ))}
    </div>
  )
}
