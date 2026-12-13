/**
 * What the Banff scene sounds like, frame by frame: the bald eagle's calls and
 * the beat of its wings, the rush of air as it drops on a trout, the strike
 * and the trout in the water, over the murmur of the river. It follows the
 * scene's life (useLife in BanffSketch.jsx), which is the same life for the
 * drawing and for its 3D view: so the two sound exactly alike, and going from
 * one to the other neither repeats a sound nor drops one.
 *
 * `createSoundTrack()` makes one. Each frame, once the eagle has moved,
 * `listen(dt, { eagle, place, view, river, inSight })` says what is to be
 * heard: `cues`, the sounds that start now, and the levels of the two that go
 * on, the `rush` of the dive (null but while it dives) and the river's
 * `murmur`. banffAudio.js plays them; what each cue is, is told there.
 *
 * Every sound starts on the frame of what makes it, and sounds from where that
 * is: to the left or the right (`pan`), and duller and quieter the farther off
 * it is (`tone`, `gain`). The eagle mostly keeps quiet. Its calls are its
 * own (banffVoice.js: it calls as part of what it does, and its bill opens with
 * each note): each is heard on the frame it begins, once, louder as it comes
 * in, fading as it goes, and far off over the range.
 */
import { nearness, pageNearness, project } from './banffEagleModel'
import { clamp, lerp } from './banffRig'

/**
 * How each of its calls is heard, by what it calls for: as it comes, louder as it nears the letter it lands on;
 * softly once it has landed, or as it looks about; sharply as it sees a trout; and fading as it flies off.
 */
const HEARD = {
  coming: { gain: 0.34, swell: [0.5, 1.1], toward: 'spot' },
  greeting: { gain: 0.22 },
  idle: { gain: 0.18 },
  alert: { gain: 0.34 },
  going: { gain: 0.36, swell: [1, 0.3], toward: 'right' },
}
/** How far to one side a sound is heard from the edge of the view (−1, left, to 1, right). */
const PAN = 0.6
/** The point of each stroke of its wings at which the beat is heard to begin: just past the top, as the wings start down (see holdWings in banffEagleModel.js). */
export const STROKE_AT = 0.1
const TAU = Math.PI * 2
/** How loud each stroke of its wings is, by what it is doing; heavier as it labours off the water with its catch. */
const WINGS = { ARRIVING: 0.16, TAKEOFF: 0.28, FISH_CAPTURE: 0.32, WATER_TAKEOFF: 0.3, FLYING_AWAY: 0.24 }
const HEAVY = ['FISH_CAPTURE', 'WATER_TAKEOFF']

/** Where across the view a point is, as a sound is heard from there. */
const panAt = (x, left, right) => clamp(((x - left) / Math.max(1, right - left)) * 2 - 1, -1.25, 1.25) * PAN

