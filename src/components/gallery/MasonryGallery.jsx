import { useMemo } from 'react'
import { useColumnCount } from '@/hooks/useColumnCount'
import { distributeIntoColumns } from '@/utils/masonry'
import { PortfolioCard } from './PortfolioCard'

/** Caption height under each image, relative to the column width (keeps columns balanced). */
const CAPTION_EXTRA = 0.09

/**
 * Responsive masonry: items keep their natural aspect ratio and are dealt
 * into the shortest column. Appending items never reshuffles earlier ones.
 */
export function MasonryGallery({ items, onOpen, priorityCount = 2, label = 'Portfolio' }) {
  const columnCount = useColumnCount()
  const columns = useMemo(
    () => distributeIntoColumns(items, columnCount, { extra: CAPTION_EXTRA }),
    [items, columnCount],
  )

  return (
    <div role="list" aria-label={label} className="flex items-start gap-4 sm:gap-5 lg:gap-6">
      {columns.map((column, columnIndex) => (
        <div key={columnIndex} role="none" className="flex min-w-0 flex-1 flex-col gap-10 sm:gap-12">
          {column.map(({ item, index }) => (
            <div key={item.id} role="listitem">
              <PortfolioCard item={item} onOpen={onOpen} priority={index < priorityCount} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
