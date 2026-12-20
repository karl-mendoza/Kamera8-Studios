import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BackSide, Color, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { NOISE } from './glsl'
import { ANTISOLAR, SUN, SUN_DISC } from './layout'

/** The bow's colours from its inside out, as the drawing has them (banffSketch.css), and how strongly each shows. */
const BOW = ['#9a78bd', '#7276bd', '#6e9ecf', '#8dbd7b', '#e6c96e', '#e2985a', '#d46a5a']
/** By moonlight a moonbow, as the drawing has it: its colours paler and cooler. */
const MOONBOW = ['#a796c5', '#9193c5', '#8eaacd', '#9cbba0', '#d2c79c', '#cda98a', '#c7918a']
const BOW_STRENGTH = [0.42, 0.52, 0.62, 0.7, 0.82, 0.8, 0.72]
const DAY_BOW = BOW.map((hex) => new Color(hex))
const NIGHT_BOW = MOONBOW.map((hex) => new Color(hex))

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  // On the far plane, behind everything.
  gl_Position.z = gl_Position.w;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 skyTop;
uniform vec3 skyMiddle;
uniform vec3 skyHorizon;
uniform vec3 sunGlow;
uniform vec3 sunDirection;
uniform vec3 sunDiscDirection;
uniform float night;
uniform float veil;
uniform vec3 antisolar;
uniform vec3 bowColours[7];
uniform float bowStrength[7];
uniform float bow;
uniform float stars;
uniform float time;
varying vec3 vDirection;
${NOISE}

/* A colour of the bow and how strongly it shows, i (0 … 6) from its violet to its red; the second bow runs the other way. */
vec4 bowStop(float i, float reversed) {
  float j = mix(i, 6.0 - i, reversed);
  int a = int(floor(j));
  int b = min(a + 1, 6);
  float t = j - floor(j);
  return vec4(mix(bowColours[a], bowColours[b], t), mix(bowStrength[a], bowStrength[b], t));
}

/* Across a bow's band (its middle 0, its colours from -0.5 to 0.5), soft at both edges as the drawing has it. */
vec4 bowAt(float across, float reversed) {
  float x = (across + 0.5) * 6.0;
  if (x <= -1.92 || x >= 7.44) return vec4(0.0);
  vec4 c = bowStop(clamp(x, 0.0, 6.0), reversed);
  if (x < 0.0) c.a *= 1.0 - x / -1.92;
  if (x > 6.0) c.a *= 1.0 - (x - 6.0) / 1.44;
  return c;
}

/* Seen fully up to \`from\` degrees above the horizon, fading out by \`to\`, where the shower thins. */
float climb(float elevation, float from, float to) {
  return pow(clamp((to - elevation) / (to - from), 0.0, 1.0), 1.4);
}

