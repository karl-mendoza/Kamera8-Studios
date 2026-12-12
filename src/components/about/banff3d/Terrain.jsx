import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from 'three'
import { LINEAR } from './glsl'

/**
 * The colour of the land at a point: the valley's dry grass and moss in
 * patches, gravel along the water, wet and dark at its edge and greener under
 * it; the forest floor beyond the flats; and up the mountains forest, then
 * scree and rock, then snow wherever it is not too steep to lie. Where the
 * drawing shades the range from its photo (`tone`), its snow and rock fall
 * where the photo has them.
 */
const LAND = /* glsl */ `
uniform sampler2D landDetail;
varying vec3 vLandPosition;
varying vec3 vLandNormal;
varying float vShore;
varying float vTone;
varying float vPhoto;
${LINEAR}

/* The land's colour, its roughness, and its relief (metres) for the light to model. */
struct Land { vec3 colour; float roughness; float relief; };

/* The surface's normal turned by its relief (from how the relief changes across the pixel), in view space. */
vec3 landRelief(vec3 position, vec3 surfaceNormal, float relief) {
  vec3 sigmaX = dFdx(position);
  vec3 sigmaY = dFdy(position);
  vec3 r1 = cross(sigmaY, surfaceNormal);
  vec3 r2 = cross(surfaceNormal, sigmaX);
  float det = dot(sigmaX, r1);
  vec3 gradient = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
  return normalize(abs(det) * surfaceNormal - gradient);
}

Land landAt(vec3 p, vec3 n, float shore, float tone, float photoSay) {
  float slope = 1.0 - n.y;
  vec2 xz = p.xz;
  // How much ground a pixel covers (metres): relief finer than a few pixels is left out, as it would only glitter.
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float fromCentre = length(xz - vec2(4.0, -34.0));
  vec4 broad = texture2D(landDetail, xz / 1400.0);
  vec4 mid = texture2D(landDetail, xz / 90.0);
  vec4 fine = texture2D(landDetail, xz / 6.0);
  vec4 grain = texture2D(landDetail, xz / 1.7);

  // The valley floor: dry grass, with greener moss in hollows and paler patches.
  vec3 colour = mix(linear(vec3(0.56, 0.52, 0.37)), linear(vec3(0.45, 0.46, 0.32)), mid.g);
  colour = mix(colour, linear(vec3(0.63, 0.58, 0.43)), smoothstep(0.55, 0.85, broad.r) * 0.55);
  colour *= 0.82 + 0.36 * grain.a * (0.6 + 0.4 * fine.g);
  // Beyond the flats the forest floor, dark under the trees.
  float wooded = smoothstep(160.0, 720.0, fromCentre) * (0.75 + 0.25 * mid.r);
  colour = mix(colour, linear(vec3(0.2, 0.24, 0.18)), wooded * 0.9);
  float roughness = 0.96;
  float relief = 0.0;

#ifdef LAND_NEAR
  if (shore < 900.0) {
    // Gravel along the water: pebbles of grey limestone and buff quartzite, cobbles in patches, the gaps between dark.
    float gravel = 1.0 - smoothstep(1.5, 6.0 + 4.0 * mid.r, shore);
    vec4 pebbles = texture2D(landDetail, xz / 1.4 + vec2(0.31, 0.17));
    vec4 cobbles = texture2D(landDetail, xz / 3.3 + vec2(0.71, 0.53));
    float coarse = smoothstep(0.45, 0.7, mid.r + 0.3 * (broad.g - 0.5));
    float stone = mix(pebbles.b, cobbles.b, coarse);
    vec3 stones = mix(linear(vec3(0.5, 0.5, 0.48)), linear(vec3(0.68, 0.63, 0.55)), smoothstep(0.45, 0.75, mix(pebbles.r, cobbles.g, coarse)));
    stones *= 0.78 + 0.34 * stone;
    stones *= mix(0.5, 1.0, smoothstep(0.0, 0.2, stone));
    colour = mix(colour, stones, gravel);
    relief = gravel * stone * 0.035 * (1.0 - smoothstep(0.015, 0.045, footprint));
    // Darker and glossier where wet, at the water's edge.
    float wet = 1.0 - smoothstep(-0.1, 0.8, shore);
    colour *= mix(1.0, 0.56, wet);
    roughness = mix(roughness, 0.3, wet);
    // Under the water the bed, greener and darker the deeper.
    float under = smoothstep(0.0, -3.0, shore);
    colour = mix(colour, colour * linear(vec3(0.64, 0.7, 0.56)), under);
  }
#endif

  // The mountains: forest up their lower slopes, rock where steep, snow above.
  float height = p.y;
  float treeline = 470.0 + 260.0 * broad.g;
  float forest = (1.0 - smoothstep(treeline - 90.0, treeline + 90.0, height + 120.0 * (mid.r - 0.5))) * (1.0 - smoothstep(0.62, 0.86, slope));
  // Grey limestone, banded where its beds crop out, darker down the gullies.
  vec3 rock = mix(linear(vec3(0.27, 0.28, 0.3)), linear(vec3(0.5, 0.5, 0.51)), mid.g);
  rock *= 0.82 + 0.3 * fine.g;
  float strata = sin(height * 0.11 + 5.0 * mid.g + 2.0 * broad.r);
  rock *= 0.86 + 0.14 * strata;
  rock *= 0.8 + 0.2 * smoothstep(0.2, 0.6, texture2D(landDetail, xz / 260.0).r);
  // The forest on the lower slopes: stands of darker and paler trees, each crown lit on its sunny side, dark between.
  vec4 crowns = texture2D(landDetail, xz / 400.0);
  vec3 trees = linear(vec3(0.15, 0.2, 0.15)) * (0.7 + 0.44 * mid.r);
  trees *= (0.78 + 0.44 * texture2D(landDetail, xz / 1800.0).g) * (0.62 + 0.62 * crowns.a);
  float snowline = 820.0 + 300.0 * broad.r;
  float snow = smoothstep(snowline - 70.0, snowline + 70.0, height + 160.0 * (mid.r - 0.5)) * (1.0 - smoothstep(0.5, 0.72, slope + 0.12 * (mid.g - 0.5)));
#ifdef LAND_FAR
  if (tone >= 0.0) {
    // Where the drawing shades the range: snow where its photo is light, rock where it is dark.
    // (Not low down, where what lightens the drawing is the mist along the valley.)
    float photo = (1.0 - smoothstep(0.16, 0.42, tone + 0.14 * (mid.g - 0.5))) * smoothstep(150.0, 450.0, height);
    // (Its say easing out toward the edge of its tones, so seen from aside the range shows no seam there.)
    snow = mix(snow, photo * (1.0 - smoothstep(0.72, 0.9, slope)), 0.65 * photoSay);
  }
#endif
  vec3 mountain = mix(rock, trees, forest);
  mountain = mix(mountain, linear(vec3(0.94, 0.96, 0.98)) * (0.94 + 0.06 * fine.g), snow);
  float rising = smoothstep(14.0, 70.0, height);
  colour = mix(colour, mountain, rising);
  roughness = mix(roughness, 0.78, snow * rising);
  // The relief: the rock's ridges and gullies, buttresses, crags and the ledges of its beds (the finer softened under snow), or the forest's crowns.
  vec4 craggy = texture2D(landDetail, xz / 900.0);
  float crags = 22.0 * craggy.r * (1.0 - smoothstep(30.0, 90.0, footprint))
    + (8.0 * craggy.g + 1.5 * strata) * (1.0 - 0.5 * snow) * (1.0 - smoothstep(8.0, 24.0, footprint))
    + 2.5 * craggy.a * (1.0 - snow) * (1.0 - smoothstep(2.0, 6.0, footprint));
  relief += rising * mix(crags, 3.0 * crowns.a * (1.0 - smoothstep(1.0, 3.0, footprint)), forest);
  return Land(colour, roughness, relief);
}
`

