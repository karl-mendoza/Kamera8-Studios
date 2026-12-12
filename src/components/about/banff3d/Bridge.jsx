import { useEffect, useMemo } from 'react'
import { BoxGeometry, Color, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heightAt } from './land'
import { FOOTBRIDGE } from './layout'
import { timberTexture } from './textures'

const UP = new Vector3(0, 1, 0)

/**
 * A squared timber from `from` to `to` (world points), `wide` across and
 * `deep` up and down (its depth square to it, `up` as near as it can), its
 * grain along it. The texture repeats every two metres.
 */
function timber(from, to, wide, deep, up = UP) {
  const axis = new Vector3().subVectors(to, from)
  const length = axis.length()
  axis.normalize()
  const side = new Vector3().crossVectors(axis, up)
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
  side.normalize()
  const vertical = new Vector3().crossVectors(side, axis).normalize()
  const geometry = new BoxGeometry(length, deep, wide)
  // The grain runs along the timber: stretch its texture to the timber's length.
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (length / 2))
  const basis = new Matrix4().makeBasis(axis, vertical, side)
  basis.setPosition(new Vector3().addVectors(from, to).multiplyScalar(0.5))
  geometry.applyMatrix4(basis)
  return geometry
}

/** A stone block, its colour in the vertices' place: the trestle's footings. */
function block(centre, size) {
  return new BoxGeometry(size[0], size[1], size[2]).translate(centre.x, centre.y, centre.z)
}

/**
 * The footbridge, as the drawing has it: a timber pony truss over the bar and
 * the side channel, its near end on a trestle at the tip of the point. Seen
 * from the front, its near side is the drawing's: the handrail, the posts
 * with their V braces, the deck and its fascia beam. Behind it, the far
 * truss, the deck's planking, stairs down from its near end on the far side
 * (out of the drawing's sight) and an earth ramp at its far end.
 */
function buildBridge() {
  const { at, along, away, width, bays, trestle } = FOOTBRIDGE
  const wood = []
  const stone = []
  const across = new Vector3(away[0], 0, away[1])
  const point = (u, height, side = 0) => {
    const p = at(u)
    return new Vector3(p.x + across.x * width * side, height, p.z + across.z * width * side)
  }
  const segments = 26
  for (const side of [0, 1]) {
    // How far each timber stands in from the line of the truss, toward the deck's middle.
    const inset = side ? -0.07 : 0.07
    for (let i = 0; i < segments; i += 1) {
      const u0 = i / segments
      const u1 = (i + 1) / segments
      const a = at(u0)
      const b = at(u1)
      // The handrail: a broad top chord.
      wood.push(timber(point(u0, (a.rail + a.railLow) / 2, side + inset / width), point(u1, (b.rail + b.railLow) / 2, side + inset / width), 0.16, a.rail - a.railLow))
      // The fascia beam along the deck's edge, deep, and the deck's edge board above it.
      wood.push(timber(point(u0, (a.deck + a.beam) / 2, side), point(u1, (b.deck + b.beam) / 2, side), 0.15, a.deck - a.beam))
    }
    // A post at every bay, with its V of braces up to the rail on either side.
    for (const u of bays) {
      const p = at(u)
      const foot = point(u, p.deck, side + inset / width)
      const top = point(u, p.railLow, side + inset / width)
      wood.push(timber(foot, top, 0.12, 0.12, new Vector3(along[0], 0, along[1])))
      const reach = 0.56
      for (const direction of [-1, 1]) {
        const v = u + (direction * reach) / FOOTBRIDGE.length
        if (v < 0 || v > 1) continue
        const q = at(v)
        wood.push(timber(point(u + (direction * 0.03) / FOOTBRIDGE.length, p.deck + 0.05, side + inset / width), point(v, q.railLow + 0.02, side + inset / width), 0.09, 0.09))
      }
    }
    // End posts.
    for (const u of [0.002, 0.998]) {
      const p = at(u)
      wood.push(timber(point(u, p.beam, side + inset / width), point(u, p.rail, side + inset / width), 0.15, 0.15, new Vector3(along[0], 0, along[1])))
    }
  }
  // The deck: planks across, in runs; and cross beams under it at each bay.
  for (let i = 0; i < 160; i += 1) {
    const u = (i + 0.5) / 160
    const p = at(u)
    wood.push(timber(point(u, p.deck - 0.03, -0.02), point(u, p.deck - 0.03, 1.02), 0.22, 0.05, UP))
  }
  for (const u of bays) {
    const p = at(u)
    wood.push(timber(point(u, p.beam + 0.12, 0), point(u, p.beam + 0.12, 1), 0.14, 0.2))
  }

  // The trestle: on each side a post from the beam down to the bank (the outer one raked), crossed planks between, stone footings.
  for (const side of [0, 1]) {
    const posts = trestle.map(({ u, foot, size }) => {
      const p = at(u)
      const top = point(u, p.beam, side)
      const base = new Vector3(foot[0] + across.x * width * side, Math.max(0, heightAt(foot[0] + across.x * width * side, foot[2] + across.z * width * side)), foot[2] + across.z * width * side)
      return { top, base, size }
    })
    for (const { top, base, size } of posts) {
      wood.push(timber(base.clone().setY(base.y + 0.2), top, Math.max(0.16, size), Math.max(0.16, size), new Vector3(along[0], 0, along[1])))
      stone.push(block(base.clone().setY(base.y + 0.05), [0.5, 0.36, 0.5]))
    }
    const [first, second] = posts
    const lerpPost = (post, t) => post.base.clone().lerp(post.top, t)
    wood.push(timber(lerpPost(first, 0.15), lerpPost(second, 0.85), 0.2, 0.05, new Vector3(across.x, 0, across.z)))
    wood.push(timber(lerpPost(first, 0.85), lerpPost(second, 0.15), 0.2, 0.05, new Vector3(across.x, 0, across.z)))
  }
  // Ties across the trestle, between its two sides.
  for (const { u } of trestle) {
    const p = at(u)
    wood.push(timber(point(u, p.beam - 0.5, 0), point(u, p.beam - 0.5, 1), 0.12, 0.18))
    wood.push(timber(point(u, p.beam - 1.6, 0), point(u, p.beam - 1.6, 1), 0.12, 0.18))
  }

  // Stairs from the deck's near end down to the bar, on the far side, out of the drawing's sight.
  const start = at(0)
  const flight = 13
  for (let step = 0; step < flight; step += 1) {
    const drop = (start.deck - 0.4) * ((step + 1) / flight)
    const out = 0.3 * (step + 0.6)
    const centre = new Vector3(start.x, start.deck - drop, start.z).addScaledVector(across, width + out).addScaledVector(new Vector3(along[0], 0, along[1]), 0.55)
    const tread = new Vector3(along[0], 0, along[1])
    wood.push(timber(centre.clone().addScaledVector(tread, -0.55), centre.clone().addScaledVector(tread, 0.55), 0.3, 0.05, UP))
  }
  for (const edge of [0, 1.1]) {
    const from = new Vector3(start.x, start.deck, start.z).addScaledVector(across, width).addScaledVector(new Vector3(along[0], 0, along[1]), edge)
    const to = from.clone().addScaledVector(across, 0.3 * flight + 0.2).setY(0.25)
    wood.push(timber(from, to, 0.07, 0.25, UP))
  }

  const geometry = mergeGeometries(wood)
  const footings = mergeGeometries(stone)
  wood.forEach((each) => each.dispose())
  stone.forEach((each) => each.dispose())
  return { geometry, footings }
}

