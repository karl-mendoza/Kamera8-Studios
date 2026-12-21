import { site } from '@/data/site'
import { ContentPage } from './ContentPage'
import { useI18n } from '@/i18n/useI18n'

export default function Disclaimer() {
  const { t } = useI18n()
  return (
    <ContentPage
      eyebrow={t('page.disclaimerEyebrow')}
      title={t('page.disclaimerTitle')}
      path="/disclaimer"
      description={t('page.disclaimerMeta', { studio: site.name })}
    >
      <h2 className="font-display text-3xl leading-tight">{t('page.disclaimerHeading')}</h2>
      <p>{t('page.disclaimerP1', { studio: site.name })}</p>
      <p>{t('page.disclaimerP2')}</p>
      <p>{t('page.disclaimerP3', { studio: site.name })}</p>
      <p>{t('page.disclaimerP4')}</p>
      <p>{t('page.disclaimerP5')}</p>
    </ContentPage>
  )
}
