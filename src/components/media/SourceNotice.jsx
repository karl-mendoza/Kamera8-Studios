import { useI18n } from '@/i18n/useI18n'

const LABELS = { instagram: 'Instagram', facebook: 'Facebook' }

/** Shown when one connected source fails while others still work. */
export function SourceNotice({ errors }) {
  const { t } = useI18n()
  if (!errors?.length) return null
  const names = errors.map((error) => LABELS[error.source] ?? error.source).join(' and ')
  return (
    <p role="status" className="mb-10 border-s border-foreground/30 ps-4 text-sm text-muted-foreground">
      {t('gallery.sourceUnavailable', { sources: names })}
    </p>
  )
}

/** Development-only hint while the sample portfolio is displayed. */
export function SampleNotice() {
  const { t } = useI18n()
  if (!import.meta.env.DEV) return null
  return (
    <p className="mb-10 border-s border-foreground/30 ps-4 text-sm text-muted-foreground">
      {t('gallery.sampleNotice', { envFile: '.env.local', guide: 'Connecting Instagram & Facebook', readme: 'README.md' })}
    </p>
  )
}
