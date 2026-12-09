/**
 * Image helpers. Uses relative imports only: this module is also loaded by
 * vite.config.js (via src/data/site.js) to generate SEO tags at build time.
 */
const UNSPLASH_HOST = 'images.unsplash.com'

/** Candidate widths for responsive `srcset`s. */
export const IMAGE_WIDTHS = [480, 828, 1080, 1440, 1920, 2400]

/** Build an Unsplash CDN URL (used by the sample content only). */
export function unsplash(id, { w = 1600, h, fit = 'max', q = 75 } = {}) {
  const params = new URLSearchParams({ auto: 'format', fit, w: String(w), q: String(q) })
  if (h) params.set('h', String(h))
  return `https://${UNSPLASH_HOST}/${id}?${params}`
}

function parseUrl(value) {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

/**
 * `srcset` for a media item: Facebook gives several renditions, Unsplash can
 * resize on the fly, Instagram returns a single size (→ undefined).
 */
export function buildSrcSet({ src, srcSet, width } = {}) {
  if (Array.isArray(srcSet) && srcSet.length > 1) {
    return [...srcSet]
      .filter((candidate) => candidate?.url && candidate.width > 0)
      .sort((a, b) => a.width - b.width)
      .map((candidate) => `${candidate.url} ${candidate.width}w`)
      .join(', ')
  }
  const url = src ? parseUrl(src) : null
  if (url?.hostname === UNSPLASH_HOST) {
    const max = width > 0 ? width : IMAGE_WIDTHS.at(-1)
    const widths = IMAGE_WIDTHS.filter((candidate) => candidate <= max)
    return (widths.length ? widths : [max])
      .map((candidate) => {
        const sized = new URL(url)
        sized.searchParams.set('w', String(candidate))
        return `${sized.href} ${candidate}w`
      })
      .join(', ')
  }
  return undefined
}

/** Width / height ratio of an item, falling back when the API gives no dimensions. */
export function aspectOf(item, fallback = 4 / 5) {
  return item?.width > 0 && item?.height > 0 ? item.width / item.height : fallback
}

/** Keep extreme panoramas / tall strips from dominating a grid (they are cropped instead). */
export function clampAspect(ratio, min = 9 / 16, max = 2.2) {
  return Math.min(max, Math.max(min, ratio))
}

/** Warm the browser cache for an item that is about to be shown full screen. */
export function preloadImage(item, sizes = '100vw') {
  if (typeof Image === 'undefined' || !item) return
  const src = item.type === 'video' ? item.poster || item.src : item.src
  if (!src) return
  const image = new Image()
  image.decoding = 'async'
  const srcSet = item.type === 'video' ? undefined : buildSrcSet(item)
  if (srcSet) {
    image.sizes = sizes
    image.srcset = srcSet
  }
  image.src = src
}
