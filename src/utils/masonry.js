import { aspectOf, clampAspect } from './image.js'

/**
 * Distribute items over `columnCount` columns, always appending to the
 * currently shortest one (heights normalised to a column width of 1).
 *
 * Deterministic and append-stable: loading more items never moves the ones
 * already on screen. `extra` accounts for fixed-height content under each
 * image (captions), relative to the column width.
 */
export function distributeIntoColumns(items, columnCount, { extra = 0, getAspect } = {}) {
  const count = Math.max(1, Math.floor(columnCount) || 1)
  const aspect = getAspect ?? ((item) => clampAspect(aspectOf(item)))
  const columns = Array.from({ length: count }, () => [])
  const heights = new Array(count).fill(0)

  items.forEach((item, index) => {
    let target = 0
    for (let column = 1; column < count; column += 1) {
      if (heights[column] < heights[target] - 1e-6) target = column
    }
    columns[target].push({ item, index })
    heights[target] += 1 / aspect(item) + extra
  })

  return columns
}
