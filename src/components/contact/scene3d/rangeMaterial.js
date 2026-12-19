/**
 * The near range's material in the 3D view: three's standard lit material,
 * its colour and fine relief worked out for every pixel from the drawing's
 * own account of the rock (contactScene.js): the same beds of limestone,
 * snow on the same ledges and down the same gullies and couloir, the scree
 * below and the glacier in the cirque, in the same places as the pencil puts
 * them, and as sharp at any size. The last of the sun warms the summits as
 * the drawing's wash does (moonlight, by night), and the range is seen
 * through the air between, as pale as the drawing has it (DAY, NIGHT); the
 * range beyond has its own material in the same light.
 *
 * Each vertex brings where it lies in the drawing (`sketch`), how it lies on
 * the range (`range`: depth below the skyline, offset from the couloir, depth
 * below the scree's top, fall of its face), its light (`shade`: whether its
 * face is turned to the sun, how open it is to the sky, and whether the sun
 * reaches it past the peaks to the west) and, last in `shade`, how far inside
 * the glacier's edge it lies (glacierInside), which crosses 0 between the
 * vertices just where the edge does.
 */
import { MeshStandardMaterial, Vector3, Vector4 } from 'three'
import { LINEAR } from '../../about/banff3d/glsl'
import { GLACIER, HORN, spanAt } from '../sketch/contactScene'

/** The drawing's value noise (pencil.js valueNoise, seed 23: rangeNoise), to the bit. */
const RANGE_NOISE = /* glsl */ `
float rangeHash(int x, int y) {
  uint h = uint(x) * 374761393u ^ uint(y) * 668265263u ^ 3906014155u; // the last: 23 × 1103515245, as Math.imul has it
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967296.0;
}
float rangeNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 s = f * f * (3.0 - 2.0 * f);
  int x = int(i.x);
  int y = int(i.y);
  float a = rangeHash(x, y);
  float b = rangeHash(x + 1, y);
  float c = rangeHash(x, y + 1);
  float d = rangeHash(x + 1, y + 1);
  return a + (b - a) * s.x + (c - a) * s.y + (a - b - c + d) * s.x * s.y;
}
`

