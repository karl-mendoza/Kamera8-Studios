import { DataTexture, LinearFilter, ShaderMaterial } from 'three'
import { smoothstep } from './noise'
import { NOT_REFLECTED } from './Water'

/**
 * What water thrown up and rings on the river are drawn with in the 3D view, by
 * the splash of the eagle's strike (Splash.jsx) and of the startled ducks
 * (Wildlife.jsx): soft rounds of white and rings, for the strike's; drops and
 * rings as the drawing's pencil draws them, for the ducks'; and what is drawn
 * over the water but never in its reflection, for both.
 */

/** A soft round, for spray and drops: white at its middle, fading out. */
export function softRound(size = 64) {
  const data = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const r = Math.hypot((i + 0.5) / size - 0.5, (j + 0.5) / size - 0.5) * 2
      const at = (j * size + i) * 4
      data.set([255, 255, 255, Math.round(255 * (1 - smoothstep(0.2, 1, r)) ** 1.6)], at)
    }
  }
  return texture(data, size)
}

/** A ring on the water: a bright crest, with a darker trough just inside it. */
export function ringMap(size = 128) {
  const data = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const r = Math.hypot((i + 0.5) / size - 0.5, (j + 0.5) / size - 0.5) * 2
      const crest = smoothstep(0.86, 0.92, r) * (1 - smoothstep(0.94, 1, r))
      const trough = smoothstep(0.72, 0.8, r) * (1 - smoothstep(0.82, 0.88, r))
      const at = (j * size + i) * 4
      const light = crest > trough
      data.set(light ? [255, 255, 255, Math.round(230 * crest)] : [40, 52, 62, Math.round(120 * trough)], at)
    }
  }
  return texture(data, size)
}

/** A drop, round and crisp at its edge: for drops drawn as the drawing's pencil draws them, a colour with a darker edge. */
export function discMap(size = 32) {
  const data = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const r = Math.hypot((i + 0.5) / size - 0.5, (j + 0.5) / size - 0.5) * 2
      data.set([255, 255, 255, Math.round(255 * (1 - smoothstep(0.78, 1, r)))], (j * size + i) * 4)
    }
  }
  return texture(data, size)
}

/** How far out on its plane a pencil ring's line is (of the way to the plane's edge): room round it for the line's width. */
export const RING_OUT = 0.7

/**
 * A ring on the water as the drawing's pencil draws one (banffWater.js `ring`): a line in the ripple's colour, broken
 * at its sides, and the light along its near and far a little inside it, each line as wide on screen (`dark`,
 * `light`: the canvas's pixels) however far off it is and however flat it lies. Drawn on a plane lying on the water,
 * the line `outer` of the way out to the plane's edge (RING_OUT), the light `inner`; the colours are shared, live.
 */
export function pencilRing(ripple, gleam) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ripple: { value: ripple },
      gleam: { value: gleam },
      outer: { value: RING_OUT },
      inner: { value: RING_OUT },
      dark: { value: 1 },
      light: { value: 1 },
      opacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 ripple;
      uniform vec3 gleam;
      uniform float outer;
      uniform float inner;
      uniform float dark;
      uniform float light;
      uniform float opacity;
      varying vec2 vAt;
      // How much a line \`width\` pixels wide, round at \`radius\`, covers here.
      float line(float r, float radius, float width) {
        return 1.0 - smoothstep(0.5 * width - 0.5, 0.5 * width + 0.5, abs(r - radius) / max(fwidth(r), 1e-6));
      }
      float within(float angle, float from, float to) {
        return step(from, angle) * step(angle, to);
      }
      void main() {
        float r = length(vAt);
        // Degrees round from the right, the nearest point at 90, as the drawing's.
        float angle = degrees(atan(-vAt.y, vAt.x));
        angle += angle < 0.0 ? 360.0 : 0.0;
        float drawn = within(angle, 9.0, 86.0) + within(angle, 95.0, 170.0) + within(angle, 194.0, 262.0) + within(angle, 270.0, 349.0);
        float lit = within(angle, 28.0, 152.0) + within(angle, 206.0, 330.0);
        // The light over the line, as the drawing lays it.
        float shine = line(r, inner, light) * lit;
        float ink = line(r, outer, dark) * drawn * (1.0 - shine);
        float cover = ink + shine;
        if (cover < 0.002) discard;
        gl_FragColor = vec4((ripple * ink + gleam * shine) / cover, cover * opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function texture(data, size) {
  const map = new DataTexture(data, size, size)
  map.magFilter = LinearFilter
  map.minFilter = LinearFilter
  map.needsUpdate = true
  return map
}

/** Over the water, never in its reflection, after it and what is seen through it. */
export function afterWater(object) {
  object.layers.set(NOT_REFLECTED)
  object.renderOrder = 4
  return object
}
