/** 75 → "1:15", 3725 → "1:02:05" */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = String(total % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`
}

/** ISO date → "November 2026", in the given language ('' when missing/invalid). */
export function formatMonthYear(value, language = 'en') {
  const time = Date.parse(value ?? '')
  return Number.isFinite(time) ? new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(time) : ''
}

/** 3 → "03" */
export const pad = (value, length = 2) => String(value).padStart(length, '0')

/** 12.5 → "00:00:12:12" — film timecode (hours:minutes:seconds:frames) at 24 fps. */
export function formatTimecode(seconds, fps = 24) {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0
  const whole = Math.floor(safe)
  const frames = Math.min(fps - 1, Math.floor((safe - whole) * fps))
  return [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60, frames].map((part) => pad(part)).join(':')
}