const ROCK = /* glsl */ `
uniform vec3 rangeIcefall[ICEFALL_ROWS];
uniform float rangeGlow;
uniform vec4 rangeLight;
uniform vec3 rangeAir;
uniform float rangeBounce;
uniform vec3 rangeWarm;
varying vec2 vSketch;
varying vec4 vRange;
varying vec4 vShade;
${LINEAR}
${RANGE_NOISE}

/* The surface's normal turned by its relief (world units), from how the relief changes across the pixel. */
vec3 rockRelief(vec3 position, vec3 surfaceNormal, float relief) {
  vec3 sigmaX = dFdx(position);
  vec3 sigmaY = dFdy(position);
  vec3 r1 = cross(sigmaY, surfaceNormal);
  vec3 r2 = cross(surfaceNormal, sigmaX);
  float det = dot(sigmaX, r1);
  vec3 gradient = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
  return normalize(abs(det) * surfaceNormal - gradient);
}

/* Each thin bed's own shade (0 … 1), changing to the next bed's within a pixel at their parting. */
float bedShade(float bed) {
  float cell = floor(bed);
  float next = smoothstep(1.0 - fwidth(bed), 1.0, bed - cell);
  return mix(rangeHash(int(cell), 401), rangeHash(int(cell) + 1, 401), next);
}

struct Rock { vec3 colour; float roughness; float relief; vec3 warmth; float haze; float bounce; };

/* A step from 0 to 1 between two edges, widened by how much v changes across the pixel, so it never aliases. */
float filtered(float edge0, float edge1, float v) {
  float w = 0.5 * fwidth(v);
  return smoothstep(edge0 - w, edge1 + w, v);
}

Rock rockAt(vec2 p, vec4 range, float lit, float glacier) {
  float x = p.x;
  float y = p.y;
  float depth = range.x;
  float couloir = abs(range.y);
  // How much of the drawing a pixel covers (units): detail finer than about two pixels fades out, as it would only glitter.
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float pixel = 0.5 * footprint;
  float layered = 1.0 - smoothstep(1.0, 2.0, footprint);
  float grained = 1.0 - smoothstep(0.7, 1.4, footprint);

  // The bedding, dipping gently to the east: darker bands, broken here and there, and snow on the ledges, where the
  // drawing has them (bandAt, ledgeAt), but cut clean: a bed of rock begins and ends where it does, not in a smudge.
  float bedding = y - 0.12 * (x - ${HORN[0].toFixed(1)}) + 10.0 * rangeNoise(vec2(x / 160.0, 3.0));
  // (Their relief keeps the drawing's softer edges: a step in it as sharp as the colour's would come out in dashes.)
  float bandShape = smoothstep(0.56, 0.7, rangeNoise(vec2(bedding / 10.0, x / 260.0))) * smoothstep(0.25, 0.5, rangeNoise(vec2(x / 120.0 + 11.0, bedding / 50.0)));
  float band = filtered(0.3, 0.42, bandShape);
  float ledgeShape = smoothstep(0.74, 0.82, rangeNoise(vec2(bedding / 5.0 + 50.0, x / 180.0))) * smoothstep(0.35, 0.6, rangeNoise(vec2(x / 90.0 + 31.0, bedding / 30.0)));
  float ledge = filtered(0.3, 0.42, ledgeShape);
  float grain = rangeNoise(vec2(x / 14.0 + 7.0, y / 14.0));
  // Finer than the pencil goes, where the screen can show it: the thin beds within, each its own shade, and the rock's grain.
  float layers = mix(0.5, bedShade(bedding / 4.0), layered);
  float fine = mix(0.5, rangeNoise(vec2(x / 2.6 + 500.0, y / 2.6)), grained);

  // Gullies down the faces turned from the sun, along their fall line, as the pencil hatches them; a few hold snow, broken by the beds.
  float fall = range.w;
  float along = x - depth * cos(fall) / sin(fall);
  float shaded = 1.0 - smoothstep(0.2, 0.6, lit);
  float gully = rangeNoise(vec2(along / 8.0 + 20.0, y / 40.0)) * shaded;
  float groove = filtered(0.62, 0.8, gully);
  float gullySnow = filtered(0.86, 0.92, gully) * smoothstep(40.0, 120.0, depth) * filtered(0.46, 0.56, rangeNoise(vec2(along / 8.0 + 40.0, bedding / 16.0)));

  // The couloir from the col: its walls darker, snow down its middle.
  float wall = (1.0 - smoothstep(8.0 + 0.06 * depth, 44.0 + 0.08 * depth, couloir)) * smoothstep(0.0, 30.0, depth);
  float couloirSnow = (1.0 - filtered(3.5 + 0.045 * depth, 5.0 + 0.055 * depth, couloir)) * smoothstep(0.0, 20.0, depth);

  // Scree below the cliffs, down to the trees: pale stones, the gaps between them darker. The snow ends above it.
  float scree = smoothstep(-6.0, 18.0, range.z);
  float stones = rangeNoise(vec2(x / 6.0 + 70.0, y / 4.5));

  // Pale grey limestone, warm in the sun, its beds darker.
  vec3 rock = mix(linear(vec3(0.74, 0.72, 0.68)), linear(vec3(0.5, 0.49, 0.47)), 0.75 * band);
  rock *= 0.86 + 0.2 * grain + 0.12 * (layers - 0.5) + 0.08 * (fine - 0.5);
  rock *= (1.0 - 0.25 * wall) * (1.0 - 0.22 * groove);
  rock = mix(rock, linear(vec3(0.71, 0.69, 0.65)) * (0.86 + 0.16 * stones + 0.1 * (fine - 0.5)), scree);
  float snow = max(ledge * 0.94, max(gullySnow, couloirSnow * 0.95)) * (1.0 - scree);
  vec3 colour = mix(rock, linear(vec3(0.95, 0.96, 0.98)) * (0.96 + 0.04 * fine), snow);
  float roughness = mix(0.93, 0.78, snow);
  // The beds stand out as low cliffs; the ledges are shelves; the gullies cut in.
  float relief = 0.08 * bandShape - 0.04 * ledgeShape - 0.05 * groove - 0.08 * (1.0 - smoothstep(4.0, 14.0, couloir));
  relief += 0.02 * (fine - 0.5) * (1.0 - 0.7 * snow);
  relief = mix(relief, 0.012 * stones * grained, scree);

  // The glacier in the cirque (how far inside its edge: glacierInside, contactScene.js): ice, bluest in the horn's
  // shadow on its west side and paling into the sun; in its icefall rows of crevasses across the flow, bowed down the
  // middle, where the ice moves fastest. (No derivatives in here: they are not to be had where some pixels skip it.)
  float ice = smoothstep(-0.8 * footprint, 0.8 * footprint, glacier) * smoothstep(4.0, 6.0, depth);
  if (ice > 0.0) {
    float west = 1.0 - smoothstep(1990.0, 2210.0, x - 0.25 * (y - 300.0));
    float swell = rangeNoise(vec2(x / 46.0 + 140.0, y / 22.0));
    vec3 rocks = colour;
    float rockRoughness = roughness;
    float rockRelief = relief;
    colour = mix(linear(vec3(0.93, 0.95, 0.96)), linear(vec3(0.84, 0.9, 0.94)), west) * (0.96 + 0.05 * grain);
    // Its surface swelling and sagging as it flows; under the skyline the crack where it pulls away from the rock above.
    relief = 0.3 * (swell - 0.5) + 0.02 * (grain - 0.5);
    float schrund = (1.0 - smoothstep(0.6 - pixel, 1.8 + pixel, abs(depth - 26.0 - 8.0 * swell))) * smoothstep(0.35, 0.5, rangeNoise(vec2(x / 30.0 + 200.0, 4.0)));
    colour = mix(colour, linear(vec3(0.38, 0.48, 0.58)), 0.75 * schrund);
    relief -= 0.04 * schrund;
    // The rows lie well apart, so only the nearest can crack a point.
    int nearest = 0;
    float gap = 1e6;
    for (int row = 0; row < ICEFALL_ROWS; row++) {
      vec3 level = rangeIcefall[row];
      float across = (x - level.y) / level.z;
      float off = abs(y - level.x - 9.0 * (1.0 - across * across));
      if (off < gap) {
        gap = off;
        nearest = row;
      }
    }
    vec3 level = rangeIcefall[nearest];
    float row = float(nearest);
    float across = (x - level.y) / level.z;
    float bow = level.x + 9.0 * (1.0 - across * across) + 5.0 * (rangeNoise(vec2(x / 26.0, row * 5.1 + 80.0)) - 0.5);
    float crack = (1.0 - smoothstep(0.5 - pixel, 1.6 + pixel, abs(y - bow))) * smoothstep(0.42, 0.5, rangeNoise(vec2(x / 11.0 + row * 7.0, row * 3.0 + 9.0)));
    crack *= 1.0 - smoothstep(0.86, 1.0, abs(across));
    colour = mix(colour, linear(vec3(0.42, 0.55, 0.65)), 0.8 * crack);
    relief -= 0.05 * crack;
    colour = mix(rocks, colour, ice);
    relief = mix(rockRelief, relief, ice);
    roughness = mix(rockRoughness, 0.45, ice);
  }

  // The last of the sun on the summits, as the drawing's wash: warm by day, the moon's by night.
  vec3 warmth = mix(vec3(1.0), rangeWarm, rangeLight.w * rangeGlow * (1.0 - smoothstep(205.0, 520.0, y)));
  // The air between: the range seen through it, paler towards its foot, where the mist lies over the lake.
  float haze = rangeLight.z * (0.35 + 0.65 * smoothstep(420.0, 720.0, y));
  // Snow and ice light one another, and the cirque's walls light the glacier: more light comes back into their shade.
  float bounce = 1.0 + rangeBounce * max(ice, snow);
  return Rock(colour, roughness, relief, warmth, haze, bounce);
}
`

