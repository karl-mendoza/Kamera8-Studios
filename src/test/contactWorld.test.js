// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ShaderLib, Vector3 } from 'three'
import { FRAME } from '@/components/contact/lake/paddling'
import { contactWorld, sceneCamera, SUN } from '@/components/contact/scene3d/contactWorld'
import { rangeMaterial } from '@/components/contact/scene3d/rangeMaterial'
import { buildScene, FACES, glacierAt, glacierInside, rangeNoise } from '@/components/contact/sketch/contactScene'

const camera = sceneCamera()
camera.updateMatrixWorld()
const point = new Vector3()

/** Where a point of the 3D world falls in the drawing (its units), through the 3D view's own camera; and whether the camera sees it at all. */
function drawn(position, k) {
  point.fromBufferAttribute(position, k).project(camera)
  return [((point.x + 1) / 2) * FRAME.width, ((1 - point.y) / 2) * FRAME.bottom, Math.abs(point.z) <= 1]
}

/** The ridge's height at x, unless x lies so near halfway between two of its columns that rounding could pick either. */
const ridgeAt = (ridge, x) => (Math.abs(x - Math.floor(x) - 0.5) < 0.01 ? undefined : ridge(x))

/**
 * A grid mesh built as the ranges and the forest slope are, each column of its
 * points straight down the drawing: every point where the drawing has it (and
 * its depth), and its depth at any point of the drawing it covers.
 */
function surfaceOf(mesh) {
  const { position } = mesh.geometry.attributes
  const points = Array.from({ length: position.count }, (_, k) => [...drawn(position, k).slice(0, 2), position.getZ(k)])
  let width = 1
  while (points[width][0] > points[width - 1][0]) width++
  const rows = points.length / width
  const columns = Array.from({ length: width }, (_, i) => Array.from({ length: rows }, (_, j) => points[j * width + i]))
  const x0 = columns[0][0][0]
  const x1 = columns.at(-1)[0][0]
  const depthDown = (column, y) => {
    if (y < column[0][1] || y > column.at(-1)[1]) return undefined
    let j = 1
    while (column[j][1] < y) j++
    const [, ya, za] = column[j - 1]
    const [, yb, zb] = column[j]
    return za + ((zb - za) * (y - ya)) / (yb - ya || 1)
  }
  return {
    points,
    width,
    depthAt(x, y) {
      if (x < x0 || x > x1) return undefined
      const across = ((x - x0) / (x1 - x0)) * (width - 1)
      const i = Math.min(width - 2, Math.floor(across))
      const a = depthDown(columns[i], y)
      const b = depthDown(columns[i + 1], y)
      return a === undefined || b === undefined ? undefined : a + (b - a) * (across - i)
    },
  }
}

/** How far in front of `back`'s points `front` lies wherever it covers them (least), and at how many it does. */
function clearance(front, back) {
  let least = Infinity
  let covered = 0
  for (const [x, y, z] of back.points) {
    const depth = front.depthAt(x, y)
    if (depth === undefined) continue
    covered++
    least = Math.min(least, depth - z)
  }
  return { least, covered }
}

