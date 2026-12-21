// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PRESENCE_TTL_MS, clearPresence, handlePresence } from './presence.js'

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36'
const visitor = (n) => n.toString(16).padStart(32, '0')
const URL_ = 'http://localhost/api/presence'

let clock = 1_000_000
const send = (body, { env = {}, headers = {}, fetch } = {}) =>
  handlePresence(
    new Request(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': BROWSER, 'X-Forwarded-For': '203.0.113.5', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    env,
    { now: () => clock, fetch },
  )
const count = async (response) => (await response.json()).count
const read = async () => count(await handlePresence(new Request(URL_), {}, { now: () => clock }))

beforeEach(() => {
  clearPresence()
  clock = 1_000_000
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('/api/presence', () => {
  it('counts each visitor once, however often they are heard from', async () => {
    expect(await read()).toBe(0)
    expect(await count(await send({ visitor: visitor(1) }))).toBe(1)
    expect(await count(await send({ visitor: visitor(1) }))).toBe(1)
    expect(await count(await send({ visitor: visitor(2) }))).toBe(2)
    expect(await read()).toBe(2)
  })

  it('stops counting visitors who leave, and those not heard from for a minute by its own clock', async () => {
    await send({ visitor: visitor(1) })
    await send({ visitor: visitor(2) })
    expect(await count(await send({ visitor: visitor(2), leave: true }))).toBe(1)
    clock += PRESENCE_TTL_MS - 1
    expect(await read()).toBe(1)
    clock += 1
    expect(await read()).toBe(0)
  })

  it('does not count robots, but answers them', async () => {
    const response = await send({ visitor: visitor(1) }, { headers: { 'User-Agent': 'Googlebot/2.1' } })
    expect(response.status).toBe(200)
    expect(await count(response)).toBe(0)
  })

  it('refuses what is not a visitor, other sites and other methods', async () => {
    for (const body of ['{oops', {}, { visitor: 'someone@example.com' }, { visitor: 5 }, { visitor: visitor(1), more: 'x'.repeat(300) }]) {
      expect((await send(body)).status).toBe(400)
    }
    expect((await send({ visitor: visitor(1) }, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403)
    expect((await send({ visitor: visitor(1) }, { headers: { 'Content-Type': 'text/plain' } })).status).toBe(415)
    expect((await handlePresence(new Request(URL_, { method: 'DELETE' }))).status).toBe(405)
    expect(await read()).toBe(0)
  })

  it('limits how many visitors one address can add', async () => {
    const statuses = []
    for (let n = 0; n < 41; n += 1) statuses.push((await send({ visitor: visitor(n) })).status)
    expect(statuses.filter((status) => status === 200)).toHaveLength(40)
    expect(statuses.at(-1)).toBe(429)
    expect((await send({ visitor: visitor(0) })).status).toBe(200)
    expect(await read()).toBe(40)
  })

  it('answers with the total only, never cached', async () => {
    const response = await send({ visitor: visitor(1) })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ count: 1 })
  })

  it('says it is unavailable on Vercel without a database, rather than guess', async () => {
    const response = await send({ visitor: visitor(1) }, { env: { VERCEL: '1' } })
    expect(response.status).toBe(503)
    expect((await response.json()).error.code).toBe('NOT_CONFIGURED')
  })

  it('finds the database when Vercel has put a prefix on its names', async () => {
    const fetchImpl = vi.fn(async () => Response.json([{ result: 2 }]))
    const env = {
      VERCEL: '1',
      STORAGE_KV_REST_API_URL: 'https://prefixed.example.com',
      STORAGE_KV_REST_API_TOKEN: 'secret',
      STORAGE_KV_REST_API_READ_ONLY_TOKEN: 'read-only',
    }
    expect(await count(await send({ visitor: visitor(1) }, { env, fetch: fetchImpl }))).toBe(2)
    expect(fetchImpl.mock.calls[0][0]).toBe('https://prefixed.example.com/pipeline')
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer secret')

    // An address without its own token is no database.
    const response = await send({ visitor: visitor(1) }, { env: { VERCEL: '1', OTHER_KV_REST_API_URL: 'https://x.example.com', KV_REST_API_TOKEN: 'secret' }, fetch: fetchImpl })
    expect(response.status).toBe(503)
  })

  it('keeps the visitors in Redis when there is one', async () => {
    const env = { VERCEL: '1', KV_REST_API_URL: 'https://db.example.com/', KV_REST_API_TOKEN: 'secret' }
    const fetchImpl = vi.fn(async () => Response.json([{ result: 1 }, { result: 0 }, { result: 1 }, { result: 7 }]))
    expect(await count(await send({ visitor: visitor(1) }, { env, fetch: fetchImpl }))).toBe(7)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://db.example.com/pipeline')
    expect(init.headers.Authorization).toBe('Bearer secret')
    expect(JSON.parse(init.body)).toEqual([
      ['ZADD', 'kamera8:presence', clock, visitor(1)],
      ['ZREMRANGEBYSCORE', 'kamera8:presence', '-inf', clock - PRESENCE_TTL_MS],
      ['PEXPIRE', 'kamera8:presence', PRESENCE_TTL_MS * 2],
      ['ZCARD', 'kamera8:presence'],
    ])
    for (const broken of [async () => new Response('no', { status: 500 }), async () => Response.json([{ error: 'ERR' }]), async () => Promise.reject(new Error('down'))]) {
      const response = await send({ visitor: visitor(1) }, { env, fetch: broken })
      expect(response.status).toBe(503)
      expect(JSON.stringify(await response.json())).not.toContain('secret')
    }
  })
})
