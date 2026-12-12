import { motion } from 'motion/react'
import { Suspense } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/navigation/Navbar'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { PageCrash } from '@/pages/RouteError'
import { ErrorBoundary } from './ErrorBoundary'
import { PageLoader } from './PageLoader'

/** Global shell: skip link, navigation, animated page outlet, footer. */
export function SiteLayout() {
  const { pathname } = useLocation()

  return (
    <div className="relative flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[90] focus:rounded-full focus:bg-foreground focus:px-5 focus:py-2.5 focus:text-sm focus:text-background focus:shadow-[0_0_0_3px_var(--background)]"
      >
        Skip to content
      </a>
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
      <ScrollRestoration />
    </div>
  )
}
