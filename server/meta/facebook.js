import { graphRequest, MetaApiError } from './graph.js'
import { cleanCaption, deriveTitle, extractHashtags } from './text.js'

export const FACEBOOK_PHOTO_FIELDS = 'id,name,images,link,created_time,album{name}'
export const FACEBOOK_VIDEO_FIELDS =
  'id,title,description,source,picture,thumbnails{uri,width,height,is_preferred},permalink_url,length,created_time'

/** Normalise a Page Photo. `images` gives several renditions → responsive srcset. */
export function normalizeFacebookPhoto(photo) {
  const images = [...(photo?.images ?? [])].filter((image) => image?.source).sort((a, b) => b.width - a.width)
  if (!photo?.id || images.length === 0) return null
  const [largest] = images
  return {
    id: `fb_${photo.id}`,
    source: 'facebook',
    type: 'image',
    title: deriveTitle(photo.name, 'Facebook photo'),
    caption: cleanCaption(photo.name),
    tags: extractHashtags(photo.name),
    album: photo.album?.name ?? null,
    src: largest.source,
    width: largest.width,
    height: largest.height,
    srcSet: images.map((image) => ({ url: image.source, width: image.width })),
    permalink: photo.link ?? null,
    date: photo.created_time ?? null,
  }
}

/** Normalise a Page Video. `source` may be absent without the right permissions. */
export function normalizeFacebookVideo(video) {
  if (!video?.id) return null
  const thumbnails = video.thumbnails?.data ?? []
  const preferred = thumbnails.find((thumb) => thumb.is_preferred) ?? [...thumbnails].sort((a, b) => b.width - a.width)[0]
  const poster = preferred?.uri ?? video.picture ?? null
  if (!poster && !video.source) return null
  const text = [video.title, video.description].filter(Boolean).join('\n')
  return {
    id: `fb_${video.id}`,
    source: 'facebook',
    type: 'video',
    title: video.title?.trim() || deriveTitle(video.description, 'Facebook video'),
    caption: cleanCaption(video.description),
    tags: extractHashtags(text),
    videoUrl: video.source ?? null,
    poster,
    src: poster,
    width: preferred?.width ?? null,
    height: preferred?.height ?? null,
    duration: Number(video.length) || null,
    permalink: video.permalink_url ? new URL(video.permalink_url, 'https://www.facebook.com').href : null,
    date: video.created_time ?? null,
  }
}

// Photos and videos are separate edges with separate cursors; we expose one opaque cursor.
export function encodeCursor(state) {
  return Buffer.from(JSON.stringify(state)).toString('base64url')
}

export function decodeCursor(raw) {
  try {
    const value = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'))
    const valid = (cursor) => cursor === null || typeof cursor === 'string'
    return value && valid(value.photos) && valid(value.videos) ? value : null
  } catch {
    return null
  }
}

const nextCursor = (body) => (body?.paging?.next ? (body.paging.cursors?.after ?? null) : null)
const byDateDesc = (a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)

export async function getFacebookMedia(config, { limit = 24, after = null } = {}, fetchImpl) {
  const state = after ? decodeCursor(after) : { photos: undefined, videos: undefined }
  if (!state) throw new MetaApiError('Invalid pagination cursor.', { status: 400, code: 'BAD_CURSOR' })

  const { pageId, accessToken } = config.facebook
  const common = { host: 'facebook', version: config.graphVersion, accessToken, appSecret: config.appSecret, fetchImpl }
  const perEdge = Math.max(1, Math.ceil(limit / 2))

  const [photos, videos] = await Promise.allSettled([
    state.photos === null
      ? Promise.resolve(null)
      : graphRequest({ ...common, path: `${pageId}/photos`, params: { type: 'uploaded', fields: FACEBOOK_PHOTO_FIELDS, limit: perEdge, after: state.photos } }),
    state.videos === null
      ? Promise.resolve(null)
      : graphRequest({ ...common, path: `${pageId}/videos`, params: { fields: FACEBOOK_VIDEO_FIELDS, limit: perEdge, after: state.videos } }),
  ])

  // One edge failing (e.g. missing video permission) should not hide the other.
  if (photos.status === 'rejected' && videos.status === 'rejected') throw photos.reason
  for (const [edge, result] of [['photos', photos], ['videos', videos]]) {
    if (result.status === 'rejected') console.error(`[meta] Facebook ${edge} unavailable: ${result.reason?.code ?? ''} ${result.reason?.message ?? result.reason}`)
  }

  const photoBody = photos.status === 'fulfilled' ? photos.value : null
  const videoBody = videos.status === 'fulfilled' ? videos.value : null
  const items = [
    ...(photoBody?.data ?? []).map(normalizeFacebookPhoto),
    ...(videoBody?.data ?? []).map(normalizeFacebookVideo),
  ]
    .filter(Boolean)
    .sort(byDateDesc)

  const next = { photos: nextCursor(photoBody), videos: nextCursor(videoBody) }
  return { items, after: next.photos === null && next.videos === null ? null : encodeCursor(next) }
}

export async function getFacebookPage(config, fetchImpl) {
  const { pageId, accessToken } = config.facebook
  const body = await graphRequest({
    host: 'facebook',
    version: config.graphVersion,
    path: pageId,
    params: { fields: 'name,link,username' },
    accessToken,
    appSecret: config.appSecret,
    fetchImpl,
  })
  return {
    name: body.name ?? 'Facebook',
    url: body.link ?? `https://www.facebook.com/${body.username ?? pageId}`,
  }
}
