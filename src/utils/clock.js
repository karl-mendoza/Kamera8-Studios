/**
 * A tiny playback clock shared between the hero film and its timeline bar:
 * the player reports its position a few times a second, the timeline reads it
 * (via useSyncExternalStore) and smooths the movement between reports.
 */
export function createClock() {
  let sample = { time: 0, duration: 0, playing: false, at: 0 }
  const listeners = new Set()
  return {
    get: () => sample,
    set(next) {
      const merged = { ...sample, ...next, at: performance.now() }
      const unchanged =
        merged.playing === sample.playing && merged.duration === sample.duration && merged.time === sample.time
      if (unchanged) return
      sample = merged
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
