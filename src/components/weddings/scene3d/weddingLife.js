/**
 * What is in the air of the Weddings scene's moments in 3D, as the drawing
 * has it (WeddingSketch.jsx Life, weddingSketch.css): rose petals thrown over
 * the couple, drifting down on their own paths and tumbling as they fall; at
 * golden hour the lanterns' flames, flickering, with the glow they throw on
 * the grass, and specks of light wandering in the low sun. Each is where the
 * drawing has it on the page, stood far enough ahead to pass in front of the
 * people as in the drawing, timed by the drawing's clock: each moment's life
 * comes in when its people are all drawn and fades with them.
 */
import { AdditiveBlending, Color, DataTexture, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Sprite, SpriteMaterial, Vector3 } from 'three'
import { clamp, lerp, PACE, random } from '../../sketch/pencil'
import { cubicBezier } from '../weddingMotion'
import { LANTERN, project } from '../weddingScene'
import { surface } from './weddingBody'
import { colourOf } from './weddingColours'
import { toWorld, withAir } from './weddingSpace'

const DEG = Math.PI / 180
const EASE = cubicBezier(0.4, 0, 0.2, 1)
const EASE_IN_OUT = cubicBezier(0.42, 0, 0.58, 1)
const SWING = cubicBezier(0.37, 0, 0.63, 1)

/** How far ahead the petals fall (metres): before the couple (7.4 m), over the nearest guests. */
const PETAL_DEPTH = [4.2, 6.4]
/** How far ahead the motes wander: in the low sun over the aisle, before the couple (12.9 m). */
const MOTE_DEPTH = [6.5, 11.5]

/** An element's fade in (sk-fade), `t` seconds in: from `at` beats, over `dur` beats. */
const fadeIn = (t, at, dur) => EASE(clamp((t - at * PACE) / (dur * PACE), 0, 1))

/* ── the drawing's keyframes for what is in the air (weddingSketch.css) ──── */

/** wd-fall: how far down its path a petal is (0 … 1, at an even pace) and how clearly it shows. */
function fall(phase) {
  const opacity = phase < 0.09 ? (phase / 0.09) * 0.95 : phase <= 0.84 ? 0.95 : ((1 - phase) / 0.16) * 0.95
  return opacity
}

/**
 * wd-tumble: a petal's sway (−1 … 1 of `--sw`), how much of its face shows
 * as it flips (scale y), and how far round it has spun (degrees, before its
 * `--turn`), at `phase` of its fall. Each quarter eases, as the keyframes do.
 */
function tumble(phase, out) {
  const eighth = phase * 8
  const k = Math.min(7, Math.floor(eighth))
  const e = SWING(eighth - k)
  // Sway: from −1 to 1 and back each quarter.
  out.sway = k % 2 === 0 ? lerp(-1, 1, e) : lerp(1, -1, e)
  // Flip: from face-on to edge-on (0.24, then 0.32) and back.
  const edge = k % 4 < 2 ? 0.24 : 0.32
  out.flip = k % 2 === 0 ? lerp(1, edge, e) : lerp(edge, 1, e)
  const quarter = Math.min(3, Math.floor(phase * 4))
  out.spin = (quarter + SWING(phase * 4 - quarter)) * 180
  return out
}

/** wd-flicker (alternate): a flame's brightness and size `t` seconds after it was set going with `delay`, each `p`. */
function flicker(p, delay, t) {
  const run = (t - delay) / p
  const loop = Math.floor(run)
  let x = run - loop
  if (loop % 2 !== 0) x = 1 - x
  const keys = [[0, 0.72, 0.94], [0.35, 1, 1.05], [0.7, 0.84, 0.98], [1, 0.96, 1.02]]
  let k = 0
  while (k < keys.length - 2 && keys[k + 1][0] <= x) k += 1
  const [x0, o0, s0] = keys[k]
  const [x1, o1, s1] = keys[k + 1]
  const e = EASE_IN_OUT(clamp((x - x0) / (x1 - x0), 0, 1))
  return [lerp(o0, o1, e), lerp(s0, s1, e)]
}

/** wd-wander: where a mote is in its small loop (shares of `--r`), `phase` of the way round. */
function wander(phase) {
  const keys = [[0, 0, 0], [0.25, 1, -0.6], [0.5, 0.3, -1.2], [0.75, -0.7, -0.5], [1, 0, 0]]
  const k = Math.min(3, Math.floor(phase * 4))
  const e = EASE_IN_OUT(phase * 4 - k)
  return [lerp(keys[k][1], keys[k + 1][1], e), lerp(keys[k][2], keys[k + 1][2], e)]
}

/** sk-breathe (alternate, eased): from `o1` to `o2` and back, each `p`. */
function breathe(p, delay, t, o1, o2) {
  const run = (t - delay) / p
  const loop = Math.floor(run)
  let x = run - loop
  if (loop % 2 !== 0) x = 1 - x
  return lerp(o1, o2, EASE_IN_OUT(x))
}

