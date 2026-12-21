import { CATEGORIES, CATEGORY_KEYWORDS } from '@/data/categories'

const LABELS = Object.fromEntries(CATEGORIES.map((category) => [category.id, category.label]))
const words = (text) => (text ? text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean) : [])

/** Categories for an item: explicit ones (sample data) or derived from hashtags / album names. */
export function categorize(item) {
  if (Array.isArray(item?.categories) && item.categories.length > 0) return item.categories
  const vocabulary = new Set([...(item?.tags ?? []).map((tag) => tag.toLowerCase()), ...words(item?.album)])
  return Object.entries(CATEGORY_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => vocabulary.has(keyword)))
    .map(([category]) => category)
}

/** Attach derived categories to an API item. */
export const withCategories = (item) => ({ ...item, categories: categorize(item) })

export function matchesCategory(item, categoryId) {
  if (!categoryId || categoryId === 'all') return true
  if (categoryId === 'photography') return item.type === 'image'
  if (categoryId === 'videography') return item.type === 'video'
  return item.categories?.includes(categoryId) ?? false
}

/** { all: 37, photography: 32, … } */
export function countByCategory(items) {
  return Object.fromEntries(CATEGORIES.map(({ id }) => [id, items.filter((item) => matchesCategory(item, id)).length]))
}

/** What an item is filed under, as its `gallery.category.*` translation key: its first specific category, else its medium. */
export function categoryKey(item) {
  const specific = item?.categories?.find((id) => LABELS[id] && id !== 'photography' && id !== 'videography')
  return specific ?? (item?.type === 'video' ? 'film' : 'photography')
}

/** The label shown under a thumbnail, in English: its first specific category, else its medium. */
export function categoryLabel(item) {
  const specific = item?.categories?.find((id) => LABELS[id] && id !== 'photography' && id !== 'videography')
  if (specific) return LABELS[specific]
  return item?.type === 'video' ? 'Film' : 'Photography'
}
