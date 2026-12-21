import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { MediaFrame } from '@/components/media/MediaFrame'
import { PlayIndicator } from '@/components/media/PlayIndicator'
import { categoryKey } from '@/utils/categorize'
import { arrangeFeatured } from '@/utils/featured'
import { pad } from '@/utils/format'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'
import { preloadLightbox } from './lightboxLoader'

/** Asymmetric 12-column layout. Each slot prefers an orientation so crops stay gentle. */
const SLOTS = [
  { orientation: 'portrait', aspect: 'aspect-[4/5]', className: 'md:col-span-7', sizes: '(min-width: 768px) 56vw, 100vw' },
  {
    orientation: 'portrait',
    aspect: 'aspect-[3/4]',
    className: 'md:col-span-5 md:mt-40 lg:col-span-4 lg:col-start-9',
    sizes: '(min-width: 1024px) 32vw, (min-width: 768px) 40vw, 100vw',
  },
  { orientation: 'wide', aspect: 'aspect-[4/3] sm:aspect-video lg:aspect-[21/9]', className: 'md:col-span-12', sizes: '100vw' },
  { orientation: 'landscape', aspect: 'aspect-[4/3]', className: 'md:col-span-6', sizes: '(min-width: 768px) 48vw, 100vw' },
  {
    orientation: 'landscape',
    aspect: 'aspect-[3/2]',
    className: 'md:col-span-5 md:col-start-8 md:mt-28',
    sizes: '(min-width: 768px) 40vw, 100vw',
  },
]

/** Large editorial thumbnails linking into the Work page's viewer. */
export function EditorialGrid({ items }) {
  const { t } = useI18n()
  const entries = arrangeFeatured(items, SLOTS)
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-16 md:grid-cols-12 md:gap-y-24">
      {entries.map(({ slot, item }, index) => (
        <li key={item.id} className={slot.className}>
          <PrefetchLink
            to={`/work?view=${encodeURIComponent(item.id)}`}
            className="group block"
            onPointerEnter={preloadLightbox}
            aria-label={`${item.title} — ${t(item.type === 'video' ? 'gallery.card.playFilm' : 'gallery.card.viewPhoto')}`}
          >
            <MediaFrame
              item={item}
              aspectClassName={slot.aspect}
              sizes={slot.sizes}
              imageClassName="transition-[scale,opacity] duration-[1.6s] ease-out-expo group-hover:scale-[1.035]"
            >
              {item.type === 'video' ? <PlayIndicator size={slot.orientation === 'wide' ? 'lg' : 'md'} duration={item.duration} /> : null}
            </MediaFrame>
            <div className="mt-4 flex items-baseline justify-between gap-6 border-b border-transparent pb-1">
              <div className="flex min-w-0 items-baseline gap-4">
                <span aria-hidden="true" className="label-caps text-muted-foreground tabular-nums">{pad(index + 1)}</span>
                <h3
                  className={cn(
                    'truncate font-display text-[1.65rem] leading-tight tracking-[-0.01em] transition-opacity duration-500 group-hover:opacity-65 md:text-[2rem]',
                  )}
                >
                  {item.title}
                </h3>
              </div>
              <span aria-hidden="true" className="label-caps shrink-0 text-muted-foreground">{t(`gallery.category.${categoryKey(item)}`)}</span>
            </div>
          </PrefetchLink>
        </li>
      ))}
    </ul>
  )
}
