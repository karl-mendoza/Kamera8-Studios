import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { ArtLayerContext } from '@/hooks/artLayerContext'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

/**
 * Behind the text on wide screens, the page's paper colour lies over the artwork in a soft pool, so the words stay
 * clear. It thins away over the space under the text (as tall as the section's padding at its foot), so the figures
 * standing there, the deer and the bride and groom, are seen as clearly as the rest of the picture.
 */
const VEIL = cn(
  'bg-[radial-gradient(ellipse_42%_64%_at_24%_54%,--alpha(var(--background)/86%),--alpha(var(--background)/62%)_52%,--alpha(var(--background)/0%)_100%)]',
  '[mask-image:linear-gradient(to_top,transparent_max(9rem,12.2vw_+_0.5rem),#000_calc(max(9rem,12.2vw_+_0.5rem)_+_5rem))]',
)

/**
 * Shared layout for the simple text pages (About, Weddings, Engagements).
 * `art` fills the whole section behind the text on wide screens (the art
 * positions itself in the box it is given); on phones and tablets it is a
 * full-width landscape with sky behind the title. The art may also draw over
 * the whole page, title and text included, in the layer ArtLayerContext gives it.
 */
export function ContentPage({ eyebrow, title, path, description, art, children }) {
  const { t } = useI18n()
  // A long word's soft hyphens are for the heading only.
  useDocumentMeta({ title: title.replaceAll('\u00AD', ''), description, path })
  const [layer, setLayer] = useState(null)

  return (
    <div className={cn('pt-(--nav-height)', art && 'relative isolate about-scene-page lg:min-h-svh')}>
      {/* On wide screens the art is anchored to the bottom of the section: the space under the text keeps the figures there (the deer, up to 12.2% of its width) in plain view. */}
      {/* On wide screens the art lies behind the section, and may be handled (the Banff scene's 3D view): the section lets the pointer through to it, all but its words. */}
      <section className={cn('shell pt-(--page-title-space) pb-24 md:pb-36', art && 'lg:pointer-events-none lg:pb-[max(9rem,12.2vw+0.5rem)]')}>
        <Reveal className={cn(art && 'about-scene-title lg:pointer-events-auto rtl:lg:ms-auto rtl:lg:max-w-md rtl:xl:max-w-xl')}>
          <p className="label-caps mb-5 text-muted-foreground">{eyebrow}</p>
          {/* `data-art-perch`: something in the art may come and stand on this title. */}
          <h1 data-art-perch={art ? '' : undefined} className="font-display text-[clamp(3.25rem,12vw,11rem)] leading-[0.85] tracking-[-0.03em] uppercase">{title}</h1>
        </Reveal>
        {art ? (
          <div className="about-scene-art relative -mx-[clamp(1.25rem,4vw,3.5rem)] [--sk-focus:0.52] lg:absolute lg:inset-0 lg:-z-10 lg:m-0 lg:h-auto lg:[--sk-focus:0.6] lg:[--sk-min-h:470px] xl:[--sk-min-h:560px]">
            <ArtLayerContext.Provider value={layer}>{art}</ArtLayerContext.Provider>
            <div className={cn('pointer-events-none absolute inset-0 hidden lg:block', VEIL)} />
          </div>
        ) : null}
        {/* `data-art-clear`: where this text lies over the art, the art's moving figures keep clear of it. */}
        <Reveal
          delay={0.05}
          data-art-clear=""
          className={cn(
            'mt-(--title-gap) max-w-2xl border-t border-border pt-10',
            // The drawings have their figures on the right: read right to left, the words still keep to the left.
            art && 'rtl:lg:ms-auto mt-3 pt-3 sm:mt-8 sm:pt-10 md:mt-12 lg:pointer-events-auto lg:mt-(--title-gap) lg:max-w-md xl:max-w-xl lg:[text-shadow:0_0_14px_var(--color-background),0_0_3px_var(--color-background)] dark:[&_[data-slot=button]]:[text-shadow:none]',
          )}
        >
          <div className="reading-copy space-y-6">{children}</div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <PrefetchLink to="/contact">
                {t('home.getInTouch')} <ArrowRight />
              </PrefetchLink>
            </Button>
            <Button asChild size="lg" variant="outline" className={cn(art && 'bg-background/80')}>
              <PrefetchLink to="/work">{t('page.seeWork')}</PrefetchLink>
            </Button>
          </div>
        </Reveal>
      </section>
      {art ? <div ref={setLayer} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-clip" /> : null}
    </div>
  )
}