/** Rows of crevasses in the glacier's icefall, each across the ice at its level: level, middle and half-width (contactScene.js). */
const ICEFALL = [528, 548, 570, 594, 620, 648]

/**
 * The light on the ranges by day and by night, to look as the drawing does
 * (its pale wash by day, its moonlit blue by night) while keeping their form:
 * `light` is the sun's strength on them (by night the moon's), the sky's (it
 * lights their shaded faces nearly as well as the drawing's wash does), how
 * far into the haze the near range lies (the far one twice as far), and how
 * warm the last light on the summits is, `warm` its colour; `bounce` is how
 * much light snow and ice give back into their own shade, and `air` the
 * haze's own light (linear, as the renderer has it before tone mapping).
 */
const DAY = { light: new Vector4(2.6, 3.2, 0.22, 1), warm: new Vector3(1, 0.5, 0.36), bounce: 1.2, air: new Vector3(1.98, 2.02, 2.07) }
const NIGHT = { light: new Vector4(0.8, 10, 0.2, 0.5), warm: new Vector3(0.62, 0.72, 0.95), bounce: 0.3, air: new Vector3(0.075, 0.09, 0.115) }

/**
 * The materials for the near range and the far one, and how to light them:
 * `light(night, glow)` sets how far into the night the scene is (0 day … 1
 * night) and how strongly the summits glow.
 */
