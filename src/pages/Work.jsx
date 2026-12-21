import { RotateCw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { GalleryFilters } from '@/components/gallery/GalleryFilters'
import { GallerySkeleton } from '@/components/gallery/GallerySkeleton'
import { LazyLightbox } from '@/components/gallery/LazyLightbox'
import { LoadMoreTrigger } from '@/components/gallery/LoadMoreTrigger'
import { MasonryGallery } from '@/components/gallery/MasonryGallery'
import { SampleNotice, SourceNotice } from '@/components/media/SourceNotice'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { WorkSketch } from '@/components/work/sketch/WorkSketch'
import { CATEGORY_IDS } from '@/data/categories'
import { site } from '@/data/site'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { useMediaLibrary } from '@/hooks/useMediaLibrary'
import { countByCategory, matchesCategory } from '@/utils/categorize'
import { galleryErrorText } from '@/i18n/errorText'
import { useI18n } from '@/i18n/useI18n'

const PAGE_STEP = 12
/** Stop auto-loading after this many API pages add nothing to the active filter. */
const MAX_EMPTY_AUTO_LOADS = 3

function ErrorState({ error, onRetry }) {
  const { t } = useI18n()
  const minutes = error?.retryAfter ? Math.max(1, Math.ceil(error.retryAfter / 60)) : null
  return (
    <div role="alert" className="mx-auto max-w-lg py-24 text-center">
      <p className="font-display text-3xl leading-tight md:text-4xl">{t('gallery.portfolioError')}</p>
      <p className="reading-copy mt-4 text-muted-foreground">
        {galleryErrorText(error, t)}
        {minutes ? ` ${minutes === 1 ? t('gallery.retryAfterOne') : t('gallery.retryAfter', { minutes })}` : ''}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="outline" onClick={onRetry}>
          <RotateCw /> {t('error.tryAgain')}
        </Button>
        <Button asChild variant="ghost">
          <a href={site.social.instagram} target="_blank" rel="noopener noreferrer">
            {t('gallery.visitInstagram')}
          </a>
        </Button>
      </div>
    </div>
  )
}

function EmptyState({ label, onReset, hasMore, onLoadMore }) {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="font-display text-3xl md:text-4xl">{t('gallery.empty', { category: label })}</p>
      <p className="mt-4 text-muted-foreground">{t('gallery.emptyDescription')}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {hasMore ? (
          <Button variant="outline" onClick={onLoadMore}>
            {t('gallery.searchOlder')}
          </Button>
        ) : null}
        <Button onClick={onReset}>{t('gallery.viewAll')}</Button>
      </div>
    </div>
  )
}

