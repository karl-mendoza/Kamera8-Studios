/** Helpers to fake our own /api/* endpoints in tests. */

export const jsonResponse = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } })

export const notConfigured = (source) => jsonResponse({ source, configured: false, items: [], paging: { after: null } })

/** Default: Instagram/Facebook not connected, contact form not connected. */
export function defaultFetch(input) {
  const url = new URL(String(input), 'http://localhost')
  if (url.pathname === '/api/instagram') return Promise.resolve(notConfigured('instagram'))
  if (url.pathname === '/api/facebook') return Promise.resolve(notConfigured('facebook'))
  if (url.pathname === '/api/contact') {
    return Promise.resolve(
      jsonResponse({ error: { code: 'NOT_CONFIGURED', message: 'The contact form is not connected to an inbox yet.' } }, 503),
    )
  }
  return Promise.resolve(new Response('Not found', { status: 404 }))
}

/** Route table → fetch implementation. Unlisted /api routes fall back to the default. */
export function routeFetch(routes) {
  return (input, init) => {
    const url = new URL(String(input), 'http://localhost')
    const handler = routes[url.pathname]
    return handler ? Promise.resolve(handler(url, init)) : defaultFetch(input, init)
  }
}

export const igItem = (n, overrides = {}) => ({
  id: `ig_${n}`,
  source: 'instagram',
  type: 'image',
  title: `Instagram post ${n}`,
  caption: `Caption ${n}`,
  tags: [],
  src: `https://cdn.example.com/ig-${n}.jpg`,
  permalink: `https://www.instagram.com/p/${n}/`,
  date: new Date(Date.UTC(2026, 10, 30) - n * 86_400_000).toISOString(),
  ...overrides,
})