void main() {
  vec3 d = normalize(vDirection);
  float up = d.y;
  // Pale at the horizon (where the air is: the land fades into it), bluer overhead.
  vec3 colour = mix(skyHorizon, skyMiddle, smoothstep(-0.01, 0.2, up));
  colour = mix(colour, skyTop, smoothstep(0.14, 0.8, up));
  // Brighter and warmer toward the low sun, behind us on the left.
  vec2 across = normalize(d.xz + 1e-5);
  vec2 sunFlat = normalize(sunDirection.xz);
  float side = max(dot(across, sunFlat) * 0.5 + 0.5, 0.0);
  colour = mix(colour, sunGlow, 0.38 * side * side * side * (1.0 - smoothstep(0.0, 0.6, up)));
  float facing = max(dot(d, sunDirection), 0.0);
  colour += sunGlow * (0.25 * pow(facing, 6.0) + 0.6 * pow(facing, 120.0));
  // A small, softly edged solar disk; the night palette eases it into a quiet moon.
  float sunFacing = dot(d, sunDiscDirection);
  float disk = smoothstep(0.99998318, 0.99999278, sunFacing);
  float halo = smoothstep(0.99993, 0.99999, sunFacing);
  float rim = halo * (1.0 - disk);
  // Cloud (the weather's veil) hides the disc.
  float sunReveal = smoothstep(0.0, 1.8, time) * (1.0 - veil);
  vec3 diskColour = mix(vec3(1.0, 0.91, 0.72), vec3(0.72, 0.81, 0.94), night);
  colour = mix(colour, diskColour, disk * sunReveal * mix(0.94, 0.52, night));
  colour += sunGlow * rim * sunReveal * mix(0.1, 0.05, night);

  // The rainbow, 42° about the point opposite the sun, and the second bow at 51°: the sky brighter within, darker between.
  float angle = degrees(acos(clamp(dot(d, antisolar), -1.0, 1.0)));
  float elevation = degrees(asin(clamp(up, -1.0, 1.0)));
  float seenFirst = climb(elevation, 9.6, 22.9) * smoothstep(-1.0, 1.5, elevation) * bow;
  float seenSecond = climb(elevation, 11.5, 21.0) * smoothstep(-1.0, 1.5, elevation) * bow;
  float within = smoothstep(41.9 - 1.03 - 13.5, 41.9 - 1.03 - 4.5, angle) * (1.0 - smoothstep(41.9 - 0.87, 41.9 - 0.4, angle));
  colour = mix(colour, vec3(1.0), within * 0.22 * seenFirst);
  float between = smoothstep(41.9 + 0.9, 41.9 + 2.9, angle) * (1.0 - smoothstep(51.0 - 4.6, 51.0 - 1.5, angle));
  colour = mix(colour, colour * vec3(0.84, 0.88, 0.94), between * 0.5 * seenFirst);
  vec4 first = bowAt((angle - 41.9) / 2.07, 0.0);
  colour = mix(colour, first.rgb, first.a * 0.62 * seenFirst);
  vec4 second = bowAt((angle - 51.0) / 3.8, 1.0);
  colour = mix(colour, second.rgb, second.a * 0.36 * seenSecond);

  // Stars at night, twinkling, fewer near the horizon.
  if (stars > 0.001) {
    vec3 p = d * 260.0;
    vec3 cell = floor(p);
    float h = hash13(cell);
    if (h > 0.982) {
      vec3 centre = cell + 0.5 + (vec3(hash13(cell + 1.7), hash13(cell + 3.1), hash13(cell + 5.3)) - 0.5) * 0.6;
      float pixel = length(fwidth(p));
      float radius = max(0.07, pixel * 0.9);
      float glow = smoothstep(radius, 0.0, length(p - centre)) * (0.07 / radius);
      float twinkle = 0.75 + 0.25 * sin(time * (0.7 + 2.0 * h) + h * 400.0);
      float bright = pow((h - 0.982) / 0.018, 2.0);
      colour += vec3(0.85, 0.9, 1.0) * glow * twinkle * bright * stars * 2.2 * smoothstep(0.03, 0.3, up);
    }
  }

  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/**
 * The sky: pale at the horizon and bluer overhead, warmer toward the low sun
 * behind us, the rainbow standing opposite it (where the drawing has it, and
 * fading as it climbs), and stars at night. Drawn last of everything solid,
 * on the far plane, so only the sky left uncovered is shaded.
 */
export function Sky({ atmosphere }) {
  const geometry = useMemo(() => new SphereGeometry(1, 48, 24), [])
  const material = useMemo(() => {
    const { live } = atmosphere
    return new ShaderMaterial({
      uniforms: {
        skyTop: { value: live.skyTop },
        skyMiddle: { value: live.skyMiddle },
        skyHorizon: { value: live.fog },
        sunGlow: { value: live.sunGlow },
        sunDirection: { value: new Vector3(...SUN) },
        sunDiscDirection: { value: new Vector3(...SUN_DISC) },
        night: { value: live.night },
        veil: { value: 0 },
        antisolar: { value: new Vector3(...ANTISOLAR) },
        bowColours: { value: BOW.map((hex) => new Color(hex)) },
        bowStrength: { value: BOW_STRENGTH },
        bow: { value: 0 },
        stars: { value: 0 },
        time: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      side: BackSide,
      depthWrite: false,
    })
  }, [atmosphere])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  useFrame((state) => {
    const { uniforms } = material
    uniforms.bow.value = atmosphere.live.bow
    uniforms.night.value = atmosphere.live.night
    uniforms.veil.value = atmosphere.live.veil ?? 0
    uniforms.bowColours.value.forEach((colour, i) => colour.lerpColors(DAY_BOW[i], NIGHT_BOW[i], atmosphere.live.night))
    uniforms.stars.value = atmosphere.live.stars
    uniforms.time.value = state.clock.elapsedTime
  })
  return <mesh geometry={geometry} material={material} renderOrder={1000} frustumCulled={false} />
}
