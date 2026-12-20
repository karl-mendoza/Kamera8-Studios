import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, Euler, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { useSpruceForestTexture } from '@/hooks/useSpruceForestTexture'
import { windGain } from '@/components/weather/wind'
import { spruceForestMaterial, spruceMaterials, spruceModel, spruceTree } from '../../sketch/spruce3d'
import { BUSH_PLACES, TREES } from './layout'
import { cards, foliageMaterial, grassTexture, twigTexture } from './foliage'
import { branching, stone } from './plantShapes'
import { NOT_REFLECTED } from './Water'
import { STRIDE } from './world'

/** A plant material: lit, shadowed, coloured by its vertices and each instance's tint; swaying a little in the wind if `sway` (more as the weather's wind rises). */
function plantMaterial(sway, time) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })
  if (sway > 0) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.time = time
      shader.uniforms.windGain = windGain
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;\nuniform float windGain;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 rooted = instanceMatrix[3].xyz;
#else
vec3 rooted = vec3(0.0);
#endif
float bend = max(position.y, 0.0);
bend *= bend;
float phase = time * 0.85 + rooted.x * 0.071 + rooted.z * 0.053;
transformed.x += (sin(phase) + 0.35 * sin(phase * 2.7)) * ${sway.toFixed(4)} * windGain * bend;
transformed.z += cos(phase * 0.77) * ${(sway * 0.6).toFixed(4)} * windGain * bend;`,
      )
    }
    material.customProgramCacheKey = () => `plant-sway-${sway}`
  }
  return material
}

const matrix = new Matrix4()
const turn = new Quaternion()
const euler = new Euler()
const at = new Vector3()
const size = new Vector3()
const tint = new Color()

/** Instances from the world's packed list (x, y, z, height, width, turn, tint, lean), each tinted by `tinted(t)`. */
function instances(geometry, material, data, tinted) {
  const count = data.length / STRIDE
  const mesh = new InstancedMesh(geometry, material, Math.max(1, count))
  mesh.count = count
  let i = 0
  const put = (x, y, z, height, width, yaw, shadeOf, lean) => {
    euler.set(lean, yaw, lean * 0.6)
    turn.setFromEuler(euler)
    matrix.compose(at.set(x, y, z), turn, size.set(width, height, width))
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, tinted(shadeOf, tint))
    i += 1
  }
  for (let k = 0; k < data.length; k += STRIDE) put(data[k], data[k + 1], data[k + 2], data[k + 3], data[k + 4], data[k + 5], data[k + 6], data[k + 7])
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
  mesh.computeBoundingBox()
  return mesh
}

/**
 * Everything that grows, and the stones: the forest along the horizon,
 * willow scrub over the flats, still bare, spruce near by, the drawing's own
 * spruces and bare aspens on the right and left, the bare bushes on the bar,
 * last year's grass on the banks, and stones along the water. Swaying a
 * little, unless still.
 */
export function Plants({ world, still, low }) {
  const time = useMemo(() => ({ value: 0 }), [])
  const forestTexture = useSpruceForestTexture()
  const parts = useMemo(() => {
    const { spruces, firs, willows, stones, grass } = world.plants
    const pine = spruceMaterials(time)
    const far = spruceForestMaterial(forestTexture)
    const textures = [twigTexture(), grassTexture()]
    const scrub = foliageMaterial(textures[0], time, 0.025)
    const blades = foliageMaterial(textures[1], time, 0.07)
    const rock = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 })
    const bark = plantMaterial(0.0005, time)

    const placed = TREES.filter((tree) => tree.kind === 'spruce').map(({ foot, height, width }, index) => {
      const tree = spruceModel({ width, height, seed: 71 + index * 13, low }, pine)
      tree.position.set(foot[0], foot[1] - 0.1, foot[2])
      tree.rotation.y = index * 1.7
      return tree
    })
    const evergreen = (t, out) => out.setRGB(0.86 + 0.26 * t, 0.92 + 0.18 * t, 0.86 + 0.1 * t)
    // The riverbank woods are close enough to orbit. Keep their branches in 3D and instance each part.
    const aspect = 0.35
    const sapling = spruceTree({ aspect, whorls: low ? 9 : 14, around: 4, simplified: true })
    const nearTrees = Object.entries(sapling).map(([part, geometry]) => {
      geometry.scale(1 / aspect, 1, 1 / aspect) // instances() supplies the width and height separately.
      const mesh = instances(geometry, pine[part], spruces, evergreen)
      mesh.castShadow = true
      mesh.receiveShadow = part === 'body'
      return mesh
    })
    const forest = instances(cards(3), far, firs, (t, out) => out.setRGB(0.78 + 0.3 * t, 0.84 + 0.24 * t, 0.8 + 0.16 * t))
    forest.receiveShadow = true
    const flats = instances(cards(3), scrub, willows, (t, out) => (t < 0.4 ? out.setRGB(0.98, 0.9, 0.86) : t < 0.75 ? out.setRGB(0.9, 0.88, 0.86) : out.setRGB(0.82, 0.82, 0.8)))
    flats.castShadow = true
    flats.receiveShadow = true
    // Toned to the meadow under them, so the tufts read as one dry sward rather than as pale puffs on it.
    const meadow = instances(cards(3, 0.3), blades, grass, (t, out) => out.setRGB(0.5 + 0.2 * t, 0.5 + 0.19 * t, 0.44 + 0.15 * t))
    meadow.receiveShadow = true
    meadow.layers.set(NOT_REFLECTED)
    const pebbles = instances(stone(), rock, stones, (t, out) => out.setRGB(0.8 + 0.4 * t, 0.8 + 0.38 * t, 0.8 + 0.34 * t))
    pebbles.castShadow = true
    pebbles.receiveShadow = true
    pebbles.layers.set(NOT_REFLECTED)

    // The bare aspens and bushes, each grown on its own.
    const bare = [
      ...TREES.filter((tree) => tree.kind === 'aspen').map(({ foot, height }, index) =>
        branching({ height, spread: 0.55, depth: 4, seed: 400 + index, bark: '#d9d5cb', twig: '#857a6e', lean: 0.05 }).translate(foot[0], foot[1] - 0.1, foot[2]),
      ),
      ...BUSH_PLACES.map(({ foot, height }, index) =>
        branching({ height: height * 1.1, spread: 1.15, stems: 5, depth: 3, seed: 500 + index, bark: '#6e5a4c', twig: '#8a6f5d', lean: 0.2 }).translate(foot[0], foot[1] - 0.05, foot[2]),
      ),
    ]
    const branches = new Mesh(mergeGeometries(bare), bark)
    bare.forEach((each) => each.dispose())
    branches.castShadow = true
    branches.receiveShadow = true
    return { placed, pine, meshes: [...placed, ...nearTrees, forest, flats, meadow, pebbles, branches], materials: [pine.body, pine.boughs, far, scrub, blades, rock, bark], textures }
  }, [world, time, forestTexture, low])

  useEffect(
    () => () => {
      for (const object of parts.meshes) object.traverse((mesh) => {
        mesh.geometry?.dispose()
        mesh.dispose?.()
      })
      for (const material of parts.materials) material.dispose()
      parts.pine.dispose()
      for (const texture of parts.textures) texture?.dispose()
    },
    [parts],
  )

  useFrame((state) => {
    if (still) return
    time.value = state.clock.elapsedTime
    parts.placed.forEach((tree, index) => {
      tree.rotation.z = 0.005 * windGain.value * Math.sin(time.value * 0.85 + index * 1.7)
    })
  })

  return (
    <>
      {parts.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}
