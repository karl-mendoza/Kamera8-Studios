import { ArrowRight } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { ResponsiveImage } from '@/components/media/ResponsiveImage'
import { MediaFrame } from '@/components/media/MediaFrame'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { site } from '@/data/site'
import { buildSrcSet } from '@/utils/image'
import { pad } from '@/utils/format'
import { useI18n } from '@/i18n/useI18n'

/** Home: minimal editorial introduction to the studio with supporting photography. */
export function AboutSection() {
  const { t } = useI18n()
  const { about } = site
  const { primary, secondary } = about.images
  const frameRef = useRef(null)
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-7%', '7%'])

  return (
    <section aria-labelledby="about-title" className="bg-paper py-24 md:py-36">
      <div className="shell grid items-start gap-16 lg:grid-cols-12 lg:gap-6">
        <div className="relative sm:mb-12 lg:col-span-6 lg:mb-0">
          <Reveal y={40}>
            {/* Slight parallax inside a fixed frame. */}
            <div
              ref={frameRef}
              className="relative aspect-[4/5] overflow-hidden"
              style={{ backgroundColor: primary.color }}
            >
              <motion.div className="absolute -inset-y-[8%] inset-x-0" style={reduceMotion ? undefined : { y }}>
                <ResponsiveImage
                  src={primary.src}
                  srcSet={buildSrcSet(primary)}
                  sizes="(min-width: 1024px) 48vw, 100vw"
                  alt={t('about.imageAlt.primary')}
                  width={primary.width}
                  height={primary.height}
                  className="size-full object-cover"
                />
              </motion.div>
            </div>
          </Reveal>
          <Reveal
            delay={0.15}
            className="absolute -right-4 -bottom-16 hidden w-[46%] border-[10px] border-paper sm:block lg:-right-16"
          >
            <MediaFrame item={{ ...secondary, type: 'image', alt: t('about.imageAlt.secondary') }} aspectRatio={4 / 3} sizes="24vw" reveal={false} />
          </Reveal>
        </div>

        <div className="lg:col-span-5 lg:col-start-8 lg:pt-20">
          <Reveal>
            <p className="label-caps mb-6 text-muted-foreground">{t('about.eyebrow')}</p>
            <h2 id="about-title" className="font-display text-[clamp(2.4rem,4.6vw,4.25rem)] leading-[1.02] tracking-[-0.015em]">
              {t('about.statement')}
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="reading-copy mt-8 space-y-5 text-muted-foreground">
            {['about.p1', 'about.p2', 'about.p3'].map((key) => (
              <p key={key}>{t(key)}</p>
            ))}
          </Reveal>
          <Reveal delay={0.15}>
            <ul className="mt-12 border-t border-border">
              {['about.service.1', 'about.service.2', 'about.service.3', 'about.service.4'].map((service, index) => (
                <li key={service} className="flex items-baseline gap-6 border-b border-border py-4">
                  <span className="label-caps text-muted-foreground tabular-nums">{pad(index + 1)}</span>
                  <span className="font-display text-2xl">{t(service)}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="lg" className="mt-10">
              <PrefetchLink to="/contact">
                {t('home.startProject')} <ArrowRight />
              </PrefetchLink>
            </Button>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
