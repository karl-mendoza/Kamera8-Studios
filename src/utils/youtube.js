/**
 * YouTube link helpers. No browser APIs here: vite.config.js (via
 * src/data/site.js) also uses this file.
 */

const VIDEO_ID = /^[\w-]{11}$/
const YOUTUBE_HOSTS = new Set(['youtube.com', 'youtu.be', 'youtube-nocookie.com'])
const PATH_KINDS = new Set(['embed', 'shorts', 'live', 'v'])

function parseUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    return new URL(value.trim())
  } catch {
    return null
  }
}

const hostOf = (url) => url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')

/** True for any youtube.com / youtu.be address, video or not. */
export function isYouTubeUrl(value) {
  const url = parseUrl(value)
  return Boolean(url && YOUTUBE_HOSTS.has(hostOf(url)))
}

/**
 * The 11-character video id from a YouTube link, or null.
 * Accepts youtu.be/ID, youtube.com/watch?v=ID, /embed/ID, /shorts/ID and /live/ID
 * (tracking parameters such as ?si=… are ignored).
 */
export function parseYouTubeId(value) {
  const url = parseUrl(value)
  if (!url) return null
  const host = hostOf(url)
  const segments = url.pathname.split('/').filter(Boolean)
  let id = null
  if (host === 'youtu.be') id = segments[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (segments[0] === 'watch') id = url.searchParams.get('v')
    else if (PATH_KINDS.has(segments[0])) id = segments[1]
  }
  return id && VIDEO_ID.test(id) ? id : null
}

/**
 * A video's thumbnail. "maxresdefault" (1280×720) exists for HD uploads;
 * "hqdefault" (480×360) always exists.
 */
export const youTubeThumbnail = (id, quality = 'maxresdefault') => `https://i.ytimg.com/vi/${id}/${quality}.jpg`
