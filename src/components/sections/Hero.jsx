import { ArrowDown, ArrowRight, Pause, Play } from 'lucide-react'
import { motion } from 'motion/react'
import { Fragment, useEffect, useState } from 'react'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { LiveVisitors } from '@/components/presence/LiveVisitors'
import { Button } from '@/components/ui/button'
import { useAllowed } from '@/consent/useConsent'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { site } from '@/data/site'
import { buildSrcSet } from '@/utils/image'
import { pad } from '@/utils/format'
import { cn } from '@/utils/cn'
import { createClock } from '@/utils/clock'
import { useI18n } from '@/i18n/useI18n'
import { HeroTimeline } from './HeroTimeline'
import { HeroVideo } from './HeroVideo'

const SLIDE_MS = 6500
/** The headline and introduction fade away this long after the page loads, leaving the picture. */
const TEXT_VISIBLE_MS = 6500

function HeadlineWords({ text, delay = 0 }) {
  const words = text.split(' ')
  return words.map((word, index) => (
    // Each word rises out of its own mask; real spaces keep the accessible name intact.
    <Fragment key={`${word}-${index}`}>
      <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
        <motion.span
          className="inline-block"
          initial={{ y: '105%' }}
          animate={{ y: '0%' }}
          transition={{ duration: 1.2, delay: delay + index * 0.07, ease: EASE_OUT_EXPO }}
        >
          {word}
        </motion.span>
      </span>
      {index < words.length - 1 ? ' ' : null}
    </Fragment>
  ))
}

/**
 * Full-screen opening: a slow cross-fading slideshow (or a muted background
 * film — YouTube or a video file — when configured), headline, introduction and the primary call to action.
 * The motion can be paused (WCAG 2.2.2) and respects reduced-motion settings.
 */
