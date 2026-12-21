import CanadaFlag from 'country-flag-icons/react/3x2/CA'
import { BanffSceneViewer } from '@/components/about/BanffSceneViewer'
import { site } from '@/data/site'
import { ContentPage } from './ContentPage'
import { useI18n } from '@/i18n/useI18n'

export default function About() {
  const { t } = useI18n()
  return (
    <ContentPage
      eyebrow={t('page.aboutEyebrow')}
      title={t('nav.about')}
      path="/about"
      description={t('page.aboutMeta', { studio: site.name })}
      art={<BanffSceneViewer />}
    >
      <p>
        {t('page.aboutP1')}{' '}
        <CanadaFlag title={t('page.canada')} role="img" className="inline-block h-[0.85em] w-auto -translate-y-px rounded-[2px] align-baseline shadow-[0_0_0_1px_--alpha(var(--foreground)/8%)]" />
      </p>
      <p>{t('page.aboutP2')}</p>
      <p className="font-display text-2xl leading-snug">{t('page.aboutSlogan')}</p>
    </ContentPage>
  )
}
