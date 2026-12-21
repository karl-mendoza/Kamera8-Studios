import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useI18n } from '@/i18n/useI18n'
import { galleryErrorText } from '@/i18n/errorText'

/**
 * Infinite scroll with a manual fallback: loads the next page as the bottom
 * of the gallery approaches, and always offers a "Load more" button.
 * A fresh observer after every load re-checks whether the sentinel is still in
 * range (short pages on tall screens keep filling until it isn't).
 */
export function LoadMoreTrigger({ hasMore, loading = false, error = null, auto = true, onLoadMore, endLabel }) {
  const { t } = useI18n()
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node || !auto || !hasMore || loading || error) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore()
      },
      { rootMargin: '0px 0px 900px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [auto, hasMore, loading, error, onLoadMore])

  return (
    <div ref={ref} className="flex min-h-24 flex-col items-center justify-center gap-5 pt-16">
      <div role="status" aria-live="polite" className="text-center">
        {loading ? (
          <span className="label-caps flex items-center gap-3 text-muted-foreground">
            <Spinner className="size-4" /> {t('gallery.loadingMore')}
          </span>
        ) : null}
        {error && !loading ? <p className="max-w-sm text-sm text-muted-foreground">{galleryErrorText(error, t)}</p> : null}
        {!hasMore && !loading && endLabel ? <p className="label-caps text-muted-foreground">{endLabel}</p> : null}
      </div>
      {hasMore && !loading ? (
        <Button variant="outline" onClick={onLoadMore}>
          {error ? t('home.retry') : t('gallery.loadMore')}
        </Button>
      ) : null}
    </div>
  )
}
