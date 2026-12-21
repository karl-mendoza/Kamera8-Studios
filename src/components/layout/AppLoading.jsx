import { useI18n } from '@/i18n/useI18n'

export function AppLoading() {
  const { t } = useI18n()
  return <p role="status" className="p-8">{t('app.opening')}</p>
}
