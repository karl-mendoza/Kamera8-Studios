import { ArrowRight } from 'lucide-react'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { cn } from '@/utils/cn'

/** Behind the text on wide screens, the page's paper colour lies over the artwork in a soft pool, so the words stay clear. */
const VEIL =
  'bg-[radial-gradient(ellipse_42%_64%_at_24%_54%,rgb(246_245_241/0.86),rgb(246_245_241/0.62)_52%,rgb(246_245_241/0)_100%)]'

/**
 * Shared layout for the simple text pages (About, Weddings, Engagements).
 * `art` fills the whole section behind the text on wide screens (the art
 * positions itself in the box it is given); on phones and tablets it is a
 * full-width band between the title and the text.
 */
export function ContentPage({ eyebrow, title, path, description, art, children }) {
  useDocumentMeta({ title, description, path })

  return (
    <div className={cn('pt-(--nav-height)', art && 'relative isolate lg:flex lg:min-h-svh lg:flex-col lg:justify-center')}>
      <section className="shell pt-14 pb-24 md:pt-24 md:pb-36">
        <Reveal>
          <p className="label-caps mb-5 text-muted-foreground">{eyebrow}</p>
          <h1 className="font-display text-[clamp(3.25rem,12vw,11rem)] leading-[0.85] tracking-[-0.03em] uppercase">{title}</h1>
        </Reveal>
        {art ? (
          <div className="relative -mx-[clamp(1.25rem,4vw,3.5rem)] mt-6 h-[clamp(300px,88vw,520px)] [--sk-focus:0.66] [--sk-min-h:clamp(300px,88vw,520px)] md:mt-10 lg:absolute lg:inset-0 lg:-z-10 lg:m-0 lg:h-auto lg:[--sk-focus:0.6] lg:[--sk-min-h:470px] xl:[--sk-min-h:560px]">
            {art}
            <div className={cn('pointer-events-none absolute inset-0 hidden lg:block', VEIL)} />
          </div>
        ) : null}
        <Reveal
          delay={0.05}
          className={cn(
            'mt-14 max-w-2xl border-t border-border pt-12 md:mt-20',
            art && 'mt-8 md:mt-12 lg:mt-20 lg:max-w-md xl:max-w-xl lg:[text-shadow:0_0_14px_var(--color-background),0_0_3px_var(--color-background)]',
          )}
        >
          <div className="space-y-6 text-lg leading-relaxed">{children}</div>
          <div className="mt-12 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <PrefetchLink to="/contact">
                Get in touch <ArrowRight />
              </PrefetchLink>
            </Button>
            <Button asChild size="lg" variant="outline" className={cn(art && 'bg-background/80')}>
              <PrefetchLink to="/work">See the work</PrefetchLink>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
