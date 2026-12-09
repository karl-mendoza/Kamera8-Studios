import { CATEGORIES } from '@/data/categories'
import { cn } from '@/utils/cn'

/** Category filter row (scrolls horizontally on small screens). */
export function GalleryFilters({ value, onChange, counts }) {
  return (
    <div role="group" aria-label="Filter work by category" className="-mx-1 flex gap-x-7 overflow-x-auto px-1 scrollbar-none md:gap-x-10">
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
            {category.label}
            {counts ? (
              <sup className="ml-1 text-[0.58rem] tracking-normal tabular-nums opacity-70">{counts[category.id] ?? 0}</sup>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
