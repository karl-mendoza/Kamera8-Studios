import { WeddingSceneViewer } from '@/components/weddings/WeddingSceneViewer'
import { site } from '@/data/site'
import { ContentPage } from './ContentPage'
import { useI18n } from '@/i18n/useI18n'

export default function Weddings() {
  const { t } = useI18n()
  return (
    <ContentPage
      eyebrow={t('page.weddingsEyebrow')}
      title={t('nav.weddings')}
      path="/weddings"
      description={t('page.weddingsMeta', { studio: site.name })}
      art={<WeddingSceneViewer />}
    >
      <p>{t('page.weddingsP1')}</p>
      <p>{t('page.weddingsP2')}</p>
    </ContentPage>
  )
}
