import { ImageOff } from 'lucide-react'
import { useCallback, useState } from 'react'
import { cn } from '@/utils/cn'

/**
 * <img> with responsive sources, native lazy loading, a fade-in once decoded
 * and a quiet fallback if the file fails (e.g. an expired social CDN URL).
 */
export function ResponsiveImage({
  src,
  srcSet,
  sizes,
  alt = '',
  width,
  height,
  priority = false,
  className,
  fallbackClassName,
  onLoad,
  ...props
}) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  // Cached images can finish before React attaches onLoad.
  const ref = useCallback((node) => {
    if (node?.complete && node.naturalWidth > 0) setLoaded(true)
  }, [])

  if (!src || failed) {
    return (
      <span
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn('flex items-center justify-center text-white/60', className, fallbackClassName)}
      >
        <ImageOff className="size-6" strokeWidth={1.25} />
      </span>
    )
  }

  return (
    <img
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      width={width || undefined}
      height={height || undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      draggable={false}
      onLoad={(event) => {
        setLoaded(true)
        onLoad?.(event)
      }}
      onError={() => setFailed(true)}
      data-loaded={loaded || undefined}
      className={cn('transition-opacity duration-700 ease-out', loaded ? 'opacity-100' : 'opacity-0', className)}
      {...props}
    />
  )
}
