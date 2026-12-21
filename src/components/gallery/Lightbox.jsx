import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ResponsiveImage } from '@/components/media/ResponsiveImage'
import { VideoPlayer } from '@/components/media/VideoPlayer'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { Spinner } from '@/components/ui/spinner'
import { categoryKey } from '@/utils/categorize'
import { formatMonthYear, pad } from '@/utils/format'
import { aspectOf, buildSrcSet, preloadImage } from '@/utils/image'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

const SOURCE_NAMES = { instagram: 'Instagram', facebook: 'Facebook' }
const SWIPE_DISTANCE = 50

const slide = {
  enter: (direction) => ({ opacity: 0, x: direction * 56 }),
  center: { opacity: 1, x: 0 },
  exit: (direction) => ({ opacity: 0, x: direction * -56 }),
}

function NavButton({ direction, disabled, onClick, className }) {
  const { t } = useI18n()
  const Icon = direction < 0 ? ArrowLeft : ArrowRight
  return (
    <button
      type="button"
      dir="ltr"
      onClick={onClick}
      disabled={disabled}
      aria-label={t(direction < 0 ? 'gallery.previous' : 'gallery.next')}
      className={cn(
        'flex items-center justify-center rounded-full border border-white/40 text-white/85 transition-[background-color,border-color,color,opacity] duration-300 hover:border-white hover:bg-white hover:text-ink disabled:pointer-events-none disabled:opacity-25',
        className,
      )}
    >
      <Icon className="size-[1.1rem]" strokeWidth={1.25} />
    </button>
  )
}

function LightboxImage({ asset, alt }) {
  return (
    <>
      {/* Sits behind the picture; the decoded image covers it. */}
      <Spinner className="absolute size-6 text-white/40" />
      <ResponsiveImage
        src={asset.src}
        srcSet={buildSrcSet(asset)}
        sizes="100vw"
        alt={alt}
        width={asset.width}
        height={asset.height}
        priority
        className="relative h-auto max-h-full w-auto max-w-full object-contain select-none"
      />
    </>
  )
}

/**
 * Full-screen viewer for photos and films.
 * ← / → or swipe to move, Esc to close; neighbours are preloaded.
 * Controlled: the parent owns `index` (kept in the URL by the Work page).
 */