export function Hero() {
  const { t } = useI18n()
  const { hero } = site
  const slides = hero.slides
  const [active, setActive] = useState(0)
  const [previous, setPrevious] = useState(null) // keeps zooming while it fades out
  const [mounted, setMounted] = useState(2) // slides rendered so far (lazy: current + next)
  const [paused, setPaused] = useState(false)
  const [textHidden, setTextHidden] = useState(false)
  const [clock] = useState(createClock) // playback position of the hero film, for the timeline bar
  // YouTube's player waits for the visitor's consent; until then the film's still picture is shown.
  const mediaAllowed = useAllowed('media')
  const filmPlays = Boolean(hero.video) && (hero.video.type !== 'youtube' || mediaAllowed)
  const animated = !hero.video && slides.length > 1

  useEffect(() => {
    if (!animated || paused) return undefined
    const timer = setTimeout(() => {
      const next = (active + 1) % slides.length
      setPrevious(active)
      setActive(next)
      setMounted((count) => Math.max(count, next + 2))
    }, SLIDE_MS)
    return () => clearTimeout(timer)
  }, [active, paused, animated, slides.length])

  useEffect(() => {
    const timer = setTimeout(() => setTextHidden(true), TEXT_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [])

  const togglePaused = () => setPaused((value) => !value)

  const goTo = (index) => {
    if (index === active) return
    setPrevious(active)
    setActive(index)
    setMounted((count) => Math.max(count, index + 2))
  }

  return (
    <section
      aria-label={t('home.introduction')}
      data-paused={paused || undefined}
      className="group/hero on-ink relative h-svh min-h-[600px] w-full overflow-hidden bg-ink text-white"
    >
      <div className="absolute inset-0">
        {hero.video ? (
          <HeroVideo video={hero.video} fallbackPoster={slides[0]?.src} paused={paused} clock={clock} />
        ) : (
          slides.map((slide, index) =>
            index < mounted ? (
              <div
                key={slide.src}
                aria-hidden={index !== active}
                className={cn(
                  'absolute inset-0 transition-opacity duration-[1600ms] ease-in-out',
                  index === active ? 'opacity-100' : 'opacity-0',
                )}
                style={{ backgroundColor: slide.color }}
              >
                <img
                  src={slide.src}
                  srcSet={buildSrcSet(slide)}
                  sizes="100vw"
                  alt={slide.alt}
                  width={slide.width}
                  height={slide.height}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : 'low'}
                  decoding={index === 0 ? 'sync' : 'async'}
                  className={cn(
                    'size-full object-cover group-data-[paused=true]/hero:[animation-play-state:paused]',
                    (index === active || index === previous) && 'animate-ken-burns',
                  )}
                />
              </div>
            ) : null,
          )
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-black/40 via-black/5 to-black/75" />
      </div>

      <div className="shell relative flex h-full flex-col justify-end pt-(--nav-height) pb-6 md:pb-8">
        {/* Faded with opacity only, so the heading stays available to screen readers. */}
        <div className={cn('transition-opacity duration-1000 ease-in-out', textHidden && 'opacity-0')}>
          <motion.p
            className="label-caps mb-6 text-white/75"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.2 }}
          >
            {t('home.heroEyebrow')}
          </motion.p>
          {/* The shadow keeps the letters clear where they cross snow or sky. On the whole heading, as the words' own masks would cut it off. */}
          <h1 className="max-w-[14ch] [filter:drop-shadow(0_0_3px_rgb(0_0_0/0.65))_drop-shadow(0_2px_22px_rgb(0_0_0/0.4))] font-display text-[clamp(2.9rem,10.5vw,10rem)] leading-[0.9] tracking-[-0.025em]">
            <HeadlineWords text={t('home.heroTitle')} delay={0.25} />
          </h1>
        </div>

        <div className="mt-8 flex flex-col gap-8 md:mt-10 md:flex-row md:items-end md:justify-between">
          <div className={cn('transition-opacity duration-1000 ease-in-out', textHidden && 'opacity-0')}>
            <motion.p
              className="max-w-md text-[0.95rem] leading-relaxed text-white/80 md:text-base"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.75, ease: EASE_OUT_EXPO }}
            >
              {t('home.heroSubtitle')}
            </motion.p>
          </div>
          <motion.div
            className="flex flex-wrap items-center gap-3"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.9, ease: EASE_OUT_EXPO }}
          >
            <Button asChild variant="light" size="lg" className="max-sm:h-11 max-sm:px-5">
              <PrefetchLink to="/work">
                {t('home.exploreWork')} <ArrowRight />
              </PrefetchLink>
            </Button>
            <Button asChild variant="outline-light" size="lg" className="max-sm:h-11 max-sm:px-5">
              <PrefetchLink to="/contact">{t('home.getInTouch')}</PrefetchLink>
            </Button>
          </motion.div>
        </div>

        <motion.div
          className="mt-8 flex items-center justify-between gap-6 border-t border-white/20 pt-5 md:mt-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.1 }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-5 md:gap-7">
            {animated || filmPlays ? (
              <button
                type="button"
                onClick={togglePaused}
                aria-label={t(paused ? 'home.playMotion' : 'home.pauseMotion')}
                className="flex size-9 items-center justify-center rounded-full border border-white/50 transition-colors hover:border-white hover:bg-white hover:text-ink"
              >
                {paused ? <Play className="size-3.5 fill-current" strokeWidth={0} /> : <Pause className="size-3.5 fill-current" strokeWidth={0} />}
              </button>
            ) : null}
            {filmPlays ? <HeroTimeline clock={clock} /> : null}
            {animated ? (
              <div className="flex items-center gap-4">
                <span className="label-caps text-white/75 tabular-nums">
                  {pad(active + 1)} <span className="text-white/60">/ {pad(slides.length)}</span>
                </span>
                <div className="hidden items-center gap-1.5 sm:flex">
                  {slides.map((slide, index) => (
                    <button
                      key={slide.src}
                      type="button"
                      onClick={() => goTo(index)}
                      aria-label={t('home.showImage', { number: index + 1, description: t(`home.slideAlt.${index + 1}`) })}
                      aria-current={index === active || undefined}
                      className="group/dot flex h-6 items-center"
                    >
                      <span className="relative block h-px w-10 overflow-hidden bg-white/45 transition-colors group-hover/dot:bg-white/70">
                        {index === active ? (
                          <span
                            key={active}
                            className="absolute inset-0 origin-left animate-progress rtl:origin-right bg-white group-data-[paused=true]/hero:[animation-play-state:paused]"
                          />
                        ) : null}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <LiveVisitors quiet className="hidden shrink-0 bg-black/25 backdrop-blur-sm lg:inline-flex" />
          <span className="label-caps hidden shrink-0 items-center gap-2 text-white/70 sm:flex" aria-hidden="true">
            {t('home.scroll')} <ArrowDown className="size-3.5" />
          </span>
        </motion.div>
      </div>
    </section>
  )
}
