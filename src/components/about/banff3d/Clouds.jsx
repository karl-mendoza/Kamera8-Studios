import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { NOISE } from './glsl'
import { CLOUDS, MIST_BANKS } from './layout'
import { billowTexture } from './textures'

/**
 * The drawing's clouds in the round: each a heap of soft billows turned to
 * face us, lit from above and shaded beneath (white by day, slate by
 * moonlight), where the drawing has them (the bank behind the range, the
 * cumulus over the valley, the small one high up), drifting a little; and its
 * mist, lying along the valley at the foot of the range and passing in thin
 * veils across the peaks. The water mirrors them.
 */

const CLOUD_VERTEX = /* glsl */ `
uniform float drift;
varying vec2 vUv;
varying float vLight;
void main() {
  vUv = uv;
  vec3 centre = instanceMatrix[3].xyz;
  float size = length(instanceMatrix[0].xyz);
  // Each billow's place in its cloud (0 at its top, 1 at its base) and how far its cloud drifts, in the instance colour.
  centre.x += instanceColor.g * drift;
  vec4 view = viewMatrix * vec4(centre, 1.0);
  view.xy += position.xy * size;
  gl_Position = projectionMatrix * view;
  vLight = clamp(0.66 + 0.8 * position.y - 0.6 * instanceColor.r, 0.0, 1.0);
}
`

const CLOUD_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec3 lit;
uniform vec3 shaded;
uniform vec3 air;
uniform float haze;
varying vec2 vUv;
varying float vLight;
void main() {
  vec4 billow = texture2D(map, vUv);
  vec3 colour = mix(shaded, lit * 1.25, vLight);
  gl_FragColor = vec4(mix(colour, air, haze), billow.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const MIST_VERTEX = /* glsl */ `
uniform float time;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vUv = uv;
  vec3 centre = instanceMatrix[3].xyz;
  float width = length(instanceMatrix[0].xyz);
  float height = length(instanceMatrix[1].xyz);
  // Opacity, how far it drifts and how slowly, in the instance colour.
  centre.x += instanceColor.g * sin(6.2832 * time / instanceColor.b);
  // Lying level, turned across to face us.
  vec3 toward = cameraPosition - centre;
  vec3 across = normalize(vec3(toward.z, 0.0, -toward.x));
  vec3 world = centre + across * position.x * width + vec3(0.0, position.y * height, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  vOpacity = instanceColor.r;
}
`

const MIST_FRAGMENT = /* glsl */ `
uniform vec3 mist;
uniform float time;
varying vec2 vUv;
varying float vOpacity;
${NOISE}
void main() {
  // A soft band, fading at its ends, thinner and thicker along it, its wisps drifting.
  float ends = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
  float band = pow(max(0.0, 1.0 - abs(vUv.y * 2.0 - 1.0)), 1.6);
  // Thick here, thin there, broken in places: never one even stripe.
  float wisps = smoothstep(0.12, 0.8, valueNoise(vec2(vUv.x * 6.0 + time * 0.012, vUv.y * 2.2 + 3.0)) * 0.7 + 0.3 * valueNoise(vec2(vUv.x * 15.0 - time * 0.02, vUv.y * 4.5)));
  wisps *= 0.65 + 0.35 * valueNoise(vec2(vUv.x * 41.0 + time * 0.03, vUv.y * 9.0 + 7.0));
  gl_FragColor = vec4(mist, vOpacity * ends * band * wisps);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const place = new Matrix4()
const at = new Vector3()
const data = new Color()

function clouds(atmosphere) {
  // Far billows first, so the near ones are laid over them.
  const billows = CLOUDS.flatMap(({ billows: list, drift }) => list.map((billow) => ({ ...billow, drift }))).sort(
    (a, b) => Math.hypot(...b.at) - Math.hypot(...a.at),
  )
  const texture = billowTexture()
  const material = new ShaderMaterial({
    uniforms: {
      map: { value: texture },
      lit: { value: atmosphere.live.cloud },
      shaded: { value: atmosphere.live.cloudShade },
      air: { value: atmosphere.live.fog },
      haze: { value: 0.18 },
      drift: { value: 0 },
    },
    vertexShader: CLOUD_VERTEX,
    fragmentShader: CLOUD_FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, billows.length)
  billows.forEach(({ at: [x, y, z], size, shade, drift }, index) => {
    mesh.setMatrixAt(index, place.makeScale(size, size, size).setPosition(at.set(x, y, z)))
    mesh.setColorAt(index, data.setRGB(shade, drift, 0))
  })
  mesh.frustumCulled = false
  return { mesh, material, texture }
}

function mist(atmosphere) {
  const material = new ShaderMaterial({
    uniforms: { mist: { value: atmosphere.live.mist }, time: { value: 0 } },
    vertexShader: MIST_VERTEX,
    fragmentShader: MIST_FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, MIST_BANKS.length)
  MIST_BANKS.forEach(({ at: [x, y, z], width, height, opacity, drift, period }, index) => {
    mesh.setMatrixAt(index, place.makeScale(width, height, 1).setPosition(at.set(x, y, z)))
    mesh.setColorAt(index, data.setRGB(opacity, drift, period))
  })
  mesh.frustumCulled = false
  return { mesh, material }
}

/** The clouds and the mist; drifting unless `still`. */
export function Clouds({ atmosphere, still }) {
  const parts = useMemo(() => ({ clouds: clouds(atmosphere), mist: mist(atmosphere) }), [atmosphere])
  useEffect(
    () => () => {
      for (const part of [parts.clouds, parts.mist]) {
        part.mesh.geometry.dispose()
        part.mesh.dispose()
        part.material.dispose()
      }
      parts.clouds.texture?.dispose()
    },
    [parts],
  )
  useFrame((state) => {
    if (still) return
    const time = state.clock.elapsedTime
    parts.clouds.material.uniforms.drift.value = Math.sin((2 * Math.PI * time) / 140)
    parts.mist.material.uniforms.time.value = time
  })
  return (
    <>
      <primitive object={parts.clouds.mesh} />
      <primitive object={parts.mist.mesh} />
    </>
  )
}