export default function Lightbox({ items, index, open, onIndexChange, onClose, onNearEnd }) {
  const { language, t } = useI18n()
  const current = open && index >= 0 ? items[index] : null

  // Keep the last item on screen while the dialog fades out.
  const [shown, setShown] = useState({ item: current, index })
  if (current && (current !== shown.item || index !== shown.index)) setShown({ item: current, index })
  const item = current ?? shown.item
  const position = current ? index : shown.index

  const [direction, setDirection] = useState(0)
  const [child, setChild] = useState({ id: null, index: 0 })
  const childIndex = child.id === item?.id ? child.index : 0
  const asset = item?.children?.[childIndex] ?? item
  const swipeRef = useRef(null)
  const nearEndRequestRef = useRef(-1)

  const go = useCallback(
    (delta) => {
      const next = position + delta
      if (next < 0 || next >= items.length) return
      setDirection(delta)
      onIndexChange(next)
    },
    [position, items.length, onIndexChange],
  )

  useEffect(() => {
    if (!open) return
    preloadImage(items[position + 1])
    preloadImage(items[position - 1])
  }, [open, position, items])

  // Ask for the next page near the end — once per list length, so a failing
  // request isn't retried in a loop.
  useEffect(() => {
    if (!open || !onNearEnd || position < items.length - 3 || nearEndRequestRef.current === items.length) return
    nearEndRequestRef.current = items.length
    onNearEnd()
  }, [open, onNearEnd, position, items.length])

  if (!item || !asset) return null

  const onKeyDown = (event) => {
    if (event.defaultPrevented || event.target instanceof HTMLInputElement) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      go(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      go(-1)
    }
  }

  const onPointerDown = (event) => {
    swipeRef.current =
      event.pointerType === 'mouse' || event.target.closest('[data-no-swipe]') ? null : { x: event.clientX, y: event.clientY }
  }
  const onPointerUp = (event) => {
    const start = swipeRef.current
    swipeRef.current = null
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1)
  }

  const meta = [t(`gallery.category.${categoryKey(item)}`), formatMonthYear(item.date, language)].filter(Boolean).join(' · ')
  const ratio = aspectOf(asset, 9 / 16)
  const count = item.children?.length ?? 0
  const describedBy = item.caption ? {} : { 'aria-describedby': undefined }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-ink data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          {...describedBy}
          onKeyDown={onKeyDown}
          className="fixed inset-0 on-ink z-[81] flex flex-col text-white outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-3 sm:px-6">
            <div className="flex items-center gap-3">
              <NavButton direction={-1} disabled={position <= 0} onClick={() => go(-1)} className="size-10 sm:hidden" />
              <p className="label-caps text-white/65 tabular-nums" aria-hidden="true">
                {pad(position + 1)} <span className="text-white/55">/ {pad(items.length)}</span>
              </p>
              <NavButton
                direction={1}
                disabled={position >= items.length - 1}
                onClick={() => go(1)}
                className="size-10 sm:hidden"
              />
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('gallery.close')}
                className="flex h-11 items-center gap-3 rounded-full px-3 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                <span className="label-caps hidden sm:inline">{t('gallery.closeText')}</span>
                <X className="size-5" strokeWidth={1.25} />
              </button>
            </Dialog.Close>
          </header>

          <div
            className="relative min-h-0 flex-1 touch-pan-y"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              swipeRef.current = null
            }}
          >
            <AnimatePresence initial={false} custom={direction}>
              <motion.div
                key={`${item.id}:${childIndex}`}
                custom={direction}
                variants={slide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
                className="absolute inset-0 flex items-center justify-center px-3 sm:px-24"
                onClick={(event) => {
                  if (event.target === event.currentTarget) onClose()
                }}
              >
                {asset.type === 'video' ? (
                  <div className="w-full" style={{ maxWidth: `min(100%, calc((100dvh - 16rem) * ${ratio}))` }}>
                    <VideoPlayer
                      key={asset.id}
                      src={asset.videoUrl}
                      poster={asset.poster}
                      title={item.title}
                      autoPlay
                      permalink={item.permalink}
                      source={item.source}
                      aspectRatio={ratio}
                    />
                  </div>
                ) : (
                  <LightboxImage asset={asset} alt={item.alt ?? item.title} />
                )}
              </motion.div>
            </AnimatePresence>

            <NavButton
              direction={-1}
              disabled={position <= 0}
              onClick={() => go(-1)}
              className="absolute top-1/2 left-5 z-10 hidden size-13 -translate-y-1/2 backdrop-blur-sm sm:flex"
            />
            <NavButton
              direction={1}
              disabled={position >= items.length - 1}
              onClick={() => go(1)}
              className="absolute top-1/2 right-5 z-10 hidden size-13 -translate-y-1/2 backdrop-blur-sm sm:flex"
            />
          </div>

          <footer className="shrink-0 px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
            {count > 1 ? (
              <div role="group" aria-label={t('gallery.pictures')} className="mb-4 flex justify-center gap-2 overflow-x-auto scrollbar-none">
                {item.children.map((entry, entryIndex) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-label={t('gallery.showImage', { number: entryIndex + 1, count })}
                    aria-pressed={entryIndex === childIndex}
                    onClick={() => setChild({ id: item.id, index: entryIndex })}
                    className={cn(
                      'relative size-12 shrink-0 overflow-hidden rounded-sm transition-opacity duration-300',
                      entryIndex === childIndex ? 'opacity-100 ring-1 ring-white ring-offset-2 ring-offset-ink' : 'opacity-45 hover:opacity-80',
                    )}
                  >
                    <img src={entry.poster || entry.src} alt="" loading="lazy" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}

            <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-12">
              <div className="min-w-0">
                <Dialog.Title className="font-display text-2xl leading-tight md:text-[2rem]">{item.title}</Dialog.Title>
                {meta ? <p className="label-caps mt-1.5 text-white/55">{meta}</p> : null}
              </div>
              <div className="flex min-w-0 flex-col gap-2 md:items-end md:text-end">
                {item.caption ? (
                  <Dialog.Description className="line-clamp-2 max-w-xl text-sm leading-relaxed text-white/70">
                    {item.caption}
                  </Dialog.Description>
                ) : null}
                {item.permalink ? (
                  <a
                    href={item.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="label-caps inline-flex items-center gap-1.5 text-white/80 transition-colors hover:text-white"
                  >
                    {t('gallery.viewOn', { source: SOURCE_NAMES[item.source] ?? t('media.originalPost') })}
                    <ArrowUpRight className="size-3.5" />
                    <span className="sr-only">{t('gallery.openNewTab')}</span>
                  </a>
                ) : null}
              </div>
            </div>
          </footer>

          <p className="sr-only" aria-live="polite">
            {t('gallery.position', { number: position + 1, count: items.length, title: item.title })}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
