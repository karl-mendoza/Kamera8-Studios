import { ArrowRight } from 'lucide-react'
import { useMemo } from 'react'
import { EditorialGrid } from '@/components/gallery/EditorialGrid'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { Skeleton } from '@/components/ui/skeleton'
import { useMediaLibrary } from '@/hooks/useMediaLibrary'
import { selectFeatured } from '@/services/media'
import { useI18n } from '@/i18n/useI18n'

function FeaturedSkeleton() {
  const { t } = useI18n()
  return (
    <div role="status" className="grid grid-cols-1 gap-6 md:grid-cols-12">
      <span className="sr-only">{t('gallery.loadingFeatured')}</span>
      <Skeleton className="aspect-[4/5] md:col-span-7" />
      <Skeleton className="aspect-[3/4] md:col-span-5 md:mt-40 lg:col-span-4 lg:col-start-9" />
    </div>
  )
}

/** Home: a curated selection of recent work in an asymmetric editorial layout. */
export function FeaturedWork() {
  const { t } = useI18n()
  const { status, items, reload } = useMediaLibrary()
  const featured = useMemo(() => selectFeatured(items), [items])

  return (
    <section aria-labelledby="featured-title" className="shell py-24 md:py-36">
      <Reveal className="mb-14 flex flex-col gap-6 border-b border-border pb-8 md:mb-20 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="label-caps mb-4 text-muted-foreground">{t('home.selectedWork')}</p>
          <h2 id="featured-title" className="font-display text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.95] tracking-[-0.02em]">
            {t('home.recentStories')}
          </h2>
        </div>
        <p className="reading-copy text-muted-foreground md:text-right">
          {t('home.featuredDescription')}
        </p>
      </Reveal>

      {status === 'error' ? (
        <div className="py-16 text-center">
          <p className="text-muted-foreground">{t('gallery.portfolioError')}</p>
          <Button variant="outline" className="mt-6" onClick={reload}>
            {t('home.retry')}
          </Button>
        </div>
      ) : status !== 'ready' ? (
        <FeaturedSkeleton />
      ) : featured.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{t('home.emptyFeatured')}</p>
      ) : (
        <EditorialGrid items={featured} />
      )}

      <Reveal className="mt-20 flex justify-center md:mt-28">
        <Button asChild variant="outline" size="lg">
          <PrefetchLink to="/work">
            {t('home.viewAllWork')} <ArrowRight />
          </PrefetchLink>
        </Button>
      </Reveal>
    </section>
  )
}
