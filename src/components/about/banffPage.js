/**
 * The Banff sketch and the page it is on: what of the page is in view, where
 * the drawing lies on it, the letter of the page's title the eagle lands on,
 * and drawing the eagle there, with its catch and the water it throws up.
 */
import { drawSpray, drawTroutIn, px, write } from './banffDraw'
import { VIEW_W } from './banffScene'

/* ── the letter ──────────────────────────────────────────────────────────── */

/** How tall letters are drawn (in pixels) to see where their ink is. */
const CLOSE_UP = 480
/** How far to either side of the letter's middle the eagle's feet come, beside the letter's height. */
const FOOTING = 0.1
/** The letters looked at so far, by font. */
const inked = new Map()

/**
 * The shape of a letter, all in ems, from where it is begun on its line:
 * `middle` of its ink and its `top` there, where the eagle stands (letters
 * are seldom flat on top: the arms of a T rise a little to their ends), how
 * tall it is (`cap`), and how far the font reaches above its line (`ascent`).
 */
function inkOf(glyph, { family, weight, style }) {
  const key = [glyph, family, weight, style].join('|')
  if (inked.has(key)) return inked.get(key)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  const font = `${style} ${weight} ${CLOSE_UP}px ${family}`
  context.font = font
  const size = context.measureText(glyph)
  if (!(size.fontBoundingBoxAscent > 0) || !(size.actualBoundingBoxAscent > 0)) return null
  const margin = 4
  const left = Math.ceil(size.actualBoundingBoxLeft) + margin
  const line = Math.ceil(size.actualBoundingBoxAscent) + margin
  canvas.width = left + Math.ceil(size.actualBoundingBoxRight) + margin
  canvas.height = line + margin
  // Setting its size cleared the canvas, and its font.
  context.font = font
  context.fillText(glyph, left, line)
  const middle = Math.round(left + (size.actualBoundingBoxRight - size.actualBoundingBoxLeft) / 2)
  const reach = Math.max(1, Math.round(size.actualBoundingBoxAscent * FOOTING))
  const { data, width, height } = context.getImageData(middle - reach, 0, reach * 2, canvas.height)
  let row = 0
  const solid = (y) => {
    for (let x = 0; x < width; x += 1) if (data[(y * width + x) * 4 + 3] > 127) return true
    return false
  }
  while (row < height && !solid(row)) row += 1
  const ink = {
    middle: (middle - left) / CLOSE_UP,
    top: (row < height ? line - row : size.actualBoundingBoxAscent) / CLOSE_UP,
    cap: size.actualBoundingBoxAscent / CLOSE_UP,
    ascent: size.fontBoundingBoxAscent / CLOSE_UP,
  }
  inked.set(key, ink)
  return ink
}

/** The last word of an element's text: the text node it is in, and from where to where. */
function lastWord(element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let last = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = node.data.trimEnd().length
    if (end > 0) last = { node, start: node.data.slice(0, end).search(/\S+$/), end }
  }
  return last
}

/** Where a stretch of text is drawn. */
function boxOf(node, start, end) {
  const range = document.createRange()
  if (typeof range.getBoundingClientRect !== 'function') return null
  range.setStart(node, start)
  range.setEnd(node, end)
  const box = range.getBoundingClientRect()
  return box.width > 0 ? box : null
}

/* ── the page ────────────────────────────────────────────────────────────── */

/** What of the page is in view, in pixels from the corner of `layer`: below the site's navigation, which the page keeps clear of by `nav`, its own padding. */
export function screenIn(layer, nav = 0) {
  return screenAt(anchorOf(layer), nav, viewportNow())
}

/** How far the page is scrolled, and how tall the screen is, now. */
const viewportNow = () => ({ x: window.scrollX, y: window.scrollY, height: window.innerHeight })

/**
 * The page's scroll and the screen's height, kept up to date as the browser
 * tells of them (`look` to ask again): to be read every frame, which asking
 * the browser itself would not do, as it may first lay the page out.
 */
export function followViewport() {
  const viewport = viewportNow()
  const look = () => Object.assign(viewport, viewportNow())
  window.addEventListener('scroll', look, { passive: true })
  window.addEventListener('resize', look, { passive: true })
  return {
    viewport,
    look,
    stop() {
      window.removeEventListener('scroll', look)
      window.removeEventListener('resize', look)
    },
  }
}

/**
 * Where `layer` lies in the page, so that what of it is in view can be told
 * every frame (screenAt): its corner as it would be with the page scrolled to
 * the top, and the width of the screen. To be found again whenever anything
 * may have moved.
 */
export function anchorOf(layer) {
  const corner = layer.getBoundingClientRect()
  return { left: corner.left + window.scrollX, top: corner.top + window.scrollY, width: document.documentElement.clientWidth }
}

/** What of a layer is in view, as screenIn has it: from its `anchor` (anchorOf) and the `viewport` (followViewport). */
export function screenAt(anchor, nav, viewport) {
  const left = anchor.left - viewport.x
  const top = anchor.top - viewport.y
  return { left: -left, top: nav - top, right: anchor.width - left, bottom: viewport.height - top }
}

/**
 * Where the drawing (its `stage`) is, likewise: `left` and `top` of it, as
 * it lies when it is not raised (see banffRiver.js): on the foot of the
 * sketch (banffSketch.css), wherever the picture is now; and its `scale`,
 * pixels to one of its units.
 */
