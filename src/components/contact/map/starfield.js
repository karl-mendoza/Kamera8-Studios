import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, PerspectiveCamera, Points, Scene, ShaderMaterial, WebGLRenderer } from 'three'

/**
 * The night sky behind the Contact map's globe, drawn with three.js: a few thousand stars of different sizes
 * and colours and a faint band of the Milky Way, made up here from a fixed seed, so the sky is the same on
 * every visit and needs no picture. CesiumJS draws the Earth on a see-through canvas in front; this one follows
 * Cesium's camera, so the stars stay put as the view moves.
 */

const SPACE = '#03050b'
const STARS = 9000
const BAND = 22000
// Star colours by temperature, from hot blue-white to cool orange, and how common each is.
const TINTS = [
  ['#c4d4ff', 0.22],
  ['#ffffff', 0.4],
  ['#fff1d8', 0.24],
  ['#ffd7a8', 0.14],
]

/** A small seeded random number generator (mulberry32): the same sky every time. */
function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A direction on the sphere of the sky, `lon` round the Milky Way's plane and `lat` away from it (radians). */
function inBand(lon, lat) {
  // The band's plane, tilted well away from the Earth's equator, as the real Milky Way is (about 63°).
  const tilt = 1.1
  const x = Math.cos(lat) * Math.cos(lon)
  const y = Math.cos(lat) * Math.sin(lon)
  const z = Math.sin(lat)
  return [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]
}

/** The stars, as arrays for a BufferGeometry: position, colour, size (px), brightness and twinkle phase. */
export function skyPoints(seed = 8) {
  const random = seeded(seed)
  const gaussian = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  const tints = TINTS.map(([css, share]) => [new Color(css), share])
  const tint = () => {
    let pick = random()
    for (const [colour, share] of tints) {
      if ((pick -= share) <= 0) return colour
    }
    return tints[1][0]
  }
  const position = []
  const colour = []
  const size = []
  const brightness = []
  const phase = []
  const add = ([x, y, z], c, px, light) => {
    position.push(x, y, z)
    colour.push(c.r, c.g, c.b)
    size.push(px)
    brightness.push(light)
    phase.push(random() * Math.PI * 2)
  }
  // Stars all over the sky: most faint and small, a few bright.
  for (let i = 0; i < STARS; i++) {
    const z = 2 * random() - 1
    const angle = 2 * Math.PI * random()
    const ring = Math.sqrt(1 - z * z)
    const strength = random() ** 7
    add([ring * Math.cos(angle), ring * Math.sin(angle), z], tint(), 1.8 + 4 * strength, 0.55 + 0.45 * random() ** 2)
  }
  // The Milky Way: a haze of faint points crowding a great circle, densest towards its heart.
  const haze = new Color('#b9c6ec')
  for (let i = 0; i < BAND; i++) {
    const lon = random() < 0.45 ? 0.55 * gaussian() : 2 * Math.PI * random()
    const lat = 0.1 * gaussian() * (1 + 0.6 * Math.cos(lon) ** 2)
    add(inBand(lon, lat), haze, 1.2 + 1.4 * random(), 0.1 + 0.22 * random())
  }
  return { position, colour, size, brightness, phase }
}

const vertexShader = /* glsl */ `
  attribute vec3 colour;
  attribute float size;
  attribute float brightness;
  attribute float phase;
  uniform float time;
  uniform float pixelRatio;
  uniform float twinkle;
  varying vec3 vColour;
  varying float vLight;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * pixelRatio;
    vColour = colour;
    vLight = brightness * (1.0 - twinkle * 0.3 * (0.5 + 0.5 * sin(time * (1.3 + 0.7 * fract(phase)) + phase)));
  }
`
const fragmentShader = /* glsl */ `
  varying vec3 vColour;
  varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(clamp(1.0 - d, 0.0, 1.0), 1.4);
    gl_FragColor = vec4(vColour * min(1.0, vLight * glow * 1.35), 1.0);
  }
`

/**
 * Puts the sky in `host`, first, so it paints beneath what follows (Cesium's own element is positioned too).
 *
 * @param {HTMLElement} host
 * @param {{ twinkle?: boolean, pixelRatio?: number }} options
 */
export function createStarfield(host, { twinkle = true, pixelRatio = 1 } = {}) {
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
  renderer.setClearColor(new Color(SPACE), 1)
  renderer.setPixelRatio(pixelRatio)
  const canvas = renderer.domElement
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' })
  canvas.setAttribute('aria-hidden', 'true')
  host.prepend(canvas)

  const sky = skyPoints()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(sky.position, 3))
  geometry.setAttribute('colour', new Float32BufferAttribute(sky.colour, 3))
  geometry.setAttribute('size', new Float32BufferAttribute(sky.size, 1))
  geometry.setAttribute('brightness', new Float32BufferAttribute(sky.brightness, 1))
  geometry.setAttribute('phase', new Float32BufferAttribute(sky.phase, 1))
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { time: { value: 0 }, pixelRatio: { value: pixelRatio }, twinkle: { value: twinkle ? 1 : 0 } },
    blending: AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  const scene = new Scene()
  const points = new Points(geometry, material)
  points.frustumCulled = false
  scene.add(points)
  const camera = new PerspectiveCamera(60, 1, 0.01, 10)

  let width = 0
  let height = 0
  return {
    setPixelRatio(ratio) {
      const next = Math.max(0.5, Math.min(2, ratio))
      renderer.setPixelRatio(next)
      material.uniforms.pixelRatio.value = next
      width = 0
      height = 0
    },
    setTwinkle(enabled) {
      material.uniforms.twinkle.value = enabled ? 1 : 0
    },
    /**
     * Draws the sky as seen looking along `direction` with `up` overhead (Earth-fixed axes, like Cesium's
     * camera), through a lens `fovy` radians tall.
     */
    draw({ direction, up, fovy }, seconds) {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!w || !h) return
      if (w !== width || h !== height) {
        width = w
        height = h
        renderer.setSize(w, h, false)
      }
      camera.aspect = w / h
      camera.fov = (fovy * 180) / Math.PI
      camera.updateProjectionMatrix()
      camera.up.set(up.x, up.y, up.z)
      camera.lookAt(direction.x, direction.y, direction.z)
      material.uniforms.time.value = seconds
      renderer.render(scene, camera)
    },
    destroy() {
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
