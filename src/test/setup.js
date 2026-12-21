import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { CONSENT_KEY, POLICY_VERSION } from '@/consent/consent'
import { defaultFetch } from './fetchMock'

// Finish Motion animations instantly so tests don't wait on transitions.
MotionGlobalConfig.skipAnimations = true

const isDom = typeof window !== 'undefined'

// ---- Browser APIs jsdom doesn't implement (skipped for server tests) -------
if (isDom) {
  window.matchMedia ??= (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })

  class MockIntersectionObserver {
    constructor(callback) {
      this.callback = callback
      this.timers = new Set()
    }
    observe(target) {
      // Real observers report asynchronously; Motion relies on that ordering.
      const timer = setTimeout(() => {
        this.timers.delete(timer)
        this.callback?.([{ isIntersecting: true, target, intersectionRatio: 1 }], this)
      }, 0)
      this.timers.add(timer)
    }
    unobserve() {}
    disconnect() {
      for (const timer of this.timers) clearTimeout(timer)
      this.timers.clear()
    }
    takeRecords() {
      return []
    }
  }
  window.IntersectionObserver = MockIntersectionObserver
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView ??= vi.fn()
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}

  // Media playback: track paused state and fire the events a browser would.
  Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
    configurable: true,
    get() {
      return this._paused ?? true
    },
  })
  HTMLMediaElement.prototype.play = vi.fn(function play() {
    this._paused = false
    this.dispatchEvent(new Event('play'))
    this.dispatchEvent(new Event('playing'))
    return Promise.resolve()
  })
  HTMLMediaElement.prototype.pause = vi.fn(function pause() {
    this._paused = true
    this.dispatchEvent(new Event('pause'))
  })
  HTMLMediaElement.prototype.load = vi.fn()
}

// ---- Every test starts with "nothing connected", and every optional technology allowed ----
beforeEach(() => {
  if (!isDom) return
  globalThis.fetch = vi.fn(defaultFetch)
  localStorage.setItem(
    CONSENT_KEY,
    JSON.stringify({ version: POLICY_VERSION, status: 'accepted', categories: { functional: true, media: true }, updatedAt: '2026-12-20T12:00:00.000Z' }),
  )
})

afterEach(() => {
  if (!isDom) return
  cleanup()
  vi.clearAllMocks()
  sessionStorage.clear()
})
