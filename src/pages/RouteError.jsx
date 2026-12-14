import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'

const isChunkError = (error) => /dynamically imported module|Importing a module script failed|Loading chunk/i.test(String(error?.message))

/** In-layout fallback when a page crashes (keeps navigation usable). */
export function PageCrash({ error, onRetry }) {
  const chunk = isChunkError(error)
  return (
    <section role="alert" className="shell flex min-h-[70vh] flex-col justify-center pt-(--nav-height) pb-24">
      <p className="label-caps mb-5 text-muted-foreground">Something went wrong</p>
      <h1 className="font-display text-[clamp(2.75rem,7vw,6rem)] leading-[0.95]">
        {chunk ? 'A new version is available.' : 'This page didn’t develop properly.'}
      </h1>
      <p className="reading-copy mt-6 text-muted-foreground">
        {chunk
          ? 'The site was updated while you were browsing. Reload to get the latest version.'
          : 'An unexpected error occurred. Try again, or head back to the home page.'}
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button size="lg" onClick={chunk ? () => window.location.reload() : onRetry}>
          {chunk ? 'Reload' : 'Try again'}
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/">Back home</Link>
        </Button>
      </div>
    </section>
  )
}

/** Router-level error element (rendered without the site layout). */
export function RouteError() {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : null
  if (import.meta.env.DEV) console.error('[RouteError]', error)

  return (
    <main className="shell flex min-h-dvh flex-col justify-center py-24">
      <p className="label-caps mb-5 text-muted-foreground">{status ? `Error ${status}` : 'Unexpected error'}</p>
      <h1 className="font-display text-[clamp(2.75rem,7vw,6rem)] leading-[0.95]">Something went wrong.</h1>
      <p className="reading-copy mt-6 text-muted-foreground">Please reload the page. If the problem continues, try again later.</p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button size="lg" onClick={() => window.location.reload()}>
          Reload
        </Button>
        <Button asChild size="lg" variant="outline">
          <a href={import.meta.env.BASE_URL}>Back home</a>
        </Button>
      </div>
    </main>
  )
}