/* ── glows ───────────────────────────────────────────────────────────────── */

/** A round glow, as the drawing's radial gradients are: `stops` of [share of the radius, linear rgb, alpha]. Added to what is behind it, so its colour is left unmultiplied. */
function glowTexture(stops, size = 64) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      let k = 0
      while (k < stops.length - 2 && stops[k + 1][0] <= d) k += 1
      const [d0, c0, a0] = stops[k]
      const [d1, c1, a1] = stops[k + 1]
      const t = clamp((d - d0) / (d1 - d0), 0, 1)
      const alpha = lerp(a0, a1, t)
      const at = (y * size + x) * 4
      for (let channel = 0; channel < 3; channel += 1) data[at + channel] = Math.round(lerp(c0[channel], c1[channel], t) * 255)
      data[at + 3] = Math.round(alpha * 255)
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.needsUpdate = true
  return texture
}

const rgb = (hex) => {
  const colour = new Color(hex)
  return [colour.r, colour.g, colour.b]
}

/* ── petals ──────────────────────────────────────────────────────────────── */

/** A rose petal: rounded at its top, narrowing to its base, cupped; a unit wide (as the drawing sizes it) and 1/1.55 tall. */
function petalGeometry() {
  return surface(6, 6, (u, v) => {
    const a = (u - 0.5) * 2
    const b = (v - 0.5) * 2
    const narrow = 0.72 + 0.28 * (b + 1) * 0.5
    return [a * 0.5 * narrow * Math.sqrt(1 - 0.5 * b * b), (b * 0.5) / 1.55 * Math.sqrt(1 - 0.35 * a * a), 0.09 * (a * a + 0.6 * b * b)]
  })
}

/** Each petal's own clearness, worked into the standard material. */
function petalShader(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float petalAlpha;\nvarying float vPetalAlpha;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPetalAlpha = petalAlpha;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vPetalAlpha;')
    .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= vPetalAlpha;')
}
petalShader.key = 'petal'

function buildPetals(list, air) {
  const geometry = petalGeometry()
  const alpha = new InstancedBufferAttribute(new Float32Array(list.length), 1)
  alpha.setUsage(DynamicDrawUsage)
  geometry.setAttribute('petalAlpha', alpha)
  const material = withAir(new MeshStandardMaterial({ roughness: 0.55, metalness: 0, side: DoubleSide, transparent: true, depthWrite: false }), air, 1, petalShader)
  const mesh = new InstancedMesh(geometry, material, list.length)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  const rand = random(4409)
  const petals = list.map((petal, index) => {
    mesh.setColorAt(index, petal.tint === 'white' ? colourOf('petal-white', 'none').multiplyScalar(0.95) : colourOf('petal'))
    // Each at its own depth before the couple, and a little turned out of the page, as a real one would be.
    return { ...petal, D: lerp(PETAL_DEPTH[0], PETAL_DEPTH[1], rand()), lean: (rand() - 0.5) * 0.9, turn: index % 2 ? -1 : 1 }
  })
  return { mesh, petals, alpha }
}

/* ── the setting's life, together ────────────────────────────────────────── */

/**
 * The life of each moment: petals (the celebration), flames, their glow on
 * the grass and motes (golden hour). `update(stage)` shows each as the
 * drawing's clock has it (weddingCast.js stageOf).
 */
