import { ArrowUpRight } from 'lucide-react'
import { NAV_LINKS } from '@/data/navigation'
import { DEFAULT_LOCATION, site } from '@/data/site'
import { openPreferences } from '@/consent/consent'
import { useMediaLibrary } from '@/hooks/useMediaLibrary'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { LiveVisitors } from '@/components/presence/LiveVisitors'
import { SocialLinks } from '@/components/social/SocialLinks'
import { Marked } from '@/components/ui/marked'
import { Reveal } from '@/components/ui/reveal'
import { useI18n } from '@/i18n/useI18n'

const YEAR = new Date().getFullYear()

function ColumnTitle({ children }) {
  return <h2 className="label-caps mb-5 text-white/55">{children}</h2>
}

const LEGAL_LINK = 'link-underline cursor-pointer text-white/70 hover:text-white'

/** Closing call to action + contact details, links and copyright. */
export function Footer() {
  const { t } = useI18n()
  const { mode, profiles } = useMediaLibrary({ load: false })
  const showCredits = mode === 'sample' || site.usesSampleImagery

  return (
    <footer className="on-ink bg-ink text-white dark:border-t dark:border-border">
      <div className="shell pt-24 pb-10 md:pt-32">
        <Reveal className="border-b border-white/15 pb-16 md:pb-24">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
            <p className="label-caps text-white/55">{t('footer.available')}</p>
            <LiveVisitors />
          </div>
          <PrefetchLink to="/contact" className="group inline-flex items-end gap-4 md:gap-6">
            <span className="font-display text-[clamp(2.75rem,8vw,7.5rem)] leading-[0.95] tracking-[-0.02em]">
              <Marked text={t('footer.cta')} render={(word) => <em className="italic">{word}</em>} />
            </span>
            <ArrowUpRight
              className="mb-2 size-9 shrink-0 transition-transform duration-700 ease-out-expo group-hover:translate-x-1 rtl:group-hover:-translate-x-1 group-hover:-translate-y-1 md:size-14"
              strokeWidth={1}
            />
          </PrefetchLink>
        </Reveal>

        <div className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <ColumnTitle>{t('footer.contact')}</ColumnTitle>
            <a href={`mailto:${site.email}`} className="link-underline text-lg">
              {site.email}
            </a>
            <p className="mt-3 text-sm text-white/55">{site.location === DEFAULT_LOCATION ? t('site.location') : site.location}</p>
          </div>
          <nav aria-label={t('nav.footer')}>
            <ColumnTitle>{t('footer.navigate')}</ColumnTitle>
            <ul className="space-y-2.5">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <PrefetchLink to={link.to} className="link-underline text-sm text-white/80 hover:text-white">
                    {t(`nav.${link.key}`)}
                  </PrefetchLink>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <ColumnTitle>{t('footer.follow')}</ColumnTitle>
            <SocialLinks tone="light" profiles={profiles} />
          </div>
          <div className="lg:text-end">
            <ColumnTitle>{t('footer.studio')}</ColumnTitle>
            <p className="text-sm leading-relaxed text-white/55">{t('footer.studioDescription')}</p>
          </div>
        </div>

        {/* The end of the row is left free for the "Back to top" button, which stands in that corner. */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/15 pt-8 pe-20 text-xs text-white/55">
          <p>
            © {YEAR} {site.name}. {t('footer.rights')}
          </p>
          <PrefetchLink to="/disclaimer" className={LEGAL_LINK}>
            {t('footer.disclaimer')}
          </PrefetchLink>
          <PrefetchLink to="/privacy-policy" className={LEGAL_LINK}>
            {t('footer.privacy')}
          </PrefetchLink>
          <button type="button" onClick={openPreferences} className={LEGAL_LINK}>
            {t('footer.preferences')}
          </button>
          {showCredits ? <p>{t('footer.sample')}</p> : null}
        </div>
      </div>
    </footer>
  )
}