export function drawingIn(layer, stage) {
  const corner = layer.getBoundingClientRect()
  const box = stage.getBoundingClientRect()
  const foot = stage.parentElement.getBoundingClientRect().bottom
  return { left: box.left - corner.left, top: foot - box.height - corner.top, scale: box.width / VIEW_W }
}

/**
 * Where the eagle can land on the page: the top of the last letter of its
 * title, found afresh from how the browser has laid it out, so it is right at
 * any size of screen. In pixels from the corner of `layer`, as banffPerch.js
 * wants it: the `spot`, the `screen` (what is in view, below the
 * navigation, which the page keeps clear of by `nav`), and the box of the
 * page's `text` (marked `data-art-clear`), if there is one. `word` is the
 * word the letter ends, as it is set. Null where that cannot be told.
 */
export function landingPlace(title, layer) {
  if (!title || !layer) return null
  const last = lastWord(title)
  const word = last && boxOf(last.node, last.start, last.end)
  const letter = last && boxOf(last.node, last.end - 1, last.end)
  if (!word || !letter) return null
  const set = getComputedStyle(title)
  const size = parseFloat(set.fontSize)
  const font = { family: set.fontFamily, weight: set.fontWeight, style: set.fontStyle }
  const spelled = last.node.data.slice(last.start, last.end)
  const text = set.textTransform === 'uppercase' ? spelled.toUpperCase() : spelled
  const ink = inkOf(text.at(-1), font)
  if (!ink) return null
  const corner = layer.getBoundingClientRect()
  // The letter's box begins at the top of the font, so far above the line it stands on.
  const line = letter.top - corner.top + ink.ascent * size
  // The page keeps clear of the navigation by its own padding.
  const nav = parseFloat(getComputedStyle(layer.parentElement).paddingTop) || 0
  const clear = title.closest('section')?.querySelector('[data-art-clear]')?.getBoundingClientRect()
  return {
    spot: { x: letter.left - corner.left + ink.middle * size, y: line - ink.top * size, cap: ink.cap * size },
    screen: screenIn(layer, nav),
    nav,
    text: clear?.width > 0 ? { left: clear.left - corner.left, top: clear.top - corner.top, right: clear.right - corner.left, bottom: clear.bottom - corner.top } : null,
    word: { text, x: word.left - corner.left, y: line, size, spacing: set.letterSpacing, ...font },
  }
}

/* ── the eagle there ─────────────────────────────────────────────────────── */

/**
 * Draw the eagle over the page (see PageEagle in BanffSketch.jsx): its parts,
 * and, while it stands on the letter, the word before whatever of it hangs
 * down behind, so the title can always be read; its feet excepted: they close
 * over the letter's edge. As it hunts, the trout it has caught (`held`), and
 * the water it throws up from the `river`, which falls back after it has gone.
 */
export function drawOnPage(figure, { visible, parts, standing, line, held = null }, page, river = null) {
  const thrown = Boolean(river?.water.thrown())
  const shown = visible || thrown
  if (figure.shown !== shown) {
    figure.node.style.visibility = shown ? 'visible' : 'hidden'
    figure.shown = shown
  }
  if (!shown) return
  if (river) drawSpray(figure.parts, river)
  write(figure.parts.bird, 'display', visible ? 'inline' : 'none')
  if (!visible) return
  drawTroutIn(figure.parts, 'held', held)
  const { bird, cover, word } = figure.parts
  const { spot, word: set } = page
  if (standing > 0 && set) {
    // The mask reaches as far round the letter as the bird's wings can.
    const around = spot.cap * 2.6
    write(cover, 'x', px(spot.x - around))
    write(cover, 'y', px(spot.y - around))
    write(cover, 'width', px(around * 2))
    write(cover, 'height', px(around * 2))
    if (word.text !== set.text) word.node.textContent = word.text = set.text
    write(word, 'x', px(set.x))
    write(word, 'y', px(set.y))
    write(word, 'font-size', px(set.size))
    write(word, 'font-family', set.family)
    write(word, 'font-weight', set.weight)
    write(word, 'font-style', set.style)
    write(word, 'letter-spacing', set.spacing)
    write(word, 'opacity', px(standing))
    const feet = parts.filter((part) => part.foot)
    for (const index of [0, 1]) write(figure.parts[`cover${index}`], 'd', feet[index]?.d ?? '')
  }
  write(bird, 'mask', standing > 0 && set ? 'url(#sk-perch)' : 'none')
  const weigh = (weight) => px(Math.max(0.45, weight * (line / 0.0095)))
  parts.forEach((part, index) => {
    const shape = figure.parts[`eagle${index}`]
    const shade = figure.parts[`eagleShade${index}`]
    const detail = figure.parts[`eagleDetail${index}`]
    write(shape, 'd', part.d)
    write(shape, 'fill', part.fill)
    write(shape, 'stroke-width', px(line))
    write(shade, 'd', part.shade ?? '')
    if (part.shade) write(shade, 'fill-opacity', part.shadeOpacity)
    write(detail, 'd', part.detail)
    if (part.detail) {
      write(detail, 'stroke-opacity', part.detailOpacity)
      write(detail, 'stroke-width', weigh(part.weight))
    }
  })
}
