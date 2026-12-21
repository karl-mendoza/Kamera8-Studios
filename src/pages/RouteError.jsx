import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/useI18n'

const isChunkError = (error) => /dynamically imported module|Importing a module script failed|Loading chunk/i.test(String(error?.message))

/** In-layout fallback when a page crashes (keeps navigation usable). */
export function PageCrash({ error, onRetry }) {
  const { t } = useI18n()
  const chunk = isChunkError(error)
  return (
    <section role="alert" className="shell flex min-h-[70vh] flex-col justify-center pt-(--nav-height) pb-24">
      <p className="label-caps mb-5 text-muted-foreground">{t('error.somethingWrong')}</p>
      <h1 className="font-display text-[clamp(2.75rem,7vw,6rem)] leading-[0.95]">
        {chunk ? t('error.newVersion') : t('error.pageDidNotLoad')}
      </h1>
      <p className="reading-copy mt-6 text-muted-foreground">
        {chunk ? t('error.siteUpdated') : t('error.unexpected')}
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button size="lg" onClick={chunk ? () => window.location.reload() : onRetry}>
          {chunk ? t('error.reload') : t('error.tryAgain')}
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/">{t('error.backHome')}</Link>
        </Button>
      </div>
    </section>
  )
}

/** Router-level error element (rendered without the site layout). */
export function RouteError() {
  const { t } = useI18n()
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : null
  if (import.meta.env.DEV) console.error('[RouteError]', error)

  return (
    <main className="shell flex min-h-dvh flex-col justify-center py-24">
      <p className="label-caps mb-5 text-muted-foreground">{status ? t('error.status', { status }) : t('error.unexpectedShort')}</p>
      <h1 className="font-display text-[clamp(2.75rem,7vw,6rem)] leading-[0.95]">{t('error.somethingWrong')}.</h1>
      <p className="reading-copy mt-6 text-muted-foreground">{t('error.reloadHelp')}</p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button size="lg" onClick={() => window.location.reload()}>
          {t('error.reload')}
        </Button>
        <Button asChild size="lg" variant="outline">
          <a href={import.meta.env.BASE_URL}>{t('error.backHome')}</a>
        </Button>
      </div>
    </main>
  )
}