export function createSoundTrack() {
  // The calls heard already: each once.
  const said = new WeakSet()
  // The visit to the page heard (the eagle's state, see banffPerch.js), what of it has been heard, and the point of
  // its wings' stroke at the last frame.
  let visit = null
  let heard = null
  let stroke = 0

  /** What a voice began to say this frame (banffVoice.js), not heard before. */
  const fresh = (voice) => (voice?.started ?? []).filter((call) => !said.has(call) && said.add(call))
  /** Whether something is heard now, once in the visit: once what makes it has come to pass. */
  const once = (key, now) => {
    if (heard[key] || !now) return false
    heard[key] = true
    return true
  }

  /** On the page: from its coming to the title until it has flown out of the window. */
  function onPage(cues, perching, place, river) {
    const state = perching.look()
    if (state !== visit) {
      visit = state
      heard = {}
      stroke = -1e-3
    }
    const { screen } = place
    const x = perching.pose?.state.at[0] ?? place.spot.x
    const pan = panAt(x, screen.left, screen.right)
    // On the page it is close; down at the river, deep in the drawing, farther off.
    const near = clamp(pageNearness(state.at[2], 1), 0.3, 1)
    const far = lerp(0.55, 1, near) * (x < screen.left || x > screen.right ? 0.6 : 1)
    const tone = lerp(3500, 14000, near ** 1.5)
    const t = state.since
    const sound = (name, gain, more) => cues.push({ sound: name, gain: gain * far, pan, tone, ...more })

    // Its calls, as it makes them: from where it is, louder as it comes, fading as it goes.
    for (const { call, why, rate } of fresh(perching.voice)) {
      const { gain = 0.2, swell, toward } = HEARD[why] ?? {}
      const glide = toward === 'spot' ? [pan, panAt(place.spot.x, screen.left, screen.right)] : toward === 'right' ? [pan, Math.min(PAN * 1.25, pan + 0.45)] : null
      cues.push({ sound: call, rate, gain: gain * far, pan, tone, ...(swell ? { swell } : {}), ...(glide ? { glide } : {}) })
    }

    switch (state.mode) {
      case 'ARRIVING':
        // Its wings thrown forward against the air as it flares.
        if (once('flare', state.braking > 0.35)) sound('wing', 0.18, { length: 0.55, low: true })
        break
      case 'PERCHED':
        // Its talons take hold, and it folds its wings. Then it is quiet, but for shaking its feathers into place.
        if (once('land', true)) sound('scuff', 0.14)
        if (once('fold', t >= 0.4)) sound('rustle', 0.05, { length: 1 })
        if (once('ruffle', t >= state.ruffle)) sound('rustle', 0.1, { length: 0.9, shake: true })
        break
      case 'OBSERVING':
        // The trout's back breaks the water as its ring spreads (and the eagle, seeing it, calls).
        if (once('rise', t >= 0.16) && river?.school?.quarry) {
          const [qx] = river.at(river.school.quarry)
          cues.push({ sound: 'rise', gain: 0.16, pan: panAt(qx, screen.left, screen.right), tone: 9000 })
        }
        break
      case 'PREPARING':
        // A shrug of its wings, and they open.
        if (once('shrug', true)) sound('rustle', 0.06, { length: 0.45 })
        if (once('open', t >= 0.45)) sound('wing', 0.09, { length: 0.5, low: true })
        break
      case 'TAKEOFF':
        if (once('spring', true)) sound('scuff', 0.18)
        break
      case 'DIVING':
        // It flares over the water: its wings thrown wide against the air.
        if (once('brake', state.braking > 0.3)) sound('wing', 0.22, { length: 0.5, low: true })
        break
      case 'FISH_CAPTURE': {
        // The strike, where its talons meet the water, then the trout thrashing as it is lifted out.
        const at = panAt(state.feetAt?.[0] ?? x, screen.left, screen.right)
        const water = { pan: at, tone: lerp(5000, 14000, near) }
        if (once('strike', true)) cues.push({ sound: 'strike', gain: 0.85 * lerp(0.6, 1, near), ...water })
        if (once('thrash', t >= 0.25)) cues.push({ sound: 'thrash', gain: 0.5 * lerp(0.6, 1, near), ...water })
        break
      }
      case 'WATER_TAKEOFF':
        // Water streams from its catch, and drips.
        if (once('drips', true)) sound('drips', 0.07, { length: 1.4 })
        break
      default:
    }

    // Each stroke of its wings as it flies, as the wings come down: heavier off the water, fainter as it goes.
    const { flap } = state
    if (flap.phase < stroke) stroke = -1e-3
    const crossed = Math.floor((flap.phase - STROKE_AT) / TAU) > Math.floor((stroke - STROKE_AT) / TAU)
    stroke = flap.phase
    const flying = state.mode === 'ARRIVING' || state.aloft !== null
    if (crossed && flying && (state.beats > 0 || flap.amp > 0.35)) {
      const strength = clamp(state.beats > 0 ? Math.max(flap.amp, 0.7) : flap.amp, 0, 1.3) / 1.2
      const braking = state.mode === 'ARRIVING' && state.period < 0.6
      const going = state.mode === 'FLYING_AWAY' ? clamp((screen.right - x) / ((screen.right - screen.left) * 0.5), 0.2, 1) : 1
      sound('wing', (braking ? 0.2 : (WINGS[state.mode] ?? 0.2)) * strength * going, { length: state.period * 0.5, low: HEAVY.includes(state.mode) })
    }

    // The air rushing past it as it drops, louder and higher as it gathers speed, gone as it flares.
    if (state.mode !== 'DIVING' || !state.dive) return null
    const { dive } = state
    const speed = Math.hypot(state.velocity[0], state.velocity[1])
    const rushing = clamp((speed - dive.first * 0.8) / Math.max(0.1, dive.most - dive.first * 0.8), 0, 1) * (1 - clamp(state.braking, 0, 1))
    return { gain: 0.2 * rushing * far, pan, tone: 500 + 1700 * rushing }
  }

  /** Over the range: far off, now and then, it calls as it soars. */
  function overRange(cues, soaring, view) {
    for (const { call, rate } of fresh(soaring.voice)) {
      const { at } = soaring.state
      const near = clamp(nearness(at[2]) * 1.4, 0.3, 1)
      cues.push({ sound: call, rate, gain: 0.13 * soaring.opacity * near, pan: panAt(project(at)[0], view.left, view.right), tone: 2400 + 3000 * near })
    }
  }

  /**
   * What is heard this frame. `eagle` (banffEagle.js), `place` (where it lands, and what of the page is in view,
   * or null), `view` (the stretch of the drawing in view, in its units), `river` (banffRiver.js), and `inSight`,
   * whether the river is in view.
   */
  function listen(dt, { eagle, place = null, view, river = null, inSight = false }) {
    const cues = []
    let rush = null
    const { perching, soaring } = eagle
    if (perching.visible && place) rush = onPage(cues, perching, place, river)
    if (soaring.visible) overRange(cues, soaring, view)
    // The river, quietly: a little nearer while the picture is tilted down to the water.
    const murmur = inSight ? (river?.looking ? 0.12 : 0.08) : 0.035
    return { cues, rush, murmur }
  }

  return { listen }
}
