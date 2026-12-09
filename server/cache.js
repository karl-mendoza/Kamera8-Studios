/**
 * Tiny in-memory TTL cache with a "stale" window.
 * Fresh entries are served directly; stale entries are only used as a
 * fallback when Meta is unavailable (rate limited, token expired, outage).
 * On serverless platforms this lives per warm instance — the CDN cache
 * headers set by the handlers do the heavy lifting.
 */
export function createCache({ maxEntries = 200 } = {}) {
  const store = new Map()

  return {
    get(key) {
      const entry = store.get(key)
      if (!entry) return null
      const now = Date.now()
      if (now > entry.staleUntil) {
        store.delete(key)
        return null
      }
      return { value: entry.value, fresh: now <= entry.freshUntil }
    },
    set(key, value, { ttlSeconds, staleSeconds = 86_400 }) {
      if (store.size >= maxEntries && !store.has(key)) store.delete(store.keys().next().value)
      const now = Date.now()
      store.set(key, { value, freshUntil: now + ttlSeconds * 1000, staleUntil: now + (ttlSeconds + staleSeconds) * 1000 })
    },
    clear() {
      store.clear()
    },
  }
}
