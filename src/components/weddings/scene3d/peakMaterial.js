/**
 * The great peak's rock in the 3D view: three's standard lit material, its
 * colour worked out for every pixel from the drawing's own account of the
 * peak (weddingScene.js buildPeak, STRATA): the same beds of limestone dipping
 * across its face, the same snow on the same ledges, the same gullies of snow,
 * the cliffs under each ledge darkest just beneath it and longest on the west
 * face, as the pencil's curtains are, and the face fading into the haze at its
 * foot. So the snow lies where the drawing has it, and stays as sharp however
 * large the view.
 *
 * Each vertex brings where it lies in the drawing (`sketch`) and how much of
 * the sun reaches it past the peak's own ridges and ledges at each moment of
 * the day (`sun`: celebration, golden hour, the vows), worked out once
 * (weddingLand.js). The light of the moment (`light`) mixes them, warms the
 * summit at golden hour as the drawing's alpenglow does, and lays the
 * morning's cool veil and the valley's haze over it at the vows.
 */
import { MeshStandardMaterial, Vector3, Vector4 } from 'three'
import { LINEAR } from '../../about/banff3d/glsl'
import { PEAK, STRATA } from '../weddingScene'
import { withAir } from './weddingSpace'

const f = (value) => (Number.isInteger(value) ? `${value}.0` : `${value}`)

/** The drawing's value noise (pencil.js valueNoise, seed PEAK.seed), to the bit. */
const SEED = (Math.imul(PEAK.seed, 1103515245) >>> 0).toString()
const PEAK_NOISE = /* glsl */ `
float peakHash(int x, int y) {
  uint h = uint(x) * 374761393u ^ uint(y) * 668265263u ^ ${SEED}u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967296.0;
}
float peakNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 s = p - i;
  s = s * s * (3.0 - 2.0 * s);
  int x = int(i.x);
  int y = int(i.y);
  float a = peakHash(x, y);
  float b = peakHash(x + 1, y);
  float c = peakHash(x, y + 1);
  float d = peakHash(x + 1, y + 1);
  return a + (b - a) * s.x + (c - a) * s.y + (a - b - c + d) * s.x * s.y;
}
`

const [W0, W1] = STRATA.warp
const L = STRATA.ledge

