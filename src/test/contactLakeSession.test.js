// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { activityAt, coupleResponse, createSessionMixer, LEVELS } from '@/components/contact/lake/sessionSound'
import { lakeAt } from '@/components/contact/lake/paddling'
import { drawCrew, DIRECT_AT, SESSION_LOOP } from '@/components/contact/sketch/contactCrew'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('keeps the paddle boat and tandem kayak on independent courses with independent water contacts', () => {
  const history = []
  let closest = Infinity
  let catches = 0
  let buckets = 0
  let previous
  for (let i = 0; i < 2000; i++) {
    const frame = lakeAt(i / 20, history, true)
    const [k, p] = frame.boats
    expect(k.people).toHaveLength(2)
    expect(p.pedalPhase).toBeTypeOf('number')
    closest = Math.min(closest, Math.hypot(k.x - p.x, k.z - p.z))
    const current = activityAt(frame)
    if (previous) {
      if (current.wet.some((v, j) => v && !previous.wet[j])) catches++
      if (current.bucket !== previous.bucket) buckets++
    }
    previous = current
  }
  expect(closest).toBeGreaterThan(2)
  expect(catches).toBeGreaterThan(60)
  expect(buckets).toBeGreaterThan(100)
  expect(catches).not.toBe(buckets)
})

it('delays the couple’s response until after the direction and returns to the opening pose', () => {
  expect(coupleResponse(DIRECT_AT)).toBe(0)
  expect(coupleResponse(DIRECT_AT + 3)).toBe(1)
  const pose = t => {
    const parts = []
    drawCrew(t, (...part) => parts.push(part), coupleResponse(t))
    return parts
  }
  expect(pose(SESSION_LOOP)).toEqual(pose(0))
  expect(pose(DIRECT_AT + 3)).not.toEqual(pose(DIRECT_AT))
})

it('mixes concurrent activities, ducks for each unique line and restores ambience after speech', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', async url => ({ ok: true, arrayBuffer: async () => url }))
  const buses = []
  const playing = []
  class Context {
    currentTime = 0
    state = 'running'
    resume = async () => { this.state = 'running' }
    suspend = async () => { this.state = 'suspended' }
    close = async () => { this.state = 'closed' }
    decodeAudioData = async url => ({ url })
    createGain() {
      const node = { connect() {}, gain: { setTargetAtTime: vi.fn(), cancelScheduledValues() {} } }
      buses.push(node)
      return node
    }
    createBufferSource() {
      return {
        playbackRate: {}, connect() {}, disconnect() {},
        start() { playing.push(this) },
        stop() { this.onended?.() },
      }
    }
  }
  const mixer = createSessionMixer(Context, 0.72)
  await mixer.ready
  expect(playing).toHaveLength(0)
  mixer.setActive(true)
  const history = []
  const lines = []
  const active = new Map()
  for (let i = 0; i < 2600; i++) {
    const t = i / 20
    mixer.frame(lakeAt(t, history, true))
    for (const src of playing.splice(0)) {
      const url = src.buffer.url
      expect(active.has(url)).toBe(false)
      const voice = url.includes('contact-')
      if (voice) {
        expect([...active.keys()].filter(key => key.includes('contact-'))).toHaveLength(0)
        expect(t % SESSION_LOOP).toBeCloseTo(DIRECT_AT, 1)
        lines.push(url)
      }
      active.set(url, { src, end: src.loop ? Infinity : t + (voice ? 3 : 0.48) })
    }
    for (const [url, entry] of active) if (t >= entry.end) {
      entry.src.onended()
      active.delete(url)
    }
  }
  expect(new Set(lines).size).toBe(3)
  expect(lines).toHaveLength(3)
  expect(buses[1].gain.setTargetAtTime.mock.calls.map(([level]) => level)).toEqual([0.24, 1, 0.24, 1, 0.24, 1])
  expect(LEVELS.ambient + LEVELS.kayak + LEVELS.pedal).toBeLessThan(LEVELS.dialogue)
  mixer.volume(0.3)
  expect(buses[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(0.3, 0, 0.035)
  mixer.setActive(false)
  vi.advanceTimersByTime(200)
  mixer.frame(lakeAt(150, history, true))
  expect(playing).toHaveLength(0)
  mixer.dispose()
  vi.runAllTimers()
})
