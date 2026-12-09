import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import { loadLibrary, loadMoreSources, mergeSources, selectFeatured, sourcesToAdvance } from './media'

const item = (id, day, extra = {}) => ({ id, date: new Date(Date.UTC(2026, 10, day)).toISOString(), ...extra })
const page = (items, after = null, configured = true) => ({ configured, items, after, profile: null })

describe('mergeSources', () => {
  it('interleaves sources newest first without skipping unloaded pages', () => {
    const sources = {
      instagram: { items: [item('ig1', 30), item('ig2', 20)], after: 'next' }, // more pages after Nov 20
      facebook: { items: [item('fb1', 25), item('fb2', 10)], after: null },
    }
    // fb2 (Nov 10) is held back: Instagram may still have posts between Nov 10 and Nov 20.
    expect(mergeSources(sources).map((entry) => entry.id)).toEqual(['ig1', 'fb1', 'ig2'])
    expect(sourcesToAdvance(sources)).toEqual(['instagram'])
  })

  it('shows everything once all sources are exhausted', () => {
    const sources = {
      instagram: { items: [item('ig1', 30)], after: null },
      facebook: { items: [item('fb1', 25), item('fb2', 10)], after: null },
    }
    expect(mergeSources(sources).map((entry) => entry.id)).toEqual(['ig1', 'fb1', 'fb2'])
    expect(sourcesToAdvance(sources)).toEqual([])
  })
})

describe('loadLibrary', () => {
  it('uses the sample portfolio when nothing is connected', async () => {
    const result = await loadLibrary({
      fetchers: { instagram: async () => page([], null, false), facebook: async () => page([], null, false) },
    })
    expect(result.mode).toBe('sample')
    expect(result.sampleItems.length).toBeGreaterThan(30)
  })

  it('treats a missing API (static hosting) as not connected', async () => {
    const missing = async () => {
      throw new ApiError('No API', { code: 'API_UNAVAILABLE' })
    }
    expect((await loadLibrary({ fetchers: { instagram: missing } })).mode).toBe('sample')
  })

  it('goes live with partial results when one source fails', async () => {
    const result = await loadLibrary({
      fetchers: {
        instagram: async () => page([item('ig1', 30)]),
        facebook: async () => {
          throw new ApiError('Denied', { code: 'PERMISSION_DENIED' })
        },
      },
    })
    expect(result.mode).toBe('live')
    expect(result.sources.facebook.error.code).toBe('PERMISSION_DENIED')
  })

  it('throws (no stock photos!) when every connected source fails', async () => {
    const failing = async () => {
      throw new ApiError('Rate limited', { code: 'RATE_LIMITED', retryAfter: 600 })
    }
    await expect(loadLibrary({ fetchers: { instagram: failing } })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      retryAfter: 600,
    })
  })
})

describe('loadMoreSources', () => {
  it('appends the next page and ends a source on an empty page', async () => {
    const instagram = vi
      .fn()
      .mockResolvedValueOnce(page([item('ig2', 20), item('ig1', 30)], 'c3'))
      .mockResolvedValueOnce(page([], 'c4'))
    const sources = { instagram: { configured: true, items: [item('ig1', 30)], after: 'c2' } }

    const first = await loadMoreSources(sources, { fetchers: { instagram } })
    expect(instagram).toHaveBeenCalledWith(expect.objectContaining({ after: 'c2' }))
    expect(first.sources.instagram.items.map((entry) => entry.id)).toEqual(['ig1', 'ig2']) // deduplicated
    expect(first.sources.instagram.after).toBe('c3')

    const second = await loadMoreSources(first.sources, { fetchers: { instagram } })
    expect(second.sources.instagram.after).toBeNull()
  })

  it('reports failures without losing loaded items', async () => {
    const sources = { instagram: { configured: true, items: [item('ig1', 30)], after: 'c2' } }
    const result = await loadMoreSources(sources, {
      fetchers: {
        instagram: async () => {
          throw new ApiError('Timed out', { code: 'TIMEOUT' })
        },
      },
    })
    expect(result.error.code).toBe('TIMEOUT')
    expect(result.sources.instagram).toEqual(sources.instagram)
  })
})

describe('selectFeatured', () => {
  it('puts #featured posts first', () => {
    const items = [item('a', 30), item('b', 29, { tags: ['featured'] }), item('c', 28)]
    expect(selectFeatured(items).map((entry) => entry.id)).toEqual(['b', 'a', 'c'])
  })
})
