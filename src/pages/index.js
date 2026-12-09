import { lazy } from 'react'

/**
 * Route-level code splitting. Home is bundled eagerly (it's the landing
 * page); the rest load on demand and are prefetched when a link is hovered,
 * focused or touched.
 */
const importers = {
  '/work': () => import('./Work.jsx'),
  '/contact': () => import('./Contact.jsx'),
}

export const WorkPage = lazy(importers['/work'])
export const ContactPage = lazy(importers['/contact'])
export const NotFoundPage = lazy(() => import('./NotFound.jsx'))

const requested = new Set()

/** Start downloading a page's code (no-op if already requested or eager). */
export function prefetchPage(to) {
  const pathname = String(to).split(/[?#]/)[0]
  const load = importers[pathname]
  if (!load || requested.has(pathname)) return
  requested.add(pathname)
  load().catch(() => requested.delete(pathname))
}
