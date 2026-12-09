/** The lightbox is code-split; warm it up when a visitor shows intent to open something. */
export const loadLightbox = () => import('./Lightbox.jsx')

let requested = false
export function preloadLightbox() {
  if (requested) return
  requested = true
  loadLightbox().catch(() => {
    requested = false
  })
}