/** The earth ramp at the bridge's far end, down to the bank: a long mound of gravel and grass. */
function buildRamp() {
  const end = FOOTBRIDGE.at(1)
  const { along, away, width } = FOOTBRIDGE
  const forward = new Vector3(along[0], 0, along[1])
  const across = new Vector3(away[0], 0, away[1])
  const pieces = []
  const steps = 14
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps
    const top = (end.deck - 0.05) * (1 - t) + 0.25 * t
    const centre = new Vector3(end.x, top / 2, end.z).addScaledVector(forward, 0.4 + t * 11).addScaledVector(across, width / 2)
    const box = new BoxGeometry(11 / steps + 0.05, top, width + 1.4 + 2 * (1 - t))
    const basis = new Matrix4().makeBasis(forward, UP, new Vector3().crossVectors(forward, UP).normalize())
    basis.setPosition(centre)
    box.applyMatrix4(basis)
    pieces.push(box)
  }
  const geometry = mergeGeometries(pieces)
  pieces.forEach((each) => each.dispose())
  return geometry
}

export function Bridge() {
  const parts = useMemo(() => {
    const { geometry, footings } = buildBridge()
    const texture = timberTexture()
    const wood = new MeshStandardMaterial({ map: texture, color: new Color('#c9bcae'), roughness: 0.86, metalness: 0 })
    const rock = new MeshStandardMaterial({ color: new Color('#8b8e88'), roughness: 0.92 })
    const earth = new MeshStandardMaterial({ color: new Color('#7b7458'), roughness: 1 })
    const meshes = [new Mesh(geometry, wood), new Mesh(footings, rock), new Mesh(buildRamp(), earth)]
    for (const mesh of meshes) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
    return { meshes, materials: [wood, rock, earth], texture }
  }, [])
  useEffect(
    () => () => {
      for (const mesh of parts.meshes) mesh.geometry.dispose()
      for (const material of parts.materials) material.dispose()
      parts.texture?.dispose()
    },
    [parts],
  )
  return (
    <>
      {parts.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}
