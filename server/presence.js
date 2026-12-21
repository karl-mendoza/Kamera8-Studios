import { clientIp, errorJson, json } from './http.js'

/**
 * Who is on the site now. Each visitor's page sends a random number every 20 seconds while it is on screen; a number
 * not heard from for a minute no longer counts. Times are the server's own, and only the total is ever sent back.
 *
 * On Vercel each request may reach a different copy of the server, so the numbers are kept in a Redis database
 * reached over HTTPS (Upstash, from Vercel's Marketplace). Without one the count is reported as unavailable there,
 * never guessed. A single running server (`npm run dev`, `npm run preview`) keeps them in its own memory.
 */
export const PRESENCE_TTL_MS = 60_000
const REDIS_KEY = 'kamera8:presence'
const REDIS_TIMEOUT_MS = 4000
/** The most visitors counted from one address at a time: enough for an office, too few to inflate the number. */
const MAX_PER_ADDRESS = 40
const MAX_VISITORS = 100_000
const VISITOR = /^[0-9a-f]{32}$/
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|monitor|curl|wget|python-|axios|node-fetch/i

function memoryStore() {
  const seen = new Map()
  const drop = (now) => {
    for (const [visitor, at] of seen) if (now - at >= PRESENCE_TTL_MS) seen.delete(visitor)
  }
  return {
    async update({ now, enter, leave }) {
      if (leave) seen.delete(leave)
      drop(now)
      if (enter && (seen.has(enter) || seen.size < MAX_VISITORS)) seen.set(enter, now)
      return seen.size
    },
    clear: () => seen.clear(),
  }
}

function redisStore({ url, token }, fetchImpl = fetch) {
  return {
    async update({ now, enter, leave }) {
      const commands = [
        ...(leave ? [['ZREM', REDIS_KEY, leave]] : []),
        ...(enter ? [['ZADD', REDIS_KEY, now, enter]] : []),
        ['ZREMRANGEBYSCORE', REDIS_KEY, '-inf', now - PRESENCE_TTL_MS],
        ['PEXPIRE', REDIS_KEY, PRESENCE_TTL_MS * 2],
        ['ZCARD', REDIS_KEY],
      ]
      const response = await fetchImpl(`${url.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
      })
      if (!response.ok) throw new Error(`the database answered ${response.status}`)
      const results = await response.json()
      const count = results?.at?.(-1)?.result
      if (results.some((result) => result.error) || !Number.isInteger(count)) throw new Error('the database refused a command')
      return count
    },
  }
}

const memory = memoryStore()
/** Address → the visitors heard from there in the last minute. In memory only, and only to limit abuse. */
const addresses = new Map()

/** Test helper: nobody is on the site. */
export function clearPresence() {
  memory.clear()
  addresses.clear()
}

function tooMany(address, visitor, now) {
  for (const [key, visitors] of addresses) {
    for (const [id, at] of visitors) if (now - at >= PRESENCE_TTL_MS) visitors.delete(id)
    if (visitors.size === 0) addresses.delete(key)
  }
  const visitors = addresses.get(address) ?? new Map()
  if (!visitors.has(visitor) && visitors.size >= MAX_PER_ADDRESS) return true
  visitors.set(visitor, now)
  addresses.set(address, visitors)
  return false
}

const CREDENTIALS = [
  ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
  ['KV_REST_API_URL', 'KV_REST_API_TOKEN'],
]

/** The database's address and token. Vercel can put a prefix on their names (STORAGE_KV_REST_API_URL). */
function redisCredentials(env) {
  for (const [urlName, tokenName] of CREDENTIALS) {
    // The shortest name first, so one without a prefix wins.
    for (const name of Object.keys(env).filter((key) => key.endsWith(urlName)).sort((a, b) => a.length - b.length)) {
      const url = env[name]
      const token = env[name.slice(0, -urlName.length) + tokenName]
      if (url && token) return { url, token }
    }
  }
  return null
}

function chooseStore(env, fetchImpl) {
  const credentials = redisCredentials(env)
  if (credentials) return redisStore(credentials, fetchImpl)
  return env.VERCEL ? null : memory
}

/** GET /api/presence → { count }.  POST { visitor, leave? } → counts (or stops counting) one visitor, then { count }. */
export async function handlePresence(request, env = process.env, deps = {}) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return errorJson('METHOD_NOT_ALLOWED', 'Use GET or POST.', { status: 405, headers: { Allow: 'GET, POST' } })
  }

  const now = (deps.now ?? Date.now)()
  const change = { now }
  if (request.method === 'POST') {
    if (request.headers.get('sec-fetch-site') === 'cross-site') return errorJson('FORBIDDEN', 'Not allowed from another site.', { status: 403 })
    if (!request.headers.get('content-type')?.includes('application/json')) return errorJson('UNSUPPORTED_MEDIA_TYPE', 'Send JSON.', { status: 415 })
    const raw = await request.text()
    let body = null
    try {
      body = raw.length <= 200 ? JSON.parse(raw) : null
    } catch {
      // Answered below.
    }
    if (!VISITOR.test(body?.visitor ?? '')) return errorJson('BAD_REQUEST', 'Invalid visitor.', { status: 400 })
    if (body.leave === true) change.leave = body.visitor
    // Robots may read the number, but are not visitors.
    else if (!BOTS.test(request.headers.get('user-agent') || 'bot')) {
      if (tooMany(clientIp(request), body.visitor, now)) return errorJson('RATE_LIMITED', 'Too many visitors from one address.', { status: 429, retryAfter: 60 })
      change.enter = body.visitor
    }
  }

  const store = chooseStore(env, deps.fetch)
  if (!store) return errorJson('NOT_CONFIGURED', 'The live visitor count has no database yet.', { status: 503 })
  try {
    return json({ count: await store.update(change) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error(`[api/presence] ${error.message}`)
    return errorJson('UNAVAILABLE', 'The live visitor count is unavailable.', { status: 503 })
  }
}
