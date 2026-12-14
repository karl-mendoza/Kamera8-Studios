import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, Object3D, Vector4,
} from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { NOISE } from '../../about/banff3d/glsl'
import { farShoreAt, nearShoreAt } from '../sketch/contactScene'
import { FRAME } from './paddling'

// As in Banff's Water, reflect the lit geometry with a second, lower
// resolution camera. Fade from the reflected peaks into glacial shallows.
const SHADER = {
  name: 'ContactLake',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    time: { value: 0 }, night: { value: 0 },
    vessels: { value: [new Vector4(), new Vector4()] },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 reflected;
    varying vec2 lake;
    varying float bank;
    attribute float depth;
    void main() {
      reflected = textureMatrix * vec4(position, 1.0);
      lake = (modelMatrix * vec4(position, 1.0)).xz;
      bank = depth;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float night;
    uniform vec4 vessels[2];
    varying vec4 reflected;
    varying vec2 lake;
    varying float bank;
    ${NOISE}
    void main() {
      vec2 p = lake * vec2(1.1, 2.4);
      float train = sin(p.y * 2.4 - 2.1*time + sin(p.x*0.8));
      float ripple = valueNoise(p + vec2(-0.31*time, 0.68*time)) - 0.5;
      vec2 uv = reflected.xy / reflected.w;
      uv += vec2(0.002*ripple, 0.009*train + 0.018*ripple);
      vec4 mirror = texture2D(tDiffuse, uv);
      float shadow = 0.0;
      float foam = 0.0;
      for (int i=0; i<2; i++) {
        vec4 boat = vessels[i];
        vec2 d = lake - boat.xy;
        vec2 q = vec2(dot(d,boat.zw), dot(d,vec2(-boat.w,boat.z)));
        float reach = i == 0 ? 2.6 : 1.69;
        vec2 local = q / vec2(reach,0.58);
        shadow += exp(-1.65*dot(local,local));
        float bow = length(vec2((q.x-reach+0.52)*0.58, q.y));
        foam += (1.0 - smoothstep(0.02,0.18,abs(bow-0.34-0.08*train))) * smoothstep(reach-0.7,reach,q.x);
      }
      vec3 deep = mix(vec3(0.16,0.41,0.43), vec3(0.011,0.034,0.057), night);
      vec3 sky = mix(vec3(0.68,0.79,0.83), vec3(0.075,0.13,0.20), night);
      vec3 water = mix(deep, sky, 0.41 + ripple*0.26 + train*0.06);
      water = mix(water, mirror.rgb, mirror.a*(0.52 + 0.23*exp(-0.06*abs(lake.y)))) * (1.0 - 0.63*shadow);
      float glint = smoothstep(0.37,0.54,ripple + 0.11*train);
      water += (foam*0.55 + glint*0.39) * mix(1.0, 0.24, night);
      gl_FragColor = vec4(water, 0.93 + 0.07*smoothstep(0.0,6.0,bank));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
}

function waterMirror() {
  const vertices = []
  const indices = []
  const depth = []
  const { scale, slope } = FRAME
  for (let i = 0; i <= 160; i++) {
    const x = FRAME.width * i / 160
    const far = farShoreAt(x)
    const near = nearShoreAt(x)
    for (const y of [far, far + 8, near - 8, near]) {
      vertices.push((x - FRAME.x) / scale, (FRAME.y - y) / (slope * scale), 0)
      depth.push(Math.min(y - far, near - y))
    }
    if (i === 0) continue
    for (let j = 4 * (i - 1); j < 4 * i - 1; j++) indices.push(j, j + 1, j + 4, j + 4, j + 1, j + 5)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('depth', new Float32BufferAttribute(depth, 1))
  geometry.setIndex(indices)
  const mirror = new Reflector(geometry, { shader: SHADER, multisample: 0 })
  mirror.rotation.x = -Math.PI / 2
  mirror.material.transparent = true
  mirror.material.depthWrite = false
  return {
    mirror,
    update(frame, night) {
      const { uniforms } = mirror.material
      uniforms.time.value = frame.t
      uniforms.night.value = night
      frame.boats.forEach(({ x, z, yaw }, i) => {
        uniforms.vessels.value[i].set(x, z, Math.cos(yaw), Math.sin(yaw))
      })
    },
  }
}

// Wake ribbons and widening rings are written to one reusable triangle
// buffer. Their widths are measured on the water, including around turns.
function waveMesh() {
  const shape = new BufferGeometry()
  const positions = new BufferAttribute(new Float32Array(4096 * 3), 3).setUsage(DynamicDrawUsage)
  const colors = new BufferAttribute(new Float32Array(4096 * 4), 4).setUsage(DynamicDrawUsage)
  shape.setAttribute('position', positions)
  shape.setAttribute('color', colors)
  const mesh = new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, depthWrite: false, transparent: true, side: DoubleSide }))
  mesh.renderOrder = 2
  mesh.frustumCulled = false
  const point = (i, [x, y, z], color, alpha) => {
    positions.setXYZ(i, x, y, z)
    colors.setXYZW(i, color.r, color.g, color.b, alpha)
  }
  let count
  function segment(a, b, width, color, opacity) {
    const dx = b[0] - a[0]
    const dz = b[2] - a[2]
    const factor = width / (Math.hypot(dx, dz) || 1)
    const corner = (v, side) => point(count++, [v[0] - dz * factor * side, 0.014, v[2] + dx * factor * side], color, opacity)
    corner(a, -1)
    corner(a, 1)
    corner(b, -1)
    corner(b, -1)
    corner(a, 1)
    corner(b, 1)
  }
  function draw({ boats, rings }, light) {
    count = 0
    for (const { wake } of boats) {
      for (const trail of wake) {
        for (let i = 1; i < trail.length; i++) {
          const fade = 1 - i / trail.length
          segment(trail[i - 1], trail[i], 0.062 * fade, light.gleam, 0.62 * fade)
        }
      }
    }
    for (const { x, z, radius, strength } of rings) {
      for (const size of [1, 0.64]) {
        const r = size * radius
        let a = [x + r, 0, z]
        for (let j = 1; j <= 24; j++) {
          const theta = j * Math.PI / 12
          const b = [x + r * Math.cos(theta), 0, z + r * Math.sin(theta)]
          segment(a, b, 0.028, size === 1 ? light.ripple : light.gleam, strength * 0.9)
          a = b
        }
      }
    }
    shape.setDrawRange(0, count)
    positions.needsUpdate = colors.needsUpdate = true
  }
  return { mesh, draw }
}

