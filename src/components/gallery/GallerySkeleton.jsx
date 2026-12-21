import { Skeleton } from '@/components/ui/skeleton'
import { useColumnCount } from '@/hooks/useColumnCount'
import { distributeIntoColumns } from '@/utils/masonry'
import { useI18n } from '@/i18n/useI18n'

const SHAPES = [0.8, 1.5, 0.75, 1.33, 1, 0.67, 1.25, 1.5, 0.8, 1.33, 0.75, 1.5].map((ratio, index) => ({
  id: index,
  width: 100,
  height: 100 / ratio,
}))

/** Loading placeholder shaped like the masonry gallery. */
export function GallerySkeleton({ count = 8 }) {
  const { t } = useI18n()
  const columns = distributeIntoColumns(SHAPES.slice(0, count), useColumnCount())
  return (
    <div role="status" className="flex items-start gap-4 sm:gap-5 lg:gap-6">
      <span className="sr-only">{t('gallery.loadingPortfolio')}</span>
      {columns.map((column, columnIndex) => (
        <div key={columnIndex} aria-hidden="true" className="flex min-w-0 flex-1 flex-col gap-10 sm:gap-12">
          {column.map(({ item }) => (
            <div key={item.id}>
              <Skeleton style={{ aspectRatio: item.width / item.height }} />
              <Skeleton className="mt-3 h-3 w-1/3" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
