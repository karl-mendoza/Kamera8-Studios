/**
 * The Weddings drawing's space in three dimensions. The drawing is made
 * through a camera standing in the aisle (weddingScene.js CAMERA, project):
 * its eye 1.1 m above the meadow, looking up the aisle to the arbour. The 3D
 * view stands its camera in the same place, looking the same way through the
 * same lens, so every point the drawing places in metres falls where the
 * drawing has it, and anything the drawing places by eye (the peak, the
 * forest) can be stood back along its line of sight as far as it lies.
 *
 * World: x across (metres right of the camera), y up (metres above the
 * meadow), z towards us (a point Z metres ahead is at z = -Z).
 */
import { Color, PerspectiveCamera } from 'three'
import { VIEW_H, VIEW_W } from '../../sketch/pencil'
import { CAMERA } from '../weddingScene'

/** The camera's near and far planes (metres): the nearest grass is about 4 m off, the far range 9 km. */
export const NEAR = 1.5
export const FAR = 16000

/** A point of the drawing (x, y in its units) seen `D` metres ahead, in the world. */
export function toWorld(x, y, D, out = [0, 0, 0]) {
  out[0] = ((x - CAMERA.x) * D) / CAMERA.focal
  out[1] = CAMERA.eye - ((y - CAMERA.horizon) * D) / CAMERA.focal
  out[2] = -D
  return out
}

/** Where a point of the world falls in the drawing (x, y in its units), and how far ahead it is. */
export function toDrawing(x, y, z, out = [0, 0, 0]) {
  const D = -z
  out[0] = CAMERA.x + (CAMERA.focal * x) / D
  out[1] = CAMERA.horizon + (CAMERA.focal * (CAMERA.eye - y)) / D
  out[2] = D
  return out
}

/**
 * The 3D view's camera: the drawing's, its frustum off centre as the drawing's
 * view is (straight ahead falls at CAMERA.x across and CAMERA.horizon down the
 * 2400 × 1100 drawing), so the whole drawing fills the canvas laid over it.
 * A canvas taller than the drawing (`aspect` under 24 / 11, set from its
 * size) is the drawing with room above it, where the sky goes on up: the
 * frustum reaches as far higher, so what the drawing shows stays where it is,
 * and a view looking down has the peak above the drawing's top edge.
 */
export function weddingCamera() {
  const camera = new PerspectiveCamera()
  camera.manual = true
  camera.near = NEAR
  camera.far = FAR
  camera.aspect = VIEW_W / VIEW_H
  camera.position.set(0, CAMERA.eye, 0)
  const frame = () => {
    const k = NEAR / CAMERA.focal
    const above = Math.max(0, VIEW_W / camera.aspect - VIEW_H)
    camera.projectionMatrix.makePerspective(-CAMERA.x * k, (VIEW_W - CAMERA.x) * k, (CAMERA.horizon + above) * k, (CAMERA.horizon - VIEW_H) * k, NEAR, FAR)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  // Nothing else may change the lens: it is the drawing's.
  camera.updateProjectionMatrix = frame
  frame()
  camera.updateMatrixWorld()
  return camera
}

/** The lens on a canvas `aspect` wide for its height (weddingCamera): the drawing's, with the room above it. */
export function fitLens(camera, aspect) {
  camera.aspect = aspect
  camera.updateProjectionMatrix()
}

/**
 * The air between us and everything: a share of the sky's own light laid
 * over what is far off, the more the further (exponentially, as real haze),
 * each material as hazy as `boost` says. Injected into three's standard
 * material; `air` holds the shared uniforms (its colour, linear, and density),
 * set for the moment's light by `set`.
 */
export function createAir() {
  const uniforms = { airColor: { value: new Color('#e3e8ea') }, airDensity: { value: 1e-4 }, airBounce: { value: new Color(0, 0, 0) } }
  return {
    uniforms,
    /** The air's colour and density, and the light thrown back onto near things: the sky's (`sky`), `bounce` of it. */
    set(color, density, sky = null, bounce = 0) {
      uniforms.airColor.value.copy(color)
      uniforms.airDensity.value = density
      if (sky) uniforms.airBounce.value.copy(sky).multiplyScalar(bounce)
    },
  }
}

export function withAir(material, air, boost = 1, extra) {
  const previous = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer)
    Object.assign(shader.uniforms, air.uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAirDepth;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAirDepth = length(mvPosition.xyz);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 airColor;\nuniform float airDensity;\nvarying float vAirDepth;')
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight = mix(outgoingLight, airColor, 1.0 - exp(-airDensity * ${boost.toFixed(3)} * vAirDepth));\n#include <opaque_fragment>`,
      )
    extra?.(shader)
  }
  // Each boost (and extra) is its own program.
  const key = material.customProgramCacheKey?.bind(material)
  material.customProgramCacheKey = () => `${key ? key() : ''}air${boost}${extra ? extra.key ?? 'x' : ''}`
  return material
}
