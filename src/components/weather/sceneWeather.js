import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'
import { billowTexture } from '@/components/about/banff3d/textures'
import { boltPath, createWeatherLive, hashUnit, lightningAt, swayGain } from './weather'
import { getWeather } from './weatherStore'
import { windGain } from './wind'

/**
 * The weather in the round, for the scenes' 3D views (Weather3D.jsx places it): rain in streaks and snow in soft
 * flakes, falling through a box of air that goes with the camera (each drop stays put in the world as the box
 * moves, so nothing swims when the view turns), leaning and drifting with the wind; a deck of cloud far off,
 * drifting with it; and lightning. Everything moves on the GPU: a frame only changes a few uniforms.
 *
 * Sizes are in the scene's own units (`metre`: how many make a metre).
 */

const WRAP = /* glsl */ `
vec3 wrapInBox(vec3 p, vec3 centre, vec3 size) {
  return mod(p - centre + 0.5 * size, size) - 0.5 * size + centre;
}
float edgeFade(vec3 p, vec3 centre, vec3 size) {
  vec3 q = abs(p - centre) / (0.5 * size);
  return 1.0 - smoothstep(0.72, 1.0, max(q.x, max(q.y, q.z)));
}
`

const RAIN_VERTEX = /* glsl */ `
attribute vec3 seed;
attribute float end;
attribute float pick;
uniform float time;
uniform vec3 centre;
uniform vec3 size;
uniform vec3 velocity;
uniform float streak;
uniform float amount;
varying float vAlpha;
${WRAP}
void main() {
  if (pick > amount) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vAlpha = 0.0;
    return;
  }
  vec3 v = velocity * (0.82 + 0.36 * fract(pick * 7.31));
  vec3 head = wrapInBox(seed * size + v * time, centre, size);
  vec3 p = head - v * streak * end;
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  // Fading at the box's walls, so no drop pops in or out; the tail fainter than the head.
  vAlpha = edgeFade(head, centre, size) * (1.0 - 0.75 * end) * (0.55 + 0.45 * fract(pick * 3.7));
}
`