export default function Work() {
  const { t } = useI18n()
  useDocumentMeta({
    title: t('gallery.pageTitle'),
    description: t('page.workMeta', { studio: site.name }),
    path: '/work',
  })

  const library = useMediaLibrary()
  const { items, status, mode, hasMore: hasMorePages, loadMore: loadMorePages, loadingMore } = library
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const galleryRef = useRef(null)

  const requested = params.get('category')
  const category = CATEGORY_IDS.has(requested) ? requested : 'all'
  const categoryName = t(`gallery.category.${category}`)
  const viewId = params.get('view')

  const filtered = useMemo(() => items.filter((item) => matchesCategory(item, category)), [items, category])
  // Counts are only exact once every page is loaded.
  const counts = useMemo(() => (hasMorePages ? null : countByCategory(items)), [items, hasMorePages])

  // Reveal what's loaded 12 at a time; then ask the API for more (live mode).
  const [paging, setPaging] = useState({ category, count: PAGE_STEP })
  const count = paging.category === category ? paging.count : PAGE_STEP
  const visible = useMemo(() => filtered.slice(0, count), [filtered, count])
  const canReveal = count < filtered.length

  const [guard, setGuard] = useState({ category, loading: false, before: 0, empty: 0 })
  if (guard.category !== category) {
    setGuard({ category, loading: loadingMore, before: filtered.length, empty: 0 })
  } else if (guard.loading !== loadingMore) {
    setGuard(
      loadingMore
        ? { ...guard, loading: true, before: filtered.length }
        : { ...guard, loading: false, empty: filtered.length > guard.before ? 0 : guard.empty + 1 },
    )
  }
  const autoLoad = guard.empty < MAX_EMPTY_AUTO_LOADS

  const loadMore = useCallback(() => {
    if (canReveal) setPaging({ category, count: count + PAGE_STEP })
    else loadMorePages()
  }, [canReveal, category, count, loadMorePages])

  // ---- Lightbox: lives in the URL (?view=id) so it's shareable and Back closes it.
  const lightboxItems = useMemo(
    () => (viewId && !filtered.some((item) => item.id === viewId) ? items : filtered),
    [viewId, filtered, items],
  )
  const viewIndex = viewId ? lightboxItems.findIndex((item) => item.id === viewId) : -1
  const [lightboxUsed, setLightboxUsed] = useState(false)
  if (viewIndex >= 0 && !lightboxUsed) setLightboxUsed(true)

  const updateParams = useCallback(
    (mutate, options = {}) => {
      const next = new URLSearchParams(params)
      mutate(next)
      setParams(next, { preventScrollReset: true, ...options })
    },
    [params, setParams],
  )

  const openItem = useCallback(
    (item) => updateParams((next) => next.set('view', item.id), { state: { lightbox: true } }),
    [updateParams],
  )

  const showIndex = useCallback(
    (index) => {
      const item = lightboxItems[index]
      if (item) updateParams((next) => next.set('view', item.id), { replace: true, state: location.state })
    },
    [lightboxItems, updateParams, location.state],
  )

  const closeLightbox = useCallback(() => {
    if (location.state?.lightbox) navigate(-1)
    else updateParams((next) => next.delete('view'), { replace: true })
  }, [location.state, navigate, updateParams])

  const selectCategory = (id) => {
    updateParams(
      (next) => {
        if (id === 'all') next.delete('category')
        else next.set('category', id)
        next.delete('view')
      },
      { replace: true },
    )
    const gallery = galleryRef.current
    if (gallery && gallery.getBoundingClientRect().top < 0) gallery.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  let content
  if (status === 'error') {
    content = <ErrorState error={library.error} onRetry={library.reload} />
  } else if (status !== 'ready') {
    content = <GallerySkeleton />
  } else if (filtered.length === 0 && (!hasMorePages || !autoLoad)) {
    content = (
      <EmptyState
        label={categoryName}
        onReset={() => selectCategory('all')}
        hasMore={hasMorePages && !loadingMore}
        onLoadMore={loadMorePages}
      />
    )
  } else {
    content = (
      <>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={category}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            <MasonryGallery items={visible} onOpen={openItem} label={t('gallery.portfolio', { category: categoryName })} />
          </motion.div>
        </AnimatePresence>
        <LoadMoreTrigger
          hasMore={canReveal || hasMorePages}
          loading={loadingMore}
          error={library.loadMoreError}
          auto={autoLoad}
          onLoadMore={loadMore}
          endLabel={filtered.length > PAGE_STEP ? t('gallery.end') : undefined}
        />
      </>
    )
  }

  const total = status === 'ready' ? `${filtered.length}${hasMorePages ? '+' : ''}` : null

  return (
    <div className="pt-(--nav-height)">
      {/* A pencil sketch behind the header, one for each filter, changing with it. */}
      <div className="relative isolate">
        <WorkSketch category={category} />
        <header className="shell pt-(--page-title-space) pb-8">
          <Reveal>
            <p className="label-caps mb-5 text-muted-foreground">{t('gallery.eyebrow')}</p>
            <h1 className="font-display text-[clamp(4.5rem,17vw,15rem)] leading-[0.8] tracking-[-0.035em] uppercase">{t('gallery.pageTitle')}</h1>
          </Reveal>
          <Reveal delay={0.1} className="mt-(--title-gap) grid gap-6 md:grid-cols-12 md:items-end">
            <p className="reading-copy text-muted-foreground md:col-span-6 lg:col-span-5">
              {t('gallery.pageIntro')}
            </p>
            <p className="label-caps text-muted-foreground md:col-span-4 md:col-start-9 md:text-right" aria-live="polite">
              {total ? `${total} ${t(filtered.length === 1 ? 'gallery.piece' : 'gallery.pieces')} · ${categoryName}` : ' '}
            </p>
          </Reveal>
        </header>
      </div>

      <div className="sticky top-(--nav-offset) z-30 border-y border-border bg-background/90 backdrop-blur-md transition-[top] duration-500 ease-out-expo">
        <div className="shell">
          <GalleryFilters value={category} onChange={selectCategory} counts={counts} />
        </div>
      </div>

      <section
        ref={galleryRef}
        aria-label={t('gallery.gallery')}
        className="shell scroll-mt-[calc(var(--nav-height)+4.5rem)] pt-10 pb-24 md:pt-14 md:pb-32"
      >
        {status === 'ready' && mode === 'sample' ? <SampleNotice /> : null}
        {status === 'ready' ? <SourceNotice errors={library.sourceErrors} /> : null}
        {content}
      </section>

      {lightboxUsed ? (
        <LazyLightbox
          items={lightboxItems}
          index={viewIndex}
          open={viewIndex >= 0}
          onIndexChange={showIndex}
          onClose={closeLightbox}
          onNearEnd={hasMorePages ? loadMorePages : undefined}
        />
      ) : null}
    </div>
  )
}
