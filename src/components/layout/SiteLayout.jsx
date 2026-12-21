import { motion } from 'motion/react'
import { Suspense } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { BackToTop } from '@/components/navigation/BackToTop'
import { Navbar } from '@/components/navigation/Navbar'
import { ConsentCenter } from '@/components/privacy/ConsentCenter'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { PageCrash } from '@/pages/RouteError'
import { ErrorBoundary } from './ErrorBoundary'
import { PageLoader } from './PageLoader'
import { useI18n } from '@/i18n/useI18n'

/** Global shell: skip link, privacy choices, navigation, animated page outlet, footer. */
export function SiteLayout() {
  const { pathname } = useLocation()
  const { t } = useI18n()

  return (
    <div className="relative flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:start-4 focus:z-[90] focus:rounded-full focus:bg-foreground focus:px-5 focus:py-2.5 focus:text-sm focus:text-background focus:shadow-[0_0_0_3px_var(--background)]"
      >
        {t('app.skipContent')}
      </a>
      <ConsentCenter />
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/* Keyed by pathname: resets the boundary and replays the entrance per page (not per filter/lightbox change). */}
        <ErrorBoundary key={pathname} fallback={({ error, reset }) => <PageCrash error={error} onRetry={reset} />}>
          <Suspense fallback={<PageLoader />}>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
            >
              <Outlet />
            </motion.div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      <BackToTop />
      <ScrollRestoration />
    </div>
  )
}
