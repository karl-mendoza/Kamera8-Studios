import { fetchFacebookMedia } from './facebook'
import { fetchInstagramMedia } from './instagram'

/**
 * The portfolio "library": combines every connected source into one
 * newest-first timeline. Pure functions — state lives in MediaLibraryProvider.
 */

export const PAGE_SIZE = 24

/** The sample portfolio is only downloaded when nothing is connected. */
export const loadSampleMedia = () => import('@/data/sampleMedia').then((module) => module.SAMPLE_MEDIA)
export const DEFAULT_FETCHERS = { instagram: fetchInstagramMedia, facebook: fetchFacebookMedia }

export const toPlainError = (error) => ({
  code: error?.code ?? 'UNKNOWN',
  message: error?.message || 'Something went wrong.',
  status: error?.status ?? 0,
  retryAfter: error?.retryAfter ?? null,
})

const timeOf = (item) => Date.parse(item?.date ?? '') || 0
const oldestTime = (source) => (source.items.length ? Math.min(...source.items.map(timeOf)) : Infinity)

/**
 * Merge sources newest-first. Items older than the oldest *loaded* item of a
 * source that still has pages are held back, so a later page can't slot in
 * above content that is already on screen.
 */
export function mergeSources(sources) {
  const byId = new Map()
  let frontier = -Infinity
  for (const source of Object.values(sources)) {
    if (!source?.items?.length) continue
    for (const item of source.items) if (!byId.has(item.id)) byId.set(item.id, item)
    if (source.after) frontier = Math.max(frontier, oldestTime(source))
  }
  return [...byId.values()].filter((item) => timeOf(item) >= frontier).sort((a, b) => timeOf(b) - timeOf(a))
}

/** Sources to page next: those holding back the merged timeline. */
export function sourcesToAdvance(sources) {
  let best = -Infinity
  let names = []
  for (const [name, source] of Object.entries(sources)) {
    if (!source?.after) continue
    const oldest = oldestTime(source)
    if (oldest > best) {
      best = oldest
      names = [name]
    } else if (oldest === best) {
      names.push(name)
    }
  }
  return names
}

export const hasMorePages = (sources) => Object.values(sources).some((source) => Boolean(source?.after))

/**
 * First page from every source.
 * → { mode: 'sample', sources, sampleItems } when nothing is connected (or the API isn't deployed),
 *   { mode: 'live', sources } otherwise. Throws when every connected source failed.
 */
export async function loadLibrary({ signal, fetchers = DEFAULT_FETCHERS } = {}) {
  const names = Object.keys(fetchers)
  const settled = await Promise.allSettled(names.map((name) => fetchers[name]({ limit: PAGE_SIZE, signal })))
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  const sources = {}
  settled.forEach((result, index) => {
    const name = names[index]
    if (result.status === 'fulfilled') {
      const page = result.value
      sources[name] = {
        configured: page.configured,
        items: page.items,
        after: page.items.length > 0 ? page.after : null,
        profile: page.profile,
        error: null,
      }
      return
    }
    const error = toPlainError(result.reason)
    // No API at all (e.g. static hosting without functions) means nothing is connected.
    const configured = error.code !== 'API_UNAVAILABLE'
    sources[name] = { configured, items: [], after: null, profile: null, error: configured ? error : null }
  })

  const connected = Object.values(sources).filter((source) => source.configured)
  if (connected.length === 0) return { mode: 'sample', sources, sampleItems: await loadSampleMedia() }
  if (connected.every((source) => source.error)) {
    const { error } = connected.find((source) => source.error.retryAfter) ?? connected[0]
    throw Object.assign(new Error(error.message), error)
  }
  return { mode: 'live', sources }
}

/** Next page for the source(s) holding back the timeline. Partial failures keep what loaded. */
export async function loadMoreSources(sources, { signal, fetchers = DEFAULT_FETCHERS } = {}) {
  const names = sourcesToAdvance(sources)
  if (names.length === 0) return { sources, error: null }
  const settled = await Promise.allSettled(
    names.map((name) => fetchers[name]({ limit: PAGE_SIZE, after: sources[name].after, signal })),
  )
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  if (settled.every((result) => result.status === 'rejected')) {
    return { sources, error: toPlainError(settled[0]?.reason) }
  }
  const next = { ...sources }
  let error = null
  settled.forEach((result, index) => {
    const name = names[index]
    if (result.status === 'rejected') {
      error ??= toPlainError(result.reason)
      return
    }
    const known = new Set(next[name].items.map((item) => item.id))
    const fresh = result.value.items.filter((item) => !known.has(item.id))
    next[name] = {
      ...next[name],
      items: [...next[name].items, ...fresh],
      // An empty page ends the source even if Meta still returns a cursor.
      after: fresh.length > 0 ? result.value.after : null,
    }
  })
  return { sources: next, error }
}

/** Featured selection for the home page: #featured / flagged items first, then the latest work. */
export function selectFeatured(items, count = 12) {
  const flagged = items.filter((item) => item.featured || item.tags?.includes('featured'))
  const rest = items.filter((item) => !flagged.includes(item))
  return [...flagged, ...rest].slice(0, count)
}