/** The land's material: three's standard lit, shadowed and hazed material, coloured by landAt. */
function landMaterial(detail, kind) {
  const material = new MeshStandardMaterial({ roughness: 1, metalness: 0 })
  material.defines = { [kind === 'near' ? 'LAND_NEAR' : 'LAND_FAR']: '' }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.landDetail = { value: detail }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float shore;
attribute float tone;
attribute float photo;
varying vec3 vLandPosition;
varying vec3 vLandNormal;
varying float vShore;
varying float vTone;
varying float vPhoto;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vLandPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
vLandNormal = normalize(mat3(modelMatrix) * objectNormal);
vShore = shore;
vTone = tone;
vPhoto = photo;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LAND}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
Land land = landAt(vLandPosition, normalize(vLandNormal), vShore, vTone, vPhoto);
diffuseColor.rgb = land.colour;`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = land.roughness;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\nnormal = landRelief(-vViewPosition, normal, land.relief);`)
  }
  return material
}

function meshGeometry({ positions, indices, normals }, extra) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  for (const [name, values] of Object.entries(extra)) geometry.setAttribute(name, new BufferAttribute(values, 1))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * The land: near by, fine about the river and the bride and groom (it takes
 * the shadows of everything standing on it); and the mountains' mesh beyond,
 * out to the far range.
 */
export function Terrain({ world, detail }) {
  const near = useMemo(
    () => ({
      geometry: meshGeometry(world.near, { shore: world.near.shore, tone: new Float32Array(world.near.shore.length).fill(-1), photo: new Float32Array(world.near.shore.length) }),
      material: landMaterial(detail, 'near'),
    }),
    [world, detail],
  )
  const far = useMemo(
    () => ({
      geometry: meshGeometry(world.far, { tone: world.far.tones, photo: world.far.photo, shore: new Float32Array(world.far.tones.length).fill(999) }),
      material: landMaterial(detail, 'far'),
    }),
    [world, detail],
  )
  useEffect(
    () => () => {
      for (const part of [near, far]) {
        part.geometry.dispose()
        part.material.dispose()
      }
    },
    [near, far],
  )
  return (
    <>
      <mesh geometry={near.geometry} material={near.material} receiveShadow />
      <mesh geometry={far.geometry} material={far.material} />
    </>
  )
}
