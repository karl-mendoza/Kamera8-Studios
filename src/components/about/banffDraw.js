/**
 * Writing the living figures of the Banff sketch into their drawings, frame
 * by frame: not through React, and only what has changed. The shapes the page
 * redraws carry names (`data-part`).
 */
import { drawnDuck } from './banffDucks'
import { FEATHER_SHAPES } from './banffFeathers'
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

/* ── loose feathers ──────────────────────────────────────────────────────── */

/** How strongly a feather's pencil line shows: as the eagle's own in the drawing, none beside the eagle in three dimensions. */
const PENCIL = { drawn: '0.55', solid: '0' }

/**
 * The feathers the eagle has shaken loose, over the page (LooseFeathers in SketchFeathers.jsx), as
 * banffFeathers.js has them now (`drawn`): each shaped as it came away, placed, turned and lit. Beside the
 * eagle the 3D view draws (`solid`), without the drawing's pencil line.
 */
export function drawFeathers(figure, { drawn }, solid) {
  const shown = drawn.some(Boolean)
  if (figure.shown !== shown) {
    figure.node.style.visibility = shown ? 'visible' : 'hidden'
    figure.shown = shown
  }
  if (!shown) return
  drawn.forEach((feather, index) => {
    const name = `feather${index}`
    write(figure.parts[name], 'display', feather ? 'inline' : 'none')
    if (!feather) return
    for (const shape of FEATHER_SHAPES) write(figure.parts[`${name}-${shape}`], 'd', feather.shape[shape])
    write(figure.parts[name], 'transform', feather.transform)
    write(figure.parts[name], 'opacity', feather.opacity)
    write(figure.parts[`${name}-vane`], 'fill', feather.fill)
    write(figure.parts[`${name}-vane`], 'stroke-opacity', solid ? PENCIL.solid : PENCIL.drawn)
  })
}

/* ── ducks ───────────────────────────────────────────────────────────────── */

/** How many rings each duck's water has to draw them in (SketchDuck in BanffSketch.jsx). */
const DUCK_RINGS = 4

/**
 * The pair of mallards on the river (SketchDuck in BanffSketch.jsx), as their paddling has them now, startled or
 * not (banffDucks.js): the two moved along the river together, as a share of the drawing's `width`, and each one's
 * parts posed and drawn as drawnDuck has them. `figure.looks` is what the drawing has for each (drawnDuck).
 */
export function drawDucks(figure, paddling, width) {
  const ducks = figure.looks.map((look) => paddling.duck(look.index, 48 * look.scale))
  const at = `translate3d(${((ducks[0].base / width) * 100).toFixed(3)}%, 0, 0)`
  if (figure.at !== at) {
    figure.node.style.transform = at
    figure.at = at
  }
  ducks.forEach((duck, i) => {
    const look = figure.looks[i]
    const drawn = drawnDuck(duck, look, paddling.time)
    const part = (name = '') => figure.parts[`duck${look.index}${name}`]
    write(part(), 'transform', drawn.shift)
    write(part('-turn'), 'transform', drawn.turn)
    write(part('-wake'), 'opacity', drawn.wake)
    write(part('-mirror'), 'transform', drawn.mirror)
    write(part('-mirror'), 'opacity', drawn.mirrored)
    write(part('-flight'), 'transform', drawn.flight)
    write(part('-rock'), 'transform', drawn.rock)
    drawn.shapes.forEach((d, k) => {
      write(part(`-shape${k}`), 'd', d)
      // Its wing as it lies folded on its side, while it is.
      if (look.shapes[k].wing) write(part(`-shape${k}`), 'opacity', drawn.folded)
    })
    write(part('-belly'), 'opacity', drawn.belly)
    write(part('-feet'), 'opacity', drawn.feet?.opacity ?? '0')
    if (drawn.feet) {
      write(part('-legs'), 'd', drawn.feet.legs)
      write(part('-webs'), 'd', drawn.feet.webs)
    }
    const { wings } = drawn
    write(part('-farWing'), 'display', wings ? 'inline' : 'none')
    write(part('-nearWing'), 'display', wings ? 'inline' : 'none')
    if (wings) {
      write(part('-far'), 'd', wings.far)
      write(part('-far'), 'fill', wings.farFill)
      write(part('-farLine'), 'd', wings.farLine)
      write(part('-arm'), 'd', wings.arm)
      write(part('-arm'), 'fill', wings.armFill)
      write(part('-hand'), 'd', wings.hand)
      write(part('-hand'), 'fill', wings.handFill)
      write(part('-line'), 'd', wings.line)
      write(part('-speculum'), 'd', wings.speculum)
      write(part('-speculum'), 'opacity', wings.specular)
    }
    for (let r = 0; r < DUCK_RINGS; r += 1) {
      const one = drawn.rings[r]
      write(part(`-ring${r}`), 'opacity', one ? one.opacity : '0')
      if (!one) continue
      write(part(`-ringDark${r}`), 'd', one.d)
      write(part(`-ringLight${r}`), 'd', one.light)
    }
    write(part('-foam'), 'opacity', drawn.foam?.opacity ?? '0')
    if (drawn.foam) write(part('-foam'), 'd', drawn.foam.d)
    ;['back', 'front'].forEach((side, s) => {
      const drops = drawn.drops?.[s]
      const shown = Boolean(drops && (drops.heavy || drops.fine))
      write(part(`-${side}`), 'display', shown ? 'inline' : 'none')
      if (!shown) return
      for (const kind of ['heavy', 'fine']) {
        write(part(`-${side}-${kind}`), 'd', drops[kind])
        write(part(`-${side}-${kind}Edge`), 'd', drops[kind])
      }
    })
  })
}
