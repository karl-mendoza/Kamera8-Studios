import { lazy, Suspense } from 'react'
import { loadLightbox } from './lightboxLoader'

const Lightbox = lazy(loadLightbox)

/** Loads the lightbox chunk on first use. */
export function LazyLightbox(props) {
  return (
    <Suspense fallback={null}>
      <Lightbox {...props} />
    </Suspense>
  )
}
