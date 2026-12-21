import { ContactForm } from '@/components/contact/ContactForm'
import { ContactSceneViewer } from '@/components/contact/ContactSceneViewer'
import { RockiesMap } from '@/components/contact/map/RockiesMap'
import { SocialLinks } from '@/components/social/SocialLinks'
import { Reveal } from '@/components/ui/reveal'
import { site } from '@/data/site'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

/**
 * On wide screens the scene lies behind the whole page, and the page's paper colour lies over it in a soft pool
 * behind the words and the form, so they read clearly; it thins away to the right, where the people stand.
 * The words keep to the left of them in every language, also in one read from right to left.
 */
const VEIL = cn(
  'bg-[radial-gradient(ellipse_46%_84%_at_21%_50%,--alpha(var(--background)/90%),--alpha(var(--background)/70%)_55%,--alpha(var(--background)/0%)_100%)]',
)

export default function Contact() {
  const { t } = useI18n()
  useDocumentMeta({
    title: t('nav.contact'),
    description: t('page.contactMeta', { studio: site.name }),
    path: '/contact',
  })

  return (
    <div className="contact-scene-page relative isolate pt-(--nav-height) lg:min-h-svh">
      <section className="shell pt-(--page-title-space) pb-20 md:pb-28 lg:pointer-events-none lg:pb-24">
        <Reveal className="lg:pointer-events-auto lg:max-w-[min(38rem,46%)] rtl:lg:ms-auto">
          <p className="label-caps mb-5 text-muted-foreground">{t('nav.contact')}</p>
          <h1 className="font-display text-[clamp(2.9rem,7.4vw,6.25rem)] leading-[0.94] tracking-[-0.025em] text-balance">{t('contact.heading')}</h1>
          <p className="reading-copy mt-4 text-muted-foreground md:mt-5">{t('contact.tagline')}</p>
        </Reveal>

        {/* Phones and tablets: the scene is a band between the heading and the form. Wide screens: it fills the first screen behind both. */}
        <div className="relative -mx-[clamp(1.25rem,4vw,3.5rem)] mt-6 h-[clamp(240px,64vw,320px)] [--sk-focus:0.74] [--sk-min-h:clamp(240px,64vw,320px)] sm:mt-8 sm:h-[clamp(320px,62vw,500px)] sm:[--sk-focus:0.7] sm:[--sk-min-h:clamp(320px,62vw,500px)] lg:absolute lg:inset-x-0 lg:top-0 lg:-z-10 lg:m-0 lg:h-svh lg:[--sk-focus:0.6] lg:[--sk-min-h:470px] xl:[--sk-min-h:560px]">
          <ContactSceneViewer />
          <div className={cn('pointer-events-none absolute inset-0 hidden lg:block', VEIL)} />
        </div>

        <Reveal delay={0.06} className="mt-8 sm:mt-12 lg:pointer-events-auto lg:mt-[clamp(1.75rem,3.4vh,2.75rem)] lg:max-w-[min(38rem,46%)] rtl:lg:ms-auto">
          <ContactForm />
          <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-border pt-6">
            <p className="text-sm text-muted-foreground">
              {t('contact.preferEmail')}{' '}
              <a href={`mailto:${site.email}`} className="link-underline text-foreground">
                {site.email}
              </a>
            </p>
            <SocialLinks />
          </div>
        </Reveal>
      </section>

      <RockiesMap />
    </div>
  )
}
