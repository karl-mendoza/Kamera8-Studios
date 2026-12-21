import { normalizeContact, validateContact } from '../src/utils/validation.js'
import { createCache } from './cache.js'
import { contactStatus, facebookStatus, getConfig, instagramStatus } from './config.js'
import { deliverContactMessage } from './contact.js'
import { clampInt, clientIp, errorJson, json } from './http.js'
import { getFacebookMedia, getFacebookPage } from './meta/facebook.js'
import { MetaApiError } from './meta/graph.js'
import { getInstagramMedia, getInstagramProfile } from './meta/instagram.js'
import { handlePresence } from './presence.js'

export { handlePresence }

const mediaCache = createCache()

/** Test helper: forget cached Meta responses. */
export function clearMediaCache() {
  mediaCache.clear()
}

const PUBLIC_MESSAGES = {
  TOKEN_EXPIRED: 'The connection to this account has expired and needs to be renewed.',
  TOKEN_INVALID: 'The connection to this account is no longer valid.',
  RATE_LIMITED: 'Too many requests right now. Please try again shortly.',
  PERMISSION_DENIED: 'The app is missing a permission required to read this content.',
  BAD_CURSOR: 'Invalid pagination cursor.',
}

const LABELS = { instagram: 'Instagram', facebook: 'Facebook' }

