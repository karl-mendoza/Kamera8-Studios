import { createHmac } from 'node:crypto'

const HOSTS = {
  facebook: 'https://graph.facebook.com',
  instagram: 'https://graph.instagram.com',
}

export class MetaApiError extends Error {
  constructor(message, { status = 502, code = 'UPSTREAM_ERROR', retryAfter = null, meta = null } = {}) {
    super(message)
    this.name = 'MetaApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
    this.meta = meta
  }
}

/** HMAC-SHA256 of the access token keyed with the app secret (Meta's appsecret_proof). */
export function appSecretProof(accessToken, appSecret) {
  return createHmac('sha256', appSecret).update(accessToken).digest('hex')
}

const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80001, 80002, 80004, 80005, 80006, 80008, 80014])

/** Map a Graph API error object to a stable code for our API consumers. */
export function classifyMetaError(error = {}, httpStatus = 500) {
  const code = Number(error.code)
  const subcode = Number(error.error_subcode)
  if (code === 190 || code === 102 || httpStatus === 401) {
    const expired = subcode === 463 || /expired/i.test(error.message ?? '')
    return { status: 503, code: expired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID' }
  }
  if (RATE_LIMIT_CODES.has(code) || httpStatus === 429) return { status: 503, code: 'RATE_LIMITED' }
  if (code === 10 || (code >= 200 && code <= 299) || httpStatus === 403) return { status: 503, code: 'PERMISSION_DENIED' }
  if (code === 100) return { status: 502, code: 'BAD_REQUEST' }
  return { status: 502, code: 'UPSTREAM_ERROR' }
}

/**
 * Read Meta's usage headers (X-App-Usage, X-Page-Usage, X-Business-Use-Case-Usage).
 * Returns the highest usage percentage and the longest "time to regain access".
 */
export function parseUsageHeaders(headers) {
  const read = (name) => {
    try {
      const raw = headers.get(name)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }
  let maxPercent = 0
  let regainSeconds = 0
  const consider = (usage) => {
    if (!usage || typeof usage !== 'object') return
    maxPercent = Math.max(maxPercent, Number(usage.call_count) || 0, Number(usage.total_time) || 0, Number(usage.total_cputime) || 0)
    regainSeconds = Math.max(regainSeconds, (Number(usage.estimated_time_to_regain_access) || 0) * 60)
  }
  consider(read('x-app-usage'))
  consider(read('x-page-usage'))
  const businessUsage = read('x-business-use-case-usage')
  if (businessUsage) Object.values(businessUsage).flat().forEach(consider)
  return { maxPercent, regainSeconds }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * GET a Graph API path. Never logs the URL (it contains the access token).
 * Retries once on transient failures.
 */
export async function graphRequest({
  host = 'facebook',
  version,
  path,
  params = {},
  accessToken,
  appSecret,
  fetchImpl = fetch,
  timeoutMs = 10_000,
  retries = 1,
}) {
  const url = new URL(`${HOSTS[host]}/${version}/${String(path).replace(/^\/+/, '')}`)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  url.searchParams.set('access_token', accessToken)
  if (appSecret) url.searchParams.set('appsecret_proof', appSecretProof(accessToken, appSecret))

  for (let attempt = 0; ; attempt += 1) {
    let response
    try {
      response = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) })
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError'
      if (!timedOut && attempt < retries) {
        await delay(400)
        continue
      }
      throw new MetaApiError(timedOut ? 'The Meta API did not respond in time.' : 'Could not reach the Meta API.', {
        status: 504,
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
      })
    }

    const usage = parseUsageHeaders(response.headers)
    if (usage.maxPercent >= 80) {
      console.warn(`[meta] Rate-limit usage at ${usage.maxPercent}% for ${host}:${path}. Consider a longer MEDIA_CACHE_TTL_SECONDS.`)
    }

    const body = await response.json().catch(() => null)
    if (response.ok && body && !body.error) return body

    const error = body?.error ?? {}
    const transient = error.is_transient === true || [1, 2].includes(Number(error.code)) || response.status >= 500
    if (transient && attempt < retries) {
      await delay(600 * (attempt + 1))
      continue
    }
    const { status, code } = classifyMetaError(error, response.status)
    throw new MetaApiError(error.message || `Meta API responded with HTTP ${response.status}.`, {
      status,
      code,
      retryAfter: code === 'RATE_LIMITED' ? Math.max(usage.regainSeconds, 300) : null,
      meta: { code: error.code, subcode: error.error_subcode, type: error.type, fbtraceId: error.fbtrace_id },
    })
  }
}
