/**
 * How much the device can draw: `high` on a desktop with a good GPU,
 * `medium` on most laptops and tablets, `low` on phones. Each sets the pixel
 * ratio, how much detail the world is built with, the shadow map and the
 * reflection's resolution.
 */
export function qualityFor() {
  const narrow = window.matchMedia?.('(max-width: 767px)').matches
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency || 4
  const memory = navigator.deviceMemory || 8
  const ratio = window.devicePixelRatio || 1
  if (narrow || (coarse && cores <= 6) || memory <= 3) {
    return { tier: 'low', dpr: Math.min(ratio, 1.5), detail: 0.6, shadows: 1024, reflectionScale: 0.33, reflectionSamples: 0, plants: 0.45 }
  }
  if (coarse || cores <= 4 || memory <= 4) {
    return { tier: 'medium', dpr: Math.min(ratio, 1.6), detail: 0.8, shadows: 2048, reflectionScale: 0.4, reflectionSamples: 2, plants: 0.7 }
  }
  return { tier: 'high', dpr: Math.min(ratio, 2), detail: 1, shadows: 2048, reflectionScale: 0.5, reflectionSamples: 4, plants: 1 }
}

export function adjustResolution(watch, dt, viewport, setDpr) {
  // Every two seconds, if frames took longer than 1/40 s on average, draw at a lower pixel ratio.
  watch.time += Math.min(dt, 0.1)
  watch.frames += 1
  if (watch.time > 2) {
    const average = watch.time / watch.frames
    if (average > 1 / 40 && viewport.dpr > 1) setDpr(Math.max(1, viewport.dpr - 0.25))
    watch.time = 0
    watch.frames = 0
  }
}