const RAIN_FRAGMENT = /* glsl */ `
uniform vec3 colour;
uniform float opacity;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(colour, opacity * vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const SNOW_VERTEX = /* glsl */ `
attribute vec3 seed;
attribute float pick;
uniform float time;
uniform vec3 centre;
uniform vec3 size;
uniform vec3 drift;
uniform float fall;
uniform float sway;
uniform float amount;
uniform float flake;
uniform float pixels;
uniform float perspective;
varying float vAlpha;
${WRAP}
void main() {
  if (pick > amount) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    return;
  }
  float weight = 0.65 + 0.7 * fract(pick * 13.7);
  vec3 p = seed * size + vec3(drift.x, -fall * weight, drift.z) * time;
  // Each flake swings on its own as it falls.
  p.x += sin(time * (0.5 + seed.y) + seed.z * 6.2832) * sway;
  p.z += cos(time * (0.4 + seed.x) + seed.y * 6.2832) * sway;
  p = wrapInBox(p, centre, size);
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  float across = flake * (0.55 + 0.9 * fract(pick * 31.1));
  gl_PointSize = clamp(perspective > 0.5 ? across * pixels / max(-view.z, 0.1) : across * pixels, 0.0, 18.0);
  vAlpha = edgeFade(p, centre, size) * clamp(gl_PointSize, 0.0, 1.0);
}
`

const SNOW_FRAGMENT = /* glsl */ `
uniform vec3 colour;
uniform vec3 rim;
uniform float opacity;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.18, d);
  if (a <= 0.0) discard;
  // A white heart in a grey rim: a flake shows against a pale sky as it does against the dark of the trees.
  gl_FragColor = vec4(mix(rim, colour, smoothstep(0.34, 0.1, d)), opacity * vAlpha * a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const CLOUD_VERTEX = /* glsl */ `
attribute vec3 anchor;
attribute vec3 offset;
attribute vec3 look;
uniform float time;
uniform vec3 centre;
uniform vec2 extent;
uniform vec2 wind;
uniform float cover;
varying vec2 vUv;
varying float vLight;
varying float vAlpha;
void main() {
  vUv = uv;
  // The cloud drifts with the wind across the deck and round again; billows keep their places within it.
  vec2 along = anchor.xz + wind * time * look.z;
  vec2 deck = mod(along - centre.xz + 0.5 * extent, extent) - 0.5 * extent;
  vec3 middle = vec3(centre.x + deck.x, anchor.y, centre.z + deck.y) + offset;
  vec4 view = viewMatrix * vec4(middle, 1.0);
  view.xy += position.xy * look.x;
  gl_Position = projectionMatrix * view;
  vec2 edge = abs(deck) / (0.5 * extent);
  float fade = 1.0 - smoothstep(0.7, 1.0, max(edge.x, edge.y));
  // How much sky is cloud says how many clouds show: each its own share (look.y), eased in.
  vAlpha = fade * smoothstep(look.y - 0.08, look.y + 0.08, cover);
  // Lit on top, shaded beneath.
  vLight = clamp(0.62 + 0.9 * position.y, 0.0, 1.0);
}
`

const CLOUD_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec3 lit;
uniform vec3 shaded;
uniform vec3 air;
uniform float haze;
uniform float opacity;
varying vec2 vUv;
varying float vLight;
varying float vAlpha;
void main() {
  vec4 billow = texture2D(map, vUv);
  float a = billow.a * vAlpha * opacity;
  if (a < 0.004) discard;
  vec3 colour = mix(shaded, lit, vLight);
  gl_FragColor = vec4(mix(colour, air, haze), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/** A random point in the unit cube from an index: the same every time. */
const scatter = (i, salt) => [hashUnit(i * 7 + salt), hashUnit(i * 7 + salt + 1), hashUnit(i * 7 + salt + 2)]

/** Rain: `count` streaks, each two points (head and tail), falling through the box. */
export function createRain(count) {
  const seeds = new Float32Array(count * 6)
  const ends = new Float32Array(count * 2)
  const picks = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const seed = scatter(i, 11)
    const pick = hashUnit(i * 7 + 5)
    seeds.set(seed, i * 6)
    seeds.set(seed, i * 6 + 3)
    ends[i * 2 + 1] = 1
    picks[i * 2] = picks[i * 2 + 1] = pick
  }
  const geometry = new BufferGeometry()
  // Positions are worked out in the shader; three.js still wants one.
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 6), 3))
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 3))
  geometry.setAttribute('end', new Float32BufferAttribute(ends, 1))
  geometry.setAttribute('pick', new Float32BufferAttribute(picks, 1))
  const material = new ShaderMaterial({
    vertexShader: RAIN_VERTEX,
    fragmentShader: RAIN_FRAGMENT,
    uniforms: {
      time: { value: 0 },
      centre: { value: new Vector3() },
      size: { value: new Vector3(1, 1, 1) },
      velocity: { value: new Vector3(0, -1, 0) },
      streak: { value: 0.05 },
      amount: { value: 0 },
      colour: { value: new Color('#c9d3dc') },
      opacity: { value: 0.5 },
    },
    transparent: true,
    depthWrite: false,
  })
  const lines = new LineSegments(geometry, material)
  lines.frustumCulled = false
  lines.renderOrder = 3
  return lines
}

