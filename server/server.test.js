// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearMediaCache, handleContact, handleFacebook, handleInstagram } from './handlers.js'
import { decodeCursor, encodeCursor, normalizeFacebookPhoto, normalizeFacebookVideo } from './meta/facebook.js'
import { appSecretProof, classifyMetaError, graphRequest, MetaApiError } from './meta/graph.js'
import { normalizeInstagramMedia } from './meta/instagram.js'
import { cleanCaption, deriveTitle, extractHashtags } from './meta/text.js'

const graphJson = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } })

const IG_ENV = { INSTAGRAM_ACCESS_TOKEN: 'IG_SECRET_TOKEN', MEDIA_CACHE_TTL_SECONDS: '60' }
const FB_ENV = { FACEBOOK_PAGE_ID: '123', FACEBOOK_PAGE_ACCESS_TOKEN: 'FB_SECRET_TOKEN', META_APP_SECRET: 'app-secret' }

/** Fake Graph API: routes by path, records every URL. */
function fakeGraph(routes) {
  const calls = []
  const fetchImpl = vi.fn(async (url) => {
    const parsed = new URL(url)
    calls.push(parsed)
    const key = Object.keys(routes).find((path) => parsed.pathname.endsWith(path))
    if (!key) return graphJson({ error: { message: `Unexpected ${parsed.pathname}`, code: 100 } }, 400)
    return routes[key](parsed)
  })
  return { fetchImpl, calls }
}

const request = (path, init) => new Request(`http://localhost${path}`, init)
const readJson = (response) => response.json()

