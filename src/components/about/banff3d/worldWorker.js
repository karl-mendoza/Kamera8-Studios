/**
 * Builds the 3D Banff scene's world (world.js) off the page's main thread,
 * and hands it back without copying.
 */
import { buildWorld, transferables } from './world'

self.onmessage = ({ data }) => {
  try {
    const world = buildWorld(data.detail)
    self.postMessage({ id: data.id, world }, transferables(world))
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.message ?? error) })
  }
}
