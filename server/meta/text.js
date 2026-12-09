/** Caption helpers shared by the Instagram and Facebook normalisers. */

const HASHTAG = /#([\p{L}\p{N}_]+)/gu
const TRAILING_TAGS = /(?:\s*#[\p{L}\p{N}_]+)+\s*$/u

/** Unique, lower-cased hashtags (without '#'). */
export function extractHashtags(text) {
  if (!text) return []
  return [...new Set([...String(text).matchAll(HASHTAG)].map((match) => match[1].toLowerCase()))]
}

/** Caption without the trailing block of hashtags most posts end with. */
export function cleanCaption(text) {
  if (!text) return ''
  return String(text).replace(TRAILING_TAGS, '').trim()
}

/** A short display title derived from the first line of a caption. */
export function deriveTitle(text, fallback = 'Untitled') {
  const firstLine = cleanCaption(text)
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean)
  if (!firstLine) return fallback
  const withoutTags = firstLine.replace(HASHTAG, '').replace(/\s{2,}/g, ' ').trim()
  if (!withoutTags) return fallback
  return withoutTags.length > 64 ? `${withoutTags.slice(0, 61).trimEnd()}…` : withoutTags
}
