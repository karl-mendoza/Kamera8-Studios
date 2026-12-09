import { graphRequest } from './graph.js'
import { cleanCaption, deriveTitle, extractHashtags } from './text.js'

export const INSTAGRAM_MEDIA_FIELDS = [
  'id',
  'caption',
  'media_type',
  'media_product_type',
  'media_url',
  'permalink',
  'thumbnail_url',
  'timestamp',
  'children{id,media_type,media_url,thumbnail_url}',
].join(',')

function toAsset(media) {
  if (media.media_type === 'VIDEO') {
    // media_url can be omitted (e.g. copyrighted audio) — the player then links to the post instead.
    return { type: 'video', videoUrl: media.media_url ?? null, poster: media.thumbnail_url ?? null, src: media.thumbnail_url ?? null }
  }
  return { type: 'image', src: media.media_url ?? null }
}

const hasVisual = (asset) => Boolean(asset.src || asset.videoUrl)

/** Normalise an IG Media object into the site's MediaItem shape (or null if unusable). */
export function normalizeInstagramMedia(media) {
  if (!media?.id) return null
  const base = {
    id: `ig_${media.id}`,
    source: 'instagram',
    title: deriveTitle(media.caption, 'Instagram post'),
    caption: cleanCaption(media.caption),
    tags: extractHashtags(media.caption),
    permalink: media.permalink ?? null,
    date: media.timestamp ?? null,
  }

  if (media.media_type === 'CAROUSEL_ALBUM') {
    const children = (media.children?.data ?? [])
      .map((child) => ({ id: `ig_${child.id}`, ...toAsset(child) }))
      .filter(hasVisual)
    if (children.length === 0) return null
    const { type, src, poster, videoUrl } = children[0]
    return { ...base, type, src, poster, videoUrl, children }
  }

  const asset = toAsset(media)
  if (!hasVisual(asset)) return null
  return { ...base, ...asset, isReel: media.media_product_type === 'REELS' }
}

function target(config) {
  const { loginType, userId, accessToken } = config.instagram
  return loginType === 'facebook'
    ? { host: 'facebook', node: userId, accessToken, appSecret: config.appSecret }
    : { host: 'instagram', node: userId || 'me', accessToken, appSecret: null }
}

export async function getInstagramMedia(config, { limit = 24, after = null } = {}, fetchImpl) {
  const { host, node, accessToken, appSecret } = target(config)
  const body = await graphRequest({
    host,
    version: config.graphVersion,
    path: `${node}/media`,
    params: { fields: INSTAGRAM_MEDIA_FIELDS, limit, after },
    accessToken,
    appSecret,
    fetchImpl,
  })
  return {
    items: (body.data ?? []).map(normalizeInstagramMedia).filter(Boolean),
    after: body.paging?.next ? (body.paging.cursors?.after ?? null) : null,
  }
}

export async function getInstagramProfile(config, fetchImpl) {
  const { host, node, accessToken, appSecret } = target(config)
  const body = await graphRequest({
    host,
    version: config.graphVersion,
    path: node,
    params: { fields: 'username,name' },
    accessToken,
    appSecret,
    fetchImpl,
  })
  if (!body.username) return null
  return { username: body.username, name: body.name || body.username, url: `https://www.instagram.com/${body.username}/` }
}
