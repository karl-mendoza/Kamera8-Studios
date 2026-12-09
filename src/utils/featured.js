import { aspectOf } from './image.js'

const orientationOf = (item) => {
  const ratio = aspectOf(item, 0.8)
  if (ratio < 0.95) return 'portrait'
  return ratio > 1.2 ? 'landscape' : 'square'
}

/**
 * Assign items to editorial slots by orientation so crops stay gentle.
 * Slots: [{ orientation: 'portrait' | 'landscape' | 'square' | 'wide', … }].
 * 'wide' prefers a landscape film, then any landscape image.
 */
export function arrangeFeatured(pool, slots) {
  const used = new Set()
  const take = (predicate) => {
    const found = pool.find((item) => !used.has(item.id) && predicate(item))
    if (found) used.add(found.id)
    return found
  }
  return slots
    .map((slot) => {
      const item =
        (slot.orientation === 'wide' &&
          (take((entry) => entry.type === 'video' && orientationOf(entry) === 'landscape') ??
            take((entry) => orientationOf(entry) === 'landscape'))) ||
        take((entry) => orientationOf(entry) === slot.orientation) ||
        take(() => true)
      return item ? { slot, item } : null
    })
    .filter(Boolean)
}
