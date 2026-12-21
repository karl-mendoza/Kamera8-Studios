import { render } from '@testing-library/react'
import { MotionConfig } from 'motion/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { MediaLibraryProvider } from '@/components/media/MediaLibraryProvider'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { routes } from '@/router'
import { I18nProvider } from '@/i18n/I18nProvider'

/** Mount the real route tree at `path` with a fresh media library. */
export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const utils = render(
    <I18nProvider>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <MediaLibraryProvider>
            <RouterProvider router={router} />
          </MediaLibraryProvider>
        </ThemeProvider>
      </MotionConfig>
    </I18nProvider>,
  )
  return { router, ...utils }
}
