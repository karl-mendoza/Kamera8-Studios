import { Layers } from 'lucide-react'
import { useState } from 'react'
import { MediaFrame } from '@/components/media/MediaFrame'
import { PlayIndicator } from '@/components/media/PlayIndicator'
import { MASONRY_SIZES } from '@/hooks/useColumnCount'
import { categoryKey } from '@/utils/categorize'
import { useI18n } from '@/i18n/useI18n'
import { preloadLightbox } from './lightboxLoader'

/** One gallery tile: picture (or film poster), title and category. The whole card is clickable. */
export function PortfolioCard({ item, onOpen, sizes = MASONRY_SIZES, priority = false }) {
  const { t } = useI18n()
  const count = item.children?.length ?? 0
  // The full-card button covers the picture, so hover is tracked here.
  const [hovered, setHovered] = useState(false)
  const action = item.type === 'video'
    ? t('gallery.card.playFilm')
    : count > 1 ? t('gallery.card.viewPhotos', { count }) : t('gallery.card.viewPhoto')

  return (
    <article
      className="group relative"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <MediaFrame
        item={item}
        sizes={sizes}
        priority={priority}
        previewActive={hovered}
        imageClassName="transition-[scale,opacity] duration-[1.4s] ease-out-expo group-hover:scale-[1.04]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-700 group-hover:bg-black/12"
        />
        {item.type === 'video' ? <PlayIndicator duration={item.duration} /> : null}
        {count > 1 ? (
          <span
            aria-hidden="true"
            className="label-caps absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 text-[0.6rem] text-white backdrop-blur-sm"
          >
            <Layers className="size-3" /> {count}
          </span>
        ) : null}
      </MediaFrame>

      <div className="mt-3 flex items-baseline justify-between gap-4">
        <h3 className="min-w-0 truncate text-[0.92rem] leading-snug">
          <button
            type="button"
            onClick={() => onOpen(item)}
            aria-label={`${item.title} — ${action}`}
            onPointerEnter={preloadLightbox}
            onFocus={preloadLightbox}
            className="text-left outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-foreground focus-visible:after:outline-solid"
          >
            {item.title}
          </button>
        </h3>
        <p className="label-caps shrink-0 text-[0.62rem] text-muted-foreground">{t(`gallery.category.${categoryKey(item)}`)}</p>
      </div>
    </article>
  )
}
