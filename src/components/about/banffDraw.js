/**
 * Writing the living figures of the Banff sketch into their drawings, frame
 * by frame: not through React, and only what has changed. The shapes the page
 * redraws carry names (`data-part`).
 */
import { EYE, PUPIL } from './banffFishModel'

/** A figure's named parts (`data-part`), each with the values last written to it. */
export const partsOf = (node) =>
  Object.fromEntries([...node.querySelectorAll('[data-part]')].map((part) => [part.dataset.part, { node: part, values: {} }]))

/** Write an attribute of a part, if it changed. */
export function write(part, name, value) {
  if (!part || part.values[name] === value) return
  part.node.setAttribute(name, value)
  part.values[name] = value
}
/** The same for one of its style's custom properties. */
function tell(part, name, value) {
  if (!part || part.values[name] === value) return
  part.node.style.setProperty(name, value)
  part.values[name] = value
}

export const px = (value) => String(Math.round(value * 100) / 100)

/* ── trout ───────────────────────────────────────────────────────────────── */

/** The shapes a trout is drawn with, as banffFishModel.js names them. */
const SHAPES = ['fins', 'rays', 'body', 'belly', 'flush', 'back', 'ridge', 'scales', 'spots', 'specks', 'marks', 'lateral', 'paddles', 'paddleRays']

/** A trout (Trout in SketchRiver.jsx) as it is now: in the water (banffSchool.js), or in the eagle's talons (banffHunt.js); null where there is none. */
export function drawTroutIn(parts, name, trout) {
  const figure = parts[name]
  write(figure, 'display', trout ? 'inline' : 'none')
  if (!figure || !trout) return
  // Its lines and spots are as thick as it is large, and its eye as large.
  const size = Math.round(trout.size)
  tell(figure, '--len', String(size))
  write(parts[`${name}-iris`], 'r', px(size * EYE))
  write(parts[`${name}-pupil`], 'r', px(size * PUPIL))
  write(figure, 'opacity', trout.opacity ?? 1)
  for (const shape of SHAPES) write(parts[`${name}-${shape}`], 'd', trout.parts[shape])
  write(parts[`${name}-light`], 'd', trout.light)
  const { eye } = trout.parts
  write(parts[`${name}-eye`], 'transform', eye ? `translate(${px(eye[0])} ${px(eye[1])})` : 'scale(0)')
}

/* ── the river ───────────────────────────────────────────────────────────── */

/** What lives in the river, and what moves on it (SketchRiver in SketchRiver.jsx). */
export function drawRiver({ parts }, { school, water }) {
  school.drawn.forEach((trout, index) => {
    drawTroutIn(parts, `trout${index}`, trout)
    const shadow = parts[`shadow${index}`]
    write(shadow, 'opacity', trout ? trout.shadow.opacity : 0)
    if (!trout) return
    write(shadow, 'd', trout.shadow.d)
    write(shadow, 'transform', `translate(${px(trout.shadow.x)} ${px(trout.shadow.y)})`)
  })
  write(parts.wavesDark, 'd', water.waves[0])
  write(parts.wavesLight, 'd', water.waves[1])
  for (const name of ['mirror', 'foam']) {
    write(parts[name], 'opacity', water[name].opacity)
    if (water[name].opacity) write(parts[name], 'd', water[name].d)
  }
  water.rings.forEach(({ d, light, opacity }, index) => {
    write(parts[`ring${index}`], 'opacity', opacity)
    if (!opacity) return
    write(parts[`ringDark${index}`], 'd', d)
    write(parts[`ringLight${index}`], 'd', light)
  })
}

/** How thick the drops are drawn, fine and heavy: in the drawing's units, but no thinner than so many pixels; and how far their darker edge shows around them, in pixels. */
const DROPS = { fine: [1.1, 0.8], heavy: [2, 1.3], edge: 0.35 }

/** The water thrown up from the river, over the page, behind the eagle and in front of it (Spray in SketchRiver.jsx). */
export function drawSpray(parts, { water, left, top, scale }) {
  const place = `translate(${px(left)} ${px(top)}) scale(${Math.round(scale * 1e4) / 1e4})`
  water.spray.forEach((spray, index) => {
    const name = `spray${index}`
    const thrown = spray.sheet || spray.fine || spray.heavy
    write(parts[name], 'display', thrown ? 'inline' : 'none')
    if (!thrown) return
    write(parts[name], 'transform', place)
    write(parts[`${name}-sheet`], 'd', spray.sheet)
    write(parts[`${name}-sheet`], 'opacity', spray.opacity)
    for (const kind of ['fine', 'heavy']) {
      const width = Math.max(DROPS[kind][0], DROPS[kind][1] / scale)
      write(parts[`${name}-${kind}`], 'd', spray[kind])
      write(parts[`${name}-${kind}`], 'stroke-width', px(width))
      write(parts[`${name}-${kind}Edge`], 'd', spray[kind])
      write(parts[`${name}-${kind}Edge`], 'stroke-width', px(width + (DROPS.edge * 2) / scale))
    }
  })
  const { x, y, wide, high, opacity } = water.mist
  write(parts.mist, 'opacity', opacity)
  if (!opacity) return
  write(parts.mist, 'transform', `${place} translate(${x} ${y}) scale(${wide} ${high})`)
}
