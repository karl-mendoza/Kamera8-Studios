import { loadEnv } from 'vite'
import { apiRoutes } from './handlers.js'
import { errorJson } from './http.js'

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}

async function toWebRequest(req) {
  const url = new URL(req.originalUrl ?? req.url, `http://${req.headers.host ?? 'localhost'}`)
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value)
  }
  const init = { method: req.method, headers }
  if (req.method !== 'GET' && req.method !== 'HEAD') init.body = await readBody(req)
  return new Request(url, init)
}

async function sendWebResponse(res, response) {
  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(Buffer.from(await response.arrayBuffer()))
}

/**
 * Serves /api/* from the same handlers used in production, during `vite`
 * and `vite preview`. Server-only env vars (no VITE_ prefix) are read from
 * .env files here and never reach the browser bundle.
 */
export function apiDevServer() {
  let env = process.env

  const middleware = async (req, res, next) => {
    const pathname = (req.originalUrl ?? req.url ?? '').split('?')[0]
    if (!pathname.startsWith('/api/')) return next()
    const handler = apiRoutes[pathname]
    try {
      const request = await toWebRequest(req)
      const response = handler ? await handler(request, env) : errorJson('NOT_FOUND', 'Unknown API route.', { status: 404 })
      await sendWebResponse(res, response)
    } catch (error) {
      console.error('[api] Unhandled error', error)
      await sendWebResponse(res, errorJson('INTERNAL_ERROR', 'Unexpected server error.', { status: 500 }))
    }
  }

  return {
    name: 'kamera8-api-dev-server',
    configResolved(config) {
      env = { ...loadEnv(config.mode, config.envDir ?? config.root, ''), ...process.env }
    },
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
