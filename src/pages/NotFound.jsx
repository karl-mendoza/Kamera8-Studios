import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { useI18n } from '@/i18n/useI18n'

export default function NotFound() {
  const { t } = useI18n()
  useDocumentMeta({ title: t('error.pageNotFound'), noindex: true })
  return (
    <section className="shell flex min-h-[85vh] flex-col justify-center pt-(--nav-height) pb-24">
      <Reveal>
        <p className="label-caps mb-5 text-muted-foreground">{t('error.status', { status: 404 })}</p>
        <h1 className="font-display text-[clamp(3.25rem,9vw,8.5rem)] leading-[0.92] tracking-[-0.02em]">{t('error.frameMissing')}</h1>
        <p className="reading-copy mt-6 text-muted-foreground">{t('error.moved')}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <PrefetchLink to="/work">
              {t('error.exploreWork')} <ArrowRight />
            </PrefetchLink>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/">{t('error.backHome')}</Link>
          </Button>
        </div>
      </Reveal>
    </section>
  )
}
