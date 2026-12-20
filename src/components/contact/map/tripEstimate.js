import estimates from './routeEstimates.json'

// Named trips use the complete road journey. For a mid-drive diversion, weight each
// remaining leg by the fraction of its road the SUV will actually follow.
export function tripEstimate(from, to, legs = []) {
  if (from === to) return { from, to, metres: 0, seconds: 0 }
  if (from) {
    const estimate = estimates[from]?.[to]
    return estimate ? { from, to, ...estimate } : null
  }
  if (!legs.length) return null
  let metres = 0
  let seconds = 0
  for (const leg of legs) {
    const estimate = estimates[leg.road.from]?.[leg.road.to]
    if (!estimate || !leg.road.length) return null
    const share = (leg.to - leg.from) / leg.road.length
    metres += share * estimate.metres
    seconds += share * estimate.seconds
  }
  return { from: null, to, metres, seconds }
}

export function driveTimeLabel(seconds) {
  const minutes = Math.max(seconds > 0 ? 1 : 0, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  if (!hours) return `${minutes} min`
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
}