/** Snow: `count` soft round flakes. */
export function createSnow(count) {
  const seeds = new Float32Array(count * 3)
  const picks = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    seeds.set(scatter(i, 23), i * 3)
    picks[i] = hashUnit(i * 7 + 29)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 3))
  geometry.setAttribute('pick', new Float32BufferAttribute(picks, 1))
  const material = new ShaderMaterial({
    vertexShader: SNOW_VERTEX,
    fragmentShader: SNOW_FRAGMENT,
    uniforms: {
      time: { value: 0 },
      centre: { value: new Vector3() },
      size: { value: new Vector3(1, 1, 1) },
      drift: { value: new Vector3() },
      fall: { value: 1 },
      sway: { value: 0.3 },
      amount: { value: 0 },
      flake: { value: 0.02 },
      pixels: { value: 1000 },
      perspective: { value: 1 },
      colour: { value: new Color('#ffffff') },
      rim: { value: new Color('#9da3ab') },
      opacity: { value: 0.9 },
    },
    transparent: true,
    depthWrite: false,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 3
  return points
}

/**
 * A deck of cloud far off: `clouds` heaps of `billows` soft billows each, spread over the deck (`deck`: its
 * `centre`, `extent` across and deep, `altitude` low and high, `size` of a billow, all in scene units).
 */
export function createCloudDeck(deck, clouds = 26, billows = 7) {
  const count = clouds * billows
  const anchors = new Float32Array(count * 3)
  const offsets = new Float32Array(count * 3)
  const looks = new Float32Array(count * 3)
  const [low, high] = deck.altitude
  const [small, large] = deck.size
  for (let c = 0; c < clouds; c++) {
    const [u, v, w] = scatter(c, 41)
    // The share of the sky that must be cloud before this one shows: none in clear weather.
    const rank = 0.22 + 0.74 * hashUnit(c * 7 + 47)
    const big = small + (large - small) * hashUnit(c * 7 + 48)
    const x = deck.centre[0] + (u - 0.5) * deck.extent[0]
    const z = deck.centre[2] + (v - 0.5) * deck.extent[1]
    const y = low + (high - low) * w
    const drift = 0.7 + 0.6 * hashUnit(c * 7 + 49)
    for (let b = 0; b < billows; b++) {
      const i = c * billows + b
      const along = (b + 0.5) / billows - 0.5
      const lift = Math.sin((b + 0.5) / billows * Math.PI)
      anchors.set([x, y, z], i * 3)
      offsets.set([along * big * 2.6 + (hashUnit(i * 3 + 61) - 0.5) * big * 0.5, lift * big * 0.45 + hashUnit(i * 3 + 62) * big * 0.2, (hashUnit(i * 3 + 63) - 0.5) * big * 0.6], i * 3)
      looks.set([big * (0.75 + 0.5 * lift) * (0.8 + 0.4 * hashUnit(i * 3 + 64)), rank, drift], i * 3)
    }
  }
  const geometry = new InstancedBufferGeometry()
  const plane = new PlaneGeometry(2, 2)
  geometry.index = plane.index
  geometry.setAttribute('position', plane.getAttribute('position'))
  geometry.setAttribute('uv', plane.getAttribute('uv'))
  geometry.setAttribute('anchor', new InstancedBufferAttribute(anchors, 3))
  geometry.setAttribute('offset', new InstancedBufferAttribute(offsets, 3))
  geometry.setAttribute('look', new InstancedBufferAttribute(looks, 3))
  geometry.instanceCount = count
  const texture = billowTexture()
  const material = new ShaderMaterial({
    vertexShader: CLOUD_VERTEX,
    fragmentShader: CLOUD_FRAGMENT,
    uniforms: {
      map: { value: texture },
      time: { value: 0 },
      centre: { value: new Vector3(...deck.centre) },
      extent: { value: new Vector2(deck.extent[0], deck.extent[1]) },
      wind: { value: new Vector2() },
      cover: { value: 0 },
      lit: { value: new Color('#ffffff') },
      shaded: { value: new Color('#9aa6b4') },
      air: { value: new Color('#dde3e5') },
      haze: { value: 0.25 },
      opacity: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.userData.dispose = () => {
    plane.dispose()
    texture?.dispose()
  }
  return mesh
}

/** A lightning bolt as a ribbon of light from the cloud to the ground, `width` wide, turned toward `facing`. */
export function createBolt(seed, top, bottom, width, facing) {
  const { trunk, branches } = boltPath(seed)
  const tall = top.y - bottom.y
  const across = new Vector3().subVectors(facing, top).setY(0).normalize()
  // The ribbon's sideways direction: across the line of sight, level.
  const side = new Vector3(-across.z, 0, across.x)
  const positions = []
  const ribbon = (points, thick) => {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]
      const b = points[i + 1]
      const pa = new Vector3().copy(top).addScaledVector(side, a.x * tall).setY(top.y - a.y * tall)
      const pb = new Vector3().copy(top).addScaledVector(side, b.x * tall).setY(top.y - b.y * tall)
      const wa = side.clone().multiplyScalar(width * thick * (1 - a.y * 0.4))
      const wb = side.clone().multiplyScalar(width * thick * (1 - b.y * 0.4))
      positions.push(...pa.clone().sub(wa).toArray(), ...pa.clone().add(wa).toArray(), ...pb.clone().add(wb).toArray())
      positions.push(...pa.clone().sub(wa).toArray(), ...pb.clone().add(wb).toArray(), ...pb.clone().sub(wb).toArray())
    }
  }
  ribbon(trunk, 1)
  for (const branch of branches) ribbon(branch, 0.5)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const material = new MeshBasicMaterial({ color: new Color('#eef4ff'), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}

// ── In a scene ───────────────────────────────────────────────────────────────────────────────────────────────

const NO_STRIKE = Object.freeze({ flash: 0, seed: -1, x: 0.5, age: 0, bolt: false })

/**
 * A 3D scene's weather (useSceneWeather keeps it): `settings` as chosen, `live` the numbers easing toward them
 * (weather.js), `strike` the lightning now and `moving` whether the weather is still changing. `step(seconds,
 * still)` moves it on a frame (settled at once and never striking if `still`) and sets the wind's pull on the
 * scene's plants (wind.js); `release()` gives the plants back their own breeze.
 */
export function createSceneWeather(settings = getWeather()) {
  const easing = createWeatherLive(settings)
  const weather = {
    settings,
    live: easing.live,
    strike: NO_STRIKE,
    moving: false,
    step(seconds, still = false) {
      weather.settings = getWeather()
      weather.moving = easing.step(weather.settings, seconds, still)
      weather.strike = still ? NO_STRIKE : lightningAt(performance.now() / 1000, weather.live.lightning)
      windGain.value = still ? 1 : swayGain(weather.live.wind)
    },
    release() {
      windGain.value = 1
    },
  }
  return weather
}

const RAIN_DROPS = { low: 3500, medium: 7000, high: 12000 }
const SNOW_FLAKES = { low: 1800, medium: 3500, high: 6000 }
const RAIN_DAY = new Color('#a3afbc')
const RAIN_NIGHT = new Color('#66778a')
const SNOW_DAY = new Color('#ffffff')
const SNOW_NIGHT = new Color('#c6d2e0')
const FLASH = new Color('#eef3ff')

const forward = new Vector3()
const level = new Vector3()
const across = new Vector3()
const foot = new Vector3()
const head = new Vector3()
const buffer = new Vector2()

/** The middle of a box of falling weather: `ahead` of the camera along its view, `lift` above. */
function boxCentre(camera, spec, out) {
  out.copy(camera.position).addScaledVector(forward, spec.ahead)
  out.y += spec.lift
  return out
}

/** The camera's view, level (straight ahead where it looks straight down). */
function levelView() {
  level.copy(forward).setY(0)
  if (level.lengthSq() < 1e-6) level.set(0, 0, -1)
  return level.normalize()
}

/**
 * The weather in a scene, by its measure (scenes.js `place`) and at a quality tier: rain and snow falling round the
 * camera, a deck of cloud far off, lightning, and the flash of a strike lighting the scene. `group` goes in the
 * scene; `attach(scene)` lets a flash light it (and returns how to stop); `flashing(colours)` names the scene's own
 * sky colours a flash brightens too (where the 3D view draws its own sky); `update(frame, weather, tones, still)`
 * moves it all on a frame (R3F's frame state, createSceneWeather's weather, the scene's light for the cloud:
 * `lit`, `shaded` and `air` Colors and how far into the night it is, `night`); `dispose()` lets it all go.
 */
export function createWeatherEffects(place, tier = 'medium') {
  const rain = createRain(RAIN_DROPS[tier] ?? RAIN_DROPS.medium)
  const snow = createSnow(SNOW_FLAKES[tier] ?? SNOW_FLAKES.medium)
  const deck = createCloudDeck(place.deck, tier === 'low' ? 16 : 26, tier === 'low' ? 5 : 7)
  rain.visible = false
  snow.visible = false
  deck.visible = false
  const group = new Group()
  group.add(deck, rain, snow)
  let bolt = null
  let boltSeed = -1
  let flash = 0
  // How far a flash lights the scene: by night less far, so a dark sky does not turn pale behind the page's pale
  // text, and the flash stays a soft one.
  let reach = 1
  let sky = []

  const dropBolt = () => {
    if (!bolt) return
    bolt.removeFromParent()
    bolt.geometry.dispose()
    bolt.material.dispose()
    bolt = null
    boltSeed = -1
  }

  return {
    group,
    flashing(colours) {
      sky = colours ?? []
    },
    attach(scene) {
      // The sky's light on everything, and the sky itself where the scene draws its own, brighter for the frame's
      // drawing only (a reflection drawn first included), and put back as it was after.
      const before = scene.onBeforeRender
      const after = scene.onAfterRender
      const lights = []
      const colours = []
      const saved = []
      let depth = 0
      scene.onBeforeRender = function (...args) {
        before.apply(this, args)
        depth += 1
        if (depth !== 1 || flash < 0.01) return
        scene.traverse((object) => {
          if (object.isHemisphereLight) lights.push(object)
        })
        for (const light of lights) {
          saved.push(light.intensity)
          light.intensity *= 1 + 2.2 * flash * reach
        }
        for (const colour of sky) {
          colours.push(colour)
          saved.push(colour.r, colour.g, colour.b)
          colour.lerp(FLASH, 0.5 * flash * reach)
        }
      }
      scene.onAfterRender = function (...args) {
        depth -= 1
        if (depth === 0 && saved.length) {
          let i = 0
          for (const light of lights) light.intensity = saved[i++]
          for (const colour of colours) {
            colour.r = saved[i++]
            colour.g = saved[i++]
            colour.b = saved[i++]
          }
          lights.length = 0
          colours.length = 0
          saved.length = 0
        }
        after.apply(this, args)
      }
      return () => {
        scene.onBeforeRender = before
        scene.onAfterRender = after
      }
    },
    update(frame, weather, tones, still = false) {
      const { live, strike } = weather
      const { camera, gl, scene } = frame
      const t = still ? 0 : frame.clock.elapsedTime
      camera.getWorldDirection(forward)
      const night = Math.min(1, Math.max(0, tones.night ?? 0))
      const gust = live.wind

      rain.visible = live.rain > 0.003
      if (rain.visible) {
        const u = rain.material.uniforms
        const spec = place.rain
        u.time.value = t
        boxCentre(camera, spec, u.centre.value)
        u.size.value.fromArray(spec.box)
        u.velocity.value.set(live.windX * gust * spec.gust, -spec.fall, live.windZ * gust * spec.gust)
        u.streak.value = spec.streak
        u.amount.value = Math.min(1, live.rain * 1.15)
        u.colour.value.lerpColors(RAIN_DAY, RAIN_NIGHT, night)
        u.opacity.value = 0.32 + 0.38 * live.rain
      }

      snow.visible = live.snow > 0.003
      if (snow.visible) {
        const u = snow.material.uniforms
        const spec = place.snow
        gl.getDrawingBufferSize(buffer)
        u.time.value = t
        boxCentre(camera, spec, u.centre.value)
        u.size.value.fromArray(spec.box)
        u.drift.value.set(live.windX * gust * spec.gust, 0, live.windZ * gust * spec.gust)
        u.fall.value = spec.fall
        u.sway.value = spec.sway
        u.amount.value = Math.min(1, live.snow * 1.15)
        u.flake.value = spec.flake
        // Pixels per unit of size at a distance of one (perspective) or anywhere (orthographic).
        u.pixels.value = camera.projectionMatrix.elements[5] * buffer.y * 0.5
        u.perspective.value = camera.isPerspectiveCamera ? 1 : 0
        u.colour.value.lerpColors(SNOW_DAY, SNOW_NIGHT, night)
        u.rim.value.copy(u.colour.value).multiplyScalar(0.64)
        u.opacity.value = 0.78 + 0.2 * live.snow
      }

      deck.visible = live.cloud > 0.13
      if (deck.visible) {
        const u = deck.material.uniforms
        const spec = place.deck
        u.time.value = t
        u.centre.value.copy(camera.position).addScaledVector(levelView(), spec.ahead)
        u.wind.value.set(live.windX, live.windZ).multiplyScalar(spec.gust * (0.15 + live.wind))
        u.cover.value = live.cloud
        u.lit.value.copy(tones.lit).multiplyScalar(1 + 1.4 * strike.flash)
        u.shaded.value.copy(tones.shaded).multiplyScalar(1 + strike.flash)
        u.air.value.copy(tones.air)
        u.haze.value = Math.min(0.95, spec.haze + 0.75 * live.fog)
      }

      // Lightning: a bolt for each strike while it shows, somewhere across the view, and its flash.
      flash = still ? 0 : strike.flash
      reach = 1 - 0.45 * night
      if (strike.bolt && strike.seed !== boltSeed) {
        dropBolt()
        const spec = place.bolt
        levelView()
        across.set(-level.z, 0, level.x)
        // How wide the view is at the bolt's distance (anywhere, through an orthographic camera).
        const wide = (2 * (camera.isPerspectiveCamera ? spec.distance : 1)) / camera.projectionMatrix.elements[0]
        foot.copy(camera.position).addScaledVector(level, spec.distance).addScaledVector(across, (strike.x - 0.5) * wide * 0.8)
        foot.y = spec.bottom
        head.copy(foot).setY(spec.top)
        bolt = createBolt(strike.seed, head, foot, spec.width, camera.position)
        boltSeed = strike.seed
        scene.add(bolt)
      } else if (!strike.bolt && bolt) dropBolt()
      if (bolt) bolt.material.opacity = 0.95 * Math.max(0, 1 - strike.age / 0.32)
    },
    dispose() {
      dropBolt()
      for (const part of [rain, snow, deck]) {
        part.geometry.dispose()
        part.material.dispose()
      }
      deck.userData.dispose?.()
    },
  }
}

/**
 * Fog for a scene with no air of its own (Contact's): three's linear fog, laid on everything from a little in front
 * of what the camera looks at to a little beyond it as the weather's fog thickens; none at all in clear air.
 * `attach(scene)` puts it in place (before the scene's shaders are compiled, so they never need making again) and
 * returns how to take it away; `update(camera, fog, colour, scale)` thickens it for the weather's `fog` (0 … 1), in
 * `colour`, for a scene `scale` deep where the camera looks.
 */
export function createWeatherFog() {
  const fog = new Fog(new Color(), 1e6, 2e6)
  return {
    fog,
    attach(scene) {
      const previous = scene.fog
      scene.fog = fog
      return () => {
        scene.fog = previous
      }
    },
    update(camera, thickness, colour, scale) {
      fog.color.copy(colour)
      if (thickness < 0.005) {
        fog.near = 1e6
        fog.far = 2e6
        return
      }
      const distance = camera.position.length()
      fog.near = distance + scale * (0.13 - 0.66 * thickness)
      fog.far = fog.near + scale * (0.66 + 2.45 * (1 - thickness) ** 2)
    },
  }
}