async function serveMedia({ request, env, source, status, load }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return errorJson('METHOD_NOT_ALLOWED', 'Use GET.', { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  const config = getConfig(env)
  const { enabled, problem } = status(config)
  if (!enabled) {
    // Not connected yet: the site falls back to its sample portfolio.
    return json({ source, configured: false, items: [], paging: { after: null } }, { headers: { 'Cache-Control': 'no-store' } })
  }
  if (problem) {
    console.error(`[api/${source}] Misconfigured: ${problem}`)
    return errorJson('MISCONFIGURED', `${LABELS[source]} is not configured correctly.`, { status: 503 })
  }

  const url = new URL(request.url)
  const limit = clampInt(url.searchParams.get('limit'), 1, 50, 24)
  const after = url.searchParams.get('after') || null
  if (after && after.length > 1024) return errorJson('BAD_CURSOR', PUBLIC_MESSAGES.BAD_CURSOR, { status: 400 })

  const key = `${source}:${limit}:${after ?? ''}`
  const cached = mediaCache.get(key)
  const cacheHeaders = {
    'Cache-Control': `public, max-age=60, s-maxage=${config.cacheTtlSeconds}, stale-while-revalidate=86400`,
  }
  if (cached?.fresh) return json(cached.value, { headers: { ...cacheHeaders, 'X-Cache': 'HIT' } })

  try {
    const page = await load(config, { limit, after })
    const payload = {
      source,
      configured: true,
      items: page.items,
      paging: { after: page.after },
      profile: page.profile ?? null,
      fetchedAt: new Date().toISOString(),
    }
    mediaCache.set(key, payload, { ttlSeconds: config.cacheTtlSeconds })
    return json(payload, { headers: { ...cacheHeaders, 'X-Cache': 'MISS' } })
  } catch (error) {
    const known = error instanceof MetaApiError
    console.error(`[api/${source}] ${known ? `${error.code}: ${error.message}` : error?.stack || error}`, known && error.meta ? error.meta : '')
    if (known && (error.code === 'TOKEN_EXPIRED' || error.code === 'TOKEN_INVALID')) {
      console.error(`[api/${source}] Renew the access token — see "Refreshing tokens" in README.md.`)
    }
    // Prefer slightly old content over an empty portfolio.
    if (cached) return json(cached.value, { headers: { 'Cache-Control': 'no-store', 'X-Cache': 'STALE' } })
    if (known) {
      return errorJson(error.code, PUBLIC_MESSAGES[error.code] ?? `${LABELS[source]} is temporarily unavailable.`, {
        status: error.status,
        retryAfter: error.retryAfter ?? undefined,
      })
    }
    return errorJson('INTERNAL_ERROR', 'Unexpected server error.', { status: 500 })
  }
}

async function loadInstagram(config, { limit, after }, fetchImpl) {
  const [media, profile] = await Promise.all([
    getInstagramMedia(config, { limit, after }, fetchImpl),
    after
      ? null
      : getInstagramProfile(config, fetchImpl).catch((error) => {
          console.warn(`[api/instagram] Profile unavailable: ${error.message}`)
          return null
        }),
  ])
  return { ...media, profile }
}

async function loadFacebook(config, { limit, after }, fetchImpl) {
  const [media, profile] = await Promise.all([
    getFacebookMedia(config, { limit, after }, fetchImpl),
    after
      ? null
      : getFacebookPage(config, fetchImpl).catch((error) => {
          console.warn(`[api/facebook] Page details unavailable: ${error.message}`)
          return null
        }),
  ])
  return { ...media, profile }
}

/** GET /api/instagram?limit=24&after=CURSOR */
export function handleInstagram(request, env = process.env, deps = {}) {
  return serveMedia({ request, env, source: 'instagram', status: instagramStatus, load: (c, o) => loadInstagram(c, o, deps.fetch) })
}

/** GET /api/facebook?limit=24&after=CURSOR */
export function handleFacebook(request, env = process.env, deps = {}) {
  return serveMedia({ request, env, source: 'facebook', status: facebookStatus, load: (c, o) => loadFacebook(c, o, deps.fetch) })
}

// --- Contact -------------------------------------------------------------

const RATE_WINDOW_MS = 10 * 60 * 1000
const RATE_MAX = 5
const submissions = new Map()

function rateLimited(ip) {
  const now = Date.now()
  // Addresses are kept no longer than the limit needs them.
  for (const [address, times] of submissions) if (times.every((time) => now - time >= RATE_WINDOW_MS)) submissions.delete(address)
  const recent = (submissions.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS)
  if (recent.length >= RATE_MAX) {
    submissions.set(ip, recent)
    return true
  }
  recent.push(now)
  submissions.set(ip, recent)
  if (submissions.size > 5000) submissions.delete(submissions.keys().next().value)
  return false
}

/** POST /api/contact  { name, email, subject, message, website (honeypot) } */
export async function handleContact(request, env = process.env, deps = {}) {
  if (request.method !== 'POST') {
    return errorJson('METHOD_NOT_ALLOWED', 'Use POST.', { status: 405, headers: { Allow: 'POST' } })
  }
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return errorJson('UNSUPPORTED_MEDIA_TYPE', 'Send JSON.', { status: 415 })
  }

  const raw = await request.text()
  if (raw.length > 20_000) return errorJson('PAYLOAD_TOO_LARGE', 'Message is too long.', { status: 413 })
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return errorJson('BAD_REQUEST', 'Invalid JSON.', { status: 400 })
  }

  // Honeypot: real visitors never fill the hidden "website" field. Pretend success.
  if (body?.website) return json({ ok: true })

  const fields = validateContact(body)
  if (Object.keys(fields).length > 0) {
    return errorJson('VALIDATION_ERROR', 'Please check the highlighted fields.', { status: 422, fields })
  }

  if (rateLimited(clientIp(request))) {
    return errorJson('RATE_LIMITED', 'Too many messages. Please try again later.', { status: 429, retryAfter: 600 })
  }

  const config = getConfig(env)
  if (!contactStatus(config).enabled) {
    return errorJson('NOT_CONFIGURED', 'The contact form is not connected to an inbox yet.', { status: 503 })
  }

  try {
    await deliverContactMessage(config, normalizeContact(body), deps.fetch)
    return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error(`[api/contact] Delivery failed: ${error.message}`)
    return errorJson('DELIVERY_FAILED', 'Your message could not be delivered. Please try again or email us directly.', { status: 502 })
  }
}

/** Route table shared by the dev server and documentation. */
export const apiRoutes = {
  '/api/instagram': handleInstagram,
  '/api/facebook': handleFacebook,
  '/api/contact': handleContact,
  '/api/presence': handlePresence,
}