const ROCK = /* glsl */ `
uniform vec3 peakMoment;
uniform vec4 peakGlow;
uniform vec4 peakMorning;
uniform vec4 peakHaze;
uniform vec4 peakGullies[4];
uniform vec4 peakLeans;
uniform float peakSummit;
varying vec2 vSketch;
varying vec3 vSun;
${LINEAR}
${PEAK_NOISE}

/* Which bed of rock a point is in (whole numbers part the beds), warped as the drawing's strata are. */
float peakBedding(vec2 p) {
  float warp = ${f(W0.k)} * peakNoise(vec2(p.x / ${f(W0.scale)} + ${f(W0.shift)}, p.y / ${f(W0.scale)}))
    + ${f(W1.k)} * peakNoise(vec2(p.x / ${f(W1.scale)} + ${f(W1.shift)}, p.y / ${f(W1.scale)}));
  return (p.y - ${f(STRATA.dip)} * p.x) / ${f(STRATA.bed)} + warp;
}

/* How much of a bed is snow on its ledge, at height y in the drawing: more the higher it lies. */
float peakLedge(float y) {
  return mix(${f(L.low)}, ${f(L.high)}, 1.0 - smoothstep(${f(L.top)}, ${f(L.bottom)}, y));
}

struct Rock { vec3 colour; float roughness; float snow; };

Rock peakRock(vec2 p) {
  float b = peakBedding(p);
  float n = floor(b);
  float into = b - n;
  float edge = max(fwidth(b), 0.004);
  // How much of the finer detail can be made out at this size (none finer than a couple of pixels, so none shimmers).
  float unit = max(fwidth(p.x), 0.02);
  float fine = 1.0 - smoothstep(0.9, 2.2, unit);
  float middling = 1.0 - smoothstep(2.5, 6.0, unit);
  // Where the drawing's cliffs show at all: they fade into the haze towards the peak's foot.
  float drawn = 1.0 - smoothstep(${f(PEAK.foot - 240)}, ${f(PEAK.foot - 20)}, p.y);
  float west = 1.0 - smoothstep(peakSummit - 30.0, peakSummit + 30.0, p.x);

  // The snow on each bed's ledge (as much of it as the drawing gives it), its foot ragged as lying snow's is; and as
  // on any ledge, more of it where the shelf is broad, here and there only a line of it, each bed holding its own.
  float hold = clamp(0.42 + 0.85 * peakNoise(vec2(p.x / 64.0 + n * 3.3, n * 0.7)) + 0.3 * (peakHash(int(n), 77) - 0.5), 0.3, 1.15);
  float share = peakLedge(p.y) * hold
    + 0.07 * middling * (peakNoise(vec2(p.x / 11.0 + n * 5.1, n * 2.3)) - 0.5)
    + 0.05 * fine * (peakNoise(vec2(p.x / 3.1 + n * 9.7, n * 1.3)) - 0.5);
  float ledge = 1.0 - smoothstep(share - edge, share + edge, into);

  // Each bed's cliff weathered in its own way, as the drawing's (weddingScene.js buildPeak): here a dark buttress,
  // there a pale slab, and where the rock has broken away, snow over it; its edges ragged, never straight.
  float rock = smoothstep(0.12, 0.7, peakNoise(vec2(p.x / 26.0 + n * 7.3, n * 1.7))) * (0.7 + 0.3 * peakNoise(vec2(p.x / 7.0, n * 3.1)));
  // Snow clinging to the cliffs in patches, here and there, where the rock is broken.
  float clinging = peakNoise(vec2(p.x / 34.0 + 11.0, p.y / 19.0)) + 0.12 * middling * (peakNoise(p / 5.5) - 0.5) - 0.25 * rock;
  float broken = smoothstep(0.62, 0.7, clinging) * drawn;

  // The gullies, full of snow, from just under the ridge.
  float gully = 0.0;
  float gullyWall = 0.0;
  float wobble = 1.5 * peakNoise(vec2(p.x / 6.0, p.y / 9.0));
  float fw = max(fwidth(p.x), 0.05);
  for (int i = 0; i < 4; i++) {
    vec4 g = peakGullies[i];
    float down = p.y - g.y;
    if (down > 0.0 && down < g.z) {
      // Each gully winds a little down its fall and is pinched here, opened there, as a real one is, never ruled.
      float k = float(i);
      float bend = 6.0 * (peakNoise(vec2(k * 7.1 + 3.0, down / 41.0)) - 0.5) + 2.4 * (peakNoise(vec2(k * 3.3 + 50.0, down / 13.0)) - 0.5);
      float across = abs(p.x - (g.x + peakLeans[i] * down + bend));
      float halfWidth = g.w * (0.6 + 0.4 * down / g.z) * (0.55 + 0.8 * peakNoise(vec2(k * 5.7 + 20.0, down / 23.0))) + wobble;
      float fade = smoothstep(0.0, 12.0, g.z - down);
      gully = max(gully, (1.0 - smoothstep(halfWidth - fw, halfWidth + fw, across)) * fade);
      gullyWall = max(gullyWall, (1.0 - smoothstep(halfWidth, halfWidth * 2.6 + 2.0, across)) * fade);
    }
  }

  // Under each ledge the cliff, a curtain of dark, weathered rock hanging from the snow (the drawing's hatching), each
  // streak of it its own length: long on the west face, turned from the light, short on the sunlit east.
  float under = clamp((into - share) / max(1.0 - share, 0.05), 0.0, 1.0);
  // Seen from afar the streaks run together in uneven lengths, as the pencil's do; up close each is its own.
  float run = mix(0.5, peakNoise(vec2(p.x / 7.5 + n * 6.1, n * 2.9 + 5.0)), middling);
  float jag = mix(run, peakNoise(vec2(p.x / 2.6, n * 4.1 + 17.0)), 0.6 * fine);
  float reach = mix(mix(0.2, 0.62, jag), mix(0.5, 1.0, jag), west);
  float curtain = (1.0 - smoothstep(0.0, reach, under)) * (0.5 + 0.5 * rock) * drawn * (1.0 - broken);
  float streak = mix(mix(0.5, peakNoise(vec2(p.x / 4.4 + n * 11.0, n * 1.9)), middling), peakNoise(vec2(p.x / 1.9 + n * 13.0, under * 2.2 + n)), fine);
  float grain = mix(0.5, peakNoise(vec2(p.x / 4.0 + 300.0, p.y / 2.6)), middling);
  float tone = peakHash(int(n), 401);
  float face = peakNoise(p / 170.0);

  // Limestone: pale grey, warmer and cooler bed by bed, mottled; darker in the curtains, streaked down their fall.
  vec3 lime = mix(linear(vec3(0.76, 0.745, 0.715)), linear(vec3(0.63, 0.625, 0.61)), tone * 0.7 + face * 0.3);
  lime *= 0.92 + 0.12 * grain;
  lime *= 1.0 - curtain * (0.42 + 0.22 * west) * (0.78 + 0.32 * streak);
  lime *= 1.0 - 0.14 * gullyWall;
  // Low on the face, below the cliffs, scree and stunted trees, fading into the valley's haze.
  vec3 scree = mix(linear(vec3(0.62, 0.62, 0.6)), linear(vec3(0.36, 0.41, 0.34)), smoothstep(${f(PEAK.foot - 170)}, ${f(PEAK.foot - 40)}, p.y) * (0.6 + 0.4 * grain));
  vec3 colour = mix(scree, lime, drawn);
  float snow = max(max(ledge * mix(0.6, 1.0, drawn), broken), gully);
  vec3 white = linear(vec3(0.95, 0.96, 0.985)) * (0.96 + 0.04 * grain);
  colour = mix(colour, white, snow);
  return Rock(colour, mix(0.92, 0.7, snow), snow);
}
`

