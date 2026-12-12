import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, UniformsLib, UniformsUtils, Vector3 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { NOISE } from './glsl'
import { SUN } from './layout'

/** Layers: the reflection leaves out what is too small or too near the water to show in it. */
export const NOT_REFLECTED = 3

const WATER = {
  name: 'BanffWater',
  uniforms: UniformsUtils.merge([
    UniformsLib.fog,
    {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      time: { value: 0 },
      waterColour: { value: null },
      shallowColour: { value: null },
      sunColour: { value: null },
      sunDirection: { value: new Vector3() },
      glint: { value: 1 },
    },
  ]),
  vertexShader: /* glsl */ `
uniform mat4 textureMatrix;
attribute float depth;
varying vec4 vReflected;
varying vec3 vWorld;
varying float vDepth;
#include <common>
#include <fog_pars_vertex>
void main() {
  vReflected = textureMatrix * vec4(position, 1.0);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vDepth = depth;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`,
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float time;
uniform vec3 waterColour;
uniform vec3 shallowColour;
uniform vec3 sunColour;
uniform vec3 sunDirection;
uniform float glint;
varying vec4 vReflected;
varying vec3 vWorld;
varying float vDepth;
#include <common>
#include <fog_pars_fragment>
${NOISE}

/*
 * One train of small waves: its slope at p, travelling along its heading
 * and carried downstream (+x) by the current. Faded out where it is too fine
 * for the pixel it falls in (by how far its phase turns across that pixel),
 * so the water further off is smooth rather than noisy; how steep the part
 * faded out was is added to \`lost\`, which smears the reflection instead.
 */
vec2 wave(vec2 p, vec2 dx, vec2 dy, vec2 heading, float wavelength, float steepness, float offset, inout float lost) {
  float k = 6.2832 / wavelength;
  float speed = 0.5 * sqrt(9.8 / k) + 0.3 * heading.x;
  float turn = k * (abs(dot(heading, dx)) + abs(dot(heading, dy)));
  float shown = 1.0 - smoothstep(0.4, 1.5, turn);
  lost += steepness * (1.0 - shown);
  return heading * (steepness * shown * cos(k * (dot(heading, p) - speed * time) + offset));
}

void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  vec2 p = vWorld.xz;
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  float lost = 0.0;
  vec2 slope = wave(p, dx, dy, vec2(0.96, 0.28), 3.4, 0.008, 0.0, lost)
    + wave(p, dx, dy, vec2(0.8, -0.6), 2.1, 0.008, 1.7, lost)
    + wave(p, dx, dy, vec2(0.995, 0.1), 1.3, 0.009, 3.4, lost)
    + wave(p, dx, dy, vec2(0.62, 0.785), 0.83, 0.008, 5.1, lost)
    + wave(p, dx, dy, vec2(0.93, -0.37), 0.52, 0.0075, 0.8, lost)
    + wave(p, dx, dy, vec2(0.3, 0.954), 0.33, 0.0065, 2.6, lost)
    + wave(p, dx, dy, vec2(0.97, 0.243), 0.21, 0.0055, 4.2, lost);
  // Gusts roughen the water in patches that drift downstream; between them it lies nearly still.
  float gust = 0.35 + 1.3 * smoothstep(0.2, 0.85, valueNoise(p / 17.0 - vec2(0.05 * time, 0.0)));
  slope *= gust;
  lost *= gust;
  vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
  float cosine = clamp(dot(view, normal), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - cosine, 5.0);

  // The world reflected, wavering with the ripples, and smeared up and down where they are too fine to see one by one.
  vec4 at = vReflected;
  at.xy += vec2(0.8 * slope.x, 1.6 * slope.y) * at.w;
  vec4 smear = vec4(0.0, min(0.5 * lost, 0.012) * at.w, 0.0, 0.0);
  vec3 reflected = texture2DProj(tDiffuse, at).rgb * 0.36
    + (texture2DProj(tDiffuse, at + smear).rgb + texture2DProj(tDiffuse, at - smear).rgb) * 0.22
    + (texture2DProj(tDiffuse, at + 2.0 * smear).rgb + texture2DProj(tDiffuse, at - 2.0 * smear).rgb) * 0.1;

  // The water's own colour, clearer and greener in the shallows, and how much of the bed shows through.
  vec3 body = mix(shallowColour, waterColour, smoothstep(0.1, 1.8, vDepth));
  float clear = (1.0 - smoothstep(0.15, 2.2, vDepth)) * (1.0 - fresnel);
  vec3 colour = mix(body, reflected, fresnel);
  float alpha = mix(1.0 - 0.88 * clear, 1.0, fresnel);
  // A soft line where the water meets the land.
  alpha *= smoothstep(-0.02, 0.35, vDepth);

  // The low sun glinting on the ripples (behind us, so only when looking back toward it).
  vec3 halfway = normalize(view + sunDirection);
  colour += sunColour * pow(max(dot(normal, halfway), 0.0), 600.0) * 3.0 * glint;

  gl_FragColor = vec4(colour, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`,
}

/** The water's surface as three's Reflector wants it: flat in its own x–y, turned to lie at the river's level. */
function surfaceGeometry({ positions, indices, depth }) {
  const flat = new Float32Array(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    flat[i] = positions[i]
    flat[i + 1] = -positions[i + 2]
    flat[i + 2] = 0
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(flat, 3))
  geometry.setAttribute('depth', new BufferAttribute(depth, 1))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * The river and its side channel: the world mirrored in it, broken by
 * ripples drifting downstream, clear over the gravel in the shallows and
 * darker where deep, meeting the land in a soft line.
 */
export function Water({ world, atmosphere, quality, still }) {
  const { gl, size, camera } = useThree()
  const reflector = useMemo(() => {
    const geometry = surfaceGeometry(world.water)
    const mirror = new Reflector(geometry, {
      shader: WATER,
      textureWidth: 256,
      textureHeight: 256,
      clipBias: 0.002,
      multisample: quality.reflectionSamples,
    })
    mirror.rotation.x = -Math.PI / 2
    mirror.renderOrder = 1
    const { material } = mirror
    material.transparent = true
    material.fog = true
    material.depthWrite = false
    const { uniforms } = material
    uniforms.waterColour.value = atmosphere.live.water
    uniforms.shallowColour.value = atmosphere.live.shallows
    uniforms.sunColour.value = atmosphere.live.sun
    uniforms.sunDirection.value.set(...SUN)
    return mirror
  }, [world, atmosphere, quality.reflectionSamples])

  // The reflection at a fraction of the canvas's own resolution.
  useEffect(() => {
    const ratio = gl.getPixelRatio() * quality.reflectionScale
    reflector.getRenderTarget().setSize(Math.max(64, Math.round(size.width * ratio)), Math.max(64, Math.round(size.height * ratio)))
  }, [reflector, gl, size, quality.reflectionScale])

  // Leave the smallest things out of the reflection.
  useEffect(() => {
    const mirrored = reflector.getReflectionCamera(camera)
    mirrored.layers.disable(NOT_REFLECTED)
  }, [reflector, camera])

  useEffect(
    () => () => {
      reflector.geometry.dispose()
      reflector.dispose()
    },
    [reflector],
  )

  useFrame((state) => {
    const { uniforms } = reflector.material
    if (!still) uniforms.time.value = state.clock.elapsedTime
    uniforms.glint.value = 1 - atmosphere.live.night * 0.7
  })

  return <primitive object={reflector} />
}