export function weddingLife(scene, air) {
  const group = new Group()
  group.name = 'life'
  const { celebration, golden } = scene.moments

  const petals = buildPetals(celebration.petals, air)
  group.add(petals.mesh)

  // The flames, each in its lantern (matched by where the drawing has it), a glow about it and on the grass below.
  const lanterns = golden.figures.filter((figure) => figure.look.kind === 'lantern')
  const flameColour = rgb('#ffc468')
  const flameMap = glowTexture([[0, rgb('#fff7df'), 1], [0.07, rgb('#fff7df'), 1], [0.2, flameColour, 0.75], [0.46, flameColour, 0.22], [1, flameColour, 0]])
  const poolMap = glowTexture([[0, flameColour, 0.55], [0.35, flameColour, 0.22], [1, flameColour, 0]])
  const moteMap = glowTexture([[0, rgb('#fff8e6'), 1], [0.16, rgb('#fff8e6'), 1], [0.4, rgb('#ffd68c'), 0.8], [1, rgb('#ffd68c'), 0]])
  const flames = golden.flames.map((flame) => {
    const lantern = lanterns.reduce((best, candidate) => {
      const size = candidate.look.big ? LANTERN.big : 1
      const [x, y] = project(candidate.place.X, candidate.place.Z, LANTERN.flame * size)
      const miss = Math.hypot(x - flame.x, y - flame.y)
      return miss < best.miss ? { miss, candidate, size } : best
    }, { miss: Infinity })
    const { X, Z } = lantern.candidate.place
    const size = lantern.size
    const glow = new Sprite(new SpriteMaterial({ map: flameMap, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }))
    glow.position.set(X, LANTERN.flame * size, -Z)
    glow.renderOrder = 4
    const pool = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: poolMap, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(X, 0.004, -Z)
    pool.scale.setScalar(0.9 * size)
    pool.renderOrder = 2
    group.add(glow, pool)
    return { flame, glow, pool, size, width: (flame.size * Z) / 1300 }
  })

  const motes = golden.motes.map((mote, index) => {
    const D = lerp(MOTE_DEPTH[0], MOTE_DEPTH[1], ((index * 0.618) % 1))
    const sprite = new Sprite(new SpriteMaterial({ map: moteMap, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }))
    sprite.renderOrder = 4
    group.add(sprite)
    return { mote, sprite, D }
  })

  const matrix = new Matrix4()
  const place = new Vector3()
  const spin = new Quaternion()
  const tip = new Quaternion()
  const size = new Vector3()
  const xAxis = new Vector3(1, 0, 0)
  const zAxis = new Vector3(0, 0, 1)
  const yAxis = new Vector3(0, 1, 0)
  const world = [0, 0, 0]
  const pose = { sway: 0, flip: 1, spin: 0 }

  const showPetals = (shown) => {
    const { mesh, alpha } = petals
    mesh.visible = Boolean(shown) && !shown.still
    if (!mesh.visible) return
    const { t, lead, fade } = shown
    const all = fadeIn(t, lead + celebration.life, 2) * fade
    petals.petals.forEach((petal, index) => {
      const phase = (((t + petal.delay) / petal.period) % 1 + 1) % 1
      tumble(phase, pose)
      const x = petal.x + petal.drift * phase + petal.sway * pose.sway
      const y = petal.y + petal.fall * phase
      toWorld(x, y, petal.D, world)
      const width = (petal.size * petal.D) / 1300
      place.set(world[0], world[1], world[2])
      // Spun in the page (as the drawing spins it), flipped over about its own width, and leaning out of the page.
      spin.setFromAxisAngle(zAxis, -petal.turn * pose.spin * DEG)
      tip.setFromAxisAngle(xAxis, Math.acos(clamp(pose.flip, 0, 1)))
      spin.multiply(tip)
      spin.multiply(tip.setFromAxisAngle(yAxis, petal.lean))
      size.set(width, width, width)
      matrix.compose(place, spin, size)
      mesh.setMatrixAt(index, matrix)
      alpha.array[index] = fall(phase) * all
    })
    mesh.instanceMatrix.needsUpdate = true
    alpha.needsUpdate = true
  }

  const showFlames = (shown, glowing, night) => {
    for (const { flame, glow, pool, size: big, width } of flames) {
      glow.visible = Boolean(shown)
      pool.visible = glow.visible
      if (!shown) continue
      const lit = (shown.still ? 1 : fadeIn(shown.t, flame.at + shown.lead, 1.2)) * shown.fade * glowing
      const [opacity, scale] = shown.still ? [0.9, 1] : flicker(flame.period, flame.delay, shown.t)
      glow.material.opacity = opacity * lit
      glow.scale.setScalar(width * scale)
      // Their light on the grass shows as the day goes.
      pool.material.opacity = opacity * lit * (0.2 + 0.8 * night)
      pool.scale.setScalar(0.9 * big * scale)
    }
  }

  const showMotes = (shown) => {
    for (const { mote, sprite, D } of motes) {
      sprite.visible = Boolean(shown) && !shown.still
      if (!sprite.visible) continue
      const { t, lead, fade } = shown
      const all = fadeIn(t, lead + golden.life, 2.4) * fade
      const [dx, dy] = wander((((t + mote.delay) / mote.period) % 1 + 1) % 1)
      const glow = breathe(mote.blink, -mote.delay * 0.6, t, 0.15, 1)
      toWorld(mote.x + dx * mote.wander, mote.y + dy * mote.wander, D, world)
      sprite.position.set(world[0], world[1], world[2])
      sprite.scale.setScalar((4.8 * mote.size * D) / 1300)
      sprite.material.opacity = glow * all
    }
  }

  return {
    group,
    /**
     * The life of each moment on the stage (weddingCast.js stageOf); the
     * lanterns burn as brightly as the light says (`lanterns`), their light
     * on the grass showing the darker it is (`night`, 0 … 1).
     */
    update(stage, lanterns = 1, night = 0) {
      showPetals(stage.find((entry) => entry.name === 'celebration'))
      const evening = stage.find((entry) => entry.name === 'golden')
      showFlames(evening, lanterns, night)
      showMotes(evening)
    },
    dispose() {
      for (const texture of [flameMap, poolMap, moteMap]) texture.dispose()
      group.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose?.()
      })
    },
  }
}