/**
 * The light on the peak at each moment, for each theme: the sun's and sky's
 * strength on it, the alpenglow (colour, strength), the morning's veil and the
 * valley's haze (colour, strength).
 */
const NONE = new Vector4(1, 1, 1, 0)

export function peakMaterial(air, gullies, summit) {
  const uniforms = {
    peakMoment: { value: new Vector3(1, 0, 0) },
    peakGlow: { value: NONE.clone() },
    peakMorning: { value: NONE.clone() },
    peakHaze: { value: NONE.clone() },
    peakGullies: { value: Array.from({ length: 4 }, (_, i) => (gullies[i] ? new Vector4(gullies[i].x, gullies[i].y, gullies[i].length, gullies[i].width) : new Vector4(0, -1e4, 0, 0))) },
    peakLeans: { value: new Vector4(...Array.from({ length: 4 }, (_, i) => gullies[i]?.lean ?? 0)) },
    peakSummit: { value: summit[0] },
  }
  const material = new MeshStandardMaterial({ roughness: 0.9, metalness: 0 })
  const extra = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 sketch;\nattribute vec3 sun;\nvarying vec2 vSketch;\nvarying vec3 vSun;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSketch = sketch;\nvSun = sun;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ROCK}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nRock rock = peakRock(vSketch);\ndiffuseColor.rgb = rock.colour;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rock.roughness;')
      // The peak's own shadow at this moment of the day, and snow lighting its own shade.
      .replace(
        '#include <aomap_fragment>',
        `float sunSeen = clamp(dot(vSun, peakMoment), 0.0, 1.0);
reflectedLight.directDiffuse *= sunSeen;
reflectedLight.directSpecular *= sunSeen;
reflectedLight.indirectDiffuse *= 1.0 + 0.35 * rock.snow;
#include <aomap_fragment>`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  // Alpenglow over the summit (as the drawing's wash: strongest high up, gone at the foot), then the morning's veil and the valley's haze.
  float high = 1.0 - smoothstep(250.0, 830.0, vSketch.y);
  float glow = peakGlow.w * mix(0.25, 0.95, 1.0 - smoothstep(248.0, 623.0, vSketch.y)) * smoothstep(0.0, 0.2, high);
  outgoingLight *= mix(vec3(1.0), peakGlow.rgb, glow);
  outgoingLight = mix(outgoingLight, peakMorning.rgb, peakMorning.w * (1.0 - smoothstep(0.0, 572.0, vSketch.y)));
  float band = smoothstep(550.0, 704.0, vSketch.y) * (1.0 - smoothstep(704.0, 814.0, vSketch.y) * 0.6) * (1.0 - smoothstep(759.0, 814.0, vSketch.y));
  outgoingLight = mix(outgoingLight, peakHaze.rgb, peakHaze.w * band);
}
#include <opaque_fragment>`,
      )
  }
  extra.key = 'peak'
  withAir(material, air, 1, extra)
  return { material, uniforms }
}

