/** Small helpers for Web-standard Request/Response handlers. */

export function json(data, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  })
}

export function errorJson(code, message, { status = 500, retryAfter, fields, headers = {} } = {}) {
  return json(
    { error: { code, message, ...(retryAfter ? { retryAfter } : {}), ...(fields ? { fields } : {}) } },
    {
      status,
      headers: { 'Cache-Control': 'no-store', ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}), ...headers },
    },
  )
}

export function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value ?? '', 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(Math.max(parsed, min), max)
}

export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'unknown'
}
