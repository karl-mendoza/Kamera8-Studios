/**
 * Each 3D scene's weather by its own measure (Weather3D.jsx WeatherEffects `place`), in its own units: the box of
 * air the rain and snow fall through round the camera (`box` across, high and deep; its middle `ahead` of the
 * camera and `lift` above), how fast they fall (`fall`) and how far the strongest wind carries them sideways
 * (`gust`), each streak's length in seconds of fall (`streak`), each flake's size (`flake`) and swing (`sway`); the
 * deck of cloud (`extent` across and deep, `altitude` from low to high, each billow's `size`, its middle `ahead` of
 * the camera, its drift in the strongest wind `gust`, its `haze`); and where lightning strikes (`distance` off, from
 * `top` down to `bottom`, `width` wide).
 */

/**
 * About's Banff valley: metres, the eye 1.7 m above the meadow, the range some kilometres off. The lens is the
 * drawing's, and wide: snow falls close round the camera, in big flakes, or it is too small to see.
 */
export const BANFF_WEATHER = {
  rain: { box: [40, 22, 40], ahead: 12, lift: 5, fall: 9, gust: 12, streak: 0.045 },
  snow: { box: [18, 10, 18], ahead: 7, lift: 3, fall: 1.1, gust: 4, flake: 0.05, sway: 0.35 },
  deck: { centre: [0, 0, -7000], extent: [20000, 11000], altitude: [1500, 3000], size: [300, 800], ahead: 7000, gust: 40, haze: 0.25 },
  bolt: { distance: 5200, top: 1500, bottom: 0, width: 9 },
}

/**
 * The Weddings meadow: metres, the eye 1.1 m above it, the peak beyond the valley. Its lens is wide (the drawing's),
 * so a flake much past ten metres off is under a pixel: the snow falls close round the camera, in big flakes.
 */
export const WEDDING_WEATHER = {
  rain: { box: [30, 16, 30], ahead: 10, lift: 4, fall: 9, gust: 12, streak: 0.045 },
  snow: { box: [16, 9, 16], ahead: 6, lift: 2.5, fall: 1, gust: 4, flake: 0.05, sway: 0.3 },
  deck: { centre: [0, 0, -6000], extent: [16000, 9000], altitude: [1100, 2400], size: [250, 650], ahead: 6000, gust: 40, haze: 0.3 },
  bolt: { distance: 4200, top: 1100, bottom: 0, width: 7 },
}

/**
 * Contact's lake through its long lens (an orthographic camera about 105 units back, 32 of the drawing's pixels to
 * a unit): sizes on screen stay the same at any distance, so the weather is measured by how it looks.
 */
export const CONTACT_WEATHER = {
  rain: { box: [96, 60, 140], ahead: 95, lift: 8, fall: 26, gust: 30, streak: 0.05 },
  snow: { box: [96, 60, 140], ahead: 95, lift: 8, fall: 3.2, gust: 9, flake: 0.2, sway: 0.8 },
  deck: { centre: [0, 0, -70], extent: [120, 34], altitude: [10, 24], size: [1.6, 3.6], ahead: 175, gust: 0.8, haze: 0.2 },
  bolt: { distance: 128, top: 16, bottom: 0, width: 0.12 },
}