export function LakeWater({ fleet, air, reflectionScale }) {
  const { viewport: { dpr }, size } = useThree()
  const { mirror, update } = useMemo(() => waterMirror(), [])
  const waves = useMemo(() => waveMesh(), [])
  const drop = useMemo(() => new Object3D(), [])
  const drops = useRef(null)
  useEffect(() => {
    const ratio = dpr * reflectionScale
    mirror.getRenderTarget().setSize(Math.max(128, Math.round(size.width * ratio)), Math.max(48, Math.round(size.height * ratio)))
  }, [dpr, mirror, reflectionScale, size])
  useEffect(() => () => {
    mirror.geometry.dispose()
    mirror.dispose()
    waves.mesh.geometry.dispose()
    waves.mesh.material.dispose()
  }, [mirror, waves])

  useFrame(() => {
    const frame = fleet.frame
    update(frame, air.live.night)
    waves.draw(frame, air.live)
    drops.current.count = frame.spray.length
    frame.spray.forEach((at, i) => {
      drop.position.fromArray(at)
      drop.updateMatrix()
      drops.current.setMatrixAt(i, drop.matrix)
    })
    drops.current.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <primitive object={mirror} />
      <primitive object={waves.mesh} />
      <instancedMesh ref={drops} args={[null, null, 48]} frustumCulled={false}>
        <sphereGeometry args={[0.024, 6, 4]} />
        <meshStandardMaterial color="#d3ebef" roughness={0.14} />
      </instancedMesh>
    </>
  )
}