export function rangeMaterial() {
  const uniforms = {
    rangeIcefall: {
      value: ICEFALL.map((level) => {
        const [left, right] = spanAt(GLACIER, level)
        return new Vector3(level, (left + right) / 2, (right - left) / 2)
      }),
    },
    rangeGlow: { value: 1 },
    rangeLight: { value: DAY.light.clone() },
    rangeWarm: { value: DAY.warm.clone() },
    rangeAir: { value: DAY.air.clone() },
    rangeBounce: { value: DAY.bounce },
  }
  const material = new MeshStandardMaterial({ roughness: 0.92, metalness: 0 })
  material.defines = { ICEFALL_ROWS: ICEFALL.length }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec2 sketch;
attribute vec4 range;
attribute vec4 shade;
varying vec2 vSketch;
varying vec4 vRange;
varying vec4 vShade;`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSketch = sketch;\nvRange = range;\nvShade = shade;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ROCK}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nRock rock = rockAt(vSketch, vRange, vShade.x, vShade.w);\ndiffuseColor.rgb = rock.colour;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rock.roughness;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = rockRelief(-vViewPosition, normal, rock.relief);')
      // The peaks' own shadows from the low sun, and the gullies' shade, open to less of the sky.
      .replace(
        '#include <aomap_fragment>',
        `reflectedLight.directDiffuse *= vShade.z * rangeLight.x * rock.warmth;
reflectedLight.directSpecular *= vShade.z * rangeLight.x;
reflectedLight.indirectDiffuse *= rangeLight.y * vShade.y * rock.bounce;
#include <aomap_fragment>`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, rangeAir, rock.haze);\n#include <opaque_fragment>')
  }
  // The range beyond, in the same light and further into the haze.
  const far = new MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 })
  far.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 rangeLight;\nuniform vec3 rangeAir;')
      .replace(
        '#include <aomap_fragment>',
        `reflectedLight.directDiffuse *= rangeLight.x;
reflectedLight.directSpecular *= rangeLight.x;
reflectedLight.indirectDiffuse *= rangeLight.y;
#include <aomap_fragment>`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, rangeAir, min(1.0, 1.9 * rangeLight.z));\n#include <opaque_fragment>')
  }
  return {
    material,
    far,
    light(night, glow) {
      uniforms.rangeGlow.value = glow
      uniforms.rangeLight.value.lerpVectors(DAY.light, NIGHT.light, night)
      uniforms.rangeWarm.value.lerpVectors(DAY.warm, NIGHT.warm, night)
      uniforms.rangeAir.value.lerpVectors(DAY.air, NIGHT.air, night)
      uniforms.rangeBounce.value = DAY.bounce + (NIGHT.bounce - DAY.bounce) * night
    },
  }
}
