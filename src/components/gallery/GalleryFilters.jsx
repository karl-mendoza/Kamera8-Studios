import { CATEGORIES } from '@/data/categories'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

/** Category filter row (scrolls horizontally on small screens; the padding leaves room for the focus ring, which scrolling would cut off). */
export function GalleryFilters({ value, onChange, counts }) {
  const { t } = useI18n()
  return (
    <div role="group" aria-label={t('gallery.filter')} className="-m-1.5 flex gap-x-7 overflow-x-auto p-1.5 scrollbar-none md:gap-x-10">
      {CATEGORIES.map((category) => {
        const active = category.id === value
        return (
          <button
            key={category.id}
            type="button"
            aria-pressed={active}
            data-active={active}
            onClick={() => onChange(category.id)}
            className={cn(
              'label-caps link-underline shrink-0 py-5 whitespace-nowrap transition-colors duration-300',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(`gallery.category.${category.id}`)}
            {counts ? (
              <sup className="ms-1 text-[0.58rem] tracking-normal tabular-nums">{counts[category.id] ?? 0}</sup>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
