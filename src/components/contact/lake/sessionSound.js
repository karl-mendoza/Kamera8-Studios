import streamUrl from '@/assets/sounds/stream.mp3'
import catchUrl from '@/assets/sounds/splash-strike.mp3'
import lapUrl from '@/assets/sounds/trout-rise.mp3'
import closerUrl from '@/assets/sounds/contact-closer.wav'
import shouldersUrl from '@/assets/sounds/contact-shoulders.wav'
import lookUrl from '@/assets/sounds/contact-look.wav'
import { afloat } from '@/components/contact/lake/paddling'
import { DIRECT_AT, SESSION_LOOP } from '@/components/contact/sketch/contactCrew'
import { clamp, smooth } from '@/components/sketch/rig'

const URLS = { ambient: streamUrl, kayak: catchUrl, pedal: lapUrl, closer: closerUrl, shoulders: shouldersUrl, look: lookUrl }
export const LEVELS = { ambient: 0.105, kayak: 0.16, pedal: 0.09, dialogue: 0.92 }
const lines = ['closer', 'shoulders', 'look']

export function coupleResponse(time) {
  const t = time % SESSION_LOOP
  return smooth(clamp((t - DIRECT_AT - 1) / 2, 0, 1)) * smooth(clamp((18 - t) / 2.5, 0, 1))
}

// Sample blade immersion rather than running a second timer for splashes.
export function activityAt(frame) {
  const [kayak, pedal] = frame.boats
  const wet = kayak.people.flatMap(person => person.ends.map(end => afloat(kayak, end)[1] < 0))
  const firstBucket = Math.PI + Math.asin(0.22 / 0.27)
  const bucket = Math.floor((pedal.pedalPhase - firstBucket) / (Math.PI / 2))
  return { t: frame.t, wet, bucket }
}

function fade(param, value, time, seconds) {
  param.setTargetAtTime(value, time, seconds)
}

// Created inside the sound button's click handler. All sources, including speech,
// pass through this context so mute, level changes and dialogue priority agree.
export function createSessionMixer(Context, initialVolume) {
  const ctx = new Context()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const background = ctx.createGain()
  background.connect(master)
  const channels = {}
  for (const [name, level] of Object.entries(LEVELS)) {
    const bus = ctx.createGain()
    bus.gain.value = level
    bus.connect(name === 'dialogue' ? master : background)
    channels[name] = bus
  }
  const buffers = {}
  const live = new Map()
  const loading = new AbortController()
  let active = false
  let disposed = false
  let volume = initialVolume
  let previous = null
  let line = 0
  let lastLine = -Infinity
  let lastCatch = -Infinity
  let sleepTimer
  function play(channel, clip, rate = 1, loop = false) {
    if (!active || !buffers[clip] || live.has(channel)) return false
    const source = ctx.createBufferSource()
    source.buffer = buffers[clip]
    source.playbackRate.value = rate
    source.loop = loop
    source.connect(channels[channel])
    live.set(channel, source)
    if (channel === 'dialogue') fade(background.gain, 0.24, ctx.currentTime, 0.055)
    source.onended = () => {
      source.disconnect()
      if (live.get(channel) !== source) return
      live.delete(channel)
      if (channel === 'dialogue') fade(background.gain, 1, ctx.currentTime, 0.42)
    }
    source.start()
    return true
  }
  function clearSources() {
    for (const source of live.values()) source.stop()
    live.clear()
    background.gain.cancelScheduledValues(ctx.currentTime)
    background.gain.value = 1
  }
  function setActive(next) {
    if (disposed || active === next) return
    active = next
    previous = null
    clearTimeout(sleepTimer)
    if (active) {
      void ctx.resume().catch(() => {})
      fade(master.gain, volume, ctx.currentTime, 0.08)
      play('ambient', 'ambient', 0.91, true)
    } else {
      fade(master.gain, 0, ctx.currentTime, 0.025)
      sleepTimer = setTimeout(() => {
        clearSources()
        void ctx.suspend().catch(() => {})
      }, 150)
    }
  }
  const ready = Promise.all(Object.entries(URLS).map(async ([name, url]) => {
    const response = await fetch(url, { signal: loading.signal })
    if (!response.ok) throw new Error('Unable to load lake audio')
    buffers[name] = await ctx.decodeAudioData(await response.arrayBuffer())
  })).then(() => { if (!disposed) play('ambient', 'ambient', 0.91, true) })
  return {
    ready, setActive,
    volume(value) {
      volume = value
      if (active) fade(master.gain, value, ctx.currentTime, 0.035)
    },
    frame(frame) {
      if (!active || disposed || ctx.state !== 'running') return
      const current = activityAt(frame)
      const prev = previous
      previous = current
      if (!prev || current.t <= prev.t || current.t - prev.t > 0.45) return
      if (current.wet.some((wet, i) => wet && !prev.wet[i]) && current.t - lastCatch > 0.38) {
        if (play('kayak', 'kayak', 0.89 + 0.09 * Math.sin(current.t))) lastCatch = current.t
      }
      if (prev.bucket !== current.bucket) play('pedal', 'pedal', 0.77 + 0.1 * Math.cos(current.t))
      const signalled = Math.floor((current.t - DIRECT_AT) / SESSION_LOOP) > Math.floor((prev.t - DIRECT_AT) / SESSION_LOOP)
      if (signalled && line < lines.length && current.t - lastLine > (line === 2 ? 48 : 20)) {
        if (play('dialogue', lines[line])) {
          line++
          lastLine = current.t
        }
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      active = false
      loading.abort()
      clearTimeout(sleepTimer)
      fade(master.gain, 0, ctx.currentTime, 0.018)
      setTimeout(() => {
        clearSources()
        void ctx.close().catch(() => {})
      }, 100)
    },
  }
}
