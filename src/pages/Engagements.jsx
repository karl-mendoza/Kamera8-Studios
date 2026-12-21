import { site } from '@/data/site'
import { ContentPage } from './ContentPage'
import { useI18n } from '@/i18n/useI18n'

export default function Engagements() {
  const { t } = useI18n()
  return (
    <ContentPage
      eyebrow={t('page.engagementsEyebrow')}
      title={t('nav.engagements')}
      path="/engagements"
      description={t('page.engagementsMeta', { studio: site.name })}
    >
      <p>{t('page.engagementsP1')}</p>
      <p>{t('page.engagementsP2')}</p>
    </ContentPage>
  )
}
