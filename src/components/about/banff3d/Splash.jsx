import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DataTexture,
  DoubleSide,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from 'three'
import { RINGS } from '../banffWater'
import { FOCAL, onGround } from './frame'
import { clamp, smoothstep } from './noise'
import { NOT_REFLECTED } from './Water'

/**
 * What touches the river, as the drawing's water has it (banffWater.js), in
 * the world: the rings that widen from a rising trout, a falling drop or the
 * eagle's talons; and as it strikes, the water heaving up, the tongues of it
 * thrown up and leaning the way the eagle flies, the drops flung on from them
 * and the drips from its catch, the veil of spray, and the foam. Each where
 * the drawing has it, on the water there, as large as it is drawn.
 */

/** Drawing units on the water at a depth, in metres. */
const metres = (units, depth) => (units / FOCAL) * depth
const DROPS = 200
const TONGUES = 32
/** Each tongue is two blades of water, crossed, each this many rows from its foot to its tip. */
const ROWS = 7

/** A soft round, for spray and drops: white at its middle, fading out. */
function softRound(size = 64) {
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
function ringMap(size = 128) {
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

function texture(data, size) {
  const map = new DataTexture(data, size, size)
  map.magFilter = LinearFilter
  map.minFilter = LinearFilter
  map.needsUpdate = true
  return map
}

/** Over the water, never in its reflection, after it and what is seen through it. */
function afterWater(object) {
  object.layers.set(NOT_REFLECTED)
  object.renderOrder = 4
  return object
}

/** The blades of the tongues, all in one shape, filled in afresh each frame. */
function tongueGeometry() {
  const geometry = new BufferGeometry()
  const perBlade = (ROWS + 1) * 2
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(TONGUES * 2 * perBlade * 3), 3))
  const indices = []
  for (let blade = 0; blade < TONGUES * 2; blade += 1) {
    const first = blade * perBlade
    for (let row = 0; row < ROWS; row += 1) {
      const [a, b, c, d] = [first + row * 2, first + row * 2 + 1, first + row * 2 + 2, first + row * 2 + 3]
      indices.push(a, b, c, b, d, c)
    }
  }
  geometry.setIndex(indices)
  geometry.setDrawRange(0, 0)
  return geometry
}

