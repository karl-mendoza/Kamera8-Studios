/**
 * The Weddings scene in 3D, all of it (Wedding3D.jsx shows it): the land
 * (weddingLand.js), the ceremony's setting (weddingSet.js), the people of
 * each moment (weddingCast.js) and what is in the air (weddingLife.js), each
 * made from the same account of the scene as the drawing (weddingScene.js),
 * and moved by the drawing's own clock (WeddingSketch's useWeddingClock), so
 * the two show the same thing at the same time.
 */
import { Group } from 'three'
import { windGain } from '../../weather/wind'
import { treeSway } from '../weddingMotion'
import { stageOf, weddingCast } from './weddingCast'
import { weddingLand } from './weddingLand'
import { weddingLife } from './weddingLife'
import { weddingSet } from './weddingSet'

/** A moment for the page between pieces of work, so building the world never holds it up for long. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0))

export async function createWeddingWorld(scene, quality, air, { signal } = {}) {
  const pause = async () => {
    await breathe()
    if (signal?.aborted) throw new DOMException('The 3D view was closed.', 'AbortError')
  }
  const group = new Group()
  const land = await weddingLand(scene, quality, air, pause)
  await pause()
  const set = weddingSet(scene, air)
  await pause()
  const cast = await weddingCast(scene, air, { detail: quality.detail, pause })
  const life = weddingLife(scene, air)
  group.add(land.group, set.group, cast.group, life.group)
  const glow = { lanterns: 0, night: 0 }
  // The trees sway as the drawing's do, harder as the weather's wind rises.
  const swayAt = (index, t) => treeSway(scene.trees[index].sway, -index * 1.7, t) * windGain.value

  return {
    group,
    /** The light of the moment (weddingLight.js createMood's `live`). */
    light(mood) {
      land.light(mood)
      glow.lanterns = mood.lanterns
      glow.night = Math.min(1, Math.max(0, 1 - mood.sunStrength / 3))
    },
    /** Everything as it is `clock` (the drawing's) says, or at rest, `still`. */
    update(clock, still) {
      const resting = still || !clock
      const t = resting ? 0 : clock.read()
      land.sway(t, resting ? () => 0 : swayAt)
      set.update(t, resting)
      const stage = stageOf(clock, resting)
      cast.update(stage)
      life.update(stage, glow.lanterns, glow.night)
    },
    dispose() {
      land.dispose()
      set.dispose()
      cast.dispose()
      life.dispose()
    },
  }
}
