import { withCategories } from '@/utils/categorize'
import { requestJson } from './http'

/** Facebook Page photos and videos via our serverless proxy at /api/facebook. */
export async function fetchFacebookMedia({ limit = 24, after = null, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (after) params.set('after', after)
  const data = await requestJson(`/api/facebook?${params}`, { signal })
  return {
    source: 'facebook',
    configured: Boolean(data.configured),
    items: (data.items ?? []).map(withCategories),
    after: data.paging?.after ?? null,
    profile: data.profile ?? null,
  }
}
