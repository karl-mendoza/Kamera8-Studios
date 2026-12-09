import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'

export default function NotFound() {
  useDocumentMeta({ title: 'Page not found', noindex: true })
  return (
    <section className="shell flex min-h-[85vh] flex-col justify-center pt-(--nav-height) pb-24">
      <Reveal>
        <p className="label-caps mb-5 text-muted-foreground">Error 404</p>
        <h1 className="font-display text-[clamp(3.25rem,9vw,8.5rem)] leading-[0.92] tracking-[-0.02em]">This frame is missing.</h1>
        <p className="mt-6 max-w-md leading-relaxed text-muted-foreground">
          The page you’re looking for has moved or never existed. Let’s get you back to the work.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <PrefetchLink to="/work">
              Explore Work <ArrowRight />
            </PrefetchLink>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/">Back home</Link>
          </Button>
        </div>
      </Reveal>
    </section>
  )
}
