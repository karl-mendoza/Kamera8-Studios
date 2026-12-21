import { requestJson } from './http'

/**
 * The live visitor count. While the page is on screen it tells /api/presence so every 20 seconds and gets the
 * number of visitors back in the same answer. A visitor is a random number made for this page load: nothing is
 * stored in the browser. Tabs open on the site together agree on one number, so they count as one visitor.
 */
const BEAT_MS = 20_000
/** Before the first message: time for another tab to answer with the number it already uses. */
const GREETING_MS = 200
/** The server has no visitor count: look again only now and then. */
const ABSENT_MS = 5 * 60_000
const ENDPOINT = '/api/presence'
const CHANNEL = 'kamera8:presence'

const newVisitor = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')

export function createPresence() {
  const listeners = new Set()
  let state = { status: 'loading', count: null }
  let visitor = null
  let counted = false
  let failures = 0
  let timer = null
  let request = null
  let channel = null

  const publish = (next) => {
    if (next.status === state.status && next.count === state.count) return
    state = next
    for (const listener of listeners) listener()
  }
  const onScreen = () => document.visibilityState !== 'hidden'
  const schedule = (delay) => {
    clearTimeout(timer)
    timer = setTimeout(beat, delay)
  }

  async function beat() {
    clearTimeout(timer)
    if (!onScreen()) return
    request?.abort()
    const current = new AbortController()
    request = current
    let next = BEAT_MS
    try {
      counted = true
      const { count } = await requestJson(ENDPOINT, { method: 'POST', body: { visitor }, signal: current.signal, timeoutMs: 10_000 })
      if (current.signal.aborted) return
      if (!Number.isInteger(count)) throw new Error('No count in the answer.')
      failures = 0
      publish({ status: 'live', count })
    } catch (error) {
      if (current.signal.aborted) return
      failures += 1
      const absent = error?.code === 'API_UNAVAILABLE' || error?.code === 'NOT_CONFIGURED'
      // One missed answer is a hiccup; after two the number is too old to show.
      if (absent || failures > 1 || state.count === null) publish({ status: 'unavailable', count: null })
      next = absent ? ABSENT_MS : Math.min(BEAT_MS * failures, ABSENT_MS)
    }
    schedule(next)
  }

  function leave() {
    if (!counted) return
    counted = false
    const body = JSON.stringify({ visitor, leave: true })
    navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'application/json' }))
  }

  function hear({ data }) {
    if (data?.type === 'bye') {
      // Another tab said this visitor has left; this one is still here.
      if (onScreen()) schedule(500)
      return
    }
    if (typeof data?.visitor !== 'string') return
    if (data.visitor < visitor) {
      leave()
      visitor = data.visitor
      if (onScreen()) schedule(GREETING_MS)
    }
    if (data.type === 'hello') channel?.postMessage({ type: 'here', visitor })
  }

  const onVisibility = () => {
    if (onScreen()) beat()
    else clearTimeout(timer) // Out of sight, the visit runs out by itself.
  }
  const onHide = () => {
    clearTimeout(timer)
    request?.abort()
    leave()
    channel?.postMessage({ type: 'bye' })
  }
  const onShow = (event) => {
    if (event.persisted) beat()
  }

  function start() {
    visitor ??= newVisitor()
    channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL) : null
    channel?.addEventListener('message', hear)
    channel?.postMessage({ type: 'hello', visitor })
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    window.addEventListener('online', beat)
    schedule(GREETING_MS)
  }

  function stop() {
    clearTimeout(timer)
    request?.abort()
    channel?.close()
    channel = null
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onHide)
    window.removeEventListener('pageshow', onShow)
    window.removeEventListener('online', beat)
  }

  return {
    getState: () => state,
    subscribe(listener) {
      if (listeners.size === 0) start()
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) stop()
      }
    },
  }
}

export const presence = createPresence()