describe('Contact 3D range', () => {
  let world
  let scene
  beforeAll(() => {
    world = contactWorld({ detail: 1, plants: 1 })
    scene = buildScene()
  })
  afterAll(() => world.dispose())

  it('puts every point of the near range where the drawing has it, under the drawing\'s own skyline', () => {
    const near = world.group.getObjectByName('near range')
    const { position, sketch } = near.geometry.attributes
    let error = 0
    let unseen = 0
    for (let k = 0; k < position.count; k++) {
      const [x, y, seen] = drawn(position, k)
      error = Math.max(error, Math.abs(x - sketch.getX(k)), Math.abs(y - sketch.getY(k)))
      if (!seen) unseen++
    }
    expect(error).toBeLessThan(0.01)
    expect(unseen).toBe(0)
    const { width } = surfaceOf(near)
    let skyline = 0
    let checked = 0
    for (let i = 0; i < width; i++) {
      const top = ridgeAt(scene.range.ridge, sketch.getX(i))
      if (top === undefined) continue
      skyline = Math.max(skyline, Math.abs(sketch.getY(i) - top))
      checked++
    }
    expect(checked).toBeGreaterThan(0.9 * width)
    expect(skyline).toBeLessThan(1e-3)
  })

  it('stands the far range on the drawing\'s far skyline', () => {
    const far = world.group.getObjectByName('far range')
    const { position } = far.geometry.attributes
    const { points, width } = surfaceOf(far)
    let skyline = 0
    let checked = 0
    for (let i = 0; i < width; i++) {
      const [x, y] = points[i]
      const top = ridgeAt(scene.far.ridge, x)
      if (top === undefined) continue
      skyline = Math.max(skyline, Math.abs(y - top))
      checked++
    }
    let unseen = 0
    for (let k = 0; k < position.count; k++) if (!drawn(position, k)[2]) unseen++
    expect(checked).toBeGreaterThan(0.9 * width)
    expect(skyline).toBeLessThan(0.01)
    expect(unseen).toBe(0)
  })

  it('keeps the forest in front of the near range, and the near range in front of the far one', () => {
    const near = surfaceOf(world.group.getObjectByName('near range'))
    const far = surfaceOf(world.group.getObjectByName('far range'))
    const woods = surfaceOf(world.group.getObjectByName('forest slope'))
    const ranges = clearance(near, far)
    const forest = clearance(woods, near)
    expect(ranges.covered).toBeGreaterThan(5000)
    expect(ranges.least).toBeGreaterThan(1)
    expect(forest.covered).toBeGreaterThan(1000)
    expect(forest.least).toBeGreaterThan(0.5)
  })

  it('turns to the sun the faces the drawing has in the sun, and the others from it', () => {
    const near = world.group.getObjectByName('near range')
    const { normal, range } = near.geometry.attributes
    const sun = new Vector3(...SUN).normalize()
    const facing = FACES.map(() => ({ sum: 0, count: 0 }))
    const n = new Vector3()
    for (let k = 0; k < normal.count; k++) {
      const below = range.getX(k)
      if (below < 20 || below > 200) continue
      const face = FACES.findIndex(({ fall }) => Math.abs(fall - range.getW(k)) < 1e-6)
      n.fromBufferAttribute(normal, k)
      facing[face].sum += Math.max(0, n.dot(sun))
      facing[face].count++
    }
    const light = facing.map(({ sum, count }) => sum / count)
    const lit = light.filter((_, i) => FACES[i].lit)
    const shaded = light.filter((_, i) => !FACES[i].lit)
    // Each face the drawing has in the sun gets far more of it than any it shades.
    expect(Math.min(...lit) - Math.max(...shaded)).toBeGreaterThan(0.25)
  })

  it('measures the glacier\'s edge just where the drawing draws it', () => {
    let disagree = 0
    let within = 0
    let steepest = 0
    const step = 2.5
    for (let y = 290; y <= 700; y += step) {
      for (let x = 1940; x <= 2290; x += step) {
        const inside = glacierInside(x, y)
        if (inside > 0 !== glacierAt(x, y)) disagree++
        if (inside > 0) within++
        steepest = Math.max(steepest, Math.abs(glacierInside(x + step, y) - inside), Math.abs(glacierInside(x, y + step) - inside))
      }
    }
    expect(disagree).toBe(0)
    expect(within).toBeGreaterThan(1000)
    // A distance, changing no faster than the edge's waver allows, so it can be drawn from the vertices' values.
    expect(steepest).toBeLessThan(1.25 * step)
  })

  it('builds both ranges\' materials on three\'s standard shader, every addition in place', () => {
    const rock = rangeMaterial()
    const built = (material) => {
      const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }
      material.onBeforeCompile(shader)
      return shader
    }
    try {
      const near = built(rock.material)
      const far = built(rock.far)
      expect(near.vertexShader).toContain('attribute vec4 shade;')
      expect(near.vertexShader).toContain('vShade = shade;')
      const fragment = near.fragmentShader
      const rockAt = fragment.indexOf('Rock rock = rockAt(vSketch, vRange, vShade.x, vShade.w);')
      expect(rockAt).toBeGreaterThan(fragment.indexOf('Rock rockAt('))
      for (const use of [
        'diffuseColor.rgb = rock.colour;',
        'roughnessFactor = rock.roughness;',
        'normal = rockRelief(-vViewPosition, normal, rock.relief);',
        'reflectedLight.directDiffuse *= vShade.z * rangeLight.x * rock.warmth;',
        'reflectedLight.indirectDiffuse *= rangeLight.y * vShade.y * rock.bounce;',
        'outgoingLight = mix(outgoingLight, rangeAir, rock.haze);',
      ]) expect(fragment.indexOf(use)).toBeGreaterThan(rockAt)
      for (const piece of [
        'uniform vec4 rangeLight;',
        'reflectedLight.indirectDiffuse *= rangeLight.y;',
        'outgoingLight = mix(outgoingLight, rangeAir, min(1.0, 1.9 * rangeLight.z));',
      ]) expect(far.fragmentShader).toContain(piece)

      // Every row of crevasses lies across the glacier.
      const rows = near.uniforms.rangeIcefall.value
      expect(rows).toHaveLength(rock.material.defines.ICEFALL_ROWS)
      for (const { x: level, y: middle, z: half } of rows) {
        expect(half).toBeGreaterThan(10)
        expect(glacierAt(middle, level)).toBe(true)
      }

      // One light for both ranges, dark by night.
      expect(far.uniforms.rangeLight).toBe(near.uniforms.rangeLight)
      expect(far.uniforms.rangeAir).toBe(near.uniforms.rangeAir)
      rock.light(1, 1)
      const night = near.uniforms.rangeAir.value.toArray()
      rock.light(0, 1)
      expect(Math.max(...night)).toBeLessThan(0.25 * Math.min(...near.uniforms.rangeAir.value.toArray()))
    } finally {
      rock.material.dispose()
      rock.far.dispose()
    }
  })

  it('works the rock\'s noise out on the GPU to the bit, as the drawing does', () => {
    const rock = rangeMaterial()
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }
    rock.material.onBeforeCompile(shader)
    rock.material.dispose()
    rock.far.dispose()
    const [, across, down, seed, mix] = shader.fragmentShader
      .match(/uint h = uint\(x\) \* (\d+)u \^ uint\(y\) \* (\d+)u \^ (\d+)u;[^\n]*\n\s*h = \(h \^ \(h >> 13u\)\) \* (\d+)u;/)
      .map(Number)
    // rangeHash as the GPU works it, in 32-bit unsigned integers.
    const hash = (x, y) => {
      let h = Math.imul(x, across) ^ Math.imul(y, down) ^ seed
      h = Math.imul(h ^ (h >>> 13), mix)
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296
    }
    // At whole numbers value noise is its hash.
    for (let x = -64; x <= 1600; x += 37) {
      for (let y = -32; y <= 640; y += 29) expect(hash(x, y)).toBe(rangeNoise(x, y))
    }
  })
})
