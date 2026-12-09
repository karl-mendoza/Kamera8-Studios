import { render } from '@testing-library/react'
import { MotionConfig } from 'motion/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { MediaLibraryProvider } from '@/components/media/MediaLibraryProvider'
import { routes } from '@/router'

/** Mount the real route tree at `path` with a fresh media library. */
export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const utils = render(
    <MotionConfig reducedMotion="user">
      <MediaLibraryProvider>
        <RouterProvider router={router} />
      </MediaLibraryProvider>
    </MotionConfig>,
  )
  return { router, ...utils }
}
