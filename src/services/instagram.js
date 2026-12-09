import { withCategories } from '@/utils/categorize'
import { requestJson } from './http'

/**
 * Instagram posts (images, videos/reels, carousels) via our serverless
 * proxy at /api/instagram — the access token never reaches the browser.
 */
export async function fetchInstagramMedia({ limit = 24, after = null, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (after) params.set('after', after)
  const data = await requestJson(`/api/instagram?${params}`, { signal })
  return {
    source: 'instagram',
    configured: Boolean(data.configured),
    items: (data.items ?? []).map(withCategories),
    after: data.paging?.after ?? null,
    profile: data.profile ?? null,
  }
}