export function Splash({ atmosphere, link }) {
  const parts = useMemo(() => {
    const group = new Group()
    const spray = softRound()
    const ringed = ringMap()
    // White water, in the light of the theme: the scene's mist colour, eased with it (so it is shared, not copied).
    const tinted = (material) => {
      material.color = atmosphere.live.mist
      return material
    }
    const white = (extra = {}) => tinted(new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: true, ...extra }))

    // The rings, each lying on the water.
    const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    const rings = Array.from({ length: RINGS }, () => {
      const mesh = afterWater(new Mesh(flat, white({ map: ringed })))
      mesh.visible = false
      group.add(mesh)
      return mesh
    })

    // The drops: heavy and fine.
    const drops = [0.05, 0.03].map((size) => {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(DROPS * 3), 3))
      geometry.setDrawRange(0, 0)
      const points = afterWater(new Points(geometry, tinted(new PointsMaterial({ map: spray, size, transparent: true, depthWrite: false, opacity: 0.9 }))))
      points.frustumCulled = false
      group.add(points)
      return points
    })

    // The splash: its tongues, the heave of the water under them, the veil of spray, and the foam.
    const tongues = afterWater(new Mesh(tongueGeometry(), white({ side: DoubleSide })))
    tongues.frustumCulled = false
    const heave = afterWater(new Mesh(new SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), white()))
    const mist = afterWater(new Sprite(tinted(new SpriteMaterial({ map: spray, transparent: true, depthWrite: false, fog: true }))))
    const foam = afterWater(new InstancedMesh(new CircleGeometry(1, 10).rotateX(-Math.PI / 2), white(), 32))
    foam.frustumCulled = false
    group.add(tongues, heave, mist, foam)
    return { group, spray, ringed, flat, rings, drops, tongues, heave, mist, foam }
  }, [atmosphere])

  useEffect(
    () => () => {
      const { group, spray, ringed } = parts
      const owned = new Set()
      group.traverse((object) => {
        if (object.geometry) owned.add(object.geometry)
        if (object.material) owned.add(object.material)
      })
      for (const each of [...owned, spray, ringed]) each.dispose()
    },
    [parts],
  )

  useFrame(() => {
    const water = link?.current.life?.river.water
    parts.group.visible = Boolean(water)
    if (!water) return

    // The rings: as the drawing's widen and fade.
    parts.rings.forEach((mesh, index) => {
      const touched = water.touches[index]
      const t = touched ? touched.age / touched.life : 0
      const at = touched && onGround([touched.x, touched.y], 0)
      mesh.visible = Boolean(at) && t > 0 && t < 1
      if (!mesh.visible) return
      const depth = -at[2]
      const spread = 1 - (1 - t) ** 1.7
      mesh.position.set(at[0], 0.004, at[2])
      mesh.scale.setScalar(metres(2 + touched.reach * spread, depth))
      mesh.material.opacity = touched.weight * (1 - t) ** 1.2 * clamp(t * 9, 0, 1) * 1.6
    })

    // The drops, heavy and fine, each where it is over the water.
    const counts = [0, 0]
    for (const drop of water.drops) {
      const at = onGround([drop.x, drop.y], 0)
      if (!at) continue
      const which = drop.heavy ? 0 : 1
      if (counts[which] >= DROPS) continue
      const array = parts.drops[which].geometry.attributes.position.array
      array.set([at[0], metres(drop.high, -at[2]), at[2]], counts[which] * 3)
      counts[which] += 1
    }
    parts.drops.forEach((points, which) => {
      points.geometry.setDrawRange(0, counts[which])
      points.geometry.attributes.position.needsUpdate = true
    })

    const splash = water.splashed
    const struck = splash && onGround([splash.foot, splash.y], 0)
    for (const part of [parts.tongues, parts.heave, parts.mist, parts.foam]) part.visible = Boolean(struck)
    if (!struck) return
    const depth = -struck[2]
    const size = (units) => metres(units, depth)

    // The water heaves up where it was struck.
    parts.heave.visible = splash.heave > 0.4
    parts.heave.position.set(struck[0], 0, struck[2])
    parts.heave.scale.set(size(splash.wide * 1.2), size(splash.heave), size(splash.wide * 0.8))
    parts.heave.material.opacity = 0.6 * splash.sheet

    // Its tongues: blades of water standing up from their feet and bent over the way it leans, thinning as they fall.
    const positions = parts.tongues.geometry.attributes.position.array
    let blades = 0
    for (const tongue of splash.tongues.slice(0, TONGUES)) {
      const foot = onGround([tongue.x, tongue.y], 0)
      if (!foot) continue
      const far = -foot[2]
      const high = metres(tongue.high, far)
      const half = metres(tongue.broad * (1 - 0.65 * tongue.t), far)
      const from = 0.9 * Math.max(0, tongue.t - 0.5)
      for (const crossing of [0, 1]) {
        const first = blades * (ROWS + 1) * 2 * 3
        for (let row = 0; row <= ROWS; row += 1) {
          const share = from + ((1 - from) * row) / ROWS
          const x = foot[0] + tongue.lean * high * share * share
          const y = high * share
          const w = half * (1 - share ** 2)
          const [dx, dz] = crossing ? [0, w] : [w, 0]
          positions.set([x - dx, y, foot[2] - dz, x + dx, y, foot[2] + dz], first + row * 6)
        }
        blades += 1
      }
    }
    parts.tongues.geometry.setDrawRange(0, blades * ROWS * 6)
    parts.tongues.geometry.attributes.position.needsUpdate = true
    parts.tongues.material.opacity = 0.75 * splash.sheet

    // The veil of spray over it, drifting on.
    const { mist } = water
    parts.mist.visible = mist.opacity > 0.01
    parts.mist.position.set(onGround([mist.x, splash.y], 0)?.[0] ?? struck[0], size(splash.y - mist.y), struck[2])
    parts.mist.scale.set(size(mist.wide * 2), size(mist.high * 2), 1)
    parts.mist.material.opacity = mist.opacity * 0.85

    // The foam, breaking into flecks.
    const matrix = new Matrix4()
    let count = 0
    for (const fleck of splash.flecks.slice(0, 32)) {
      const at = onGround([fleck.x, fleck.y], 0)
      if (!at) continue
      const r = metres(fleck.r, -at[2])
      parts.foam.setMatrixAt(count, matrix.makeScale(r, 1, r).setPosition(at[0], 0.006, at[2]))
      count += 1
    }
    parts.foam.count = count
    parts.foam.instanceMatrix.needsUpdate = true
    parts.foam.material.opacity = 0.85 * splash.foam
  })

  return <primitive object={parts.group} />
}
