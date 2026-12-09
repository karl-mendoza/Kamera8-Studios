/** Error thrown by every service call: a stable `code` the UI can branch on. */
export class ApiError extends Error {
  constructor(message, { code = 'UNKNOWN', status = 0, retryAfter = null, fields = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.retryAfter = retryAfter
    this.fields = fields
  }
}

function combineSignals(signal, timeoutMs) {
  const timeout = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined
  if (!signal) return timeout
  if (!timeout || typeof AbortSignal.any !== 'function') return signal
  return AbortSignal.any([signal, timeout])
}

/**
 * JSON request to our own /api routes. Never talks to Meta directly — tokens
 * live on the server only.
 */
export async function requestJson(url, { method = 'GET', body, signal, timeoutMs = 20_000 } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combineSignals(signal, timeoutMs),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    if (error?.name === 'TimeoutError') throw new ApiError('The request timed out.', { code: 'TIMEOUT' })
    throw new ApiError('Network error — please check your connection.', { code: 'NETWORK_ERROR' })
  }

  // Static hosting without serverless functions answers /api/* with HTML or a 404.
  if (!(response.headers.get('content-type') ?? '').includes('application/json')) {
    throw new ApiError('The API is not available on this deployment.', { code: 'API_UNAVAILABLE', status: response.status })
  }

  let data
  try {
    data = await response.json()
  } catch {
    throw new ApiError('Unexpected response from the server.', { code: 'BAD_RESPONSE', status: response.status })
  }

  if (!response.ok) {
    const error = data?.error ?? {}
    throw new ApiError(error.message || `Request failed (HTTP ${response.status}).`, {
      code: error.code || 'HTTP_ERROR',
      status: response.status,
      retryAfter: error.retryAfter ?? null,
      fields: error.fields ?? null,
    })
  }
  return data
}