beforeEach(() => {
  clearMediaCache()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('caption helpers', () => {
  it('extracts hashtags, cleans captions and derives titles', () => {
    const caption = 'Golden hour in Lisbon ☀️\nShot on film.\n\n#Portrait #lisbon #portrait'
    expect(extractHashtags(caption)).toEqual(['portrait', 'lisbon'])
    expect(cleanCaption(caption)).toBe('Golden hour in Lisbon ☀️\nShot on film.')
    expect(deriveTitle(caption)).toBe('Golden hour in Lisbon ☀️')
    expect(deriveTitle('#onlytags', 'Instagram post')).toBe('Instagram post')
    expect(deriveTitle('x'.repeat(80))).toHaveLength(62)
  })
})

describe('Instagram normaliser', () => {
  const base = { id: '1', caption: 'Hello #wedding', permalink: 'https://www.instagram.com/p/1/', timestamp: '2026-11-01T10:00:00+0000' }

  it('maps images', () => {
    expect(normalizeInstagramMedia({ ...base, media_type: 'IMAGE', media_url: 'https://cdn/img.jpg' })).toMatchObject({
      id: 'ig_1',
      source: 'instagram',
      type: 'image',
      src: 'https://cdn/img.jpg',
      title: 'Hello',
      tags: ['wedding'],
      isReel: false,
    })
  })

  it('maps reels and tolerates a missing media_url (copyrighted audio)', () => {
    const item = normalizeInstagramMedia({ ...base, media_type: 'VIDEO', media_product_type: 'REELS', thumbnail_url: 'https://cdn/t.jpg' })
    expect(item).toMatchObject({ type: 'video', videoUrl: null, poster: 'https://cdn/t.jpg', isReel: true })
  })

  it('maps carousels with their children and uses the first as cover', () => {
    const item = normalizeInstagramMedia({
      ...base,
      media_type: 'CAROUSEL_ALBUM',
      children: {
        data: [
          { id: 'c1', media_type: 'IMAGE', media_url: 'https://cdn/1.jpg' },
          { id: 'c2', media_type: 'VIDEO', media_url: 'https://cdn/2.mp4', thumbnail_url: 'https://cdn/2.jpg' },
        ],
      },
    })
    expect(item.src).toBe('https://cdn/1.jpg')
    expect(item.children.map((child) => [child.id, child.type])).toEqual([
      ['ig_c1', 'image'],
      ['ig_c2', 'video'],
    ])
  })

  it('drops posts with nothing to show', () => {
    expect(normalizeInstagramMedia({ ...base, media_type: 'IMAGE' })).toBeNull()
  })
})

describe('Facebook normalisers', () => {
  it('builds a srcset from photo renditions', () => {
    const photo = normalizeFacebookPhoto({
      id: '9',
      name: 'Reception #wedding',
      images: [
        { source: 'https://fb/s.jpg', width: 320, height: 213 },
        { source: 'https://fb/l.jpg', width: 2048, height: 1365 },
      ],
      album: { name: 'Weddings' },
      created_time: '2026-10-01T00:00:00+0000',
    })
    expect(photo).toMatchObject({ id: 'fb_9', src: 'https://fb/l.jpg', width: 2048, height: 1365, album: 'Weddings' })
    expect(photo.srcSet).toHaveLength(2)
  })

  it('maps videos with the preferred thumbnail and an absolute permalink', () => {
    const video = normalizeFacebookVideo({
      id: '7',
      title: 'Highlights',
      source: 'https://fb/v.mp4',
      length: 93.4,
      permalink_url: '/studio/videos/7/',
      thumbnails: { data: [{ uri: 'https://fb/a.jpg', width: 100, height: 56 }, { uri: 'https://fb/b.jpg', width: 1280, height: 720, is_preferred: true }] },
    })
    expect(video).toMatchObject({
      type: 'video',
      videoUrl: 'https://fb/v.mp4',
      poster: 'https://fb/b.jpg',
      duration: 93.4,
      permalink: 'https://www.facebook.com/studio/videos/7/',
    })
  })

  it('round-trips the combined cursor and rejects garbage', () => {
    expect(decodeCursor(encodeCursor({ photos: 'p', videos: null }))).toEqual({ photos: 'p', videos: null })
    expect(decodeCursor('not-a-cursor')).toBeNull()
  })
})

describe('Graph API client', () => {
  it('classifies Meta errors', () => {
    expect(classifyMetaError({ code: 190, error_subcode: 463 })).toEqual({ status: 503, code: 'TOKEN_EXPIRED' })
    expect(classifyMetaError({ code: 190 })).toEqual({ status: 503, code: 'TOKEN_INVALID' })
    expect(classifyMetaError({ code: 4 })).toEqual({ status: 503, code: 'RATE_LIMITED' })
    expect(classifyMetaError({ code: 80001 })).toEqual({ status: 503, code: 'RATE_LIMITED' })
    expect(classifyMetaError({ code: 10 })).toEqual({ status: 503, code: 'PERMISSION_DENIED' })
    expect(classifyMetaError({ code: 200 })).toEqual({ status: 503, code: 'PERMISSION_DENIED' })
    expect(classifyMetaError({ code: 100 })).toEqual({ status: 502, code: 'BAD_REQUEST' })
  })

  it('signs requests with appsecret_proof', async () => {
    const { fetchImpl, calls } = fakeGraph({ '/me': () => graphJson({ id: '1' }) })
    await graphRequest({ version: 'v26.0', path: 'me', accessToken: 'tok', appSecret: 'shh', fetchImpl })
    expect(calls[0].href).toContain('https://graph.facebook.com/v26.0/me?')
    expect(calls[0].searchParams.get('appsecret_proof')).toBe(appSecretProof('tok', 'shh'))
  })

  it('reports rate limits with a retry hint from the usage headers', async () => {
    const usage = JSON.stringify({ call_count: 100, total_time: 20, total_cputime: 10, estimated_time_to_regain_access: 12 })
    const { fetchImpl } = fakeGraph({
      '/me': () => graphJson({ error: { message: 'Application request limit reached', code: 4 } }, 400, { 'X-App-Usage': usage }),
    })
    const error = await graphRequest({ version: 'v26.0', path: 'me', accessToken: 't', fetchImpl }).catch((caught) => caught)
    expect(error).toBeInstanceOf(MetaApiError)
    expect(error).toMatchObject({ code: 'RATE_LIMITED', status: 503, retryAfter: 720 })
  })

  it('retries a transient failure once', async () => {
    let attempts = 0
    const { fetchImpl } = fakeGraph({
      '/me': () => {
        attempts += 1
        return attempts === 1 ? graphJson({ error: { message: 'Temporary', code: 2, is_transient: true } }, 500) : graphJson({ ok: 1 })
      },
    })
    await expect(graphRequest({ version: 'v26.0', path: 'me', accessToken: 't', fetchImpl })).resolves.toEqual({ ok: 1 })
    expect(attempts).toBe(2)
  })
})

describe('GET /api/instagram', () => {
  const media = {
    data: [
      { id: '1', media_type: 'IMAGE', media_url: 'https://cdn/1.jpg', caption: 'One', timestamp: '2026-11-02T00:00:00+0000' },
      { id: '2', media_type: 'VIDEO', media_url: 'https://cdn/2.mp4', thumbnail_url: 'https://cdn/2.jpg', timestamp: '2026-11-01T00:00:00+0000' },
    ],
    paging: { cursors: { after: 'AFTER' }, next: 'https://graph.instagram.com/next' },
  }

  it('reports "not configured" so the site can show sample content', async () => {
    const response = await handleInstagram(request('/api/instagram'), {})
    expect(response.status).toBe(200)
    expect(await readJson(response)).toMatchObject({ configured: false, items: [] })
  })

  it('returns normalised media + profile and caches the result', async () => {
    const { fetchImpl, calls } = fakeGraph({
      '/me/media': () => graphJson(media),
      '/me': () => graphJson({ username: 'studio', name: 'Studio' }),
    })
    const first = await handleInstagram(request('/api/instagram?limit=2'), IG_ENV, { fetch: fetchImpl })
    expect(first.status).toBe(200)
    expect(first.headers.get('Cache-Control')).toContain('s-maxage=60')
    const body = await readJson(first)
    expect(body).toMatchObject({
      configured: true,
      paging: { after: 'AFTER' },
      profile: { username: 'studio', url: 'https://www.instagram.com/studio/' },
    })
    expect(body.items.map((item) => item.id)).toEqual(['ig_1', 'ig_2'])
    expect(calls[0].host).toBe('graph.instagram.com')
    // The access token never leaks into the response.
    expect(JSON.stringify(body)).not.toContain('IG_SECRET_TOKEN')

    const second = await handleInstagram(request('/api/instagram?limit=2'), IG_ENV, { fetch: fetchImpl })
    expect(second.headers.get('X-Cache')).toBe('HIT')
    expect(fetchImpl).toHaveBeenCalledTimes(2) // media + profile, once
  })

  it('serves stale content when Meta fails after the cache expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    let broken = false
    const { fetchImpl } = fakeGraph({
      '/me/media': () => (broken ? graphJson({ error: { message: 'Error validating access token: Session has expired', code: 190, error_subcode: 463 } }, 400) : graphJson(media)),
      '/me': () => graphJson({ username: 'studio' }),
    })
    await handleInstagram(request('/api/instagram'), IG_ENV, { fetch: fetchImpl })
    broken = true
    vi.setSystemTime(Date.now() + 61_000)

    const response = await handleInstagram(request('/api/instagram'), IG_ENV, { fetch: fetchImpl })
    expect(response.status).toBe(200)
    expect(response.headers.get('X-Cache')).toBe('STALE')
    expect((await readJson(response)).items).toHaveLength(2)
  })

  it('maps an expired token to a safe public error', async () => {
    const { fetchImpl } = fakeGraph({
      '/me/media': () => graphJson({ error: { message: 'Error validating access token: Session has expired', code: 190, error_subcode: 463 } }, 400),
      '/me': () => graphJson({ username: 'studio' }),
    })
    const response = await handleInstagram(request('/api/instagram'), IG_ENV, { fetch: fetchImpl })
    expect(response.status).toBe(503)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const { error } = await readJson(response)
    expect(error.code).toBe('TOKEN_EXPIRED')
    expect(error.message).not.toMatch(/validating/)
  })

  it('uses graph.facebook.com and the IG user ID for Facebook Login setups', async () => {
    const { fetchImpl, calls } = fakeGraph({ '/178/media': () => graphJson({ data: [] }), '/178': () => graphJson({ username: 's' }) })
    const env = { ...IG_ENV, INSTAGRAM_LOGIN_TYPE: 'facebook', INSTAGRAM_USER_ID: '178', META_APP_SECRET: 'shh' }
    await handleInstagram(request('/api/instagram'), env, { fetch: fetchImpl })
    expect(calls[0].host).toBe('graph.facebook.com')
    expect(calls[0].searchParams.get('appsecret_proof')).toBeTruthy()
  })

  it('rejects other methods', async () => {
    expect((await handleInstagram(request('/api/instagram', { method: 'POST' }), IG_ENV)).status).toBe(405)
  })
})

describe('GET /api/facebook', () => {
  it('merges photos and videos newest first with one opaque cursor', async () => {
    const { fetchImpl } = fakeGraph({
      '/123/photos': () =>
        graphJson({
          data: [{ id: 'p1', images: [{ source: 'https://fb/p1.jpg', width: 1200, height: 800 }], created_time: '2026-11-01T00:00:00+0000' }],
          paging: { cursors: { after: 'P2' }, next: 'https://graph.facebook.com/next' },
        }),
      '/123/videos': () =>
        graphJson({ data: [{ id: 'v1', source: 'https://fb/v1.mp4', picture: 'https://fb/v1.jpg', created_time: '2026-11-05T00:00:00+0000' }] }),
      '/123': () => graphJson({ name: 'Studio Page', link: 'https://www.facebook.com/studio' }),
    })
    const response = await handleFacebook(request('/api/facebook'), FB_ENV, { fetch: fetchImpl })
    const body = await readJson(response)
    expect(body.items.map((item) => item.id)).toEqual(['fb_v1', 'fb_p1'])
    expect(decodeCursor(body.paging.after)).toEqual({ photos: 'P2', videos: null })
    expect(body.profile).toEqual({ name: 'Studio Page', url: 'https://www.facebook.com/studio' })
  })

  it('flags a half-configured page as misconfigured', async () => {
    const response = await handleFacebook(request('/api/facebook'), { FACEBOOK_PAGE_ID: '123' })
    expect(response.status).toBe(503)
    expect((await readJson(response)).error.code).toBe('MISCONFIGURED')
  })

  it('rejects malformed cursors', async () => {
    const response = await handleFacebook(request('/api/facebook?after=%%%'), FB_ENV, { fetch: vi.fn() })
    expect(response.status).toBe(400)
  })
})

describe('POST /api/contact', () => {
  const RESEND_ENV = { RESEND_API_KEY: 're_key', CONTACT_TO_EMAIL: 'studio@example.com', CONTACT_FROM_EMAIL: 'Site <site@example.com>' }
  const valid = { name: 'Ada Lovelace', email: 'ada@example.com', date: '2027-06-14', service: 'Both', message: 'Hello there, a wedding in June!' }
  let ip = 0
  const post = (body, { contentType = 'application/json', address = `10.0.0.${(ip += 1)}` } = {}) =>
    request('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': contentType, 'X-Forwarded-For': address },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })

  it('validates input with the shared rules', async () => {
    const response = await handleContact(post({ ...valid, email: 'nope', service: 'Drone', date: '2027-02-30' }), RESEND_ENV)
    expect(response.status).toBe(422)
    expect(Object.keys((await readJson(response)).error.fields).sort()).toEqual(['date', 'email', 'service'])
  })

  it('rejects non-JSON bodies and other methods', async () => {
    expect((await handleContact(post('a=b', { contentType: 'application/x-www-form-urlencoded' }), RESEND_ENV)).status).toBe(415)
    expect((await handleContact(request('/api/contact'), RESEND_ENV)).status).toBe(405)
    expect((await handleContact(post('{oops'), RESEND_ENV)).status).toBe(400)
  })

  it('silently accepts honeypot submissions without sending', async () => {
    const fetchImpl = vi.fn()
    const response = await handleContact(post({ ...valid, website: 'https://spam.example' }), RESEND_ENV, { fetch: fetchImpl })
    expect(response.status).toBe(200)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('reports when no inbox is configured', async () => {
    const response = await handleContact(post(valid), {})
    expect(response.status).toBe(503)
    expect((await readJson(response)).error.code).toBe('NOT_CONFIGURED')
  })

  it('delivers through Resend with reply-to set to the visitor', async () => {
    const fetchImpl = vi.fn(async () => graphJson({ id: 'email_1' }))
    const response = await handleContact(post(valid), RESEND_ENV, { fetch: fetchImpl })
    expect(response.status).toBe(200)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.headers.Authorization).toBe('Bearer re_key')
    expect(JSON.parse(init.body)).toMatchObject({
      to: ['studio@example.com'],
      reply_to: 'ada@example.com',
      subject: 'Website inquiry: Photography & videography · 14 June 2027',
      text: expect.stringContaining('Service: Photography & videography\nDate: 14 June 2027'),
    })
  })

  it('returns a clear error when delivery fails', async () => {
    const fetchImpl = vi.fn(async () => graphJson({ message: 'nope' }, 500))
    const response = await handleContact(post(valid), RESEND_ENV, { fetch: fetchImpl })
    expect(response.status).toBe(502)
    expect((await readJson(response)).error.code).toBe('DELIVERY_FAILED')
  })

  it('rate limits repeated submissions from one address', async () => {
    const fetchImpl = vi.fn(async () => graphJson({ id: 'ok' }))
    const statuses = []
    for (let attempt = 0; attempt < 6; attempt += 1) {
      statuses.push((await handleContact(post(valid, { address: '203.0.113.9' }), RESEND_ENV, { fetch: fetchImpl })).status)
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
  })
})
