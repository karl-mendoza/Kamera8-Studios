import { ArrowRight } from 'lucide-react'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'

/** Shared layout for the simple text pages (About, Weddings, Engagements). */
export function ContentPage({ eyebrow, title, path, description, children }) {
  useDocumentMeta({ title, description, path })

  return (
    <div className="pt-(--nav-height)">
      <section className="shell pt-14 pb-24 md:pt-24 md:pb-36">
        <Reveal>
          <p className="label-caps mb-5 text-muted-foreground">{eyebrow}</p>
          <h1 className="font-display text-[clamp(3.25rem,12vw,11rem)] leading-[0.85] tracking-[-0.03em] uppercase">{title}</h1>
        </Reveal>
        <Reveal delay={0.05} className="mt-14 max-w-2xl border-t border-border pt-12 md:mt-20">
          <div className="space-y-6 text-lg leading-relaxed">{children}</div>
          <div className="mt-12 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <PrefetchLink to="/contact">
                Get in touch <ArrowRight />
              </PrefetchLink>
            </Button>
            <Button asChild size="lg" variant="outline">
              <PrefetchLink to="/work">See the work</PrefetchLink>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
