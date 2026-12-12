import { MotionConfig } from 'motion/react'
import { RouterProvider } from 'react-router'
import { MediaLibraryProvider } from '@/components/media/MediaLibraryProvider'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { createAppRouter } from '@/router'

const router = createAppRouter()

export default function App() {
  return (
    // Honour the OS "reduce motion" setting in every animation.
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <MediaLibraryProvider>
          <RouterProvider router={router} />
        </MediaLibraryProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
