import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { aspectOf, buildSrcSet, clampAspect } from '@/utils/image'
import { cn } from '@/utils/cn'
import { ResponsiveImage } from './ResponsiveImage'

/**
 * The picture box used by every grid: fixed aspect ratio (no layout shift),
 * dominant-colour placeholder, clip-path reveal on scroll and — for films —
 * a muted preview that plays while hovered with a mouse.
 *
 * Hover styles target a `group` class on an ancestor. When something covers
 * the frame (e.g. a full-card button), pass `previewActive` to drive the
 * preview. Pass `aspectClassName` (e.g. "aspect-video lg:aspect-[21/9]") for
 * responsive ratios.
 */
export function MediaFrame({
  item,
  aspectRatio,
  aspectClassName,
  sizes,
  priority = false,
  preview = true,
  previewActive,
  reveal = true,
  className,
  imageClassName,
  children,
}) {
  const reduceMotion = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  const [previewReady, setPreviewReady] = useState(false)

  const ratio = aspectRatio ?? clampAspect(aspectOf(item))
  const canPreview = preview && !reduceMotion && item.type === 'video' && Boolean(item.videoUrl)
  const controlled = previewActive !== undefined
  const previewing = canPreview && (controlled ? previewActive : hovered)
  if (!previewing && previewReady) setPreviewReady(false)
  const animate = reveal && !reduceMotion

  return (
    <motion.div
      className={cn('group/frame relative isolate overflow-hidden', aspectClassName, className)}
      style={{ aspectRatio: aspectClassName ? undefined : ratio, backgroundColor: item.color ?? 'var(--color-muted)' }}
      initial={animate ? { clipPath: 'inset(9% 5% 9% 5%)' } : false}
      whileInView={animate ? { clipPath: 'inset(0% 0% 0% 0%)' } : undefined}
      viewport={{ once: true, margin: '0px 0px -6% 0px' }}
      transition={{ duration: 1.3, ease: EASE_OUT_EXPO }}
      data-previewing={(previewing && previewReady) || undefined}
      onPointerEnter={
        canPreview && !controlled
          ? (event) => {
              if (event.pointerType === 'mouse') setHovered(true)
            }
          : undefined
      }
      onPointerLeave={canPreview && !controlled ? () => setHovered(false) : undefined}
    >
      <ResponsiveImage
        src={item.type === 'video' ? item.poster || item.src : item.src}
        srcSet={item.type === 'video' ? undefined : buildSrcSet(item)}
        sizes={sizes}
        alt={item.alt ?? item.title ?? ''}
        width={item.width}
        height={item.height}
        priority={priority}
        className={cn('absolute inset-0 size-full object-cover', imageClassName)}
      />
      {previewing ? (
        <video
          src={item.videoUrl}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setPreviewReady(true)}
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-700',
            previewReady ? 'opacity-100' : 'opacity-0',
          )}
        />
      ) : null}
      {children}
    </motion.div>
  )
}
