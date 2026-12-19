/**
 * The colours of the Weddings scene's people and setting in 3D: the drawing's
 * own (weddingSketch.css, its light theme), by the names the drawing gives
 * them (weddingFigures.js C), so each person wears in 3D what they wear in
 * the drawing. By moonlight the 3D view keeps them and changes only its light
 * (weddingLight.js), as moonlight does. A test holds them to the stylesheet.
 */
import { Color } from 'three'

export const PALETTE = {
  ink: '#2b2622',
  skin: '#edd2bb',
  gown: '#fefcf7',
  veil: '#fffefb',
  suit: '#56595e',
  grey: '#bcbfc0',
  sage: '#b4c1a7',
  hat: '#817971',
  green: '#90a27c',
  blush: '#f0cdc6',
  rose: '#dcb2ad',
  navy: '#5d677d',
  dusty: '#afc1d1',
  mustard: '#dbb76b',
  burgundy: '#945961',
  beige: '#d4c4a9',
  olive: '#9d9d71',
  cream: '#f1e9d8',
  phone: '#4c4f54',
  'hair-dark': '#554a42',
  'hair-brown': '#856754',
  'hair-blond': '#dac18f',
  'hair-red': '#bf7055',
  'hair-grey': '#c2bfb7',
  wood: '#a28366',
  chair: '#fff',
  glass: '#f6eeda',
  meadow: '#9aa66c',
  runner: '#f3ede2',
  'petal-line': '#c98a82',
  petal: '#e9aca4',
  'petal-white': '#fffaf5',
  'flame-core': '#fff7df',
  'mote-core': '#fff8e6',
}

/**
 * The drawing's washes are pale, as watercolour on paper is; as the colour of
 * cloth, skin and hair in the light of a real day, each is taken a little
 * deeper (`depth`: how much of the way to its own colour at full strength),
 * keeping its hue, so each person is still who the drawing shows.
 */
const DEPTH = { hair: 0.42, cloth: 0.16, skin: 0.1, none: 0 }

const scratch = new Color()

/** A colour of the palette (a name, or a hair colour's name, `hair`), as a linear Color, deepened as a `kind` of stuff. */
export function colourOf(name, kind = 'cloth', target = new Color()) {
  const hex = PALETTE[name] ?? PALETTE[`hair-${name}`]
  if (!hex) throw new Error(`No colour named ${name}`)
  target.set(hex)
  const depth = DEPTH[kind] ?? 0
  if (depth) {
    // Deeper, in the colour's own hue: as if more of the pigment were laid on.
    scratch.copy(target)
    const hsl = {}
    scratch.getHSL(hsl)
    target.setHSL(hsl.h, Math.min(1, hsl.s * (1 + depth * 0.6)), hsl.l * (1 - depth * 0.55))
  }
  return target
}
