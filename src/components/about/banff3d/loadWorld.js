/**
 * The 3D Banff scene's world, built once per level of detail: in a worker
 * where the browser has them (worldWorker.js), so the page never stalls, or
 * else here. Asking again gives the same promise.
 */
import { buildWorld } from './world'

const built = new Map()
let next = 0

export function loadWorld(detail) {
  const key = Math.round(detail * 100) / 100
  if (!built.has(key)) {
    const promise = inWorker(key).catch(() => buildWorld(key))
    // A failure is not kept: asking again tries afresh.
    promise.catch(() => built.delete(key))
    built.set(key, promise)
  }
  return built.get(key)
}

function inWorker(detail) {
  return new Promise((resolve, reject) => {
    if (typeof Worker === 'undefined') {
      reject(new Error('No workers'))
      return
    }
    const worker = new Worker(new URL('./worldWorker.js', import.meta.url), { type: 'module' })
    const id = (next += 1)
    worker.onmessage = ({ data }) => {
      if (data.id !== id) return
      worker.terminate()
      if (data.error) reject(new Error(data.error))
      else resolve(data.world)
    }
    worker.onerror = (event) => {
      worker.terminate()
      reject(event.error ?? new Error('The world could not be built'))
    }
    worker.postMessage({ id, detail })
  })
}
